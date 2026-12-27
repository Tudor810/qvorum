// View: UC5 – one meter: send this month's reading and see the history.
import { strings } from '@qvorum/shared';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/ui';
import { useMeter } from '../hooks/useMeter';
import { ReadingForm } from './ReadingForm';
import { ReadingHistory } from './ReadingHistory';

const t = strings.meters;

export function MeterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { meter, readings, readingSaved, loading, error, refreshing, refresh, retry } = useMeter(Number(id));

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {meter ? (
        <>
          <View>
            <AppText variant="title" accessibilityRole="header">
              {t.types[meter.type]}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {t.serial}: {meter.serialNumber}
            </AppText>
          </View>
          <ReadingForm meterId={meter.id} onSaved={readingSaved} />
          <ReadingHistory readings={readings} />
        </>
      ) : null}
    </Screen>
  );
}
