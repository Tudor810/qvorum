// A list of options from which one is chosen.
import { Pressable, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon } from './Icon';
import { AppText } from './ui';

interface RadioGroupProps<Value> {
  label: string;
  options: { value: Value; text: string }[];
  /** null (or a value that is not in the list): nothing is chosen yet. */
  value: Value | null;
  onChange: (value: Value) => void;
  error?: string | null;
  disabled?: boolean;
}

export function RadioGroup<Value extends string | number>({
  label,
  options,
  value,
  onChange,
  error,
  disabled = false,
}: RadioGroupProps<Value>) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <AppText variant="label">{label}</AppText>
      <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const chosen = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.text}
              accessibilityState={{ checked: chosen, disabled }}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={[styles.option, chosen && styles.chosen]}>
              <Icon name={chosen ? 'chosen' : 'notChosen'} color={chosen ? colors.primary : undefined} />
              <AppText style={styles.text}>{option.text}</AppText>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  group: { gap: t.spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    minHeight: t.controlHeight.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderWidth: 1,
    borderColor: t.colors.borderStrong,
    borderRadius: t.radius.md,
  },
  chosen: { borderColor: t.colors.primary },
  text: { flex: 1 },
}));
