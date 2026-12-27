// View: UC10 – the "Report an issue" form: category, description and an optional photo.
import { ISSUE_CATEGORIES, strings } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { Keyboard } from 'react-native';
import { PhotoField } from '@/components/PhotoField';
import { RadioGroup } from '@/components/RadioGroup';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, ErrorMessage, Field } from '@/components/ui';
import { useReportIssue } from '../hooks/useReportIssue';

const t = strings.issues;
const CATEGORIES = ISSUE_CATEGORIES.map((value) => ({ value, text: t.categories[value] }));

export function ReportIssueScreen() {
  const { values, fieldErrors, error, loading, change, changePhoto, submit } = useReportIssue();
  const router = useRouter();

  async function send() {
    Keyboard.dismiss(); // so the errors are visible
    const issue = await submit();
    // replace: going back from the report leads to the list, not to the form that was already sent.
    if (issue) router.replace({ pathname: '/issues/[id]', params: { id: issue.id, sent: '1' } });
  }

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <AppText color="textMuted">{t.newIntro}</AppText>
      <Card>
        <RadioGroup
          label={t.category}
          options={CATEGORIES}
          value={values.category || null}
          onChange={(category) => change('category', category)}
          error={fieldErrors.category}
        />
        <Field
          label={t.description}
          hint={t.descriptionHint}
          error={fieldErrors.description}
          value={values.description}
          onChangeText={(text) => change('description', text)}
          multiline
        />
        <PhotoField
          label={t.photo}
          hint={t.photoHint}
          error={fieldErrors.photo}
          value={values.photo}
          onChange={changePhoto}
          onRemove={() => changePhoto(null)}
        />
        <ErrorMessage>{error}</ErrorMessage>
        <Button title={t.submit} loading={loading} onPress={() => void send()} />
      </Card>
    </Screen>
  );
}
