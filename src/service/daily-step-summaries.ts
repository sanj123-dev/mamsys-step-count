import { apiRequest } from '@/src/service/httpClient';
import type { DailyStepSummaryDto } from '@/src/model/dto';

export interface UpsertDailyStepSummaryRequest {
  userId: number;
  date: string;
  totalSteps: number;
  totalDistanceMeters: number;
  totalCalories: number;
}

export async function upsertDailyStepSummaryApi(
  payload: UpsertDailyStepSummaryRequest
): Promise<DailyStepSummaryDto> {
  const response = await apiRequest<DailyStepSummaryDto>('/api/step-log-summaries', {
    method: 'POST',
    userId: payload.userId,
    body: payload,
  });
  return response.data;
}
