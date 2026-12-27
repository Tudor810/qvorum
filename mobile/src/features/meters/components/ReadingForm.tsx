// View: "Send this month's reading" — the value on the display and a photo of the meter (both required).
import { formatReading, strings, type MeterReading } from '@qvorum/shared';
import { Keyboard } from 'react-native';
import { PhotoField } from '@/components/PhotoField';
import { AppText, Button, Card, ErrorMessage, Field, SuccessMessage } from '@/components/ui';
import { useReadingForm } from '../hooks/useReadingForm';

const t = strings.meters;

export function ReadingForm({ meterId, onSaved }: { meterId: number; onSaved: (reading: MeterReading) => void }) {
  const form = useReadingForm(meterId, onSaved);

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t.formTitle}
      </AppText>
      <Field
        label={`${t.value} (${t.unit})`}
        hint={t.valueHint}
        error={form.fieldErrors.value}
        value={form.values.value}
        onChangeText={form.changeValue}
        keyboardType="decimal-pad"
        autoComplete="off"
      />
      <PhotoField
        label={t.photo}
        hint={t.photoHint}
        error={form.fieldErrors.photo}
        value={form.values.photo}
        onChange={form.changePhoto}
      />
      <ErrorMessage>{form.error}</ErrorMessage>
      {form.saved ? <SuccessMessage>{t.saved(formatReading(form.saved.consumption))}</SuccessMessage> : null}
      <Button
        title={t.submit}
        loading={form.loading}
        onPress={() => {
          Keyboard.dismiss(); // so the message above the button is visible
          void form.submit();
        }}
      />
    </Card>
  );
}
