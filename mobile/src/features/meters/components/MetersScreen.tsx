// View: UC5 – the apartment's meters, each with its last reading; tap one to send a new reading.
import { formatMonth, formatReading, strings, type Meter } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card } from '@/components/ui';
import { useMeters } from '../hooks/useMeters';

const t = strings.meters;

export function MetersScreen() {
  const { meters, hasApartment, loading, error, refreshing, refresh, retry } = useMeters();
  const router = useRouter();

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <AppText color="textMuted">{hasApartment ? t.intro : t.noApartment}</AppText>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {hasApartment && meters?.length === 0 ? <AppText color="textMuted">{t.empty}</AppText> : null}
      {meters?.map((meter) => (
        <MeterCard
          key={meter.id}
          meter={meter}
          onOpen={() => router.push({ pathname: '/meters/[id]', params: { id: meter.id } })}
        />
      ))}
    </Screen>
  );
}

function MeterCard({ meter, onOpen }: { meter: Meter; onOpen: () => void }) {
  const last = meter.lastReading;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t.types[meter.type]}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {t.serial}: {meter.serialNumber}
      </AppText>
      {last ? (
        <AppText>
          {t.lastReading}:{' '}
          <AppText variant="bodyStrong">
            {formatReading(last.value)} {t.unit}
          </AppText>{' '}
          ({formatMonth(last.month)}, {t.consumption.toLowerCase()} {formatReading(last.consumption)} {t.unit})
        </AppText>
      ) : (
        <AppText color="textMuted">{t.noReading}</AppText>
      )}
      <Button title={t.submitFor} accessibilityLabel={`${t.submitFor}: ${t.types[meter.type]}`} onPress={onOpen} />
    </Card>
  );
}
