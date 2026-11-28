import { useState } from 'react';
import { Text, View } from 'react-native';
import { HistoryActivity } from './HistoryActivity';
import { PracticeDayStrip } from './PracticeDayStrip';
import { WeekHeader } from './WeekHeader';
import { usePracticeHistory } from '@/hooks/usePracticeHistory';
import { useQuiet } from '@/hooks/useQuiet';
import { localToday, mondayOf } from '@/lib/practiceHistory';
import { QuietButton } from '@/components/quiet/Button';
import { type } from '@/theme/quietJoy';

export function ExerciseHistory({ id, name }: { id: string; name: string }) {
  const [week, setWeek] = useState(() => mondayOf(localToday()));
  const history = usePracticeHistory(week);
  const { q } = useQuiet();
  return (
    <View>
      <Text style={[type('section'), { color: q.text }]}>Practice history</Text>
      <WeekHeader week={week} onChange={setWeek} saving={history.saving} />
      <PracticeDayStrip
        exerciseId={id}
        name={name}
        week={week}
        history={history}
      />
      <View style={{ minHeight: 44, alignItems: 'flex-end' }}>
        {(history.query.isFetching || history.saving) && (
          <HistoryActivity saving={history.saving} />
        )}
      </View>
      {history.query.isError && (
        <QuietButton
          label="Retry history"
          variant="text"
          onPress={() => void history.query.refetch()}
        />
      )}
    </View>
  );
}
