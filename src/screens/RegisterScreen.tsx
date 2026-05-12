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
import { createUser } from '@/src/auth/user-api';
import { isOrganizationEmail, ORG_EMAIL_ERROR_MESSAGE } from '@/src/auth/email-policy';

type Field = 'firstName' | 'lastName' | 'email' | 'password' | 'confirmPassword';

export default function RegisterScreen() {
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<Field | null>(null);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async () => {
    setError('');
    const normalizedFirst = firstName.trim();
    const normalizedLast = lastName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedFirst || !normalizedLast || !normalizedEmail || !password || !confirmPassword) {
      setError('Please fill all fields.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError('Please enter a valid email.');
      return;
    }
    if (!isOrganizationEmail(normalizedEmail)) {
      setError(ORG_EMAIL_ERROR_MESSAGE);
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirm password must match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await createUser({
        firstName: normalizedFirst,
        lastName: normalizedLast,
        email: normalizedEmail,
        password,
      });
      router.replace('/(tabs)');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not sign up. Please try again.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    field: Field,
    secureTextEntry = false,
    keyboardType: 'default' | 'email-address' = 'default'
  ) => {
    const isPasswordField = field === 'password';
    const isConfirmPasswordField = field === 'confirmPassword';
    const isSecure =
      secureTextEntry &&
      (isPasswordField ? !showPassword : isConfirmPasswordField ? !showConfirmPassword : true);

    return (
    <View style={styles.inputWrap}>
      <Text style={[styles.floatingLabel, (focusedField === field || value) && styles.floatingLabelActive]}>
        {label}
      </Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocusedField(field)}
        onBlur={() => setFocusedField(null)}
        secureTextEntry={isSecure}
        keyboardType={keyboardType}
        autoCapitalize="none"
        placeholderTextColor="#94a3b8"
      />
      {isPasswordField ? (
        <Pressable style={styles.eyeButton} onPress={() => setShowPassword((prev) => !prev)}>
          <MaterialIcons name={showPassword ? 'visibility-off' : 'visibility'} size={22} color="#64748b" />
        </Pressable>
      ) : null}
      {isConfirmPasswordField ? (
        <Pressable style={styles.eyeButton} onPress={() => setShowConfirmPassword((prev) => !prev)}>
          <MaterialIcons
            name={showConfirmPassword ? 'visibility-off' : 'visibility'}
            size={22}
            color="#64748b"
          />
        </Pressable>
      ) : null}
    </View>
    );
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
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Sign up to continue to your dashboard</Text>

        {renderInput('First name', firstName, setFirstName, 'firstName')}
        {renderInput('Last name', lastName, setLastName, 'lastName')}
        {renderInput('Email', email, setEmail, 'email', false, 'email-address')}
        {renderInput('Password', password, setPassword, 'password', true)}
        {renderInput('Confirm password', confirmPassword, setConfirmPassword, 'confirmPassword', true)}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={styles.button} onPress={onSubmit} disabled={isSubmitting}>
          <Text style={styles.buttonText}>{isSubmitting ? 'Creating account...' : 'Sign Up'}</Text>
        </Pressable>

          <Pressable onPress={() => router.replace('/login')}>
            <Text style={styles.link}>Already have an account? Login</Text>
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
