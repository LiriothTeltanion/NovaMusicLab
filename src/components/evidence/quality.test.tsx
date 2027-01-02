import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProvider } from '../../context/AppContext';
import offlineKnowledge from '../../data/offline_artist_knowledge.json';
import type { ArtistEnrichmentQueueItem, MusicDnaData, SnapshotFreshness, SourceSummary, TopArtist } from '../../types';
import type { Lang } from '../../utils/i18n';
import { buildOfflineArtistKnowledgeSummary, getOfflineArtistKnowledge } from '../../utils/offlineArtistKnowledge';
import { StudioRoom } from '../studio';
import {
  checkLabel,
  daysLater,
  openingBody,
  openingHeadline,
  otherSleeves,
  outOf,
  recordHeadline,
  sleevesCount,
} from './qualityCopy';
import { RecordSpread } from './qualityRecord';
import {
  FILE_FACTS,
  grooveRadius,
  readArtists,
  readChecks,
  readDateStops,
  readOpening,
  readQueue,
  RECORD,
  SLEEVE_LIMIT,
  weakestFact,
  type ArtistFile,
  type Opening,
} from './qualityReport';
import { completenessScore, metricConfidence, readSignals } from './qualitySignals';
import { BlankSleeves } from './qualitySleeves';
import { isolate } from './stories';

const LANGS: Lang[] = ['en', 'es', 'he'];
const plain = (text: string) => text.replaceAll(/[\u2068\u2069]/g, '');

const artist = (name: string, plays: number): TopArtist => ({ name, plays, genre: 'Rock', country: 'Israel' });
const musicbrainz = { id: 'mb', score: 100, name: 'Any', aliases: [], tags: [], isnis: [] };
const wikidata = {
  id: 'Q1', url: 'https://www.wikidata.org/wiki/Q1', description: 'A band',
  genres: [], countries: [], formationPlaces: [], recordLabels: [], members: ['Someone'],
  occupations: [], instruments: [], instanceOf: [], officialWebsites: ['https://example.com'], images: ['a.jpg'],
};
const release = { id: 'r', title: 'First', primaryType: 'Album' };
const FULL: ArtistFile = { musicbrainz, wikidata, releaseGroups: [release] };
const NAME_ONLY: ArtistFile = { musicbrainz, releaseGroups: [] };
const catalog = (files: Record<string, ArtistFile>) => (name: string) => files[name];

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('reading the catalog', () => {
  it('counts a name match without facts as known, and a stranger as unknown', () => {
    const readings = readArtists(
      [artist('Full', 30), artist('Name', 20), artist('Stranger', 10)],
      catalog({ Full: FULL, Name: NAME_ONLY }),
    );
    expect(readings.map(({ rank, known, missing }) => [rank, known, missing.length])).toEqual([
      [1, true, 0],
      [2, true, FILE_FACTS.length],
      [3, false, FILE_FACTS.length],
    ]);
  });

  it('accepts a line-up from either source as an answer to who plays', () => {
    const lineUp: ArtistFile = {
      ...NAME_ONLY,
      bandMembers: [{ name: 'Someone', roles: ['drums'], begin: null, end: null, current: true }],
    };
    const [reading] = readArtists([artist('Band', 5)], catalog({ Band: lineUp }));
    expect(reading.missing).not.toContain('members');
  });

  it('agrees with the knowledge summary on the real catalog', () => {
    const artists = offlineKnowledge.artists.map(item => artist(item.name, item.archive.plays));
    const summary = buildOfflineArtistKnowledgeSummary(artists);
    const checks = new Map(readChecks(readArtists(artists, getOfflineArtistKnowledge)).map(item => [item.id, item]));
    expect(checks.get('plays')).toMatchObject({ have: summary.matched_plays });
    expect(checks.get('artists')).toMatchObject({ have: summary.matched_artists, total: summary.total_artists });
    expect(checks.get('wikidata')?.have).toBe(summary.wikidata_profile_count);
    expect(checks.get('site')?.have).toBe(summary.wikidata_website_count);
    expect(checks.get('photo')?.have).toBe(summary.wikidata_image_count);
  });
});

