import { ExercisesScreen } from '@/components/exercises/ExercisesScreen';

/** The Collections shortcut: the Exercises screen pinned to Collections. */
export default function CollectionsTab() {
  return <ExercisesScreen pinned="collections" />;
}
