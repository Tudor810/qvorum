// View: UC4 – the user's notifications, newest first; opening one marks it as read.
import { formatDateTime, strings, type AppNotification } from '@qvorum/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Badge, Button, Card } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useNotifications } from '../hooks/useNotifications';
import { useOpenNotification } from '../hooks/useOpenNotification';
import { targetOf } from '../utils/target';

const t = strings.notifications;

export function NotificationsScreen() {
  const { notifications, unreadCount, loading, error, reload, markRead, markAllRead } = useNotifications();
  const open = useOpenNotification();
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      {unreadCount > 0 ? <Button title={t.markAllRead} variant="secondary" onPress={() => void markAllRead()} /> : null}
      <LoadStatus loading={loading} error={error} onRetry={() => void reload()} />
      {!loading && !error && notifications.length === 0 ? <AppText color="textMuted">{t.empty}</AppText> : null}
      {notifications.map((n) => (
        <NotificationItem key={n.id} notification={n} onOpen={() => open(n)} onRead={() => void markRead(n.id)} />
      ))}
    </Screen>
  );
}

interface NotificationItemProps {
  notification: AppNotification;
  onOpen: () => void;
  onRead: () => void;
}

function NotificationItem({ notification: n, onOpen, onRead }: NotificationItemProps) {
  const styles = useStyles();
  const hasPage = targetOf(n) !== null;
  const card = (
    <Card style={!n.read && styles.unread}>
      <View style={styles.row}>
        {n.read ? null : <Badge tone="brand">{t.unread}</Badge>}
        <AppText variant="caption" color="textMuted">
          {formatDateTime(n.createdAt)}
        </AppText>
      </View>
      <AppText variant="heading">{n.title}</AppText>
      <AppText>{n.message}</AppText>
      {!hasPage && !n.read ? <Button title={t.markRead} variant="secondary" onPress={onRead} /> : null}
    </Card>
  );
  if (!hasPage) return card;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${n.read ? '' : `${t.unread}: `}${n.title}. ${n.message}`}
      onPress={onOpen}
      style={({ pressed }) => pressed && styles.pressed}>
      {card}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
  unread: { borderColor: t.colors.primary },
  pressed: { opacity: 0.7 },
}));
