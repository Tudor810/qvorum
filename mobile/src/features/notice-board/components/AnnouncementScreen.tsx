// View: UC3 – one announcement, with "I've read it" for residents who have not confirmed yet.
import { formatDate, strings } from '@qvorum/shared';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, ErrorMessage, StatusBadge, SuccessMessage } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useAnnouncement } from '../hooks/useAnnouncement';

const t = strings.noticeBoard;

export function AnnouncementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const page = useAnnouncement(Number(id));
  const { announcement: a } = page;
  const styles = useStyles();

  return (
    <Screen
      edges={['left', 'right', 'bottom']}
      refreshing={page.refreshing}
      onRefresh={() => void page.refresh()}>
      <LoadStatus loading={page.loading} error={page.error} onRetry={page.retry} />
      {a ? (
        <Card>
          <View style={styles.row}>
            <StatusBadge status={a.type} label={t.typeBadge[a.type]} />
            <AppText variant="caption" color="textMuted">
              {t.published} {formatDate(a.publishedAt)}
            </AppText>
          </View>
          <AppText variant="title" accessibilityRole="header">
            {a.title}
          </AppText>
          {a.eventDate ? (
            <AppText>
              {t.eventDate}: <AppText variant="bodyStrong">{formatDate(a.eventDate)}</AppText>
            </AppText>
          ) : null}
          <AppText selectable>{a.content}</AppText>
          {a.read ? null : (
            <View style={styles.confirm}>
              <Button title={t.confirmRead} loading={page.confirming} onPress={() => void page.confirmRead()} />
              <AppText variant="caption" color="textMuted">
                {t.confirmHint}
              </AppText>
            </View>
          )}
          <ErrorMessage>{page.confirmError}</ErrorMessage>
          {page.justConfirmed ? <SuccessMessage>{t.readConfirmed}</SuccessMessage> : null}
        </Card>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
  confirm: { gap: t.spacing.xs },
}));
