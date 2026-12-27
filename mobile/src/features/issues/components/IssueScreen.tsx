// View: UC10 – one issue report: its status, the assigned company and every status change.
import { formatDate, strings, type IssueReport } from '@qvorum/shared';
import { useLocalSearchParams } from 'expo-router';
import { Image, View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Card, SuccessMessage } from '@/components/ui';
import { photoSrc } from '@/lib/photo';
import { makeStyles } from '@/lib/theme';
import { useIssue } from '../hooks/useIssue';
import { StatusLine } from './StatusLine';

const t = strings.issues;

export function IssueScreen() {
  // sent: set by the report form, so the page can confirm the report was sent.
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const { issue, loading, error, refreshing, refresh, retry } = useIssue(Number(id));

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {issue && sent ? <SuccessMessage>{t.sent}</SuccessMessage> : null}
      {issue ? <IssueDetails issue={issue} /> : null}
    </Screen>
  );
}

function IssueDetails({ issue }: { issue: IssueReport }) {
  const styles = useStyles();
  const company = issue.serviceCompany;
  return (
    <>
      <Card>
        <StatusLine
          status={issue.status}
          text={`${t.reportedOn} ${formatDate(issue.createdAt)} · ${t.apartment} ${issue.apartmentNumber}`}
        />
        <AppText variant="title" accessibilityRole="header">
          {t.categories[issue.category]}
        </AppText>
        <AppText selectable>{issue.description}</AppText>
        {issue.photoUrl ? (
          <Image
            source={{ uri: photoSrc(issue.photoUrl) }}
            style={styles.photo}
            resizeMode="contain"
            accessibilityLabel={t.photoAlt}
          />
        ) : null}
        {company ? (
          <AppText selectable>
            {t.company}: <AppText variant="bodyStrong">{company.name}</AppText> · {company.phone}
          </AppText>
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t.history}
        </AppText>
        {issue.history.map((change) => (
          <View key={`${change.status}-${change.changedAt}`} style={styles.change}>
            <StatusLine status={change.status} text={formatDate(change.changedAt)} />
            {change.comment ? <AppText>{change.comment}</AppText> : null}
          </View>
        ))}
      </Card>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  photo: { width: '100%', height: 280, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceMuted },
  change: { gap: t.spacing.xs },
}));
