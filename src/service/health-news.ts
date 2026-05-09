import { apiRequest } from '@/src/service/httpClient';
import type { HealthNewsItemDto } from '@/src/model/dto';

export async function getHealthNewsApi(limit = 8): Promise<HealthNewsItemDto[]> {
  const response = await apiRequest<HealthNewsItemDto[]>(
    `/api/news/health?limit=${encodeURIComponent(String(limit))}`,
    { method: 'GET' }
  );
  return response.data ?? [];
}
