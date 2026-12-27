// Colors of the page headers and the tab bar, from the theme.
import { useTheme } from './theme';

export function useHeaderOptions() {
  const { colors } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.surface },
    headerTintColor: colors.primary,
    headerTitleStyle: { color: colors.text },
  };
}
