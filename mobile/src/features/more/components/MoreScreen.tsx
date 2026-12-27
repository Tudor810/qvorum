// View: the pages without a tab of their own, the account and the log out button.
import { strings } from '@qvorum/shared';
import { useRouter, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { AppText, Badge, Button } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useNotifications } from '@/features/notifications';
import { makeStyles } from '@/lib/theme';

const { residentNav } = strings;

// One line per page: to add a page, add a line here and a file in app/(resident)/.
const PAGES: { href: Href; label: string; icon: IconName }[] = [
  { href: '/meters', label: residentNav.meters, icon: 'meters' },
  { href: '/occupants', label: residentNav.occupants, icon: 'occupants' },
  { href: '/issues', label: residentNav.issues, icon: 'issues' },
  { href: '/notifications', label: residentNav.notifications, icon: 'notifications' },
  { href: '/profile', label: residentNav.profile, icon: 'profile' },
];

export function MoreScreen() {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const router = useRouter();
  const styles = useStyles();

  return (
    <Screen edges={['left', 'right']}>
      {user ? (
        <View>
          <AppText variant="heading">
            {user.firstName} {user.lastName}
          </AppText>
          <AppText color="textMuted">{user.email}</AppText>
        </View>
      ) : null}
      <View style={styles.list}>
        {PAGES.map(({ href, label, icon }, index) => (
          <Pressable
            key={label}
            accessibilityRole="link"
            accessibilityLabel={label}
            onPress={() => router.push(href)}
            style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}>
            <Icon name={icon} />
            <AppText style={styles.label}>{label}</AppText>
            {href === '/notifications' && unreadCount > 0 ? (
              <View>
                <Badge tone="danger">{strings.notifications.unreadCount(unreadCount)}</Badge>
              </View>
            ) : null}
            <Icon name="open" size={20} />
          </Pressable>
        ))}
      </View>
      <Button title={strings.auth.logOut} variant="secondary" onPress={logout} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  list: {
    backgroundColor: t.colors.surface,
    borderColor: t.colors.border,
    borderWidth: 1,
    borderRadius: t.radius.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: 52,
    paddingHorizontal: t.spacing.lg,
  },
  divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  label: { flex: 1 },
}));
