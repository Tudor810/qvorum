// View: "Declare a change" — the new number and the month it applies from.
import { strings, type OccupancyDeclaration } from '@qvorum/shared';
import { Keyboard } from 'react-native';
import { MonthField } from '@/components/MonthField';
import { AppText, Button, Card, ErrorMessage, Field, SuccessMessage } from '@/components/ui';
import { useDeclarationForm } from '../hooks/useDeclarationForm';

const t = strings.occupants;

interface DeclarationFormProps {
  apartmentId: number;
  current: OccupancyDeclaration | null;
  onSaved: (declaration: OccupancyDeclaration) => void;
}

export function DeclarationForm({ apartmentId, current, onSaved }: DeclarationFormProps) {
  const form = useDeclarationForm(apartmentId, current, onSaved);

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t.formTitle}
      </AppText>
      <Field
        label={t.count}
        error={form.fieldErrors.occupants}
        value={form.values.occupants}
        onChangeText={(v) => form.change('occupants', v)}
        keyboardType="number-pad"
        autoComplete="off"
      />
      <MonthField
        label={t.validFrom}
        hint={t.validFromHint}
        error={form.fieldErrors.month}
        value={form.values.month}
        onChange={(v) => form.change('month', v)}
      />
      <ErrorMessage>{form.error}</ErrorMessage>
      {form.saved ? <SuccessMessage>{t.saved}</SuccessMessage> : null}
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
