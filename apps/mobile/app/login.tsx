import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { supabase } from '@/lib/supabaseClient';
import type { QuietPalette } from '@/theme/quietJoy';

/** Email/password sign-in - native counterpart to apps/web/src/app/login.
 * On success, onAuthStateChange in app/_layout.tsx flips the route guard. */
export default function LoginScreen() {
  return (
    <QuietSurface context="expressive">
      <LoginForm />
    </QuietSurface>
  );
}

function LoginForm() {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);
    if (signInError) setError(signInError.message);
  }

  const canSubmit = email.trim() !== '' && password !== '' && !submitting;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Log in to MoveStack</Text>
        <Text style={styles.subtitle}>Your movement practice library.</Text>

        {error && <Text style={styles.error}>{error}</Text>}

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          onSubmitEditing={() => canSubmit && void handleSubmit()}
        />

        <Pressable
          style={[styles.button, !canSubmit && styles.buttonDisabled]}
          onPress={() => void handleSubmit()}
          disabled={!canSubmit}
        >
          {submitting ? (
            <ActivityIndicator color={q.onAccent} />
          ) : (
            <Text style={styles.buttonText}>Log in</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: QuietPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
      justifyContent: 'center',
      padding: 24,
    },
    card: {
      backgroundColor: c.elevated,
      borderRadius: 20,
      padding: 24,
      borderWidth: 1,
      borderColor: c.divider,
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    title: { fontSize: 22, fontWeight: '700', color: c.text },
    subtitle: {
      fontSize: 15,
      color: c.secondary,
      marginTop: 4,
      marginBottom: 20,
    },
    error: {
      color: c.danger,
      backgroundColor: c.surface,
      borderRadius: 10,
      padding: 12,
      marginBottom: 16,
    },
    label: {
      fontSize: 14,
      fontWeight: '600',
      color: c.text,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderColor: c.secondary,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: c.text,
      marginBottom: 16,
    },
    button: {
      backgroundColor: c.strongAccent,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 4,
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { fontSize: 16, fontWeight: '700', color: c.onAccent },
  });
