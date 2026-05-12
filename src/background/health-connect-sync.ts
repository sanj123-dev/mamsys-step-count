import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { getCachedSteps as getCachedStepsFromStore, setCachedSteps } from '@/src/steps/cache';
import { checkHealthConnectStepsPermission, readTodayHealthConnectTotals } from '@/src/steps/health-connect';
import { syncTodayStepsToBackend } from '@/src/steps/service';

const STEP_SYNC_TASK = 'health-connect-step-sync-task';

TaskManager.defineTask(STEP_SYNC_TASK, async () => {
  try {
    if (Platform.OS !== 'android') {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    // Never call requestPermission here - no foreground activity exists when app is closed.
    let hasPermission = false;
    try {
      hasPermission = await checkHealthConnectStepsPermission();
    } catch (error) {
      console.warn('[step-sync-task] Permission check failed, falling back to cache:', error);
    }

    let snapshot:
      | {
          steps: number;
          distanceMeters?: number;
          calories?: number;
          source: 'health-connect';
          isLive: false;
        }
      | null = null;

    if (hasPermission) {
      try {
        const totals = await readTodayHealthConnectTotals();
        const steps = Math.max(0, Math.floor(totals.steps));
        await setCachedSteps(steps);
        snapshot = {
          steps,
          distanceMeters: totals.distanceMeters,
          calories: totals.calories,
          source: 'health-connect',
          isLive: false,
        };
      } catch (error) {
        console.warn('[step-sync-task] Health Connect read failed, falling back to cache:', error);
      }
    }

    if (!snapshot) {
      const cachedSteps = await getCachedStepsFromStore();
      snapshot = {
        steps: Math.max(0, Math.floor(cachedSteps)),
        source: 'health-connect',
        isLive: false,
      };
    }

    if (snapshot.steps > 0) {
      await syncTodayStepsToBackend(snapshot);
    } else {
      console.log('[step-sync-task] Skipped backend sync because step count is 0.');
    }

    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.error('[step-sync-task] Background sync failed:', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerHealthConnectBackgroundSync(): Promise<void> {
  if (Platform.OS !== 'android') return;

  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
    console.warn('[step-sync-task] Background task status is not available:', status);
    return;
  }

  const isRegistered = await TaskManager.isTaskRegisteredAsync(STEP_SYNC_TASK);
  if (!isRegistered) {
    await BackgroundTask.registerTaskAsync(STEP_SYNC_TASK, {
      minimumInterval: 15,
    });
    console.log('[step-sync-task] Registered with minimum interval of 15 minutes.');
  } else {
    console.log('[step-sync-task] Already registered.');
  }
}

export async function getCachedSteps(): Promise<number> {
  return getCachedStepsFromStore();
}

export async function getHealthConnectBackgroundSyncDebugState(): Promise<{
  status: BackgroundTask.BackgroundTaskStatus | null;
  isRegistered: boolean;
}> {
  const status = await BackgroundTask.getStatusAsync();
  const isRegistered = await TaskManager.isTaskRegisteredAsync(STEP_SYNC_TASK);
  return { status, isRegistered };
}

export async function triggerHealthConnectBackgroundSyncForTesting(): Promise<void> {
  if (!__DEV__) return;
  await BackgroundTask.triggerTaskWorkerForTestingAsync();
}
