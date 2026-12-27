// View: UC9 – one vote: choose an option, or see the apartment's vote and the results.
import { strings } from '@qvorum/shared';
import { useLocalSearchParams } from 'expo-router';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, ErrorMessage, SuccessMessage } from '@/components/ui';
import { useVote } from '../hooks/useVote';
import { BallotForm } from './BallotForm';
import { VoteHeading } from './VoteHeading';
import { VoteResultsCard } from './VoteResultsCard';

const t = strings.votes;

export function VoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // A new page state per vote: the chosen option must not carry over to another one.
  return <VoteDetails key={id} id={Number(id)} />;
}

function VoteDetails({ id }: { id: number }) {
  const page = useVote(id);
  const { data } = page;
  const myOption = data?.vote.options.find((o) => o.id === data.vote.myOptionId);

  return (
    <Screen
      edges={['left', 'right', 'bottom']}
      refreshing={page.refreshing}
      onRefresh={() => void page.refresh()}>
      <LoadStatus loading={page.loading} error={page.error} onRetry={page.retry} />
      {data ? (
        <>
          <AppText variant="title" accessibilityRole="header">
            {data.vote.title}
          </AppText>
          <VoteHeading vote={data.vote} open={data.open} />
          <AppText selectable>{data.vote.description}</AppText>

          {page.justVoted ? <SuccessMessage>{t.saved}</SuccessMessage> : null}
          <ErrorMessage>{page.sendError}</ErrorMessage>

          {page.canVote ? (
            <BallotForm
              vote={data.vote}
              optionId={page.optionId}
              optionError={page.optionError}
              sending={page.sending}
              onChoose={page.choose}
              onSubmit={() => void page.submit()}
            />
          ) : null}
          {myOption ? (
            <AppText>
              {t.myVote}: <AppText variant="bodyStrong">{myOption.text}</AppText>
            </AppText>
          ) : null}
          {page.mayVote && !data.open && !myOption ? <AppText color="textMuted">{t.didNotVote}</AppText> : null}
          {!page.mayVote && data.open ? <AppText color="textMuted">{t.residentsOnly}</AppText> : null}
          {data.showResults ? (
            <VoteResultsCard vote={data.vote} open={data.open} results={data.results} error={data.resultsError} />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
