import { Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  useReducedMotion,
} from 'react-native-reanimated';
import { QuietButton } from '@/components/quiet/Button';
import { Motif } from '@/components/quiet/Motif';
import { useTheme } from '@/hooks/useTheme';
import { signUpOutcome, signUpProblem } from '@/lib/authForm';
import { supabase } from '@/lib/supabaseClient';
import { quietPalette, radius, space, stroke, type } from '@/theme/quietJoy';
import type { QuietPalette } from '@/theme/quietJoy';

/**
 * Email/password sign-in and sign-up - native counterpart to
 * apps/web/src/app/login and /signup (same Supabase calls, same 6-character
 * minimum; the confirmation email is Supabase's own).
 * Always shown in Warm Forest, regardless of the signed-in-in device's own
 * theme choice (which is untouched here and simply takes over again once
 * signed in): the first thing anyone sees should feel like MoveStack, not
 * like whatever was last selected. On success, onAuthStateChange in
 * app/_layout.tsx flips the route guard.
 */
export default function LoginScreen() {
  // Bypasses the device's stored theme on purpose - see the note above.
  const { colors } = useTheme();
  const { palette: q } = useMemo(
    () => quietPalette('warm-forest', false, colors, 'expressive'),
    [colors],
  );
  return (
    <>
      <Stack.Screen options={{ statusBarStyle: 'dark', headerShown: false }} />
      <LoginForm q={q} />
    </>
  );
}

function LoginForm({ q }: { q: QuietPalette }) {
  const styles = makeStyles(q);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [confirmSentTo, setConfirmSentTo] = useState<string | null>(null);
  const signingUp = mode === 'signup';

  function switchMode() {
    setMode(signingUp ? 'signin' : 'signup');
    setError(null);
    setConfirmSentTo(null);
  }

  async function handleSubmit() {
    setError(null);
    if (signingUp) {
      const problem = signUpProblem(email, password);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setSubmitting(true);
    if (signingUp) {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      setSubmitting(false);
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      const outcome = signUpOutcome(data);
      if (outcome === 'confirm-email') setConfirmSentTo(email.trim());
      if (outcome === 'already-registered')
        setError('That email already has an account. Log in instead.');
      // 'signed-in': onAuthStateChange in app/_layout.tsx takes over.
      return;
    }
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
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Animated.View
        entering={
          reduced ? undefined : FadeInDown.duration(420).springify().damping(18)
        }
        style={[styles.content, { paddingBottom: insets.bottom + space[6] }]}
      >
        <View style={styles.brand}>
          <Motif kind="sun" color={q.motif} size={56} />
          <Text style={styles.wordmark}>MoveStack</Text>
        </View>

        <View style={styles.copy}>
          <Text style={styles.subtitle}>
            {confirmSentTo
              ? 'Check your email.'
              : signingUp
                ? 'Create your account.'
                : 'Welcome back.'}
          </Text>
        </View>

        {confirmSentTo ? (
          <View style={styles.form}>
            <Text style={styles.confirm} accessibilityRole="alert">
              We sent a confirmation link to {confirmSentTo}. Open it, then come
              back here and log in.
            </Text>
            <QuietButton label="Back to log in" onPress={switchMode} />
          </View>
        ) : (
          <View style={styles.form}>
            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={q.muted}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                accessibilityLabel="Email"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete={signingUp ? 'new-password' : 'password'}
                  textContentType={signingUp ? 'newPassword' : 'password'}
                  accessibilityLabel="Password"
                  onSubmitEditing={() => canSubmit && void handleSubmit()}
                />
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? 'Hide password' : 'Show password'
                  }
                  style={styles.toggle}
                >
                  <SymbolView
                    name={{
                      ios: showPassword ? 'eye.slash' : 'eye',
                      android: showPassword ? 'visibility_off' : 'visibility',
                      web: showPassword ? 'visibility_off' : 'visibility',
                    }}
                    size={18}
                    tintColor={q.secondary}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.submitRow}>
              {submitting ? (
                <View style={styles.submitting}>
                  <ActivityIndicator color={q.onAccent} />
                </View>
              ) : (
                <QuietButton
                  label={signingUp ? 'Sign up' : 'Log in'}
                  onPress={() => void handleSubmit()}
                  disabled={!canSubmit}
                />
              )}
            </View>
            <QuietButton
              label={
                signingUp
                  ? 'Already have an account? Log in'
                  : 'New to MoveStack? Sign up'
              }
              variant="text"
              onPress={switchMode}
            />
          </View>
        )}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    content: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: space[7],
      gap: space[8],
    },
    brand: { alignItems: 'center', gap: space[3] },
    wordmark: { ...type('page'), color: q.text },
    copy: { gap: space[2] },
    headline: { ...type('section'), color: q.text, textAlign: 'center' },
    subtitle: {
      ...type('body'),
      color: q.secondary,
      textAlign: 'center',
    },
    form: { gap: space[4] },
    field: { gap: space[2] },
    label: { ...type('label'), color: q.text },
    input: {
      minHeight: 48,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      borderWidth: stroke.divider,
      borderColor: q.divider,
      ...type('body'),
      color: q.text,
    },
    passwordRow: { position: 'relative', justifyContent: 'center' },
    passwordInput: { paddingRight: space[8] + space[2] },
    toggle: {
      position: 'absolute',
      right: 4,
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    error: {
      ...type('meta'),
      color: q.danger,
    },
    confirm: { ...type('body'), color: q.text, textAlign: 'center' },
    submitRow: { marginTop: space[2] },
    submitting: {
      minHeight: 48,
      borderRadius: radius.field,
      backgroundColor: q.strongAccent,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
