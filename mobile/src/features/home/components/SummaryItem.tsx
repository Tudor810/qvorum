// View: one line of a home card, which opens the item it is about.
import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '@/components/ui';
import { makeStyles } from '@/lib/theme';

interface SummaryItemProps {
  title: string;
  detail: string;
  href: Href;
  badge?: ReactNode;
}

export function SummaryItem({ title, detail, href, badge }: SummaryItemProps) {
  const router = useRouter();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${detail}`}
      onPress={() => router.push(href)}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <View style={styles.row}>
        <AppText variant="bodyStrong" color="primary" style={styles.title}>
          {title}
        </AppText>
        {badge}
      </View>
      <AppText variant="caption" color="textMuted" numberOfLines={2}>
        {detail}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  item: { minHeight: t.controlHeight.md, justifyContent: 'center', gap: t.spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  title: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
}));