describe('checks of the record', () => {
  const noPhoto: ArtistFile = { ...FULL, wikidata: { ...wikidata, images: [] } };

  it('leads with plays and artists and lets the light retreat after them', () => {
    const checks = readChecks(readArtists(
      [artist('A', 60), artist('B', 30), artist('C', 10)],
      catalog({ A: FULL, B: noPhoto }),
    ));
    expect(checks.map(item => item.id).slice(0, 2)).toEqual(['plays', 'artists']);
    expect(checks[0]).toMatchObject({ have: 90, total: 100, ratio: 0.9 });
    const facts = checks.slice(2).map(item => item.have);
    expect(facts).toEqual(facts.toSorted((left, right) => right - left));
    expect(weakestFact(checks)).toEqual({ id: 'photo', missing: 2, total: 3 });
  });

  it('names no weakest fact when nothing is missing or nobody is known', () => {
    expect(weakestFact(readChecks(readArtists([artist('A', 1)], catalog({ A: FULL }))))).toBeNull();
    expect(weakestFact(readChecks(readArtists([artist('A', 1)], catalog({}))))).toBeNull();
    expect(readChecks([])).toEqual([]);
  });

  it('keeps every groove on the vinyl and apart from the next one', () => {
    const count = FILE_FACTS.length + 2;
    const radii = Array.from({ length: count }, (_, index) => grooveRadius(index, count));
    const widest = 10.5;
    expect(radii[0] + widest / 2).toBeLessThan(RECORD.size / 2);
    expect(radii.at(-1)! - widest / 2).toBeGreaterThan(RECORD.label);
    for (const [index, radius] of radii.slice(1).entries()) {
      expect(radii[index] - radius).toBeGreaterThan(widest);
    }
    expect(grooveRadius(0, 1)).toBe(RECORD.outer);
  });
});

