// View: the votes for each option, the turnout, and whether the minimum turnout was reached.
import { formatPercent, strings, type Vote, type VoteResults } from '@qvorum/shared';
import { View } from 'react-native';
import { AppText, Card, ErrorMessage } from '@/components/ui';
import { makeStyles } from '@/lib/theme';

const t = strings.votes;

interface VoteResultsCardProps {
  vote: Vote;
  open: boolean;
  results: VoteResults | null;
  error: string | null;
}

export function VoteResultsCard({ vote, open, results, error }: VoteResultsCardProps) {
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {open ? t.resultsSoFar : t.results}
      </AppText>
      <ErrorMessage>{error}</ErrorMessage>
      {results ? <Summary results={results} threshold={formatPercent(vote.validationThreshold)} open={open} /> : null}
    </Card>
  );
}

function Summary({ results, threshold, open }: { results: VoteResults; threshold: string; open: boolean }) {
  const styles = useStyles();
  const notMet = open ? t.thresholdNotMetYet : t.thresholdNotMet;
  return (
    <>
      {results.options.map((option) => (
        <View key={option.id} style={styles.option} accessible>
          <View style={styles.row}>
            <AppText style={styles.text}>{option.text}</AppText>
            <AppText color="textMuted">
              {t.ballots(option.ballots)} · {formatPercent(option.percent)}
            </AppText>
          </View>
          {/* The numbers are in the text above; the bar only repeats them. */}
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${option.percent}%` }]} />
          </View>
        </View>
      ))}
      <AppText>{t.turnout(results.ballots, results.eligible, formatPercent(results.turnout))}</AppText>
      <AppText variant="caption" color="textMuted">
        {results.thresholdMet ? t.thresholdMet(threshold) : notMet(threshold)}
      </AppText>
      {results.status === 'ACTIVE' || results.status === 'CLOSED' ? (
        <AppText variant="caption" color="textMuted">
          {t.finalAfterApproval}
        </AppText>
      ) : null}
    </>
  );
}

const useStyles = makeStyles((t) => ({
  option: { gap: t.spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.md },
  text: { flexShrink: 1 },
  track: { height: 8, borderRadius: t.radius.full, overflow: 'hidden', backgroundColor: t.colors.surfaceMuted },
  bar: { height: '100%', borderRadius: t.radius.full, backgroundColor: t.colors.primary },
}));
