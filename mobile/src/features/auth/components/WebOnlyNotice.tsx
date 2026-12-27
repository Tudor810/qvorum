// View: shown to an administrator (or a president without an apartment), who works in the web app.
import { strings } from '@qvorum/shared';
import { AppText, Button, Card } from '@/components/ui';
import { useAuth } from '../hooks/useAuth';

export function WebOnlyNotice() {
  const { logout } = useAuth();
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {strings.mobile.webOnlyTitle}
      </AppText>
      <AppText color="textMuted">{strings.mobile.webOnlyText}</AppText>
      <Button title={strings.auth.logOut} onPress={logout} />
    </Card>
  );
}