describe('who opens the room', () => {
  const open = (names: string[], files: Record<string, ArtistFile>) => (
    readOpening(readArtists(names.map((name, index) => artist(name, 100 - index)), catalog(files)))
  );

  it('puts the most played stranger first, before any file that only has a name', () => {
    const opening = open(['Name', 'Full', 'Stranger', 'Other'], { Name: NAME_ONLY, Full: FULL });
    expect(opening).toMatchObject({ kind: 'unknown', known: 2, total: 4, count: 2 });
    expect(plain(openingHeadline(opening, 'en')))
      .toBe('Nova knows 2 of the 4 most played artists here, but Stranger is still a blank sleeve');
  });

  it('otherwise opens with a name that has nothing printed under it', () => {
    const opening = open(['Full', 'Name'], { Full: FULL, Name: NAME_ONLY });
    expect(opening).toMatchObject({ kind: 'blank', known: 2, count: 1 });
    expect(plain(openingHeadline(opening, 'es')))
      .toBe('Nova conoce a los 2 artistas más escuchados, pero la funda de Name sigue en blanco');
    expect(plain(openingBody(opening, 'en'))).toBe(
      'Name was played 99 times and ranks number 2. The catalog has the name and nothing else Nova looks for: '
      + 'no records, description, band members, Wikidata page, official site, or Wikidata photo.',
    );
  });

  it('then with the file that says the least, and the most played one on a tie', () => {
    const half: ArtistFile = { musicbrainz, releaseGroups: [release] };
    const opening = open(['Full', 'Half', 'Too'], { Full: FULL, Half: half, Too: half });
    expect(opening).toMatchObject({ kind: 'gaps', count: 2, lead: { name: 'Half' } });
    expect(plain(openingHeadline(opening, 'en')))
      .toBe('Nova knows the 3 most played artists here, but Half still lacks 5 of 6 facts');
  });

  it('says so when nothing is missing and when there is nobody to check', () => {
    expect(plain(openingHeadline(open(['Full'], { Full: FULL }), 'en'))).toBe('Nova has a full file on Full');
    expect(openingHeadline(open([], {}), 'en')).toBe('There are no artists to check here yet');
  });

  it('opens with a person even when the catalog knows nobody', () => {
    expect(plain(openingHeadline(open(['A'], {}), 'en'))).toBe('A is still a blank sleeve');
    expect(plain(openingHeadline(open(['A', 'B'], {}), 'en'))).toBe('A and B are still blank sleeves');
    expect(plain(openingHeadline(open(['A', 'B', 'C'], {}), 'en')))
      .toBe('A and the other 2 artists here are still blank sleeves');
  });

  it('keeps the wall short and names who did not fit', () => {
    const names = Array.from({ length: 7 }, (_, index) => `Artist ${index + 1}`);
    const opening = open(names, {}) as Extract<Opening, { kind: 'unknown' }>;
    expect(opening.sleeves).toHaveLength(SLEEVE_LIMIT);
    expect(sleevesCount(opening, 'en')).toBe('7 of 7 sleeves are blank.');
    expect(sleevesCount({ count: 1, total: 100 }, 'es')).toBe('1 de 100 fundas está en blanco.');

    const sentence = (others: typeof opening.others, lang: Lang) => (
      otherSleeves(others, lang).map(part => ('artist' in part ? `[${part.artist}]` : part.text)).join('')
    );
    expect(sentence(opening.others, 'en')).toBe('The others belong to [Artist 6] and [Artist 7].');
    expect(sentence(opening.others.slice(0, 1), 'es')).toBe('La otra es de [Artist 6].');
    expect(sentence(opening.others, 'he')).toBe('האחרות הן של [Artist 6] ו־[Artist 7].');
    expect(sentence([], 'en')).toBe('');

    const many = open(Array.from({ length: 40 }, (_, index) => `A${index + 1}`), {}) as Extract<Opening, { kind: 'unknown' }>;
    expect(sentence(many.others, 'en')).toBe('The others belong to [A6], [A7], [A8], and 32 more.');
  });

  it('never leaks a missing value into a sentence, in any language', () => {
    const half: ArtistFile = { musicbrainz, releaseGroups: [release] };
    const openings = [
      open([], {}),
      open(['A'], {}), open(['A', 'B'], {}), open(['A', 'B', 'C'], { A: FULL }),
      open(['A'], { A: NAME_ONLY }), open(['A', 'B'], { A: NAME_ONLY, B: FULL }),
      open(['A'], { A: half }), open(['A', 'B'], { A: FULL, B: half }),
      open(['A'], { A: FULL }), open(['A', 'B'], { A: FULL, B: FULL }), open(['A', 'B', 'C'], { A: FULL, B: FULL, C: FULL }),
    ];
    for (const lang of LANGS) {
      for (const opening of openings) {
        const text = `${openingHeadline(opening, lang)} ${openingBody(opening, lang)}`;
        expect(text).not.toMatch(/undefined|NaN|null|\s{2}/);
        if (opening.kind !== 'empty') expect(openingHeadline(opening, lang)).toMatch(/\u2068[AB]\u2069/);
      }
    }
  });
});

describe('sentences around the record', () => {
  it('denies a fact without its article and in the right number', () => {
    expect(recordHeadline({ id: 'photo', missing: 30, total: 100 }, 100, 'en'))
      .toBe('30 of 100 artists have no photo on Wikidata yet');
    expect(recordHeadline({ id: 'site', missing: 1, total: 12 }, 12, 'en'))
      .toBe('1 of 12 artists has no official site on Wikidata yet');
    expect(recordHeadline({ id: 'photo', missing: 30, total: 100 }, 100, 'es'))
      .toBe('30 de 100 artistas todavía no tienen foto en Wikidata');
    expect(recordHeadline({ id: 'photo', missing: 30, total: 100 }, 100, 'he'))
      .toBe('ל־30 מתוך 100 האמנים עדיין אין תמונה ב־Wikidata');
    expect(recordHeadline({ id: 'members', missing: 21, total: 100 }, 100, 'es'))
      .toBe('21 de 100 fichas todavía no dicen quién toca qué');
  });

  it('tells a dark record from a fully lit one', () => {
    for (const lang of LANGS) {
      expect(recordHeadline(null, 0, lang)).not.toBe(recordHeadline(null, 5, lang));
    }
  });

  it('writes days the way each language counts them', () => {
    expect([0, 1, 27].map(days => daysLater(days, 'en'))).toEqual(['The same day', '1 day later', '27 days later']);
    expect([1, 2, 8, 27].map(days => daysLater(days, 'he')))
      .toEqual(['אחרי יום', 'אחרי יומיים', 'אחרי 8 ימים', 'אחרי 27 יום']);
  });
});

