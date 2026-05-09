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
import type { ChallengeDto, ChallengeLeaderboardEntryDto } from '@/src/model/dto';
import { getChallengeLeaderboardApi, getChallengesApi } from '@/src/service/challenges';

// ─── helpers ────────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => (n[0] ?? '').toUpperCase())
    .join('');
}

function fmtDate(d: string): string {
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function fmtSteps(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

type ChallengeStatus = 'active' | 'upcoming' | 'ended';

function getChallengeStatus(c: ChallengeDto): ChallengeStatus {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(c.startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(c.endDate);
  end.setHours(23, 59, 59, 999);
  if (today < start) return 'upcoming';
  if (today > end) return 'ended';
  return 'active';
}

const STATUS_META: Record<
  ChallengeStatus,
  { label: string; bg: string; color: string; icon: string }
> = {
  active:   { label: 'Active',   bg: '#d1fae5', color: '#059669', icon: 'radio-button-on' },
  upcoming: { label: 'Upcoming', bg: '#dbeafe', color: '#2563eb', icon: 'time-outline' },
  ended:    { label: 'Ended',    bg: '#f1f5f9', color: '#64748b', icon: 'checkmark-circle-outline' },
};

// per-rank visual config for top 3
const MEDAL: Record<number, { bar: string; rowBg: string; badgeBg: string; stepColor: string; label: string }> = {
  1: { bar: '#f59e0b', rowBg: '#fffbeb', badgeBg: '#f59e0b', stepColor: '#b45309', label: '1st' },
  2: { bar: '#94a3b8', rowBg: '#f8fafc', badgeBg: '#94a3b8', stepColor: '#475569', label: '2nd' },
  3: { bar: '#cd7c2f', rowBg: '#fef3e2', badgeBg: '#cd7c2f', stepColor: '#92400e', label: '3rd' },
};

// ─── sub-components ──────────────────────────────────────────────────────────

interface RowProps {
  entry: ChallengeLeaderboardEntryDto;
  maxSteps: number;
}

function MedalRow({ entry, maxSteps }: RowProps) {
  const m = MEDAL[entry.rank]!;
  const barPct = Math.max(2, (entry.totalSteps / maxSteps) * 100);
  return (
    <View style={[styles.row, { backgroundColor: m.rowBg }]}>
      <View style={[styles.medalBadge, { backgroundColor: m.badgeBg }]}>
        <Text style={styles.medalLabel}>{m.label}</Text>
      </View>
      <View style={[styles.avatar, { borderColor: m.bar }]}>
        <Text style={[styles.avatarText, { color: m.bar }]}>{getInitials(entry.name)}</Text>
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTopLine}>
          <Text style={styles.rowName} numberOfLines={1}>{entry.name}</Text>
          <Text style={[styles.rowSteps, { color: m.stepColor }]}>
            {entry.totalSteps.toLocaleString()}
          </Text>
        </View>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${barPct}%` as any, backgroundColor: m.bar }]} />
        </View>
      </View>
    </View>
  );
}

function RankRow({ entry, maxSteps }: RowProps) {
  const isTop10 = entry.rank <= 10;
  const barPct = Math.max(1, (entry.totalSteps / maxSteps) * 100);
  const barColor = isTop10 ? '#0f766e' : '#5eead4';
  const rankBg = isTop10 ? '#e0f2f1' : '#f1f5f9';
  const rankColor = isTop10 ? '#0f766e' : '#94a3b8';

  return (
    <View style={styles.row}>
      <View style={[styles.rankBadge, { backgroundColor: rankBg }]}>
        <Text style={[styles.rankNum, { color: rankColor }]}>{entry.rank}</Text>
      </View>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(entry.name)}</Text>
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTopLine}>
          <Text style={styles.rowName} numberOfLines={1}>{entry.name}</Text>
          <Text style={[styles.rowSteps, { color: isTop10 ? '#0f766e' : '#64748b' }]}>
            {fmtSteps(entry.totalSteps)}
          </Text>
        </View>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${barPct}%` as any, backgroundColor: barColor }]} />
        </View>
      </View>
    </View>
  );
}

