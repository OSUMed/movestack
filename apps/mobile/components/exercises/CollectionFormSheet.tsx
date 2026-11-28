import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { Field } from '@/components/quiet/Field';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

/** New collection, or rename one: a name and an optional description. */
export function CollectionFormSheet({
  visible,
  initial,
  saving,
  onSave,
  onClose,
}: {
  visible: boolean;
  initial?: { name: string; description: string | null };
  saving: boolean;
  onSave: (input: { name: string; description: string | null }) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible && (
        <Form
          initial={initial}
          saving={saving}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function Form({
  initial,
  saving,
  onSave,
  onClose,
}: Omit<Parameters<typeof CollectionFormSheet>[0], 'visible'>) {
  const styles = useQuietStyles(makeStyles);
  const { gutter } = useQuiet();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  return (
    <View style={[styles.sheet, { paddingHorizontal: gutter }]}>
      <View style={styles.head}>
        <QuietButton label="Cancel" variant="text" onPress={onClose} />
        <Text style={styles.title}>
          {initial ? 'Edit collection' : 'New collection'}
        </Text>
        <QuietButton
          label={saving ? 'Saving...' : 'Save'}
          variant="text"
          disabled={!name.trim() || saving}
          onPress={() =>
            onSave({
              name: name.trim(),
              description: description.trim() || null,
            })
          }
        />
      </View>
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        autoFocus
        maxLength={120}
      />
      <Field
        label="Description"
        value={description}
        onChangeText={setDescription}
        multiline
        placeholder="What this collection is for"
      />
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: {
      flex: 1,
      backgroundColor: q.elevated,
      paddingTop: space[3],
      gap: space[5],
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: { ...type('title'), color: q.text },
  });