describe('dated layers', () => {
  const freshness: SnapshotFreshness = {
    observedFrom: '2015-03-01',
    observedThrough: '2026-08-06',
    datasetGeneratedAt: '2026-08-06T21:44:39.498Z',
    enrichmentGeneratedAt: '2026-07-29T00:00:00.000Z',
    recentPulseSyncedAt: '2026-07-02',
    liveConnection: false,
  };

  it('orders them by local calendar day and counts the days between', () => {
    expect(readDateStops(freshness, 'Asia/Jerusalem')).toEqual([
      { id: 'pulse', day: '2026-07-02', daysLater: null },
      { id: 'enrichment', day: '2026-07-29', daysLater: 27 },
      { id: 'listening', day: '2026-08-06', daysLater: 8 },
      { id: 'archive', day: '2026-08-07', daysLater: 1 },
    ]);
  });

  it('leaves out a layer without a readable date', () => {
    const stops = readDateStops({
      ...freshness, observedThrough: null, enrichmentGeneratedAt: null, recentPulseSyncedAt: null, datasetGeneratedAt: 'soon',
    }, 'Asia/Jerusalem');
    expect(stops).toEqual([]);
  });
});

describe('review queue', () => {
  const item = (name: string, gaps: ArtistEnrichmentQueueItem['gaps']) => ({
    name, gaps, rank: 1, plays: 10, score: 40, priority: 'medium', profileStatus: 'matched',
    releaseGroupCount: 1, hasWikidata: false, hasMembersOrRoles: false, hasOfficialLinks: false, hasImage: false,
  }) satisfies ArtistEnrichmentQueueItem;

  it('does not report members as missing when the file already names them', () => {
    const lineUp: ArtistFile = {
      ...NAME_ONLY,
      bandMembers: [{ name: 'Someone', roles: [], begin: null, end: null, current: true }],
    };
    const queue = readQueue([
      item('Band', ['missing_wikidata', 'missing_member_or_role']),
      item('Only members', ['missing_member_or_role']),
      item('Solo', ['missing_member_or_role']),
    ], catalog({ Band: lineUp, 'Only members': lineUp, Solo: NAME_ONLY }), () => false);
    expect(queue.map(entry => [entry.name, entry.gaps])).toEqual([
      ['Band', ['missing_wikidata']],
      ['Solo', ['missing_member_or_role']],
    ]);
  });

  it('does not ask for a public image the museum already shows', () => {
    const queue = readQueue(
      [item('Pictured', ['missing_wikidata', 'missing_image']), item('Unseen', ['missing_image'])],
      catalog({ Pictured: NAME_ONLY, Unseen: NAME_ONLY }),
      name => name === 'Pictured',
    );
    expect(queue.map(entry => entry.gaps)).toEqual([['missing_wikidata'], ['missing_image']]);
  });
});

describe('source signals', () => {
  const source = {
    source_type: 'spotify', lastfm_plays: 0, spotify_plays: 500, youtube_plays: 0, apple_music_plays: 0,
    listenbrainz_plays: 0, overlap_unique_tracks: 0, spotify_skips: 0, spotify_short_plays: 0,
  } as unknown as SourceSummary;
  const data = { countries: [], top_artists: [], top_tracks: [], platform_breakdown: [] } as unknown as MusicDnaData;

  it('never prints a zero for a service nobody imported, and keeps a measured zero', () => {
    const signals = new Map(readSignals(data, source).map(signal => [signal.label, signal]));
    expect(signals.get('lastfmLabel')).toMatchObject({ value: null, kind: 'unavailable' });
    expect(signals.get('spotifyLabel')).toMatchObject({ value: 500, kind: 'exact' });
    expect(signals.get('skipsLabel')).toMatchObject({ value: 0, kind: 'exact' });
    expect(signals.get('overlapLabel')).toMatchObject({ value: null, kind: 'unavailable' });
    expect(signals.has('appleMusicLabel')).toBe(false);
  });

  it('keeps the heuristic score inside its declared range', () => {
    expect(completenessScore(data, source)).toBe(66);
    expect(completenessScore(data, { ...source, source_type: 'unknown' })).toBe(52);
  });

  it('grades a metric by where its plays came from', () => {
    expect(metricConfidence('listeningTime', 'lastfm', true)).toBe('estimated');
    expect(metricConfidence('listeningTime', 'spotify', true)).toBe('exact');
    expect(metricConfidence('matchRate', 'youtube', false)).toBe('unavailable');
  });
});

