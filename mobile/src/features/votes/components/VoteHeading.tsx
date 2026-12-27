// The status of a vote and until when it is open, on the list and on its page.
import { formatDateTime, strings, type Vote } from '@qvorum/shared';
import { View } from 'react-native';
import { AppText, StatusBadge } from '@/components/ui';
import { makeStyles } from '@/lib/theme';

const t = strings.votes;

export function VoteHeading({ vote, open }: { vote: Vote; open: boolean }) {
  const styles = useStyles();
  // An ACTIVE vote past its deadline shows "Ended": the administrator has not closed it yet.
  const ended = vote.status === 'ACTIVE' && !open;
  return (
    <View style={styles.row}>
      <StatusBadge status={ended ? 'CLOSED' : vote.status} label={ended ? t.ended : t.statuses[vote.status]} />
      <AppText variant="caption" color="textMuted">
        {open ? t.openUntil : t.endedOn} {formatDateTime(vote.deadline)}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
}));
