// Colors of the navigation (behind the pages, page headers, tab bar), from the theme.
import { DarkTheme, DefaultTheme } from 'expo-router';
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useTheme } from './theme';

/** For the router's ThemeProvider. Without it, its own light background flashes when the page changes. */
export function useNavigationTheme() {
  const { colors } = useTheme();
  const base = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  return useMemo(
    () => ({
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    }),
    [base, colors],
  );
}

export function useHeaderOptions() {
  const { colors } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.surface },
    headerTintColor: colors.primary,
    headerTitleStyle: { color: colors.text },
  };
}
