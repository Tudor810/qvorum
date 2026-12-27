import type { AppNotification } from '@qvorum/shared';
import type { Href } from 'expo-router';

export interface Target {
  href: Href;
  /** One of the pages in the tab bar. */
  isTab: boolean;
}

/** The page of the item a notification is about, or null when residents have none for it. */
export function targetOf({ type, referenceId }: AppNotification): Target | null {
  switch (type) {
    // The address of a bill has its month, and referenceId is the bill's id: open the list instead.
    case 'DUE_DATE':
      return { href: '/bills', isTab: true };
    case 'NEW_VOTE':
      return referenceId === null
        ? { href: '/votes', isTab: true }
        : { href: { pathname: '/votes/[id]', params: { id: referenceId } }, isTab: false };
    case 'NEW_ANNOUNCEMENT':
      return referenceId === null
        ? { href: '/notices', isTab: true }
        : { href: { pathname: '/notices/[id]', params: { id: referenceId } }, isTab: false };
    case 'ISSUE_UPDATE':
      return {
        href: referenceId === null ? '/issues' : { pathname: '/issues/[id]', params: { id: referenceId } },
        isTab: false,
      };
    default:
      return null;
  }
}
