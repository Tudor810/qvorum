// Placeholder for the pages that are not built yet. Delete it when the last one is.
import { strings } from '@qvorum/shared';
import { AppText, Card } from './ui';
import { Screen } from './Screen';

export function NotReady() {
  return (
    <Screen edges={['left', 'right']}>
      <Card>
        <AppText color="textMuted">{strings.mobile.notReady}</AppText>
      </Card>
    </Screen>
  );
}
