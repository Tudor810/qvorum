// ViewModel of one vote: loads it with its results, sends the apartment's ballot, and decides what the page shows.
import { ApiError, errorMessage, isVoteOpen, ROLES, strings, type Vote, type VoteResults } from '@qvorum/shared';
import { useCallback, useState } from 'react';
import { useAuth } from '@/features/auth';
import { useLoad } from '@/hooks/useLoad';
import { castBallotRequest, voteResultsRequest, votesRequest } from '../api/votesApi';

interface VotePage {
  vote: Vote;
  open: boolean;
  /** Residents see the results only after voting, so the others' votes do not influence them. */
  showResults: boolean;
  results: VoteResults | null;
  resultsError: string | null;
}

/** The contract has no "one vote" endpoint: the vote comes from the list. */
async function findVote(id: number): Promise<Vote> {
  const vote = (await votesRequest()).find((v) => v.id === id);
  if (!vote) throw new ApiError(404, { message: strings.votes.notFound });
  return vote;
}

async function withResults(vote: Vote, mayVote: boolean): Promise<VotePage> {
  const open = isVoteOpen(vote, Date.now());
  const page: VotePage = {
    vote,
    open,
    showResults: !open || vote.myOptionId !== null || !mayVote,
    results: null,
    resultsError: null,
  };
  if (!page.showResults) return page;
  try {
    return { ...page, results: await voteResultsRequest(vote.id) };
  } catch (err) {
    return { ...page, resultsError: errorMessage(err) }; // the vote itself is still worth showing
  }
}

export function useVote(id: number) {
  const { user } = useAuth();
  const mayVote = !!user?.roles.includes(ROLES.RESIDENT) && user.apartmentId !== null;
  const { data, setData, ...page } = useLoad(
    useCallback(async () => withResults(await findVote(id), mayVote), [id, mayVote]),
  );
  const [optionId, setOptionId] = useState<number | null>(null);
  const [optionError, setOptionError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [justVoted, setJustVoted] = useState(false);

  function choose(option: number) {
    setOptionId(option);
    setOptionError(null);
  }

  async function submit() {
    if (!data) return;
    if (optionId === null) {
      setOptionError(strings.votes.optionRequired);
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      const vote = await castBallotRequest(id, optionId);
      setData(await withResults(vote, mayVote));
      setJustVoted(true);
    } catch (err) {
      setSendError(errorMessage(err));
      // 409: closed meanwhile, or voted from another device. Show the vote as it is now.
      if (err instanceof ApiError && err.status === 409) {
        const latest = await findVote(id).catch(() => null);
        if (latest) setData(await withResults(latest, mayVote));
      }
    } finally {
      setSending(false);
    }
  }

  return {
    ...page,
    data,
    mayVote,
    canVote: !!data?.open && mayVote && data.vote.myOptionId === null,
    optionId,
    optionError,
    sending,
    sendError,
    justVoted,
    choose,
    submit,
  };
}
