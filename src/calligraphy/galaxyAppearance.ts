import { useStore } from "../state/store";

export function setRefinedGalaxy(enabled: boolean) {
  const url = new URL(location.href);
  url.searchParams.set('look', enabled ? 'refined' : 'classic');
  history.replaceState(history.state, '', url);
  useStore.getState().setRefinedGalaxy(enabled);
}
