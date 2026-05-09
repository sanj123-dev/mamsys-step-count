import { apiRequest } from '@/src/service/httpClient';
import type { StepLogsDto } from '@/src/model/dto';

export async function logStepsApi(payload: StepLogsDto): Promise<StepLogsDto> {
  const response = await apiRequest<StepLogsDto>('/api/step-logs', {
    method: 'POST',
    body: payload,
    userId: payload.userId,
  });
  return response.data;
}

export async function getStepLogsApi(userId: number, date: string): Promise<StepLogsDto[]> {
  const response = await apiRequest<StepLogsDto[]>(
    `/api/step-logs?userId=${encodeURIComponent(String(userId))}&date=${encodeURIComponent(date)}`,
    { method: 'GET', userId }
  );
  return response.data ?? [];
}
