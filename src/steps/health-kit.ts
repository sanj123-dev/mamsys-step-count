import { Platform } from 'react-native';

export interface HealthKitDailyTotals {
  steps: number;
  distanceMeters: number;
  calories: number;
}

function toNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function startOfTodayISO(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function endOfNowISO(): string {
  return new Date().toISOString();
}

async function getHealthKitModule(): Promise<any> {
  const mod = await import('react-native-health');
  return (mod as any).default ?? mod;
}

function promisifyCall<T>(
  fn: ((options: any, cb: (error: unknown, result: T) => void) => void) | undefined,
  options: any
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (typeof fn !== 'function') {
      reject(new Error('HealthKit method is unavailable'));
      return;
    }
    fn(options, (error, result) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(result);
    });
  });
}

export async function readTodayHealthKitTotals(): Promise<HealthKitDailyTotals> {
  if (Platform.OS !== 'ios') {
    throw new Error('HealthKit is available only on iOS devices.');
  }

  const hk = await getHealthKitModule();
  const constants = hk?.Constants;
  const permissions = constants?.Permissions ?? {};

  const initOptions = {
    permissions: {
      read: [
        permissions.Steps,
        permissions.DistanceWalkingRunning,
        permissions.ActiveEnergyBurned,
      ].filter(Boolean),
      write: [],
    },
  };

  await promisifyCall<void>(hk?.initHealthKit, initOptions);

  const startDate = startOfTodayISO();
  const endDate = endOfNowISO();

  let steps = 0;
  try {
    const result: any = await promisifyCall<any>(hk?.getStepCount, {
      date: endDate,
      includeManuallyAdded: false,
    });
    steps = Math.max(0, Math.floor(toNumber(result?.value)));
  } catch {
    steps = 0;
  }

  let distanceMeters = 0;
  try {
    const result: any = await promisifyCall<any>(hk?.getDistanceWalkingRunning, {
      startDate,
      endDate,
      unit: 'meter',
      includeManuallyAdded: false,
    });
    distanceMeters = Math.max(0, Number(toNumber(result?.value).toFixed(2)));
  } catch {
    distanceMeters = 0;
  }

  let calories = 0;
  try {
    const result: any = await promisifyCall<any>(hk?.getActiveEnergyBurned, {
      startDate,
      endDate,
      unit: 'kilocalorie',
      includeManuallyAdded: false,
    });
    calories = Math.max(0, Number(toNumber(result?.value).toFixed(2)));
  } catch {
    calories = 0;
  }

  return {
    steps,
    distanceMeters,
    calories,
  };
}
