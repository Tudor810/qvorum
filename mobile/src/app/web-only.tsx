import { Screen } from '@/components/Screen';
import { WebOnlyNotice } from '@/features/auth';

export default function WebOnly() {
  return (
    <Screen centered>
      <WebOnlyNotice />
    </Screen>
  );
}
