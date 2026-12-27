// View: UC10 – "My issues", newest first, with the button to report a new one.
import { excerpt, formatDate, strings, type IssueReport } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useMyIssues } from '../hooks/useMyIssues';
import { StatusLine } from './StatusLine';

const t = strings.issues;

export function IssuesScreen() {
  const { issues, loading, error, refreshing, refresh, retry } = useMyIssues();
  const router = useRouter();

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {issues ? <Button title={t.report} onPress={() => router.push('/issues/new')} /> : null}
      {issues?.length === 0 ? <AppText color="textMuted">{t.empty}</AppText> : null}
      {issues?.map((issue) => (
        <IssueCard
          key={issue.id}
          issue={issue}
          onOpen={() => router.push({ pathname: '/issues/[id]', params: { id: issue.id } })}
        />
      ))}
    </Screen>
  );
}

function IssueCard({ issue, onOpen }: { issue: IssueReport; onOpen: () => void }) {
  const styles = useStyles();
  const category = t.categories[issue.category];
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${category}, ${t.statuses[issue.status]}. ${excerpt(issue.description)}`}
      onPress={onOpen}
      style={({ pressed }) => pressed && styles.pressed}>
      <Card>
        <StatusLine status={issue.status} text={`${t.reportedOn} ${formatDate(issue.createdAt)}`} />
        <AppText variant="heading">{category}</AppText>
        <AppText color="textMuted">{excerpt(issue.description)}</AppText>
        {issue.serviceCompany ? (
          <AppText>
            {t.company}: <AppText variant="bodyStrong">{issue.serviceCompany.name}</AppText>
          </AppText>
        ) : null}
      </Card>
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({ pressed: { opacity: 0.7 } }));
