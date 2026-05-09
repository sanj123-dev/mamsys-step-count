import { apiRequest } from '@/src/service/httpClient';
import type { CreateUserRequest, LoginRequest, UserDto } from '@/src/model/dto';

export async function createUserApi(request: CreateUserRequest): Promise<UserDto> {
  const response = await apiRequest<UserDto>('/api/users', {
    method: 'POST',
    body: request,
  });
  return response.data;
}

export async function loginUserApi(request: LoginRequest): Promise<UserDto> {
  const response = await apiRequest<UserDto>('/api/users/login', {
    method: 'POST',
    body: request,
  });
  return response.data;
}
