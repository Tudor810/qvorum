// ViewModel of "My issues": the apartment's reports, newest first.
import { useLoad } from '@/hooks/useLoad';
import { myIssuesRequest } from '../api/issuesApi';

export function useMyIssues() {
  const { data: issues, ...page } = useLoad(myIssuesRequest);
  return { ...page, issues };
}
