// View: one card of the home page: a title that opens the feature's page, then its content, loading or error line.
import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { LoadStatus } from '@/components/LoadStatus';
import { AppText, Card } from '@/components/ui';
import { makeStyles } from '@/lib/theme';

interface SummaryCardProps {
  title: string;
  icon: IconName;
  href: Href;
  /** loaded: there is something to show, maybe older than the error. */
  status: { loading: boolean; loaded: boolean; error: string | null; retry: () => void };
  children: ReactNode;
}

export function SummaryCard({ title, icon, href, status, children }: SummaryCardProps) {
  const router = useRouter();
  const styles = useStyles();
  return (
    <Card>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={title}
        // navigate, not push: some of these pages are tabs.
        onPress={() => router.navigate(href)}
        style={({ pressed }) => [styles.title, pressed && styles.pressed]}>
        <Icon name={icon} />
        <AppText variant="heading" style={styles.text}>
          {title}
        </AppText>
        <Icon name="open" size={20} />
      </Pressable>
      <LoadStatus loading={status.loading} error={status.error} onRetry={status.retry} />
      {status.loaded ? children : null}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  title: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, minHeight: t.controlHeight.md },
  text: { flex: 1 },
  pressed: { opacity: 0.7 },
}));
