// The "All · Announcements · Planned work · Building changes" buttons above the list.
import { ANNOUNCEMENT_TYPES, strings, type AnnouncementType } from '@qvorum/shared';
import { Pressable, View } from 'react-native';
import { AppText } from '@/components/ui';
import { makeStyles, useTheme } from '@/lib/theme';

const t = strings.noticeBoard;
const OPTIONS = [{ type: undefined, label: t.all }, ...ANNOUNCEMENT_TYPES.map((type) => ({ type, label: t.types[type] }))];

interface TypeFilterProps {
  value: AnnouncementType | undefined;
  onChange: (type: AnnouncementType | undefined) => void;
}

export function TypeFilter({ value, onChange }: TypeFilterProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.row} accessibilityLabel={t.filterLabel}>
      {OPTIONS.map(({ type, label }) => {
        const selected = value === type;
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(type)}
            style={[styles.option, selected && styles.selected]}>
            <AppText variant="label" style={selected && { color: colors.onPrimary }}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  option: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.full,
    borderWidth: 1,
    borderColor: t.colors.borderStrong,
    backgroundColor: t.colors.surface,
  },
  selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
}));
