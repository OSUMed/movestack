import { StyleSheet, Text, View } from 'react-native';
import { useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

interface ScreenPlaceholderProps {
  title: string;
  description: string;
}

/** Shared "coming soon" card for tabs not yet ported from the web app. */
export function ScreenPlaceholder({
  title,
  description,
}: ScreenPlaceholderProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    card: {
      backgroundColor: c.card,
      borderRadius: 20,
      padding: 24,
      width: '100%',
      maxWidth: 360,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    title: {
      fontSize: 20,
      fontWeight: '700',
      color: c.foreground,
      marginBottom: 8,
    },
    description: { fontSize: 15, lineHeight: 22, color: c.mutedForeground },
  });
