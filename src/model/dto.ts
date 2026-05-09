export interface ApiResponseWrapper<T> {
  status: boolean;
  message: string;
  data: T;
}

export interface UserDto {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  createdAt?: string;
}

export interface StepLogsDto {
  id?: number;
  userId: number;
  deviceId?: number;
  steps: number;
  distanceMeters: number;
  calories: number;
  startTime: string;
  endTime: string;
}

export interface DailyStepSummaryDto {
  id: number;
  userId: number;
  date: string;
  totalSteps: number;
  totalDistanceMeters: number;
  totalCalories: number;
}

export interface ChallengeDto {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface ChallengeLeaderboardEntryDto {
  userId: number;
  name: string;
  totalSteps: number;
  rank: number;
}

export interface HealthNewsItemDto {
  title: string;
  summary?: string;
  source: string;
  url: string;
  publishedAt?: string;
}

export interface CreateUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}
