// ViewModel of one announcement: loads it and confirms reading it.
import { ApiError, errorMessage, strings } from '@qvorum/shared';
import { useCallback, useState } from 'react';
import { useLoad } from '@/hooks/useLoad';
import { announcementRequest, confirmReadRequest } from '../api/noticeBoardApi';

export function useAnnouncement(id: number) {
  const {
    data: announcement,
    setData,
    ...page
  } = useLoad(
    useCallback(async () => {
      // A link like /notices/abc cannot exist: no need to ask the server.
      if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, { message: strings.noticeBoard.notFound });
      return announcementRequest(id);
    }, [id]),
  );
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [justConfirmed, setJustConfirmed] = useState(false);

  async function confirmRead() {
    if (!announcement) return;
    setConfirming(true);
    setConfirmError(null);
    try {
      await confirmReadRequest(announcement.id);
      setData({ ...announcement, read: true });
      setJustConfirmed(true);
    } catch (err) {
      setConfirmError(errorMessage(err));
    } finally {
      setConfirming(false);
    }
  }

  return { ...page, announcement, confirming, confirmError, justConfirmed, confirmRead };
}
