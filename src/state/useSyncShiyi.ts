import { useEffect } from 'react';
import { useStore } from './store';
import { listShiyi, SHIYI_STORAGE_KEY } from './shiyi';

export function useSyncShiyi() {
  useEffect(() => {
    const refresh = () => useStore.setState({ shiyi: listShiyi() });
    const onStorage = (event: StorageEvent) => {
      if (event.key === SHIYI_STORAGE_KEY || event.key === null) refresh();
    };
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onShow);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onShow);
    };
  }, []);
}
