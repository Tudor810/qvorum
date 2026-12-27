import { strings } from '@qvorum/shared';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/ui';
import { LoginForm } from '@/features/auth';

export default function Login() {
  return (
    <Screen centered>
      <AppText variant="display" color="primary">
        {strings.app.name}
      </AppText>
      <LoginForm />
    </Screen>
  );
}
