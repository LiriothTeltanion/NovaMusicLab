/** From a question to facts. The words around them belong to the interface. */
import type { ArtistFocus, DiscoverySource, SetList, Suggestion, SuggestionRole, YearReading } from './model';
import { readQuestion } from './questions';

export type DiscoveryAnswer =
  | { kind: 'companions'; focus: ArtistFocus }
  | { kind: 'artist'; focus: ArtistFocus }
  | { kind: 'set-list'; list: SetList }
  | { kind: 'suggestions'; role: SuggestionRole; items: Suggestion[] }
  | { kind: 'year'; reading: YearReading }
  /** The question was understood, and the archive has nothing to say about it. */
  | { kind: 'nothing-found'; about: 'companions' | 'set-list' | 'suggestions' | 'year' }
  | { kind: 'not-understood' };

export function answerQuestion(source: DiscoverySource, text: string): DiscoveryAnswer {
  const question = readQuestion(text, source.findArtist);
  switch (question.kind) {
    case 'companions':
    case 'artist': {
      const focus = source.focus(question.artist);
      if (!focus) return { kind: 'not-understood' };
      if (question.kind === 'companions' && !focus.companions.length) return { kind: 'nothing-found', about: 'companions' };
      return { kind: question.kind, focus };
    }
    case 'set-list': {
      const list = question.artist
        ? source.setList('flow', question.artist)
        : source.setList(question.wake ? 'wake' : 'flow') ?? source.setList('years');
      return list ? { kind: 'set-list', list } : { kind: 'nothing-found', about: 'set-list' };
    }
    case 'year': {
      const reading = source.year(question.year);
      return reading ? { kind: 'year', reading } : { kind: 'nothing-found', about: 'year' };
    }
    case 'wake':
    case 'deeper':
    case 'next': {
      const { suggestions, asleep } = source.overview();
      const items = [...suggestions, ...asleep].filter(({ role }) => role === question.kind);
      return items.length
        ? { kind: 'suggestions', role: question.kind, items }
        : { kind: 'nothing-found', about: 'suggestions' };
    }
    case 'unknown':
      return { kind: 'not-understood' };
  }
}
