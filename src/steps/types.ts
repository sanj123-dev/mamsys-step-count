export type StepSource = 'health-connect' | 'healthkit' | 'pedometer';

export interface StepSnapshot {
  steps: number;
  distanceMeters?: number;
  calories?: number;
  source: StepSource;
  isLive: boolean;
}
