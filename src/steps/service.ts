import { getCachedSteps } from '@/src/steps/cache';
import { setCachedSteps } from '@/src/steps/cache';
import {
  ensureHealthConnectAvailable,
  refreshAndCacheHealthConnectSteps,
  requestHealthConnectStepsPermission,
} from '@/src/steps/health-connect';
import { readTodayPedometerSteps } from '@/src/steps/pedometer';
import type { StepSnapshot } from '@/src/steps/types';
import { getRegisteredUser } from '@/src/storage/user-storage';
import { getStepLogsApi, logStepsApi } from '@/src/service/step-logs';
import { getStepLogSummaryApi } from '@/src/service/step-log-summaries';
import type { DailyStepSummaryDto } from '@/src/model/dto';
import { getLocalDateString } from '@/src/utils/date';
import { withTimeout } from '@/src/utils/timeout';
import { Platform } from 'react-native';

export interface StepSession {
  snapshot: StepSnapshot;
}


function toLocalDateTimeString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

export async function loadInitialStepSnapshot(): Promise<StepSnapshot> {
  const cached = await getCachedSteps();
  return {
    steps: cached,
    source: Platform.OS === 'android' ? 'health-connect' : 'pedometer',
    isLive: false,
  };
}

export async function startBestAvailableStepFlow(): Promise<StepSession> {
  if (Platform.OS !== 'android') {
    const steps = await withTimeout(readTodayPedometerSteps(), 10000, 'Pedometer read timed out');
    await setCachedSteps(steps);
    return {
      snapshot: { steps, source: 'pedometer', isLive: false },
    };
  }

  await withTimeout(
    ensureHealthConnectAvailable(),
    8000,
    'Health Connect availability check timed out'
  );
  const granted = await withTimeout(
    requestHealthConnectStepsPermission(),
    10000,
    'Health Connect permission request timed out'
  );
  if (!granted) throw new Error('Health Connect permission denied');

  const hcSteps = await withTimeout(
    refreshAndCacheHealthConnectSteps(),
    15000,
    'Health Connect read timed out'
  );
  if (hcSteps < 0) throw new Error('No steps available from Health Connect');

  return {
    snapshot: { steps: hcSteps, source: 'health-connect', isLive: false },
  };
}

export async function readBestAvailableStepSnapshot(): Promise<StepSnapshot> {
  try {
    const session = await startBestAvailableStepFlow();
    return session.snapshot;
  } catch {
    const cached = await getCachedSteps();
    return {
      steps: cached,
      source: Platform.OS === 'android' ? 'health-connect' : 'pedometer',
      isLive: false,
    };
  }
}

export async function syncTodayStepsToBackend(totalSteps: number): Promise<number | null> {
  const observed = Math.max(0, Math.floor(totalSteps));
  if (observed <= 0) return null;

  const user = await getRegisteredUser();
  const userId = Number(user?.userId);
  if (!Number.isFinite(userId) || userId <= 0) return null;

  const date = getLocalDateString();

  // Ask the server what it already has so we send only the true delta.
  // This makes the sync idempotent: the same observed total sent twice results
  // in delta = 0 on the second call and no DB write.
  // Any network/server error here propagates to syncToServerIfNeeded's catch block,
  // which leaves lastSyncedStepsRef unchanged so the next refresh retries.
  const summary = await getStepLogSummaryApi(userId, date);
  const serverHas = summary.totalSteps ?? 0;

  const delta = observed - serverHas;
  if (delta <= 0) return serverHas;

  const now = toLocalDateTimeString(new Date());
  await logStepsApi({
    userId,
    deviceId: 1,
    steps: delta,
    distanceMeters: Number((delta * 0.78).toFixed(2)),
    calories: Number((delta * 0.04).toFixed(2)),
    startTime: now,
    endTime: now,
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

export async function fetchTodayStepLogsFromBackend() {
  const user = await getRegisteredUser();
  const userId = Number(user?.userId);
  if (!Number.isFinite(userId) || userId <= 0) return [];

  const date = getLocalDateString();
  return getStepLogsApi(userId, date);
}

export async function syncBestAvailableStepsToBackend(): Promise<number | null> {
  const snapshot = await readBestAvailableStepSnapshot();
  return syncTodayStepsToBackend(snapshot.steps);
}
