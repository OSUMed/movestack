import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import {
  useFoundationsStatus,
  useInstallFoundations,
} from '@/hooks/useFoundations';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  installSummary,
  type FoundationResolutions,
  type FoundationsInstallReport,
} from '@/lib/foundations';
import { useAuthStore } from '@/stores/authStore';
import {
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/**
 * Foundations v1.0, installed only when asked - the Starter Library card's
 * pattern with one extra step: a dry run first, so the user sees what will be
 * added and decides any near-matches before anything is written.
 */
export function FoundationsSettings() {
  const styles = useQuietStyles(makeStyles);
  const userId = useAuthStore((state) => state.session?.user.id);
  const status = useFoundationsStatus();
  const install = useInstallFoundations();
  const [preview, setPreview] = useState<FoundationsInstallReport | null>(null);
  // Unanswered near-matches stay separate: never a silent merge.
  const [resolutions, setResolutions] = useState<FoundationResolutions>({});

  if (!userId) return null;
  const installed = status.data?.installed;
  const flagged = preview?.exercises.filter((e) => e.flagged?.length) ?? [];

  function review() {
    install.mutate(
      { dryRun: true },
      {
        onSuccess: (report) => {
          setResolutions({});
          setPreview(report);
        },
      },
    );
  }

  function confirm() {
    install.mutate(
      { dryRun: false, resolutions },
      { onSuccess: () => setPreview(null) },
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Foundations</Text>
      <Text style={styles.body}>
        {installed
          ? `Version ${status.data?.installedVersion} is in your library - ${status.data?.collectionCount} foundation collections. Edit them like any other.`
          : preview
            ? installSummary(preview)
            : 'Add 14 foundation collections with a short workout for each - feet, hips, trunk, shoulders and more. Uses your existing exercises where they match.'}
      </Text>

      {!installed && preview && flagged.length > 0 && (
        <View style={styles.flags}>
          <Text style={styles.meta}>
            {flagged.length === 1
              ? 'One looks similar to an exercise you have:'
              : `${flagged.length} look similar to exercises you have:`}
          </Text>
          {flagged.map((item) => (
            <View key={item.key} style={styles.flag}>
              <Text style={styles.flagName}>{item.name}</Text>
              <View style={styles.choices}>
                <Choice
                  label="Keep separate"
                  selected={!resolutions[item.key]}
                  onPress={() =>
                    setResolutions(({ [item.key]: _, ...rest }) => rest)
                  }
                />
                {item.flagged!.map((candidate) => (
                  <Choice
                    key={candidate.id}
                    label={`Use ${candidate.name}`}
                    selected={resolutions[item.key] === candidate.id}
                    onPress={() =>
                      setResolutions((old) => ({
                        ...old,
                        [item.key]: candidate.id,
                      }))
                    }
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      )}

      {!installed && (
        <View style={styles.actions}>
          <QuietButton
            label={
              install.isPending
                ? preview
                  ? 'Installing…'
                  : 'Checking your library…'
                : status.isPending
                  ? 'Checking…'
                  : status.isError
                    ? 'Retry'
                    : preview
                      ? 'Install Foundations'
                      : 'Review Foundations'
            }
            variant={preview ? 'primary' : 'secondary'}
            disabled={install.isPending || status.isPending}
            onPress={() =>
              status.isError
                ? void status.refetch()
                : preview
                  ? confirm()
                  : review()
            }
          />
          {preview && !install.isPending && (
            <QuietButton
              label="Not now"
              variant="text"
              onPress={() => setPreview(null)}
            />
          )}
        </View>
      )}
      {!installed && (status.isError || install.isError) && (
        <Text accessibilityRole="alert" style={styles.error}>
          {status.isError
            ? 'Could not check Foundations.'
            : 'Could not reach your library. Please try again.'}
        </Text>
      )}
    </View>
  );
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[
        styles.choice,
        selected && {
          backgroundColor: q.accentSoft,
          borderColor: q.accentSoft,
        },
      ]}
    >
      <Text
        style={[styles.choiceText, selected && { color: q.text }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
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
    meta: { ...type('meta'), color: q.secondary },
    flags: { gap: space[3], paddingTop: space[1] },
    flag: { gap: space[2] },
    flagName: { ...type('label'), color: q.text },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    choice: {
      minHeight: 36,
      justifyContent: 'center',
      paddingHorizontal: space[3],
      borderRadius: radius.pill,
      borderWidth: stroke.divider,
      borderColor: q.divider,
    },
    choiceText: { ...type('label'), color: q.secondary },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    error: { ...type('meta'), color: q.danger },
  });
