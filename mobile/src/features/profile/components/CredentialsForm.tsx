// View: "Email and password" — needs the current password, then a new email, a new password, or both.
import { strings, type User } from '@qvorum/shared';
import { Keyboard } from 'react-native';
import { PasswordField } from '@/components/PasswordField';
import { AppText, Button, Card, ErrorMessage, Field, SuccessMessage } from '@/components/ui';
import { useCredentialsForm } from '../hooks/useCredentialsForm';

const t = strings.profile;

export function CredentialsForm({ profile, onSaved }: { profile: User; onSaved: (user: User) => void }) {
  const { values, fieldErrors, error, saved, loading, change, submit } = useCredentialsForm(profile, onSaved);

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t.credentialsTitle}
      </AppText>
      <AppText color="textMuted">{t.credentialsIntro}</AppText>
      <PasswordField
        label={t.currentPassword}
        error={fieldErrors.currentPassword}
        value={values.currentPassword}
        onChangeText={(v) => change('currentPassword', v)}
        autoComplete="current-password"
      />
      <Field
        label={t.newEmail}
        error={fieldErrors.newEmail}
        value={values.newEmail}
        onChangeText={(v) => change('newEmail', v)}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <PasswordField
        label={t.newPassword}
        hint={strings.changePassword.rules}
        error={fieldErrors.newPassword}
        value={values.newPassword}
        onChangeText={(v) => change('newPassword', v)}
        autoComplete="new-password"
      />
      {values.newPassword ? (
        <PasswordField
          label={t.confirmPassword}
          error={fieldErrors.confirmPassword}
          value={values.confirmPassword}
          onChangeText={(v) => change('confirmPassword', v)}
          autoComplete="new-password"
        />
      ) : null}
      <ErrorMessage>{error}</ErrorMessage>
      {saved ? <SuccessMessage>{t.credentialsSaved}</SuccessMessage> : null}
      <Button
        title={t.saveCredentials}
        loading={loading}
        onPress={() => {
          Keyboard.dismiss(); // so the message above the button is visible
          void submit();
        }}
      />
    </Card>
  );
}
