import type { DiscoveryAnswer } from '../../engines/discovery/answers';
import type {
  ArtistFocus,
  ArtistMap,
  DiscoveryOverview,
  DiscoverySource,
  MapFrame,
  SetList,
  SetListKind,
} from '../../engines/discovery/model';
import { answerQuestion } from '../../engines/discovery/answers';

/** What the interface can ask, and the type of each reply. */
export interface DiscoveryCalls {
  overview: { ask: undefined; reply: DiscoveryOverview };
  map: { ask: MapFrame; reply: ArtistMap };
  focus: { ask: string; reply: ArtistFocus | null };
  setList: { ask: { kind: SetListKind; from?: string }; reply: SetList | null };
  ask: { ask: string; reply: DiscoveryAnswer };
}

export type DiscoveryCall = keyof DiscoveryCalls;

export type DiscoveryRequest =
  | { type: 'open'; archive: ArrayBuffer }
  | { type: 'call'; id: number; call: DiscoveryCall; value: unknown };

export type DiscoveryResponse =
  | { type: 'opened' }
  | { type: 'reply'; id: number; value: unknown }
  /** Without an id, the archive itself could not be opened. */
  | { type: 'failed'; id: number | null; message: string };

export function answerCall<Call extends DiscoveryCall>(
  source: DiscoverySource,
  call: Call,
  value: DiscoveryCalls[Call]['ask'],
): DiscoveryCalls[Call]['reply'] {
  // Named calls only: the worker boundary never dispatches by a computed name.
  switch (call) {
    case 'overview': return source.overview() as DiscoveryCalls[Call]['reply'];
    case 'map': return source.map(value as DiscoveryCalls['map']['ask']) as DiscoveryCalls[Call]['reply'];
    case 'focus': return source.focus(value as DiscoveryCalls['focus']['ask']) as DiscoveryCalls[Call]['reply'];
    case 'setList': {
      const { kind, from } = value as DiscoveryCalls['setList']['ask'];
      return source.setList(kind, from) as DiscoveryCalls[Call]['reply'];
    }
    case 'ask': return answerQuestion(source, value as DiscoveryCalls['ask']['ask']) as DiscoveryCalls[Call]['reply'];
    // Messages are not typed at run time: an unknown name is an error, never an empty reply.
    default: throw new Error('Unknown discovery call.');
  }
}
