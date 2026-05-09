import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocalDateString } from '@/src/utils/date';

const STEP_LEDGER_KEY = 'steps_ledger_v1';

interface StepLedger {
  date: string;
  lastObservedTotal: number;
  pendingSteps: number;
}

function normalize(n: number): number {
  return Math.max(0, Math.floor(n));
}

async function readLedger(): Promise<StepLedger> {
  const today = getLocalDateString();
  const raw = await AsyncStorage.getItem(STEP_LEDGER_KEY);
  if (!raw) {
    return { date: today, lastObservedTotal: 0, pendingSteps: 0 };
  }
  try {
    const parsed = JSON.parse(raw) as StepLedger;
    if (!parsed || typeof parsed !== 'object') {
      return { date: today, lastObservedTotal: 0, pendingSteps: 0 };
    }
    if (parsed.date !== today) {
      return { date: today, lastObservedTotal: 0, pendingSteps: 0 };
    }
    return {
      date: parsed.date,
      lastObservedTotal: normalize(parsed.lastObservedTotal),
      pendingSteps: normalize(parsed.pendingSteps),
    };
  } catch {
    return { date: today, lastObservedTotal: 0, pendingSteps: 0 };
  }
}

async function writeLedger(ledger: StepLedger): Promise<void> {
  await AsyncStorage.setItem(
    STEP_LEDGER_KEY,
    JSON.stringify({
      date: ledger.date,
      lastObservedTotal: normalize(ledger.lastObservedTotal),
      pendingSteps: normalize(ledger.pendingSteps),
    })
  );
}

export async function recordObservedSteps(totalSteps: number): Promise<StepLedger> {
  const today = getLocalDateString();
  const observed = normalize(totalSteps);
  const ledger = await readLedger();

  if (ledger.date !== today) {
    const reset: StepLedger = {
      date: today,
      lastObservedTotal: observed,
      pendingSteps: observed,
    };
    await writeLedger(reset);
    return reset;
  }

  const diff = observed - ledger.lastObservedTotal;
  const next: StepLedger = {
    date: today,
    lastObservedTotal: Math.max(ledger.lastObservedTotal, observed),
    pendingSteps: ledger.pendingSteps + (diff > 0 ? diff : 0),
  };
  await writeLedger(next);
  return next;
}

export async function getPendingStepsToSync(): Promise<number> {
  const ledger = await readLedger();
  return ledger.pendingSteps;
}

export async function markPendingStepsSynced(stepsSynced: number): Promise<void> {
  const synced = normalize(stepsSynced);
  const ledger = await readLedger();
  const nextPending = Math.max(0, ledger.pendingSteps - synced);
  await writeLedger({ ...ledger, pendingSteps: nextPending });
}
