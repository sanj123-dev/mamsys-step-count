import { getCachedSteps } from '@/src/steps/cache';
import {
  ensureHealthConnectAvailable,
  readTodayHealthConnectTotals,
  requestHealthConnectStepsPermission,
} from '@/src/steps/health-connect';
import { readTodayPedometerSteps } from '@/src/steps/pedometer';
import { readTodayHealthKitTotals } from '@/src/steps/health-kit';
import type { StepSnapshot } from '@/src/steps/types';
import { getRegisteredUser } from '@/src/storage/user-storage';
import { getStepLogSummaryApi } from '@/src/service/step-log-summaries';
import { upsertDailyStepSummaryApi } from '@/src/service/daily-step-summaries';
import type { DailyStepSummaryDto } from '@/src/model/dto';
import { getLocalDateString } from '@/src/utils/date';
import { withTimeout } from '@/src/utils/timeout';
import { CALORIES_PER_STEP, METERS_PER_STEP } from '@/src/utils/constants';
import { Platform } from 'react-native';

export interface StepSession {
  snapshot: StepSnapshot;
}


export async function loadInitialStepSnapshot(): Promise<StepSnapshot> {
  const cached = await getCachedSteps();
  return {
    steps: cached,
    source: Platform.OS === 'ios' ? 'pedometer' : 'health-connect',
    isLive: false,
  };
}

export async function startBestAvailableStepFlow(): Promise<StepSession> {
  if (Platform.OS === 'ios') {
    try {
      const totals = await withTimeout(
        readTodayHealthKitTotals(),
        15000,
        'iOS HealthKit read timed out'
      );
      const steps = Math.max(0, Math.floor(totals.steps));
      const distanceMeters = Math.max(
        0,
        Number((totals.distanceMeters || steps * METERS_PER_STEP).toFixed(2))
      );
      const calories = Math.max(
        0,
        Number((totals.calories || steps * CALORIES_PER_STEP).toFixed(2))
      );
      return {
        snapshot: {
          steps,
          distanceMeters,
          calories,
          source: 'healthkit',
          isLive: false,
        },
      };
    } catch {
      const pedometerSteps = await withTimeout(
        readTodayPedometerSteps(),
        15000,
        'iOS pedometer read timed out'
      );
      const steps = Math.max(0, Math.floor(pedometerSteps));
      return {
        snapshot: {
          steps,
          distanceMeters: Math.max(0, Number((steps * METERS_PER_STEP).toFixed(2))),
          calories: Math.max(0, Number((steps * CALORIES_PER_STEP).toFixed(2))),
          source: 'pedometer',
          isLive: false,
        },
      };
    }
  }

  try {
    await withTimeout(
      ensureHealthConnectAvailable(),
      8000,
      'Health Connect availability check timed out'
    );
  } catch (error) {
    throw new Error(
      `HC_AVAILABILITY_FAILED: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }

  const granted = await withTimeout(
    requestHealthConnectStepsPermission(),
    10000,
    'Health Connect permission request timed out'
  );
  if (!granted) throw new Error('HC_PERMISSION_DENIED: Health Connect permission denied');

  let totals;
  try {
    totals = await withTimeout(
      readTodayHealthConnectTotals(),
      15000,
      'Health Connect read timed out'
    );
  } catch (error) {
    throw new Error(`HC_READ_FAILED: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
  if (totals.steps < 0) throw new Error('No steps available from Health Connect');

  return {
    snapshot: {
      steps: totals.steps,
      distanceMeters: totals.distanceMeters,
      calories: totals.calories,
      source: 'health-connect',
      isLive: false,
    },
  };
}

export async function readBestAvailableStepSnapshot(): Promise<StepSnapshot> {
  try {
    const session = await startBestAvailableStepFlow();
    return session.snapshot;
  } catch {
    const cached = await getCachedSteps();
    const source = Platform.OS === 'ios' ? 'pedometer' : 'health-connect';
    return { steps: cached, source, isLive: false };
  }
}

export async function syncTodayStepsToBackend(snapshot: StepSnapshot): Promise<number | null> {
  const totalSteps = snapshot.steps;
  const observed = Math.max(0, Math.floor(totalSteps));
  if (observed <= 0) return null;

  const user = await getRegisteredUser();
  const userId = Number(user?.userId);
  if (!Number.isFinite(userId) || userId <= 0) {
    console.warn('[step-sync] Skipping backend sync: no valid registered user.');
    return null;
  }

  const date = getLocalDateString();
  let existing: DailyStepSummaryDto | null = null;
  try {
    existing = await getStepLogSummaryApi(userId, date);
  } catch {
    // Allow first sync of the day (or missing record) to proceed via upsert.
    existing = null;
  }
  const serverSteps = Math.max(0, Math.floor(existing?.totalSteps ?? 0));

  const distanceMeters = Math.max(
    0,
    Number((snapshot.distanceMeters ?? observed * 0.78).toFixed(2))
  );
  const calories = Math.max(0, Number((snapshot.calories ?? observed * 0.04).toFixed(2)));
  const serverDistance = Math.max(0, Number((existing?.totalDistanceMeters ?? 0).toFixed(2)));
  const serverCalories = Math.max(0, Number((existing?.totalCalories ?? 0).toFixed(2)));

  const stepsMismatch = serverSteps !== observed;
  const distanceMismatch = Math.abs(serverDistance - distanceMeters) > 0.01;
  const caloriesMismatch = Math.abs(serverCalories - calories) > 0.01;
  if (!stepsMismatch && !distanceMismatch && !caloriesMismatch) {
    return observed;
  }

  console.log('[step-sync] Upsert payload', {
    userId,
    date,
    totalSteps: observed,
    totalDistanceMeters: distanceMeters,
    totalCalories: calories,
  });

  await upsertDailyStepSummaryApi({
    userId,
    date,
    totalSteps: observed,
    totalDistanceMeters: distanceMeters,
    totalCalories: calories,
  });

  return observed;
}

export async function fetchTodaySummaryFromBackend(): Promise<DailyStepSummaryDto | null> {
  const user = await getRegisteredUser();
  const userId = Number(user?.userId);
  if (!Number.isFinite(userId) || userId <= 0) return null;

  const date = getLocalDateString();
  return getStepLogSummaryApi(userId, date);
}

export async function syncBestAvailableStepsToBackend(): Promise<number | null> {
  const snapshot = await readBestAvailableStepSnapshot();
  return syncTodayStepsToBackend(snapshot);
}
