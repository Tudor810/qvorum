// What a page shows until its data is here: a spinner, or the error with a way to try again.
import { strings } from '@qvorum/shared';
import { ActivityIndicator } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Button, ErrorMessage } from './ui';

export function LoadStatus({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  const theme = useTheme();
  if (loading) {
    return <ActivityIndicator color={theme.colors.primary} accessibilityLabel={strings.common.loading} />;
  }
  if (!error) return null;
  return (
    <>
      <ErrorMessage>{error}</ErrorMessage>
      <Button title={strings.mobile.tryAgain} variant="secondary" onPress={onRetry} />
    </>
  );
}
