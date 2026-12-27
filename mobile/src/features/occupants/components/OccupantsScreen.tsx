// View: UC6 – the current number of occupants and the form to declare a change.
import { formatDate, formatMonth, strings, type OccupancyDeclaration } from '@qvorum/shared';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Card } from '@/components/ui';
import { useOccupancy } from '../hooks/useOccupancy';
import { DeclarationForm } from './DeclarationForm';

const t = strings.occupants;

export function OccupantsScreen() {
  const { apartmentId, occupancy, declared, loading, error, refreshing, refresh, retry } = useOccupancy();

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <AppText color="textMuted">{apartmentId === null ? t.noApartment : t.intro}</AppText>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {apartmentId !== null && occupancy ? (
        <>
          <CurrentDeclaration declaration={occupancy.declaration} />
          <DeclarationForm apartmentId={apartmentId} current={occupancy.declaration} onSaved={declared} />
        </>
      ) : null}
    </Screen>
  );
}

function CurrentDeclaration({ declaration }: { declaration: OccupancyDeclaration | null }) {
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t.current}
      </AppText>
      {declaration ? (
        <>
          <AppText>
            <AppText variant="bodyStrong">{t.people(declaration.occupants)}</AppText> {t.since}{' '}
            {formatMonth(declaration.validFrom)}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {t.declaredOn} {formatDate(declaration.declaredAt)}
          </AppText>
        </>
      ) : (
        <AppText color="textMuted">{t.none}</AppText>
      )}
    </Card>
  );
}
