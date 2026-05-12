import { Linking, Platform } from 'react-native';
import { setCachedSteps } from '@/src/steps/cache';
import type { Permission } from 'react-native-health-connect';

async function getHealthConnectModule() {
  return import('react-native-health-connect');
}

function toLocalDateTimeString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const tzOffsetMinutes = -date.getTimezoneOffset();
  const sign = tzOffsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(tzOffsetMinutes);
  const offsetHours = String(Math.floor(absOffset / 60)).padStart(2, '0');
  const offsetMinutes = String(absOffset % 60).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${sign}${offsetHours}:${offsetMinutes}`;
}

export class HealthConnectRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HealthConnectRequiredError';
  }
}

export async function isHealthConnectAvailable(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const healthConnect = await getHealthConnectModule();
  const sdkStatus = await healthConnect.getSdkStatus();
  return sdkStatus === healthConnect.SdkAvailabilityStatus.SDK_AVAILABLE;
}

export async function ensureHealthConnectAvailable(): Promise<void> {
  if (Platform.OS !== 'android') {
    throw new HealthConnectRequiredError('Health Connect is available only on Android devices.');
  }
  const healthConnect = await getHealthConnectModule();
  const sdkStatus = await healthConnect.getSdkStatus();
  if (sdkStatus !== healthConnect.SdkAvailabilityStatus.SDK_AVAILABLE) {
    throw new HealthConnectRequiredError('Health Connect is not installed. Please install it to continue.');
  }
}

export async function openHealthConnectInstallPage(): Promise<void> {
  const marketUrl = 'market://details?id=com.google.android.apps.healthdata';
  const webUrl = 'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';
  const canOpenMarket = await Linking.canOpenURL(marketUrl);
  await Linking.openURL(canOpenMarket ? marketUrl : webUrl);
}

export async function requestHealthConnectStepsPermission(): Promise<boolean> {
  const healthConnect = await getHealthConnectModule();
  await healthConnect.initialize();
  const requested: Permission[] = [
    { accessType: 'read', recordType: 'Steps' },
    { accessType: 'read', recordType: 'Distance' },
    { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
    { accessType: 'read', recordType: 'TotalCaloriesBurned' },
    { accessType: 'read', recordType: 'BackgroundAccessPermission' } as unknown as Permission,
  ];
  await healthConnect.requestPermission(requested);
  const granted = await healthConnect.getGrantedPermissions();
  const hasSteps = granted.some((p) => p.accessType === 'read' && p.recordType === 'Steps');
  const hasDistance = granted.some((p) => p.accessType === 'read' && p.recordType === 'Distance');
  const hasActiveCalories = granted.some(
    (p) => p.accessType === 'read' && p.recordType === 'ActiveCaloriesBurned'
  );
  const hasTotalCalories = granted.some(
    (p) => p.accessType === 'read' && p.recordType === 'TotalCaloriesBurned'
  );
  const hasBackgroundRead = granted.some(
    (p) => p.accessType === 'read' && p.recordType === 'BackgroundAccessPermission'
  );
  if (!hasDistance || !hasActiveCalories || !hasBackgroundRead) {
    console.warn(
      '[health-connect] Partial permission grant. steps=%s distance=%s activeCalories=%s totalCalories=%s backgroundRead=%s',
      String(hasSteps),
      String(hasDistance),
      String(hasActiveCalories),
      String(hasTotalCalories),
      String(hasBackgroundRead)
    );
  }
  return hasSteps;
}

export async function checkHealthConnectStepsPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const healthConnect = await getHealthConnectModule();
  await healthConnect.initialize();
  const granted = await healthConnect.getGrantedPermissions();
  return granted.some((p) => p.accessType === 'read' && p.recordType === 'Steps');
}

export async function readTodayHealthConnectSteps(): Promise<number> {
  const healthConnect = await getHealthConnectModule();
  await healthConnect.initialize();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const endTime = toLocalDateTimeString(new Date());
  const startTime = toLocalDateTimeString(start);

  try {
    const aggregate = await healthConnect.aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: {
        operator: 'between',
        startTime,
        endTime,
      },
    });
    if (typeof aggregate?.COUNT_TOTAL === 'number') {
      return Math.max(0, Math.floor(aggregate.COUNT_TOTAL));
    }
  } catch {
    // Fallback to raw records read below.
  }

  const result = await healthConnect.readRecords('Steps', {
    timeRangeFilter: {
      operator: 'between',
      startTime,
      endTime,
    },
  });
  return result.records.reduce((sum, record) => sum + (record.count ?? 0), 0);
}

export interface HealthConnectDailyTotals {
  steps: number;
  distanceMeters: number;
  calories: number;
}

function toNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function readMetricValue(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return toNumber(
      obj.inKilocalories ??
      obj.kilocalories ??
      obj.inCalories ??
      obj.inMeters ??
      obj.meters ??
      obj.value
    );
  }
  return 0;
}

function pickAggregateValueByKey(result: unknown, keyTokens: string[]): number {
  if (!result || typeof result !== 'object') return 0;
  const entries = Object.entries(result as Record<string, unknown>);
  for (const [key, value] of entries) {
    const upper = key.toUpperCase();
    if (keyTokens.every((token) => upper.includes(token))) {
      const n = readMetricValue(value);
      if (n > 0) return n;
    }
  }
  return 0;
}

function sumDistanceRecords(records: any[]): number {
  return records.reduce((sum, record) => {
    const meters = toNumber(record?.distance?.inMeters ?? record?.distance?.meters ?? record?.distance);
    return sum + meters;
  }, 0);
}

function sumCalorieRecords(records: any[]): number {
  return records.reduce((sum, record) => {
    const kcal = toNumber(record?.energy?.inKilocalories ?? record?.energy?.kilocalories ?? record?.energy);
    return sum + kcal;
  }, 0);
}

export async function readTodayHealthConnectTotals(): Promise<HealthConnectDailyTotals> {
  const healthConnect = await getHealthConnectModule();
  await healthConnect.initialize();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const endTime = toLocalDateTimeString(new Date());
  const startTime = toLocalDateTimeString(start);

  const steps = await readTodayHealthConnectSteps();

  let distanceMeters = 0;
  try {
    const aggregate = await healthConnect.aggregateRecord({
      recordType: 'Distance',
      timeRangeFilter: {
        operator: 'between',
        startTime,
        endTime,
      },
    });
    distanceMeters = Math.max(
      0,
      pickAggregateValueByKey(aggregate, ['DISTANCE']) ||
      toNumber(aggregate?.DISTANCE?.inMeters ?? aggregate?.DISTANCE)
    );
  } catch {
    distanceMeters = 0;
  }
  if (distanceMeters <= 0) {
    try {
      const distanceResult = await healthConnect.readRecords('Distance', {
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });
      distanceMeters = sumDistanceRecords(distanceResult.records ?? []);
    } catch {
      distanceMeters = 0;
    }
  }

  let calories = 0;
  try {
    const aggregate = await healthConnect.aggregateRecord({
      recordType: 'ActiveCaloriesBurned',
      timeRangeFilter: {
        operator: 'between',
        startTime,
        endTime,
      },
    });
    calories = Math.max(
      0,
      pickAggregateValueByKey(aggregate, ['CALORIE']) ||
      pickAggregateValueByKey(aggregate, ['ENERGY']) ||
      toNumber(
        aggregate?.ACTIVE_CALORIES_TOTAL?.inKilocalories ??
        aggregate?.ACTIVE_CALORIES_TOTAL
      )
    );
  } catch (error) {
    console.warn(
      '[health-connect] ActiveCalories aggregate failed:',
      error instanceof Error ? error.message : String(error)
    );
    calories = 0;
  }
  if (calories <= 0) {
    try {
      const calorieResult = await healthConnect.readRecords('ActiveCaloriesBurned', {
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });
      calories = sumCalorieRecords(calorieResult.records ?? []);
    } catch (error) {
      console.warn(
        '[health-connect] ActiveCalories readRecords failed:',
        error instanceof Error ? error.message : String(error)
      );
      calories = 0;
    }
  }
  if (calories <= 0) {
    try {
      const totalCalorieAggregate = await healthConnect.aggregateRecord({
        recordType: 'TotalCaloriesBurned',
        timeRangeFilter: {
          operator: 'between',
          startTime,
          endTime,
        },
      });
      calories = Math.max(
        0,
        pickAggregateValueByKey(totalCalorieAggregate, ['CALORIE']) ||
        pickAggregateValueByKey(totalCalorieAggregate, ['ENERGY'])
      );
    } catch (error) {
      console.warn(
        '[health-connect] TotalCalories aggregate failed:',
        error instanceof Error ? error.message : String(error)
      );
      calories = 0;
    }
  }
  if (calories <= 0) {
    try {
      const totalCalorieResult = await healthConnect.readRecords('TotalCaloriesBurned', {
        timeRangeFilter: { operator: 'between', startTime, endTime },
      });
      calories = sumCalorieRecords(totalCalorieResult.records ?? []);
    } catch (error) {
      console.warn(
        '[health-connect] TotalCalories readRecords failed:',
        error instanceof Error ? error.message : String(error)
      );
      calories = 0;
    }
  }

  if (calories <= 0) {
    console.warn(
      '[health-connect] Calories remained 0 after all read paths. Check HC app permission + data source writing calories.'
    );
  }

  return {
    steps: Math.max(0, Math.floor(steps)),
    distanceMeters: Math.max(0, Number(distanceMeters.toFixed(2))),
    calories: Math.max(0, Number(calories.toFixed(2))),
  };
}

export async function refreshAndCacheHealthConnectSteps(): Promise<number> {
  const steps = await readTodayHealthConnectSteps();
  await setCachedSteps(steps);
  return steps;
}
