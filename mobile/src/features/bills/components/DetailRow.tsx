// A label on the left (with an optional note under it) and its value on the right.
import { View } from 'react-native';
import { AppText } from '@/components/ui';
import { makeStyles } from '@/lib/theme';

export function DetailRow({ label, note, value, strong }: { label: string; note?: string; value: string; strong?: boolean }) {
  const styles = useStyles();
  const variant = strong ? 'bodyStrong' : 'body';
  return (
    <View style={styles.row} accessible>
      <View style={styles.label}>
        <AppText variant={variant}>{label}</AppText>
        {note ? (
          <AppText variant="caption" color="textMuted">
            {note}
          </AppText>
        ) : null}
      </View>
      <AppText variant={variant} style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.md },
  label: { flex: 1 },
  // Never squeezed by a long label: an amount would break in the middle of the number.
  value: { flexShrink: 0, maxWidth: '65%', textAlign: 'right' },
}));
