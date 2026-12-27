// A form field for a month, "2027-01", changed one month at a time with the two arrows.
import { addMonths, formatMonth, strings } from '@qvorum/shared';
import { Pressable, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, type IconName } from './Icon';
import { AppText } from './ui';

interface MonthFieldProps {
  label: string;
  hint: string;
  error?: string | null;
  value: string;
  onChange: (month: string) => void;
}

export function MonthField({ label, hint, error, value, onChange }: MonthFieldProps) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View style={[styles.box, error ? { borderColor: theme.colors.danger } : null]}>
        <Arrow icon="previous" label={strings.calendar.previous} onPress={() => onChange(addMonths(value, -1))} />
        <AppText style={styles.month} accessibilityLiveRegion="polite">
          {formatMonth(value)}
        </AppText>
        <Arrow icon="open" label={strings.calendar.next} onPress={() => onChange(addMonths(value, 1))} />
      </View>
      <AppText variant="caption" color={error ? 'danger' : 'textMuted'} accessibilityLiveRegion="polite">
        {error ?? hint}
      </AppText>
    </View>
  );
}

function Arrow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.arrow}>
      <Icon name={icon} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  field: { gap: t.spacing.xs },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: t.colors.borderStrong,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
  },
  month: { flex: 1, textAlign: 'center' },
  arrow: {
    width: t.controlHeight.md,
    minHeight: t.controlHeight.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
