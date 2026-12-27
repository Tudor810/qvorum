import type { AppNotification } from '@qvorum/shared';
import { targetOf } from './target';

const about = (type: AppNotification['type'], referenceId: number | null = 7) =>
  targetOf({ id: 1, type, referenceId, title: '', message: '', createdAt: '', read: false });

it('opens the item a notification is about', () => {
  expect(about('NEW_ANNOUNCEMENT')?.href).toEqual({ pathname: '/notices/[id]', params: { id: 7 } });
  expect(about('NEW_ANNOUNCEMENT', null)).toEqual({ href: '/notices', isTab: true });
  expect(about('DUE_DATE')).toEqual({ href: '/bills', isTab: true });
  expect(about('NEW_VOTE')?.href).toEqual({ pathname: '/votes/[id]', params: { id: 7 } });
  expect(about('NEW_VOTE', null)).toEqual({ href: '/votes', isTab: true });
  expect(about('ISSUE_UPDATE')?.href).toEqual({ pathname: '/issues/[id]', params: { id: 7 } });
  expect(about('ISSUE_UPDATE', null)).toEqual({ href: '/issues', isTab: false });
});

it('has no page for what residents do not have', () => {
  expect(about('APPROVAL_RESULT')).toBeNull();
  expect(about('DEADLINE')).toBeNull();
});
