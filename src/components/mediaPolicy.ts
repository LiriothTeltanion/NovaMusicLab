import { optimizeRemoteImageUrl } from '../utils/remoteImage';
import { localPortraitFor } from './localPortraits';

/** The active document policy was installed before React; it changes only by reloading. */
export function localMediaOnly(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.mediaPolicy === 'local';
}

/** Never assign an external media URL in local-only mode. CSP remains the backstop. */
export function mediaImage(url?: string | null, size = 96): string | undefined {
  if (!url) return undefined;
  if (!localMediaOnly()) return url;
  const portrait = localPortraitFor(url) ?? localPortraitFor(optimizeRemoteImageUrl(url, size))
    ?? localPortraitFor(optimizeRemoteImageUrl(url, 96));
  if (portrait) return portrait;
  try {
    const parsed = new URL(url, document.baseURI);
    if (parsed.origin === location.origin || parsed.protocol === 'blob:' || parsed.protocol === 'data:') return url;
  } catch { /* no valid local URL */ }
  return undefined;
}
