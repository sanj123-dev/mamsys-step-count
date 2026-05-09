import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  fetchTodaySummaryFromBackend,
  loadInitialStepSnapshot,
  startBestAvailableStepFlow,
  syncTodayStepsToBackend,
} from '@/src/steps/service';
import type { DailyStepSummaryDto } from '@/src/model/dto';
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
  const [activeChallengeTopFive, setActiveChallengeTopFive] = useState<ChallengeLeaderboardEntryDto[]>([]);
  const [activeChallengeName, setActiveChallengeName] = useState<string>('');
  const [healthNews, setHealthNews] = useState<HealthNewsItemDto[]>([]);
  const stepsRef = useRef<number>(0);
  const lastSyncedStepsRef = useRef<number>(-1);
  const isSyncingRef = useRef(false);
  const isRefreshingRef = useRef(false);
  const refreshRunIdRef = useRef(0);
  const reconcilingRef = useRef(false);

  const syncToServerIfNeeded = useCallback(async (stepCount: number) => {
    const normalized = Math.max(0, Math.floor(stepCount));
    if (normalized <= 0 || normalized === lastSyncedStepsRef.current || isSyncingRef.current) return;
    isSyncingRef.current = true;
    try {
      await syncTodayStepsToBackend(normalized);
      lastSyncedStepsRef.current = normalized;
    } catch {
      // Keep UI stable if sync fails; next refresh will retry.
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  const refreshSteps = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    const runId = ++refreshRunIdRef.current;
    setIsRefreshing(true);
    try {
      const session = await withTimeout(
        startBestAvailableStepFlow(),
        12000,
        'Step refresh timed out.'
      );
      if (runId !== refreshRunIdRef.current) return;
      setSteps(session.snapshot.steps);
      await syncToServerIfNeeded(session.snapshot.steps);

      const [summaryResult] = await Promise.allSettled([
        withTimeout(fetchTodaySummaryFromBackend(), 8000, 'Summary timeout'),
      ]);
      if (runId !== refreshRunIdRef.current) return;
      if (summaryResult.status === 'fulfilled' && summaryResult.value) {
        setSummary(summaryResult.value);
        const backendSteps = Math.max(0, Math.floor(summaryResult.value.totalSteps ?? 0));
        const localSteps = Math.max(0, Math.floor(session.snapshot.steps));
        const maxSteps = Math.max(localSteps, backendSteps);
        if (localSteps > backendSteps) {
          await syncToServerIfNeeded(localSteps);
        }
        setSteps((prev) => Math.max(prev, maxSteps));
        stepsRef.current = Math.max(stepsRef.current, maxSteps);
        await setCachedSteps(maxSteps);
      } else {
        setSummary(null);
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
    } catch {
      // Keep cached display on refresh errors.
    } finally {
      if (runId === refreshRunIdRef.current) {
        isRefreshingRef.current = false;
        setIsRefreshing(false);
      }
    }
  }, [syncToServerIfNeeded]);

  const reconcileLocalAndBackendSteps = useCallback(async () => {
    if (reconcilingRef.current) return;
    reconcilingRef.current = true;
    try {
      const localNow = Math.max(0, Math.floor(stepsRef.current));
      const backendSummary = await withTimeout(
        fetchTodaySummaryFromBackend(),
        8000,
        'Summary timeout'
      );
      const backendNow = Math.max(0, Math.floor(backendSummary?.totalSteps ?? 0));

      if (localNow > backendNow) {
        await syncToServerIfNeeded(localNow);
      }

      const maxSteps = Math.max(localNow, backendNow);
      setSteps((prev) => Math.max(prev, maxSteps));
      stepsRef.current = Math.max(stepsRef.current, maxSteps);
      await setCachedSteps(maxSteps);
    } catch {
      // Keep current UI state on periodic reconciliation failures.
    } finally {
      reconcilingRef.current = false;
    }
  }, [syncToServerIfNeeded]);

  useEffect(() => {
    void (async () => {
      const initial = await loadInitialStepSnapshot();
      setSteps(initial.steps);
      await refreshSteps();
    })();
  }, [refreshSteps]);

  useEffect(() => { stepsRef.current = steps; }, [steps]);

  useEffect(() => {
    const timer = setInterval(() => {
      void reconcileLocalAndBackendSteps();
    }, 60_000);
    return () => clearInterval(timer);
  }, [reconcileLocalAndBackendSteps]);

  const progress = Math.min(1, steps / STEP_GOAL);
  const progressPct = Math.round(progress * 100);
  const totalDistanceKm = (
    (summary?.totalDistanceMeters ?? steps * METERS_PER_STEP) / 1000
  ).toFixed(2);
  const totalCalories = Math.round(summary?.totalCalories ?? steps * CALORIES_PER_STEP);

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
            <Text style={styles.pageTitle}>Dashboard</Text>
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
});
