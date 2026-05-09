import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAuthenticated } from '@/src/storage/auth-state';

const USER_STORAGE_KEY = 'registered_user_v1';

export interface RegisteredUser {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  createdAt: string;
}

export async function getRegisteredUser(): Promise<RegisteredUser | null> {
  const raw = await AsyncStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RegisteredUser;
  } catch {
    return null;
  }
}

export async function saveRegisteredUserRecord(user: RegisteredUser): Promise<void> {
  await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  setAuthenticated(true);
}

export async function clearRegisteredUser(): Promise<void> {
  await AsyncStorage.removeItem(USER_STORAGE_KEY);
  setAuthenticated(false);
}
