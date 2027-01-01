import { useSyncExternalStore } from 'react';

/** Author and licence that must stay beside a photo shown larger than a thumbnail. */
export interface PhotoCredit {
  url: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string;
}

export interface ArtistFacts {
  /** First year on record for a group. Solo artists have none: the source dates their birth. */
  begin: number | null;
  end: number | null;
  members: string[];
  photo: PhotoCredit | null;
}

/** Same key every bundled artist map uses: NFC, trimmed and lower case. */
export function artistKey(name: string): string {
  return name.normalize('NFC').trim().toLowerCase();
}

let facts: Record<string, ArtistFacts> | null = null;
let loadStarted = false;
let version = 0;
const listeners = new Set<() => void>();

function emit() {
  version += 1;
  for (const listener of listeners) listener();
}

/** Starts the one-time load of the facts file. Safe to call while rendering. */
export function ensureArtistFacts(): void {
  if (loadStarted) return;
  loadStarted = true;
  void import('./artistFacts.json')
    .then(module => {
      facts = module.default as Record<string, ArtistFacts>;
      emit();
    })
    .catch(() => {
      // Facts are an enrichment: a room still tells its story from the archive.
      facts = {};
      emit();
    });
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

const currentVersion = () => version;

/** Reviewed facts for an artist, or null while loading and for artists outside the file. */
export function useArtistFacts(name: string | undefined): ArtistFacts | null {
  ensureArtistFacts();
  useSyncExternalStore(subscribe, currentVersion, currentVersion);
  return (name && facts?.[artistKey(name)]) || null;
}
