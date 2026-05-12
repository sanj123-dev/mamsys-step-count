import { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loginUser } from '@/src/auth/user-api';
import { isOrganizationEmail, ORG_EMAIL_ERROR_MESSAGE } from '@/src/auth/email-policy';

type Field = 'email' | 'password';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<Field | null>(null);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onLogin = async () => {
    setError('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Please enter email and password.');
      return;
    }
    if (!isOrganizationEmail(normalizedEmail)) {
      setError(ORG_EMAIL_ERROR_MESSAGE);
      return;
    }

    setIsSubmitting(true);
    try {
      await loginUser({ email: normalizedEmail, password });
      router.replace('/(tabs)');
    } catch {
      setError('Your credentials are incorrect. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.keyboardContainer} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Login to continue</Text>

        <View style={styles.inputWrap}>
          <Text style={[styles.floatingLabel, (focusedField === 'email' || email) && styles.floatingLabelActive]}>
            Email
          </Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField(null)}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor="#94a3b8"
          />
        </View>

        <View style={styles.inputWrap}>
          <Text style={[styles.floatingLabel, (focusedField === 'password' || password) && styles.floatingLabelActive]}>
            Password
          </Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            onFocus={() => setFocusedField('password')}
            onBlur={() => setFocusedField(null)}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            placeholderTextColor="#94a3b8"
          />
          <Pressable style={styles.eyeButton} onPress={() => setShowPassword((prev) => !prev)}>
            <MaterialIcons
              name={showPassword ? 'visibility-off' : 'visibility'}
              size={22}
              color="#64748b"
            />
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={styles.button} onPress={onLogin} disabled={isSubmitting}>
          <Text style={styles.buttonText}>{isSubmitting ? 'Logging in...' : 'Login'}</Text>
        </Pressable>

          <Pressable onPress={() => router.replace('/register')}>
            <Text style={styles.link}>User not present? Sign up</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: '#0b3d3b',
  },
  subtitle: {
    color: '#5b7372',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingRight: 44,
    paddingTop: 20,
    paddingBottom: 8,
    fontSize: 16,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  inputWrap: {
    position: 'relative',
  },
  eyeButton: {
    position: 'absolute',
    right: 12,
    top: 16,
  },
  floatingLabel: {
    position: 'absolute',
    left: 12,
    top: 14,
    color: '#64748b',
    fontSize: 15,
    zIndex: 1,
    backgroundColor: '#ffffff',
    paddingHorizontal: 2,
  },
  floatingLabelActive: {
    top: -8,
    fontSize: 12,
    color: '#0f766e',
  },
  error: {
    color: '#b91c1c',
  },
  button: {
    marginTop: 8,
    backgroundColor: '#0f766e',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 16,
  },
  link: {
    textAlign: 'center',
    color: '#0f766e',
    fontWeight: '600',
    marginTop: 4,
  },
});
