import { useEffect } from 'react';
import { REFRESH_EVENT } from '@/components/layout/AppLayout';

/** Re-run `onRefresh` whenever the header's Refresh button fires. */
export const useRefreshSignal = (onRefresh) => {
  useEffect(() => {
    window.addEventListener(REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(REFRESH_EVENT, onRefresh);
  }, [onRefresh]);
};
