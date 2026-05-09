import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { getCachedSteps as getCachedStepsFromStore, setCachedSteps } from '@/src/steps/cache';
import { checkHealthConnectStepsPermission, readTodayHealthConnectSteps } from '@/src/steps/health-connect';
import { syncTodayStepsToBackend } from '@/src/steps/service';

const STEP_SYNC_TASK = 'health-connect-step-sync-task';

TaskManager.defineTask(STEP_SYNC_TASK, async () => {
  try {
    if (Platform.OS !== 'android') {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    // Never call requestPermission here — no foreground activity exists when app is closed.
    const hasPermission = await checkHealthConnectStepsPermission();

    let steps: number;
    if (hasPermission) {
      steps = await readTodayHealthConnectSteps();
      await setCachedSteps(steps);
    } else {
      steps = await getCachedStepsFromStore();
    }

    if (steps > 0) {
      await syncTodayStepsToBackend(steps);
    }

    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerHealthConnectBackgroundSync(): Promise<void> {
  if (Platform.OS !== 'android') return;

  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;

  const isRegistered = await TaskManager.isTaskRegisteredAsync(STEP_SYNC_TASK);
  if (!isRegistered) {
    await BackgroundTask.registerTaskAsync(STEP_SYNC_TASK, {
      minimumInterval: 1,
    });
  }
}

export async function getCachedSteps(): Promise<number> {
  return getCachedStepsFromStore();
}
