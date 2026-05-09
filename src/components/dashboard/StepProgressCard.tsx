import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface StepProgressCardProps {
  steps: number;
  progressPct: number;
  goal: number;
}

export function StepProgressCard({ steps, progressPct, goal }: StepProgressCardProps) {
  const remaining = Math.max(0, goal - steps);
  const clamped = Math.min(100, progressPct);

  return (
    <View style={styles.card}>
      <View style={styles.decor1} />
      <View style={styles.decor2} />

      <View style={styles.row}>
        <View style={styles.left}>
          <View style={styles.labelRow}>
            <Ionicons name="walk-outline" size={13} color="rgba(255,255,255,0.7)" />
            <Text style={styles.cardLabel}>TODAY'S STEPS</Text>
          </View>

          <Text style={styles.stepsCount}>{steps.toLocaleString()}</Text>
          <Text style={styles.goalText}>of {goal.toLocaleString()} goal</Text>

          <View style={styles.barBg}>
            <View style={[styles.barFill, { width: `${clamped}%` as any }]} />
          </View>

          <Text style={styles.barCaption}>
            {clamped >= 100 ? 'Goal reached!' : `${remaining.toLocaleString()} steps remaining`}
          </Text>
        </View>

        <View style={styles.ringWrap}>
          <View style={styles.ring}>
            <Text style={styles.ringPct}>{clamped}%</Text>
            <Text style={styles.ringLabel}>done</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0d5c58',
    borderRadius: 24,
    padding: 24,
    overflow: 'hidden',
  },
  decor1: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.09)',
    top: -65,
    right: -55,
  },
  decor2: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.06)',
    top: -8,
    right: -18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flex: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.65)',
    letterSpacing: 1.2,
  },
  stepsCount: {
    fontSize: 52,
    fontWeight: '800',
    color: '#ffffff',
    lineHeight: 58,
    letterSpacing: -1,
  },
  goalText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
    marginBottom: 16,
  },
  barBg: {
    height: 7,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 4,
    overflow: 'hidden',
    width: '88%',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#4ade80',
    borderRadius: 4,
    maxWidth: '100%',
  },
  barCaption: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 8,
  },
  ringWrap: {
    marginLeft: 20,
  },
  ring: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: {
    fontSize: 21,
    fontWeight: '800',
    color: '#ffffff',
    lineHeight: 25,
  },
  ringLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '600',
    letterSpacing: 0.4,
  },
});
