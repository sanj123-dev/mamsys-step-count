import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface MetricsRowProps {
  totalDistanceKm: string;
  totalCalories: number;
}

export function MetricsRow({ totalDistanceKm, totalCalories }: MetricsRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.card}>
        <View style={[styles.iconBox, { backgroundColor: '#e0f2fe' }]}>
          <Ionicons name="location-outline" size={20} color="#0284c7" />
        </View>
        <Text style={styles.label}>Distance</Text>
        <Text style={styles.value}>{totalDistanceKm}</Text>
        <Text style={styles.unit}>km</Text>
      </View>

      <View style={styles.card}>
        <View style={[styles.iconBox, { backgroundColor: '#fef3c7' }]}>
          <Ionicons name="flame-outline" size={20} color="#d97706" />
        </View>
        <Text style={styles.label}>Calories</Text>
        <Text style={styles.value}>{totalCalories}</Text>
        <Text style={styles.unit}>kcal</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  label: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  value: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 32,
  },
  unit: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
});
