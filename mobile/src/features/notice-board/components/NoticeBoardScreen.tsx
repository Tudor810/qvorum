// View: UC3 – the notice board. Newest first; unread announcements are marked "New".
import { excerpt, formatDate, strings, type Announcement } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Badge, Card, StatusBadge } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useAnnouncements } from '../hooks/useAnnouncements';
import { TypeFilter } from './TypeFilter';

const t = strings.noticeBoard;

export function NoticeBoardScreen() {
  const { announcements, type, changeType, loading, error, refreshing, refresh, retry } = useAnnouncements();
  const router = useRouter();

  return (
    <Screen edges={['left', 'right']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <TypeFilter value={type} onChange={changeType} />
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {announcements?.length === 0 ? <AppText color="textMuted">{t.empty}</AppText> : null}
      {announcements?.map((a) => (
        <AnnouncementCard
          key={a.id}
          announcement={a}
          onPress={() => router.push({ pathname: '/notices/[id]', params: { id: a.id } })}
        />
      ))}
    </Screen>
  );
}

function AnnouncementCard({ announcement: a, onPress }: { announcement: Announcement; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={a.read ? a.title : `${t.unread}: ${a.title}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}>
      <Card>
        <View style={styles.row}>
          <StatusBadge status={a.type} label={t.typeBadge[a.type]} />
          {a.read ? null : <Badge tone="danger">{t.unread}</Badge>}
          <AppText variant="caption" color="textMuted">
            {formatDate(a.publishedAt)}
          </AppText>
        </View>
        <AppText variant="heading">{a.title}</AppText>
        <AppText color="textMuted">{excerpt(a.content)}</AppText>
        {a.eventDate ? (
          <AppText>
            {t.eventDate}: <AppText variant="bodyStrong">{formatDate(a.eventDate)}</AppText>
          </AppText>
        ) : null}
      </Card>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
  pressed: { opacity: 0.7 },
}));
