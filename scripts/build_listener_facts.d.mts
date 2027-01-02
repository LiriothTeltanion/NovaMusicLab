export interface ListenerFactSource {
  manifest: unknown;
  openPrimaryImages: Record<string, string>;
}

export interface ListenerFactRow {
  since?: number;
  city?: string;
  members?: string[];
  photo?: { url: string; by: string; license: string; source: string };
}

export function commonsFileName(url: string): string;
export function buildListenerFacts(source: ListenerFactSource): Record<string, ListenerFactRow>;
export function serializeListenerFacts(facts: Record<string, ListenerFactRow>): string;
