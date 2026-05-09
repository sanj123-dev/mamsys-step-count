import { apiRequest } from '@/src/service/httpClient';
import type { DailyStepSummaryDto } from '@/src/model/dto';

export async function getStepLogSummaryApi(
  userId: number,
  date: string
): Promise<DailyStepSummaryDto> {
  const response = await apiRequest<DailyStepSummaryDto>(
    `/api/step-log-summaries?userId=${encodeURIComponent(String(userId))}&date=${encodeURIComponent(date)}`,
    { method: 'GET', userId }
  );
  return response.data;
}

export async function getWeeklyStepLogSummaryApi(
  userId: number,
  weekStartDate: string
): Promise<DailyStepSummaryDto[]> {
  const response = await apiRequest<DailyStepSummaryDto[]>(
    `/api/step-log-summaries/weekly?userId=${encodeURIComponent(String(userId))}&weekStartDate=${encodeURIComponent(weekStartDate)}`,
    { method: 'GET', userId }
  );
  return response.data ?? [];
}
