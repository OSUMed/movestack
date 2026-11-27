import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

export default function NotFoundScreen() {
  const styles = useThemedStyles(makeStyles);

  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View style={styles.container}>
        <Text style={styles.title}>This screen doesn&apos;t exist.</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go to home screen!</Text>
        </Link>
      </View>
    </>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    title: { fontSize: 20, fontWeight: 'bold', color: c.foreground },
    link: { marginTop: 15, paddingVertical: 15 },
    linkText: {
      fontSize: 14,
      color: c.foreground,
      textDecorationLine: 'underline',
    },
  });
