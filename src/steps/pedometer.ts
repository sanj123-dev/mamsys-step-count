import { Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';
import { getCachedSteps } from '@/src/steps/cache';

export async function readTodayPedometerSteps(): Promise<number> {
  const isAvailable = await Pedometer.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Pedometer is not available on this device.');
  }

  const permission = await Pedometer.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Motion activity permission is required to read steps.');
  }

  if (Platform.OS === 'android') {
    // Android historical range queries can be unreliable; live/cached counts are more stable.
    return getCachedSteps();
  }

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  const result = await Pedometer.getStepCountAsync(start, end);
  return Math.max(0, Math.floor(result.steps ?? 0));
}

export interface PedometerLiveSession {
  unsubscribe: () => void;
  // Call after an authoritative refresh (HC/backend) to re-anchor live increments.
  resetBaseline: (authoritativeSteps: number) => void;
}

export async function startPedometerLiveUpdates(
  onSteps: (steps: number) => void
): Promise<PedometerLiveSession> {
  const isAvailable = await Pedometer.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Pedometer is not available on this device.');
  }

  const permission = await Pedometer.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Motion activity permission is required to read steps.');
  }

  const cachedBaseline = await getCachedSteps();
  // Stable anchor total at the last authoritative point-in-time.
  let anchorTotalSteps = cachedBaseline;
  // Sensor cumulative value at the last authoritative point-in-time.
  let anchorSensorSteps = 0;
  let lastSensorSteps = 0;

  if (Platform.OS !== 'android') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const baseline = await Pedometer.getStepCountAsync(start, new Date());
    anchorTotalSteps = Math.max(cachedBaseline, Math.floor(baseline.steps ?? 0));
  }

  onSteps(Math.max(0, anchorTotalSteps));

  const subscription = Pedometer.watchStepCount((result) => {
    // Expo pedometer returns cumulative steps since subscription started.
    const sensorNow = Math.max(0, Math.floor(result.steps ?? 0));
    lastSensorSteps = sensorNow;
    const delta = Math.max(0, sensorNow - anchorSensorSteps);
    onSteps(anchorTotalSteps + delta);
  });

  return {
    unsubscribe: () => subscription.remove(),
    resetBaseline: (authoritativeSteps: number) => {
      anchorTotalSteps = Math.max(0, Math.floor(authoritativeSteps));
      anchorSensorSteps = lastSensorSteps;
    },
  };
}
