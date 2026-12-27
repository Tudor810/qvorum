// View: the first-login page where the temporary password is replaced (contract: PUT /me/password).
import { strings } from '@qvorum/shared';
import { useState } from 'react';
import { PasswordField } from '@/components/PasswordField';
import { AppText, Button, Card, ErrorMessage } from '@/components/ui';
import { useAuth } from '../hooks/useAuth';
import { useChangePassword } from '../hooks/useChangePassword';
import type { ChangePasswordInput } from '../types';

export function ChangePasswordForm() {
  const { loading, error, fieldErrors, submit } = useChangePassword();
  const { logout } = useAuth();
  const [values, setValues] = useState<ChangePasswordInput>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const update = (name: keyof ChangePasswordInput) => (text: string) => setValues((v) => ({ ...v, [name]: text }));

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {strings.changePassword.title}
      </AppText>
      <AppText color="textMuted">{strings.changePassword.intro}</AppText>
      <PasswordField
        label={strings.changePassword.currentPassword}
        error={fieldErrors.currentPassword}
        value={values.currentPassword}
        onChangeText={update('currentPassword')}
        autoComplete="current-password"
      />
      <PasswordField
        label={strings.changePassword.newPassword}
        hint={strings.changePassword.rules}
        error={fieldErrors.newPassword}
        value={values.newPassword}
        onChangeText={update('newPassword')}
        autoComplete="new-password"
      />
      <PasswordField
        label={strings.changePassword.confirmPassword}
        error={fieldErrors.confirmPassword}
        value={values.confirmPassword}
        onChangeText={update('confirmPassword')}
        autoComplete="new-password"
      />
      <ErrorMessage>{error}</ErrorMessage>
      <Button title={strings.changePassword.submit} loading={loading} onPress={() => void submit(values)} />
      <Button title={strings.auth.logOut} variant="ghost" onPress={logout} />
    </Card>
  );
}
