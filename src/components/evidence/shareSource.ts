import { useEffect, useState } from 'react';
import { loadDefaultDataset } from '../../data/defaultDataset';
import { readShareCard, type ShareCard } from './shareCard';

export interface ShareSource {
  /** Null while the public museum loads, when it fails and when it has too few records. */
  card: ShareCard | null;
  failed: boolean;
}

/**
 * Covers of the public museum, because that is what the link opens, whatever
 * archive the visitor has loaded. It is the same file of this site the app
 * starts from, asked for only when this room opens.
 */
export function useShareCard(): ShareSource {
  const [source, setSource] = useState<ShareSource>({ card: null, failed: false });

  useEffect(() => {
    let mounted = true;
    void loadDefaultDataset()
      .then(data => ({ card: readShareCard(data), failed: false }))
      // The sleeve is finished without covers, and the invitation does not need them.
      .catch(() => ({ card: null, failed: true }))
      .then(next => {
        if (mounted) setSource(next);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return source;
}
