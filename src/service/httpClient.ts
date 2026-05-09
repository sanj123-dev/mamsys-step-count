import axios, { type AxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '@/src/config/api';
import type { ApiResponseWrapper } from '@/src/model/dto';

interface ApiRequestOptions extends Omit<AxiosRequestConfig, 'data'> {
  body?: unknown;
  userId?: string | number;
}

const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiResponseWrapper<T>> {
  const { body, headers, userId, ...rest } = options;

  const response = await httpClient.request<ApiResponseWrapper<T>>({
    url: path,
    ...rest,
    headers: {
      ...(userId ? { 'X-User-Id': String(userId) } : {}),
      ...(headers ?? {}),
    },
    data: body,
  });

  const payload = response.data;
  if (!payload?.status) {
    throw new Error(payload?.message || 'Request failed');
  }

  return payload;
}
