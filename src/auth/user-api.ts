import { createUserApi, loginUserApi } from '@/src/service/users';
import type { CreateUserRequest, LoginRequest } from '@/src/model/dto';
import { saveRegisteredUserRecord, type RegisteredUser } from '@/src/storage/user-storage';

export async function createUser(request: CreateUserRequest): Promise<RegisteredUser> {
  const dto = await createUserApi(request);
  return persistUser(dto);
}

export async function loginUser(request: LoginRequest): Promise<RegisteredUser> {
  const dto = await loginUserApi(request);
  return persistUser(dto);
}

async function persistUser(dto: {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  createdAt?: string;
}): Promise<RegisteredUser> {
  const registeredUser: RegisteredUser = {
    userId: String(dto.id),
    firstName: dto.firstName,
    lastName: dto.lastName,
    email: dto.email,
    createdAt: dto.createdAt ?? new Date().toISOString(),
  };

  await saveRegisteredUserRecord(registeredUser);
  return registeredUser;
}
