// View: "Personal details" — name and phone; the email is shown here and changed in the other form.
import { strings, type User } from '@qvorum/shared';
import { Keyboard, View } from 'react-native';
import { AppText, Button, Card, ErrorMessage, Field, SuccessMessage } from '@/components/ui';
import { useDetailsForm } from '../hooks/useDetailsForm';

const t = strings.profile;

export function DetailsForm({ profile, onSaved }: { profile: User; onSaved: (user: User) => void }) {
  const { values, fieldErrors, error, saved, loading, change, submit } = useDetailsForm(profile, onSaved);

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t.detailsTitle}
      </AppText>
      <Field
        label={t.firstName}
        error={fieldErrors.firstName}
        value={values.firstName}
        onChangeText={(v) => change('firstName', v)}
        autoComplete="given-name"
      />
      <Field
        label={t.lastName}
        error={fieldErrors.lastName}
        value={values.lastName}
        onChangeText={(v) => change('lastName', v)}
        autoComplete="family-name"
      />
      <Field
        label={t.phone}
        hint={t.phoneHint}
        error={fieldErrors.phone}
        value={values.phone}
        onChangeText={(v) => change('phone', v)}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <View>
        <AppText variant="label">{t.email}</AppText>
        <AppText>{profile.email}</AppText>
      </View>
      <ErrorMessage>{error}</ErrorMessage>
      {saved ? <SuccessMessage>{t.detailsSaved}</SuccessMessage> : null}
      <Button
        title={t.saveDetails}
        loading={loading}
        onPress={() => {
          Keyboard.dismiss(); // so the message above the button is visible
          void submit();
        }}
      />
    </Card>
  );
}
