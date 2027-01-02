import { useMemo, useSyncExternalStore } from 'react';
import { songPalette, type SongPalette } from './songPainters';

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'data-mode'] });
  return () => observer.disconnect();
}

const readLead = () => getComputedStyle(document.documentElement).getPropertyValue('--c1').trim();

/** Colours for the pictures of the room, from the lead colour of the theme in use. */
export function useSongPalette(): SongPalette {
  const lead = useSyncExternalStore(subscribe, readLead, () => '');
  return useMemo(() => songPalette(lead), [lead]);
}
