// A status with the date next to it.
import { strings, type IssueStatus } from '@qvorum/shared';
import { View } from 'react-native';
import { AppText, StatusBadge } from '@/components/ui';
import { makeStyles } from '@/lib/theme';

export function StatusLine({ status, text }: { status: IssueStatus; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <StatusBadge status={status} label={strings.issues.statuses[status]} />
      <AppText variant="caption" color="textMuted">
        {text}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
}));