describe('figures', () => {
  const show = (node: ReactElement, lang: Lang = 'en') => {
    window.localStorage.setItem('nml_lang', lang);
    return render(<AppProvider><StudioRoom className="ev-room">{node}</StudioRoom></AppProvider>);
  };
  const noPhoto: ArtistFile = { ...FULL, wikidata: { ...wikidata, images: [] } };
  const checks = readChecks(readArtists([artist('A', 75), artist('B', 25)], catalog({ A: FULL, B: noPhoto })));

  it('gives every groove its exact figure in a list in the same order', () => {
    const { container } = show(
      <RecordSpread
        checks={checks}
        cover={{ artist: 'A', title: 'First', kind: 'album' }}
        totalPlays={400}
        catalogDay="Aug 7, 2026"
        detailed
      />,
    );
    expect(screen.getByRole('heading', { level: 2, name: '1 of 2 artists has no photo on Wikidata yet' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /A record with 8 grooves/ })).toHaveClass('nova-data-ltr');

    const rows = screen.getAllByRole('listitem');
    expect(rows.map(row => row.querySelector('.qual-checks__value')?.textContent))
      .toEqual(checks.map(item => outOf(item.have, item.total, 'en')));
    const arcs = [...container.querySelectorAll('.qual-record__arc')];
    expect(arcs.map(arc => arc.getAttribute('data-check'))).toEqual(checks.map(item => item.id));
    expect(arcs.map(arc => arc.getAttribute('stroke-dasharray'))).toEqual(checks.map(item => `${item.ratio * 100} 100`));
    expect(screen.getByText('Release groups on MusicBrainz')).toBeInTheDocument();
    expect(screen.getByText(/hold 100 of the 400 plays in this archive.*Catalog dated Aug 7, 2026\./)).toBeInTheDocument();
  });

  it('marks the widest gap with words, not only with its light', () => {
    const { container } = show(
      <RecordSpread checks={checks} cover={null} totalPlays={100} catalogDay={null} detailed={false} />,
    );
    const row = screen.getByText(checkLabel('photo', 'en')).closest('li') as HTMLElement;
    expect(within(row).getByText('The widest gap')).toBeInTheDocument();
    expect(container.querySelectorAll("[data-focus='true'].qual-record__arc")).toHaveLength(1);
    expect(screen.queryByText(/On the label/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Nova does not check the rest|Catalog dated/)).not.toBeInTheDocument();
    expect(screen.queryByText('Release groups on MusicBrainz')).not.toBeInTheDocument();
  });

  it('leaves the record dark when nobody is known', () => {
    const dark = readChecks(readArtists([artist('A', 3), artist('B', 1)], catalog({})));
    const { container } = show(
      <RecordSpread checks={dark} cover={null} totalPlays={4} catalogDay={null} detailed={false} />,
    );
    expect(container.querySelectorAll('.qual-record__arc')).toHaveLength(0);
    expect(screen.getAllByText('0 of 2').length).toBeGreaterThan(0);
  });

  it('prints each blank sleeve with its artist and plays and names its button', () => {
    const opening = readOpening(readArtists([artist('Jordyne', 355), artist('Mooki', 1)], catalog({})));
    if (opening.kind !== 'unknown') throw new Error('Both artists are strangers to this catalog.');
    const { container } = show(<BlankSleeves sleeves={opening} />);
    expect(screen.getByRole('button', { name: `Open the ${isolate('Jordyne')} room, 355 plays` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Open the ${isolate('Mooki')} room, 1 play` })).toBeInTheDocument();
    const [first] = container.querySelectorAll('.ev-tile__type');
    expect(first).toHaveAttribute('data-title', 'Jordyne');
    expect(first).toHaveAttribute('data-artist', '355 plays');
  });
});
