export type StepSource = 'health-connect' | 'pedometer';

export interface StepSnapshot {
  steps: number;
  source: StepSource;
  isLive: boolean;
}
