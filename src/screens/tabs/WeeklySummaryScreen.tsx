import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getRegisteredUser } from '@/src/storage/user-storage';
import { getWeeklyStepLogSummaryApi } from '@/src/service/step-log-summaries';
import type { DailyStepSummaryDto } from '@/src/model/dto';
import { getLocalDateString } from '@/src/utils/date';
import { STEP_GOAL } from '@/src/utils/constants';

const CHART_HEIGHT = 160;
const BAR_MAX_HEIGHT = CHART_HEIGHT - 20; // reserve 20px above each bar for the step label

type BarItem = {
  label: string;
  dateStr: string;
  steps: number;
  distanceKm: string;
  calories: number;
  isToday: boolean;
};

function getWeekStart(input: Date): Date {
  const date = new Date(input);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function dayShort(date: Date): string {
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

function formatWeekRange(start: Date, end: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${start.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', opts)}`;
}

function fmtSteps(n: number): string {
  if (n === 0) return '';
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

export default function WeeklySummaryScreen() {
  const [weekStartDate, setWeekStartDate] = useState<Date>(getWeekStart(new Date()));
  const [items, setItems] = useState<DailyStepSummaryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadWeek = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const user = await getRegisteredUser();
      const userId = Number(user?.userId);
      if (!Number.isFinite(userId) || userId <= 0) {
        setItems([]);
        setError('Please login to view weekly summary.');
        return;
      }
      const weekly = await getWeeklyStepLogSummaryApi(userId, getLocalDateString(weekStartDate));
      setItems(weekly);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load weekly summary.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [weekStartDate]);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try { await loadWeek(); } finally { setIsRefreshing(false); }
  }, [loadWeek]);

  useEffect(() => { void loadWeek(); }, [loadWeek]);

  const todayStr = getLocalDateString(new Date());

  const bars: BarItem[] = useMemo(() => {
    return Array.from({ length: 7 }).map((_, idx) => {
      const date = addDays(weekStartDate, idx);
      const dateStr = getLocalDateString(date);
      const matched = items.find((x) => x.date?.slice(0, 10) === dateStr);
      const steps = matched?.totalSteps ?? 0;
      const distanceMeters = matched?.totalDistanceMeters ?? steps * 0.78;
      return {
        label: dayShort(date),
        dateStr,
        steps,
        distanceKm: (distanceMeters / 1000).toFixed(2),
        calories: matched?.totalCalories ?? Math.round(steps * 0.04),
        isToday: dateStr === todayStr,
      };
    });
  }, [items, weekStartDate, todayStr]);

  const maxSteps = Math.max(STEP_GOAL, ...bars.map((b) => b.steps));
  const weekEndDate = addDays(weekStartDate, 6);
  const totalWeekSteps = bars.reduce((s, b) => s + b.steps, 0);
  const daysWithData = bars.filter((b) => b.steps > 0).length;
  const avgDailySteps = daysWithData > 0 ? Math.round(totalWeekSteps / daysWithData) : 0;
  const bestDaySteps = Math.max(0, ...bars.map((b) => b.steps));
  const bestDayLabel = bars.find((b) => b.steps === bestDaySteps && bestDaySteps > 0)?.label ?? '—';
  const goalLinePct = Math.min(1, STEP_GOAL / maxSteps);
  const isCurrentWeek =
    getLocalDateString(weekStartDate) === getLocalDateString(getWeekStart(new Date()));

  function barColor(bar: BarItem): string {
    if (bar.steps === 0) return '#e8f5f4';
    if (bar.isToday) return '#0f766e';
    if (bar.steps >= STEP_GOAL) return '#10b981';
    if (bar.steps === bestDaySteps) return '#f59e0b';
    return '#5eead4';
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#0f766e"
            colors={['#0f766e']}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <Text style={styles.pageTitle}>Weekly Summary</Text>
          <Text style={styles.pageSubtitle}>Step tracking & progress</Text>
        </View>

        {/* ── Week Navigator ── */}
        <View style={styles.navCard}>
          <Pressable
            style={styles.navArrow}
            onPress={() => setWeekStartDate((d) => addDays(d, -7))}
          >
            <Ionicons name="chevron-back" size={20} color="#0f766e" />
          </Pressable>
          <View style={styles.navCenter}>
            <Text style={styles.navRange}>{formatWeekRange(weekStartDate, weekEndDate)}</Text>
            {isCurrentWeek && (
              <View style={styles.thisWeekPill}>
                <Text style={styles.thisWeekPillText}>This Week</Text>
              </View>
            )}
          </View>
          <Pressable
            style={styles.navArrow}
            onPress={() => setWeekStartDate((d) => addDays(d, 7))}
          >
            <Ionicons name="chevron-forward" size={20} color="#0f766e" />
          </Pressable>
        </View>

        {!isCurrentWeek && (
          <Pressable
            style={styles.jumpBtn}
            onPress={() => setWeekStartDate(getWeekStart(new Date()))}
          >
            <Ionicons name="today-outline" size={14} color="#0f766e" />
            <Text style={styles.jumpBtnText}>Jump to This Week</Text>
          </Pressable>
        )}

        {/* ── Loading ── */}
        {loading && (
          <View style={styles.loaderRow}>
            <ActivityIndicator size="small" color="#0f766e" />
            <Text style={styles.loaderText}>Loading weekly data...</Text>
          </View>
        )}

        {/* ── Stats Cards ── */}
        {!loading && (
          <View style={styles.statsRow}>
            <View style={[styles.statCard, styles.statCardDark]}>
              <View style={[styles.statIconBox, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
                <Ionicons name="walk-outline" size={18} color="#ffffff" />
              </View>
              <Text style={styles.statValLight}>{totalWeekSteps.toLocaleString()}</Text>
              <Text style={styles.statLblLight}>Total Steps</Text>
            </View>

            <View style={[styles.statCard, styles.statCardLight]}>
              <View style={[styles.statIconBox, { backgroundColor: '#e0f2fe' }]}>
                <Ionicons name="stats-chart-outline" size={18} color="#0284c7" />
              </View>
              <Text style={styles.statValDark}>{avgDailySteps.toLocaleString()}</Text>
              <Text style={styles.statLblDark}>Daily Avg</Text>
            </View>

            <View style={[styles.statCard, styles.statCardLight]}>
              <View style={[styles.statIconBox, { backgroundColor: '#fef3c7' }]}>
                <Ionicons name="trophy-outline" size={18} color="#d97706" />
              </View>
              <Text style={styles.statValDark}>
                {bestDaySteps > 0 ? bestDaySteps.toLocaleString() : '—'}
              </Text>
              <Text style={styles.statLblDark}>Best: {bestDayLabel}</Text>
            </View>
          </View>
        )}

        {/* ── Bar Chart ── */}
        {!loading && (
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartTitle}>Daily Steps</Text>
              <View style={styles.goalLegendRow}>
                <View style={styles.goalDashLine} />
                <Text style={styles.goalLegendLabel}>
                  Goal {STEP_GOAL.toLocaleString()}
                </Text>
              </View>
            </View>

            {/* Chart area */}
            <View style={styles.chartArea}>
              {/* Goal line overlay */}
              <View
                pointerEvents="none"
                style={[styles.goalLine, { bottom: goalLinePct * BAR_MAX_HEIGHT }]}
              />

              {/* Bars */}
              {bars.map((bar) => {
                const fillH = Math.max(4, Math.round((bar.steps / maxSteps) * BAR_MAX_HEIGHT));
                const color = barColor(bar);
                return (
                  <View key={bar.dateStr} style={styles.barGroup}>
                    <Text style={styles.barValLabel}>{fmtSteps(bar.steps)}</Text>
                    <View style={[styles.barFill, { height: fillH, backgroundColor: color }]} />
                  </View>
                );
              })}
            </View>

            {/* Day labels row */}
            <View style={styles.dayLabelsRow}>
              {bars.map((bar) => (
                <View key={bar.dateStr} style={styles.dayLabelGroup}>
                  <Text style={[styles.dayLabel, bar.isToday && styles.dayLabelToday]}>
                    {bar.label}
                  </Text>
                  {bar.isToday && <View style={styles.todayDot} />}
                </View>
              ))}
            </View>

            {/* Legend */}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#0f766e' }]} />
                <Text style={styles.legendText}>Today</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#10b981' }]} />
                <Text style={styles.legendText}>Goal hit</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#f59e0b' }]} />
                <Text style={styles.legendText}>Best day</Text>
              </View>
            </View>
          </View>
        )}

        {/* ── Daily Breakdown ── */}
        {!loading && daysWithData > 0 && (
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>Daily Breakdown</Text>
            {bars.map((bar) => {
              const pct = Math.min(1, bar.steps / STEP_GOAL);
              const hitGoal = bar.steps >= STEP_GOAL;
              return (
                <View key={bar.dateStr} style={styles.breakdownRow}>
                  <Text
                    style={[
                      styles.breakdownDay,
                      bar.isToday && styles.breakdownDayToday,
                    ]}
                  >
                    {bar.label}
                  </Text>

                  <View style={styles.breakdownBarWrap}>
                    <View style={styles.miniBarBg}>
                      <View
                        style={[
                          styles.miniBarFill,
                          {
                            width: `${pct * 100}%` as any,
                            backgroundColor: hitGoal ? '#10b981' : '#0f766e',
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.breakdownMeta}>
                    <Text style={styles.breakdownSteps}>
                      {bar.steps > 0 ? bar.steps.toLocaleString() : '—'}
                    </Text>
                    {bar.steps > 0 && (
                      <Text style={styles.breakdownKm}>{bar.distanceKm} km</Text>
                    )}
                  </View>

                  {hitGoal ? (
                    <Ionicons name="checkmark-circle" size={18} color="#10b981" />
                  ) : (
                    <View style={styles.checkPlaceholder} />
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* ── Empty state ── */}
        {!loading && !error && daysWithData === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="walk-outline" size={36} color="#0f766e" />
            </View>
            <Text style={styles.emptyTitle}>No steps recorded</Text>
            <Text style={styles.emptySubtitle}>
              Keep walking and your daily totals will appear here.
            </Text>
          </View>
        )}

        {/* ── Error ── */}
        {!!error && (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={18} color="#b91c1c" />
            <Text style={styles.errorText}>{error}</Text>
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
    padding: 20,
    paddingTop: 14,
    paddingBottom: 40,
    gap: 16,
  },

  // Header
  header: {
    marginBottom: 2,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0b3d3b',
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2,
  },

  // Navigator
  navCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  navArrow: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#f0f9f8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  navRange: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0b3d3b',
  },
  thisWeekPill: {
    backgroundColor: '#d9f0ee',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  thisWeekPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f766e',
    letterSpacing: 0.3,
  },
  jumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'center',
    backgroundColor: '#d9f0ee',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: -4,
  },
  jumpBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f766e',
  },

  // Loader
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 40,
  },
  loaderText: {
    fontSize: 14,
    color: '#0f766e',
    fontWeight: '600',
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  statCardDark: {
    backgroundColor: '#0d5c58',
  },
  statCardLight: {
    backgroundColor: '#ffffff',
  },
  statIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValLight: {
    fontSize: 19,
    fontWeight: '800',
    color: '#ffffff',
    lineHeight: 22,
  },
  statLblLight: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.65)',
    fontWeight: '600',
    marginTop: 2,
  },
  statValDark: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 22,
  },
  statLblDark: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
    marginTop: 2,
  },

  // Chart
  chartCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0b3d3b',
  },
  goalLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  goalDashLine: {
    width: 16,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#f59e0b',
  },
  goalLegendLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  chartArea: {
    height: CHART_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    position: 'relative',
  },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#f59e0b',
    zIndex: 2,
  },
  barGroup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 0,
  },
  barValLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 4,
    height: 12,
  },
  barFill: {
    width: 26,
    borderRadius: 7,
  },
  dayLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  dayLabelGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  dayLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  dayLabelToday: {
    color: '#0f766e',
    fontWeight: '800',
  },
  todayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#0f766e',
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },

  // Breakdown
  breakdownCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  breakdownTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0b3d3b',
    marginBottom: 12,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
  },
  breakdownDay: {
    width: 34,
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  breakdownDayToday: {
    color: '#0f766e',
    fontWeight: '800',
  },
  breakdownBarWrap: {
    flex: 1,
  },
  miniBarBg: {
    height: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  miniBarFill: {
    height: '100%',
    borderRadius: 3,
    maxWidth: '100%',
  },
  breakdownMeta: {
    alignItems: 'flex-end',
    minWidth: 68,
  },
  breakdownSteps: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  breakdownKm: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  checkPlaceholder: {
    width: 18,
  },

  // Empty
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 36,
    alignItems: 'center',
    gap: 6,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#d9f0ee',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0b3d3b',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 2,
  },

  // Error
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderRadius: 14,
    padding: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: '#b91c1c',
    fontWeight: '500',
  },
});
