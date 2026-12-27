// ViewModel of the votes list, split into open and finished votes.
import { isVoteOpen, type Vote } from '@qvorum/shared';
import { useCallback } from 'react';
import { useLoad } from '@/hooks/useLoad';
import { votesRequest } from '../api/votesApi';

export function useVotes() {
  const { data, ...page } = useLoad(
    useCallback(async () => {
      const votes = await votesRequest();
      // The time of loading, not of opening the app: a tab can stay open for days.
      const now = Date.now();
      const open = (vote: Vote) => isVoteOpen(vote, now);
      return { open: votes.filter(open), finished: votes.filter((v) => !open(v)) };
    }, []),
  );
  return { ...page, votes: data };
}