// ─── screen ──────────────────────────────────────────────────────────────────

export default function LeaderboardScreen() {
  const [challenges, setChallenges] = useState<ChallengeDto[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [leaderboard, setLeaderboard] = useState<ChallengeLeaderboardEntryDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBoardLoading, setIsBoardLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const all = await getChallengesApi();
        if (!mounted) return;
        setChallenges(all);
        const firstId = all[0]?.id ?? null;
        setSelectedId(firstId);
        if (firstId) {
          const rows = await getChallengeLeaderboardApi(firstId);
          if (!mounted) return;
          setLeaderboard(rows);
        }
      } catch (e) {
        if (!mounted) return;
        setError(e instanceof Error ? e.message : 'Unable to load leaderboard');
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const selectedChallenge = useMemo(
    () => challenges.find((x) => x.id === selectedId) ?? null,
    [challenges, selectedId]
  );

  const onSelectChallenge = async (id: number) => {
    if (id === selectedId) return;
    setSelectedId(id);
    setIsBoardLoading(true);
    setError('');
    try {
      setLeaderboard(await getChallengeLeaderboardApi(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load leaderboard');
      setLeaderboard([]);
    } finally {
      setIsBoardLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const all = await getChallengesApi();
      setChallenges(all);
      const effectiveId = selectedId ?? all[0]?.id ?? null;
      setSelectedId(effectiveId);
      if (effectiveId) setLeaderboard(await getChallengeLeaderboardApi(effectiveId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to refresh');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedId]);

  const maxSteps = leaderboard[0]?.totalSteps ?? 1;
  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);
  const status = selectedChallenge ? getChallengeStatus(selectedChallenge) : null;
  const statusMeta = status ? STATUS_META[status] : null;
  const busy = isLoading || isBoardLoading;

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
          <Text style={styles.pageTitle}>Leaderboard</Text>
          <Text style={styles.pageSubtitle}>Compete &amp; climb the ranks</Text>
        </View>

        {/* ── Challenge chips ── */}
        {challenges.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {challenges.map((c) => {
              const active = c.id === selectedId;
              return (
                <Pressable
                  key={c.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => void onSelectChallenge(c.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* ── Challenge banner ── */}
        {selectedChallenge && statusMeta && (
          <View style={styles.bannerCard}>
            <View style={styles.bannerRow}>
              <Text style={styles.bannerName} numberOfLines={1}>
                {selectedChallenge.name}
              </Text>
              <View style={[styles.statusPill, { backgroundColor: statusMeta.bg }]}>
                <Ionicons name={statusMeta.icon as any} size={11} color={statusMeta.color} />
                <Text style={[styles.statusText, { color: statusMeta.color }]}>
                  {statusMeta.label}
                </Text>
              </View>
            </View>
            <View style={styles.bannerMeta}>
              <View style={styles.bannerMetaItem}>
                <Ionicons name="calendar-outline" size={12} color="#64748b" />
                <Text style={styles.bannerMetaText}>
                  {fmtDate(selectedChallenge.startDate)} – {fmtDate(selectedChallenge.endDate)}
                </Text>
              </View>
              {leaderboard.length > 0 && (
                <View style={styles.bannerMetaItem}>
                  <Ionicons name="people-outline" size={12} color="#64748b" />
                  <Text style={styles.bannerMetaText}>{leaderboard.length} participants</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* ── Loader ── */}
        {busy && (
          <View style={styles.loaderRow}>
            <ActivityIndicator size="small" color="#0f766e" />
            <Text style={styles.loaderText}>Loading leaderboard...</Text>
          </View>
        )}

        {/* ── Bar chart leaderboard ── */}
        {!busy && leaderboard.length > 0 && (
          <View style={styles.boardCard}>

            {/* Card header with legend */}
            <View style={styles.boardHeader}>
              <View style={styles.boardHeaderLeft}>
                <Ionicons name="trophy" size={16} color="#f59e0b" />
                <Text style={styles.boardTitle}>Rankings</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: '#f59e0b' }]} />
                <Text style={styles.legendText}>Top 3</Text>
                <View style={[styles.legendDot, { backgroundColor: '#0f766e' }]} />
                <Text style={styles.legendText}>Top 10</Text>
              </View>
            </View>

            {/* Column headers */}
            <View style={styles.colHeaders}>
              <Text style={[styles.colHeader, { width: 42 }]}>RANK</Text>
              <Text style={[styles.colHeader, { flex: 1, marginLeft: 42 }]}>NAME & PROGRESS</Text>
              <Text style={[styles.colHeader, { width: 52, textAlign: 'right' }]}>STEPS</Text>
            </View>

            {/* ── Podium rows (1–3) ── */}
            {top3.map((entry) => (
              <MedalRow key={entry.userId} entry={entry} maxSteps={maxSteps} />
            ))}

            {/* Divider before the rest */}
            {rest.length > 0 && (
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerLabel}>RANK 4 – {leaderboard.length}</Text>
                <View style={styles.dividerLine} />
              </View>
            )}

            {/* ── All other ranks ── */}
            {rest.map((entry) => (
              <RankRow key={entry.userId} entry={entry} maxSteps={maxSteps} />
            ))}
          </View>
        )}

        {/* ── Empty ── */}
        {!busy && !error && leaderboard.length === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="trophy-outline" size={36} color="#0f766e" />
            </View>
            <Text style={styles.emptyTitle}>No participants yet</Text>
            <Text style={styles.emptySubtitle}>
              Be the first to record steps in this challenge!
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

// ─── styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f0f9f8' },
  content: { padding: 20, paddingTop: 14, paddingBottom: 40, gap: 16 },

  // Header
  header: { marginBottom: 2 },
  pageTitle: { fontSize: 28, fontWeight: '800', color: '#0b3d3b', letterSpacing: -0.5 },
  pageSubtitle: { fontSize: 13, color: '#64748b', fontWeight: '500', marginTop: 2 },

  // Challenge chips
  chipsRow: { gap: 8, paddingRight: 4 },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#e2f3f1',
    borderWidth: 1.5,
    borderColor: '#b7d9d6',
  },
  chipActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#0f766e' },
  chipTextActive: { color: '#ffffff' },

  // Banner
  bannerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    gap: 10,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bannerName: { flex: 1, fontSize: 16, fontWeight: '700', color: '#0b3d3b' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
  bannerMeta: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' },
  bannerMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bannerMetaText: { fontSize: 12, color: '#64748b', fontWeight: '500' },

  // Loader
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 48,
  },
  loaderText: { fontSize: 14, color: '#0f766e', fontWeight: '600' },

  // Board card
  boardCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 14,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  boardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  boardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  boardTitle: { fontSize: 16, fontWeight: '700', color: '#0b3d3b' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 11, color: '#94a3b8', fontWeight: '600', marginRight: 4 },

  colHeaders: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 2,
    marginBottom: 6,
  },
  colHeader: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 1,
  },

  // ── Shared row layout ──────────────────────────────────────────────────────
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    marginBottom: 3,
  },

  // Medal badge (top 3)
  medalBadge: {
    width: 36,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalLabel: { fontSize: 11, fontWeight: '800', color: '#ffffff' },

  // Rank badge (4+)
  rankBadge: {
    width: 36,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNum: { fontSize: 13, fontWeight: '700' },

  // Avatar
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#e0f2f1',
    borderWidth: 2,
    borderColor: '#0f766e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 12, fontWeight: '800', color: '#0f766e' },

  // Row body (name + bar)
  rowBody: { flex: 1, gap: 4 },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowName: { flex: 1, fontSize: 13, fontWeight: '600', color: '#0f172a', marginRight: 6 },
  rowSteps: { fontSize: 13, fontWeight: '700' },

  // Horizontal bar
  barBg: {
    height: 5,
    backgroundColor: '#f1f5f9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 3, maxWidth: '100%' },

  // Divider between top 3 and the rest
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
    paddingHorizontal: 2,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#f1f5f9' },
  dividerLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#cbd5e1',
    letterSpacing: 1,
  },

  // Empty
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 40,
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
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#0b3d3b' },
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
  errorText: { flex: 1, fontSize: 13, color: '#b91c1c', fontWeight: '500' },
});
