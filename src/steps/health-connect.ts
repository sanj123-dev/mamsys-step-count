import { Linking, Platform } from 'react-native';
import { setCachedSteps } from '@/src/steps/cache';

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
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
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
  await healthConnect.requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
  const granted = await healthConnect.getGrantedPermissions();
  return granted.some((p) => p.accessType === 'read' && p.recordType === 'Steps');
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

export async function refreshAndCacheHealthConnectSteps(): Promise<number> {
  const steps = await readTodayHealthConnectSteps();
  await setCachedSteps(steps);
  return steps;
}
