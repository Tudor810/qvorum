// ViewModel of one issue report: its status, the assigned company and the status history.
import { ApiError, strings } from '@qvorum/shared';
import { useCallback } from 'react';
import { useLoad } from '@/hooks/useLoad';
import { issueRequest } from '../api/issuesApi';

export function useIssue(id: number) {
  const { data: issue, ...page } = useLoad(
    useCallback(async () => {
      // An address like /issues/abc cannot exist: no need to ask the server.
      if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, { message: strings.issues.notFound });
      return issueRequest(id);
    }, [id]),
  );
  return { ...page, issue };
}
