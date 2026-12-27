// View: UC9 – the association's votes: open ones first, then the finished ones.
import { strings, type Vote } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Card } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useVotes } from '../hooks/useVotes';
import { VoteHeading } from './VoteHeading';

const t = strings.votes;

export function VotesScreen() {
  const { votes, loading, error, refreshing, refresh, retry } = useVotes();

  return (
    <Screen edges={['left', 'right']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <AppText color="textMuted">{t.intro}</AppText>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {votes && votes.open.length === 0 ? (
        <AppText color="textMuted">{votes.finished.length === 0 ? t.empty : t.noOpen}</AppText>
      ) : null}
      {votes ? (
        <>
          <VoteList title={t.open} votes={votes.open} open />
          <VoteList title={t.finished} votes={votes.finished} open={false} />
        </>
      ) : null}
    </Screen>
  );
}

function VoteList({ title, votes, open }: { title: string; votes: Vote[]; open: boolean }) {
  const styles = useStyles();
  const router = useRouter();
  if (votes.length === 0) return null;
  return (
    <>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {votes.map((vote) => (
        <Pressable
          key={vote.id}
          accessibilityRole="link"
          accessibilityLabel={open && vote.myOptionId === null ? `${vote.title}. ${t.notVoted}` : vote.title}
          onPress={() => router.push({ pathname: '/votes/[id]', params: { id: vote.id } })}
          style={({ pressed }) => pressed && styles.pressed}>
          <Card>
            <VoteHeading vote={vote} open={open} />
            <AppText variant="heading">{vote.title}</AppText>
            {open || vote.myOptionId !== null ? (
              <AppText color={vote.myOptionId === null ? 'primary' : 'textMuted'}>
                {vote.myOptionId === null ? t.notVoted : t.voted}
              </AppText>
            ) : null}
          </Card>
        </Pressable>
      ))}
    </>
  );
}

const useStyles = makeStyles(() => ({ pressed: { opacity: 0.7 } }));
