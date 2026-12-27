import { strings } from '@qvorum/shared';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { useNotifications } from '@/features/notifications';
import { useHeaderOptions } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

const { tabs } = strings.mobile;
const { residentNav } = strings;

// name = the file in this folder; title = the page header; label = the short text in the tab bar.
const TABS: { name: string; title: string; label: string; icon: IconName }[] = [
  { name: 'index', title: residentNav.home, label: tabs.home, icon: 'home' },
  { name: 'bills', title: residentNav.bills, label: tabs.bills, icon: 'bills' },
  { name: 'notices', title: residentNav.noticeBoard, label: tabs.notices, icon: 'notices' },
  { name: 'votes', title: residentNav.votes, label: tabs.votes, icon: 'votes' },
  { name: 'more', title: tabs.more, label: tabs.more, icon: 'more' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const header = useHeaderOptions();
  const { unreadCount } = useNotifications();
  return (
    <Tabs
      screenOptions={{
        ...header,
        headerStyle: { ...header.headerStyle, borderBottomColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        // The default height cuts the labels; the phone's own bar at the bottom comes on top of ours.
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingTop: 4,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      }}>
      {TABS.map(({ name, title, label, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarLabel: label,
            tabBarIcon: ({ color }) => <Icon name={icon} color={color} />,
            // The notifications are on the More tab.
            tabBarBadge: name === 'more' && unreadCount > 0 ? unreadCount : undefined,
            tabBarBadgeStyle: { backgroundColor: colors.danger, color: colors.surface },
          }}
        />
      ))}
    </Tabs>
  );
}
