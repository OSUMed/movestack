import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { useQuietStyles } from '@/hooks/useQuiet';
import { apiClient } from '@/lib/apiClient';
import { useApiConfigStore } from '@/stores/apiConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';
type StarterLibraryStatus = { starterLibrarySeeded: boolean };

export function StarterLibrarySettings() {
  const styles = useQuietStyles(makeStyles);
  const userId = useAuthStore((state) => state.session?.user.id);
  const baseUrl = useApiConfigStore((state) => state.baseUrl);
  const client = useQueryClient();
  const queryKey = ['onboarding', 'status', userId, baseUrl] as const;
  const status = useQuery({
    queryKey,
    enabled: !!userId,
    queryFn: ({ signal }) =>
      apiClient.get<StarterLibraryStatus>('/onboarding/status', { signal }),
  });
  const add = useMutation({
    mutationFn: () =>
      apiClient.post<StarterLibraryStatus>('/onboarding/starter-library'),
    onSuccess: async (result) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, result);
      await Promise.all(
        ['exercises', 'collections', 'practice', 'analytics'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });

  if (!userId) return null;
  const imported = status.data?.starterLibrarySeeded;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Starter Library</Text>
      <Text style={styles.body}>
        {imported
          ? 'This pack has already been added to your account.'
          : 'Add 20 sample exercises in two collections from the MoveStack starter pack.'}
      </Text>
      {!imported && (
        <QuietButton
          label={
            add.isPending
              ? 'Adding…'
              : status.isPending
                ? 'Checking…'
                : status.isError
                  ? 'Retry'
                  : 'Add Starter Library'
          }
          variant="secondary"
          disabled={add.isPending || status.isPending}
          onPress={() =>
            status.isError ? void status.refetch() : add.mutate()
          }
        />
      )}
      {!imported && (status.isError || add.isError) && (
        <Text accessibilityRole="alert" style={styles.error}>
          {status.isError
            ? 'Could not check your Starter Library.'
            : 'Could not add the Starter Library. Please try again.'}
        </Text>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: q.elevated,
      borderRadius: radius.field,
      padding: space[4],
      gap: space[2],
    },
    title: { ...type('title'), color: q.text },
    body: { ...type('body'), color: q.secondary },
    error: { ...type('meta'), color: q.danger },
  });
