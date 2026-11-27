import { StyleSheet, Text, View } from 'react-native';
import { coastalNight } from '@/theme/coastalNight';

interface ScreenPlaceholderProps {
  title: string;
  description: string;
}

/** Shared "coming soon" layout for tabs not yet ported from the web app
 * (Milestone 2) - a soft layered-surface card on the Coastal Night mist
 * background. */
export function ScreenPlaceholder({
  title,
  description,
}: ScreenPlaceholderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: coastalNight.colors.base,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    shadowColor: coastalNight.colors.structure,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: coastalNight.colors.structure,
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: '#4b5a5c',
  },
});
