import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  fetchTodaySummaryFromBackend,
  loadInitialStepSnapshot,
  startBestAvailableStepFlow,
  syncTodayStepsToBackend,
} from '@/src/steps/service';
import type { DailyStepSummaryDto } from '@/src/model/dto';
import type { StepSnapshot } from '@/src/steps/types';
import { MetricsRow } from '@/src/components/dashboard/MetricsRow';
import { StepProgressCard } from '@/src/components/dashboard/StepProgressCard';
import { CALORIES_PER_STEP, METERS_PER_STEP, STEP_GOAL } from '@/src/utils/constants';
import { setCachedSteps } from '@/src/steps/cache';
import { getChallengeLeaderboardApi, getChallengesApi } from '@/src/service/challenges';
import type { ChallengeLeaderboardEntryDto, HealthNewsItemDto } from '@/src/model/dto';
import { getHealthNewsApi } from '@/src/service/health-news';
import { withTimeout } from '@/src/utils/timeout';

const RANK_COLORS: Record<number, { bg: string; text: string }> = {
  1: { bg: '#f59e0b', text: '#ffffff' },
  2: { bg: '#94a3b8', text: '#ffffff' },
  3: { bg: '#cd7c2f', text: '#ffffff' },
};

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getDateDisplay(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export default function HomeScreen() {
  const router = useRouter();
  const [steps, setSteps] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [summary, setSummary] = useState<DailyStepSummaryDto | null>(null);
  const [refreshDebugMessage, setRefreshDebugMessage] = useState<string>('');
  const [activeChallengeTopFive, setActiveChallengeTopFive] = useState<ChallengeLeaderboardEntryDto[]>([]);
  const [activeChallengeName, setActiveChallengeName] = useState<string>('');
  const [healthNews, setHealthNews] = useState<HealthNewsItemDto[]>([]);
  const isRefreshingRef = useRef(false);
  const refreshRunIdRef = useRef(0);

  const refreshSteps = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    const runId = ++refreshRunIdRef.current;
    setIsRefreshing(true);
    let localSteps = 0;
    let hasFreshHealthConnectSteps = false;
    let localSnapshot: StepSnapshot | null = null;
    let latestSummary: DailyStepSummaryDto | null = null;
    try {
      setRefreshDebugMessage('');
      try {
        const session = await withTimeout(
          startBestAvailableStepFlow(),
          12000,
          'Step refresh timed out.'
        );
        if (runId !== refreshRunIdRef.current) return;
        localSnapshot = session.snapshot;
        localSteps = Math.max(0, Math.floor(session.snapshot.steps));
        hasFreshHealthConnectSteps = true;
        setSteps(localSteps);
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Unknown Health Connect error';
        console.log('Health Connect refresh failed:', reason);
        setRefreshDebugMessage(reason);
        // Keep existing UI if Health Connect is unavailable/denied.
      }

      const [summaryResult] = await Promise.allSettled([
        withTimeout(fetchTodaySummaryFromBackend(), 8000, 'Summary timeout'),
      ]);
      if (runId !== refreshRunIdRef.current) return;
      if (summaryResult.status === 'fulfilled' && summaryResult.value) {
        latestSummary = summaryResult.value;
        setSummary(latestSummary);
      } else {
        setSummary(null);
      }

      // Simple refresh policy:
      // 1) Read Health Connect totals on pull.
      // 2) Compare with backend.
      // 3) Update backend only when mismatch exists.
      if (hasFreshHealthConnectSteps) {
        const backendSteps = Math.max(0, Math.floor(latestSummary?.totalSteps ?? 0));
        const backendDistance = Math.max(
          0,
          Number((latestSummary?.totalDistanceMeters ?? 0).toFixed(2))
        );
        const backendCalories = Math.max(0, Number((latestSummary?.totalCalories ?? 0).toFixed(2)));
        const localDistance = Math.max(
          0,
          Number((localSnapshot?.distanceMeters ?? localSteps * METERS_PER_STEP).toFixed(2))
        );
        const localCalories = Math.max(
          0,
          Number((localSnapshot?.calories ?? localSteps * CALORIES_PER_STEP).toFixed(2))
        );
        const isStepMismatch = localSteps !== backendSteps;
        const isDistanceMismatch = Math.abs(localDistance - backendDistance) > 0.01;
        const isCaloriesMismatch = Math.abs(localCalories - backendCalories) > 0.01;
        if (isStepMismatch || isDistanceMismatch || isCaloriesMismatch) {
          try {
            await syncTodayStepsToBackend(
              localSnapshot ?? {
                steps: localSteps,
                source: 'health-connect',
                isLive: false,
              }
            );

            // Refresh summary after successful sync so UI reflects backend truth.
            latestSummary = await withTimeout(fetchTodaySummaryFromBackend(), 8000, 'Summary timeout');
            if (runId !== refreshRunIdRef.current) return;
            setSummary(latestSummary);
          } catch {
            setRefreshDebugMessage('Health Connect read succeeded, but backend sync failed.');
            // Keep local steps on sync failure.
          }
        }
        setSteps(localSteps);
        await setCachedSteps(localSteps);
      } else {
        const backendSteps = Math.max(0, Math.floor(latestSummary?.totalSteps ?? 0));
        setSteps(backendSteps);
        await setCachedSteps(backendSteps);
      }

      try {
        const challenges = await getChallengesApi();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const active = challenges.find((c) => {
          const start = new Date(c.startDate);
          start.setHours(0, 0, 0, 0);
          const end = new Date(c.endDate);
          end.setHours(23, 59, 59, 999);
          return today >= start && today <= end;
        });
        if (!active) {
          setActiveChallengeName('');
          setActiveChallengeTopFive([]);
        } else {
          const board = await getChallengeLeaderboardApi(active.id);
          setActiveChallengeName(active.name);
          setActiveChallengeTopFive(board.slice(0, 5));
        }
      } catch {
        setActiveChallengeName('');
        setActiveChallengeTopFive([]);
      }

      try {
        setHealthNews(await getHealthNewsApi(8));
      } catch {
        setHealthNews([]);
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown refresh error';
      console.log('Dashboard refresh failed:', reason);
      setRefreshDebugMessage(reason);
      // Keep cached display on refresh errors.
    } finally {
      if (runId === refreshRunIdRef.current) {
        isRefreshingRef.current = false;
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const initial = await loadInitialStepSnapshot();
      setSteps(initial.steps);
      await refreshSteps();
    })();
  }, [refreshSteps]);

  useFocusEffect(
    useCallback(() => {
      void refreshSteps();
      return undefined;
    }, [refreshSteps])
  );

  const progress = Math.min(1, steps / STEP_GOAL);
  const progressPct = Math.round(progress * 100);
  const summaryDistanceMeters = summary?.totalDistanceMeters ?? 0;
  const summaryCalories = summary?.totalCalories ?? 0;
  const totalDistanceKm = (
    summaryDistanceMeters > 0 ? summaryDistanceMeters / 1000 : (steps * METERS_PER_STEP) / 1000
  ).toFixed(2);
  const totalCalories = Math.round(
    summaryCalories > 0 ? summaryCalories : steps * CALORIES_PER_STEP
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refreshSteps}
            tintColor="#0f766e"
            colors={['#0f766e']}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.pageTitle}>Mamsys Health</Text>
          </View>
          <View style={styles.dateBadge}>
            <Ionicons name="calendar-outline" size={13} color="#0f766e" />
            <Text style={styles.dateText}>{getDateDisplay()}</Text>
          </View>
        </View>

        {/* ── Hero step card ── */}
        <StepProgressCard steps={steps} progressPct={progressPct} goal={STEP_GOAL} />

        {/* ── Metrics row ── */}
        <MetricsRow totalDistanceKm={totalDistanceKm} totalCalories={totalCalories} />

        {/* ── Active challenge ── */}
        {activeChallengeTopFive.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderLeft}>
                <Ionicons name="trophy-outline" size={18} color="#d97706" />
                <Text style={styles.cardTitle}>Active Challenge</Text>
              </View>
            </View>
            <Text style={styles.challengeName}>{activeChallengeName}</Text>
            {activeChallengeTopFive.map((entry) => {
              const rankStyle = RANK_COLORS[entry.rank];
              return (
                <View key={entry.userId} style={styles.leaderRow}>
                  <View
                    style={[
                      styles.rankBadge,
                      { backgroundColor: rankStyle?.bg ?? '#e2e8f0' },
                    ]}
                  >
                    <Text style={[styles.rankText, { color: rankStyle?.text ?? '#475569' }]}>
                      #{entry.rank}
                    </Text>
                  </View>
                  <Text style={styles.leaderName}>{entry.name}</Text>
                  <Text style={styles.leaderSteps}>{entry.totalSteps.toLocaleString()}</Text>
                </View>
              );
            })}
          </View>
        )}

        {/* ── Health news ── */}
        {healthNews.length > 0 && (
          <View>
            <View style={styles.sectionHeader}>
              <View style={styles.cardHeaderLeft}>
                <Ionicons name="newspaper-outline" size={16} color="#0f766e" />
                <Text style={styles.sectionTitle}>Health News</Text>
              </View>
              <Pressable onPress={() => router.push('/news')}>
                <Text style={styles.viewAll}>View All</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.newsScroll}
            >
              {healthNews.map((item) => (
                <Pressable
                  key={`${item.url}-${item.title}`}
                  style={styles.newsCard}
                  onPress={() => void Linking.openURL(item.url)}
                >
                  <Text numberOfLines={2} style={styles.newsTitle}>
                    {item.title}
                  </Text>
                  <Text numberOfLines={3} style={styles.newsSummary}>
                    {item.summary ?? 'Tap to read full article'}
                  </Text>
                  <View style={styles.newsFooter}>
                    <Text numberOfLines={1} style={styles.newsSource}>
                      {item.source}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
        {!!refreshDebugMessage && (
          <View style={styles.debugCard}>
            <Ionicons name="information-circle-outline" size={16} color="#b45309" />
            <Text style={styles.debugText}>{refreshDebugMessage}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f0f9f8',
  },
  content: {
    flexGrow: 1,
    padding: 20,
    paddingTop: 14,
    paddingBottom: 40,
    gap: 16,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 4,
  },
  greeting: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0b3d3b',
    letterSpacing: -0.5,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#d9f0ee',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  dateText: {
    fontSize: 11,
    color: '#0f766e',
    fontWeight: '600',
  },

  // Shared card
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0b3d3b',
  },

  // Challenge
  challengeName: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 12,
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 12,
    fontWeight: '800',
  },
  leaderName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },
  leaderSteps: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f766e',
  },

  // News
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0b3d3b',
  },
  viewAll: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f766e',
  },
  newsScroll: {
    gap: 12,
    paddingRight: 4,
  },
  newsCard: {
    width: 240,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
    minHeight: 140,
  },
  newsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 20,
    marginBottom: 6,
  },
  newsSummary: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
    flex: 1,
  },
  newsFooter: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  newsSource: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  debugCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderRadius: 14,
    padding: 12,
  },
  debugText: {
    flex: 1,
    fontSize: 12,
    color: '#92400e',
    fontWeight: '500',
  },
});
