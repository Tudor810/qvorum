// The app's icons, by meaning. SF Symbols on iOS, Material Symbols on Android and in the browser.
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { useTheme } from '@/lib/theme';

const ICONS = {
  home: { ios: 'house', android: 'home', web: 'home' },
  bills: { ios: 'doc.text', android: 'receipt_long', web: 'receipt_long' },
  notices: { ios: 'megaphone', android: 'campaign', web: 'campaign' },
  votes: { ios: 'checkmark.square', android: 'how_to_vote', web: 'how_to_vote' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  meters: { ios: 'gauge', android: 'speed', web: 'speed' },
  occupants: { ios: 'person.2', android: 'group', web: 'group' },
  issues: { ios: 'wrench', android: 'build', web: 'build' },
  notifications: { ios: 'bell', android: 'notifications', web: 'notifications' },
  profile: { ios: 'person', android: 'person', web: 'person' },
  previous: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  open: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  chosen: { ios: 'largecircle.fill.circle', android: 'radio_button_checked', web: 'radio_button_checked' },
  notChosen: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  show: { ios: 'eye', android: 'visibility', web: 'visibility' },
  hide: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
} satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof ICONS;

/** Only decoration: the text or the accessibility label next to it says what it means. */
export function Icon({ name, color, size = 24 }: { name: IconName; color?: ColorValue; size?: number }) {
  const theme = useTheme();
  return (
    <SymbolView
      name={ICONS[name]}
      size={size}
      tintColor={color ?? theme.colors.textMuted}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    />
  );
}
