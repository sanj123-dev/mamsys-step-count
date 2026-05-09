import { apiRequest } from '@/src/service/httpClient';
import type { ChallengeDto, ChallengeLeaderboardEntryDto } from '@/src/model/dto';

export async function getChallengesApi(): Promise<ChallengeDto[]> {
  const response = await apiRequest<ChallengeDto[]>('/api/challenges', { method: 'GET' });
  return response.data ?? [];
}

export async function getChallengeLeaderboardApi(challengeId: number): Promise<ChallengeLeaderboardEntryDto[]> {
  const response = await apiRequest<ChallengeLeaderboardEntryDto[]>(
    `/api/challenges/${challengeId}/leaderboard`,
    { method: 'GET' }
  );
  return response.data ?? [];
}
