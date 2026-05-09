import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  clearRegisteredUser,
  getRegisteredUser,
  type RegisteredUser,
} from '@/src/storage/user-storage';

// ─── helpers ────────────────────────────────────────────────────────────────

function getInitials(first: string, last: string): string {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();
}

function fmtJoinDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

// ─── InfoRow sub-component ───────────────────────────────────────────────────

interface InfoRowProps {
  icon: string;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
}

function InfoRow({ icon, iconBg, iconColor, label, value }: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <View style={[styles.infoIconBox, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <View style={styles.infoText}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

// ─── screen ──────────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const router = useRouter();
  const [user, setUser] = useState<RegisteredUser | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    void (async () => {
      setUser(await getRegisteredUser());
    })();
  }, []);

  const onLogout = async () => {
    setIsLoggingOut(true);
    try {
      await clearRegisteredUser();
      router.replace('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const initials = user ? getInitials(user.firstName, user.lastName) : '?';
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : '';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Page title ── */}
        <Text style={styles.pageTitle}>Profile</Text>

        {/* ── Hero card ── */}
        <View style={styles.heroCard}>
          <View style={styles.decor1} />
          <View style={styles.decor2} />

          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
          </View>

          <Text style={styles.heroName}>{fullName || 'User'}</Text>
          <Text style={styles.heroEmail}>{user?.email ?? ''}</Text>

          {!!user?.createdAt && (
            <View style={styles.joinedPill}>
              <Ionicons name="calendar-outline" size={11} color="rgba(255,255,255,0.8)" />
              <Text style={styles.joinedText}>Joined {fmtJoinDate(user.createdAt)}</Text>
            </View>
          )}
        </View>

        {/* ── Account details ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Account Details</Text>

          <InfoRow
            icon="person-outline"
            iconBg="#e0f2f1"
            iconColor="#0f766e"
            label="Full Name"
            value={fullName || 'Not available'}
          />
          <InfoRow
            icon="mail-outline"
            iconBg="#e0f2fe"
            iconColor="#0284c7"
            label="Email Address"
            value={user?.email ?? 'Not available'}
          />
          {!!user?.createdAt && (
            <InfoRow
              icon="time-outline"
              iconBg="#fef3c7"
              iconColor="#d97706"
              label="Member Since"
              value={fmtJoinDate(user.createdAt)}
            />
          )}
        </View>

        {/* ── App info ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>App Info</Text>

          <InfoRow
            icon="walk-outline"
            iconBg="#e0f2f1"
            iconColor="#0f766e"
            label="Daily Step Goal"
            value="10,000 steps"
          />
          <InfoRow
            icon="phone-portrait-outline"
            iconBg="#f1f5f9"
            iconColor="#64748b"
            label="Version"
            value="1.0.0"
          />
        </View>

        {/* ── Logout ── */}
        <Pressable
          style={[styles.logoutBtn, isLoggingOut && styles.logoutBtnBusy]}
          onPress={() => void onLogout()}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Ionicons name="log-out-outline" size={20} color="#ffffff" />
          )}
          <Text style={styles.logoutText}>
            {isLoggingOut ? 'Logging out...' : 'Log Out'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f0f9f8',
  },
  content: {
    padding: 20,
    paddingTop: 14,
    paddingBottom: 48,
    gap: 16,
  },

  // Page title
  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0b3d3b',
    letterSpacing: -0.5,
    marginBottom: 2,
  },

  // Hero card
  heroCard: {
    backgroundColor: '#0d5c58',
    borderRadius: 24,
    overflow: 'hidden',
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 6,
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
    bottom: -30,
    left: -30,
  },
  avatarRing: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  avatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 34,
    fontWeight: '800',
    color: '#0d5c58',
    letterSpacing: -1,
  },
  heroName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  heroEmail: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '500',
    textAlign: 'center',
  },
  joinedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 4,
  },
  joinedText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '600',
  },

  // Cards
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    shadowColor: '#0b3d3b',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  cardSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },

  // Info rows
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  infoIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  infoValue: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '600',
  },

  // Logout button
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#dc2626',
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: '#dc2626',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  logoutBtnBusy: {
    opacity: 0.65,
  },
  logoutText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 16,
  },
});
