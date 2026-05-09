import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocalDateString } from '@/src/utils/date';

export const STEPS_CACHE_KEY = 'steps_cache_today';

interface StepCachePayload {
  date: string;
  steps: number;
}

export async function getCachedSteps(): Promise<number> {
  const raw = await AsyncStorage.getItem(STEPS_CACHE_KEY);
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw) as StepCachePayload;
    if (parsed && typeof parsed === 'object' && typeof parsed.steps === 'number') {
      return parsed.date === getLocalDateString() ? Math.max(0, Math.floor(parsed.steps)) : 0;
    }
  } catch {
    const legacy = Number(raw);
    return Number.isFinite(legacy) ? Math.max(0, Math.floor(legacy)) : 0;
  }
  return 0;
}

export async function setCachedSteps(steps: number): Promise<void> {
  const payload: StepCachePayload = {
    date: getLocalDateString(),
    steps: Math.max(0, Math.floor(steps)),
  };
  await AsyncStorage.setItem(STEPS_CACHE_KEY, JSON.stringify(payload));
}
