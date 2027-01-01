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
  const answers: { [Name in DiscoveryCall]: (ask: DiscoveryCalls[Name]['ask']) => DiscoveryCalls[Name]['reply'] } = {
    overview: () => source.overview(),
    map: frame => source.map(frame),
    focus: artist => source.focus(artist),
    setList: ({ kind, from }) => source.setList(kind, from),
    ask: text => answerQuestion(source, text),
  };
  return answers[call](value);
}
