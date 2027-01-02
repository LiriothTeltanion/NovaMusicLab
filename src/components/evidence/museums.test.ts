import { describe, expect, it } from 'vitest';
import musicData from '../../data/music_dna_compiled.json';
import type { ArtistGenreCatalogEntry, MusicDnaData, TopAlbum, TopArtist, TopTrack } from '../../types';
import { compareArtistOverlap, compareCoreMetrics } from '../../utils/museumCompare';
import {
  artistRooms,
  byCommonGround,
  formatChange,
  formatOverlap,
  formatShare,
  meetingCouples,
  meetingRow,
  readCompanion,
  readOpening,
  readPair,
  readSolo,
  readWings,
  storyIn,
} from './museums';
import {
  companionHeadline,
  comparedHeadline,
  meetingHeadline,
  openingHeadline,
  pairHeadline,
  sizeHeadline,
  soloHeadline,
  wingsHeadline,
} from './museumsHeadlines';
import { isolate } from './stories';

const flagship = musicData as unknown as MusicDnaData;
const LANGS = ['en', 'es', 'he'] as const;
const plain = (text: string) => text.replaceAll(/[\u2068\u2069]/g, '').replaceAll('\u00a0', ' ');

interface MuseumSeed {
  artists?: Array<[name: string, plays: number, genre?: string, country?: string]>;
  albums?: Array<[artist: string, title: string, plays: number]>;
  songs?: Array<[artist: string, title: string, plays: number]>;
  total?: number;
  unique?: number;
  catalog?: ArtistGenreCatalogEntry[];
}

function museum({ artists = [], albums = [], songs = [], total, unique, catalog }: MuseumSeed): MusicDnaData {
  const topArtists: TopArtist[] = artists.map(([name, plays, genre = '', country = '']) => ({ name, plays, genre, country }));
  const sum = artists.reduce((plays, artist) => plays + artist[1], 0);
  return {
    core_metrics: { total_plays: total ?? sum, unique_artists: unique ?? artists.length },
    top_artists: topArtists,
    top_albums: albums.map(([artist, title, plays]): TopAlbum => ({ artist, title, plays })),
    top_tracks: songs.map(([artist, title, plays]): TopTrack => ({ artist, title, plays, genre: '' })),
    yearly_eras: [],
    obsessions: [],
    artist_genre_catalog: catalog,
  } as unknown as MusicDnaData;
}

/** Everything the room reads before it can write a sentence about two museums. */
function face(a: MusicDnaData, b: MusicDnaData) {
  const overlap = compareArtistOverlap(a, b);
  const wings = readWings(a, b, overlap);
  return { overlap, wings, finding: readPair(a, b, overlap, wings) };
}

describe('one museum', () => {
  it('opens with its most played record and a sentence about the same artist', () => {
    const data = museum({
      artists: [['Leader', 300], ['Keeper', 100]],
      albums: [['Keeper', 'The One', 80], ['Leader', 'Many', 60]],
    });
    const opening = readOpening(data);
    expect(opening.record).toMatchObject({ artist: 'Keeper', title: 'The One', kind: 'album', plays: 80 });
    expect(plain(openingHeadline(opening, 'en'))).toBe('80% of all Keeper plays come from one record, The One');
  });

  it('puts a song on the sleeve when the archive keeps no albums, and a name when it keeps neither', () => {
    const songs = readOpening(museum({ artists: [['Solo', 9]], songs: [['Solo', 'Hit', 5]] }));
    expect(songs.record).toMatchObject({ title: 'Hit', kind: 'track' });
    const bare = readOpening(museum({ artists: [['Solo', 9]] }));
    expect(bare.record).toBeNull();
    expect(bare.story?.name).toBe('Solo');
  });

  it('speaks of the record itself when its artist is outside the top list', () => {
    const opening = readOpening(museum({ artists: [['Other', 9]], albums: [['Hidden', 'Gem', 7]] }));
    expect(opening.story).toBeNull();
    expect(plain(openingHeadline(opening, 'es'))).toBe('El disco que más suena en este museo es Gem, de Hidden');
  });

  it('introduces the leader next, or the runner-up when the sleeve is already theirs', () => {
    const other = museum({ artists: [['Leader', 300], ['Keeper', 100]], albums: [['Keeper', 'The One', 80]] });
    expect(readCompanion(other, readOpening(other))?.story.name).toBe('Leader');
    const own = museum({ artists: [['Leader', 300], ['Keeper', 100]], albums: [['Leader', 'Big', 200]] });
    expect(readCompanion(own, readOpening(own))?.story.name).toBe('Keeper');
  });

  it('says so when the whole archive is one artist', () => {
    const data = museum({ artists: [['Only', 40]], albums: [['Only', 'Ever', 40]] });
    const companion = readCompanion(data, readOpening(data));
    expect(companion).toMatchObject({ alone: true });
    expect(plain(companionHeadline(companion!, 'es'))).toBe('Todo lo que suena en este museo es de Only');
    // A list of one from a bigger archive proves nothing about the rest.
    const cut = museum({ artists: [['Only', 40]], albums: [['Only', 'Ever', 40]], unique: 12 });
    expect(readCompanion(cut, readOpening(cut))).toBeNull();
  });

  it('has a sentence for an empty archive in every language', () => {
    const opening = readOpening(museum({}));
    expect(opening).toEqual({ record: null, story: null });
    for (const lang of LANGS) expect(openingHeadline(opening, lang)).toMatch(/\S/);
    expect(readCompanion(museum({}), opening)).toBeNull();
  });
});

describe('the sentence over two museums', () => {
  it('notices first that both sleeves are the same record, however it is spelled', () => {
    const { finding, wings } = face(
      museum({ artists: [['Band', 9], ['A', 1]], albums: [['Band', 'Déjà Vu', 9], ['A', 'X', 1]] }),
      museum({ artists: [['band', 5], ['B', 2]], albums: [['band', 'Deja Vu', 5], ['B', 'Y', 2]] }),
    );
    expect(finding.kind).toBe('same-record');
    expect(plain(pairHeadline(finding, 'es'))).toBe('El disco más oído es el mismo en los dos museos, Déjà Vu de Band');
    // The next spread is about the same artist, so it must not tell it again.
    expect(plain(meetingHeadline(meetingRow(finding, wings)!, finding, 'en')))
      .toBe('Band takes up 90% of museum A and 71.4% of museum B');
  });

  it('does not call a record the most played when another one ties with it', () => {
    const { finding } = face(
      museum({ artists: [['Band', 2], ['A', 1]], albums: [['Band', 'Same', 1], ['A', 'X', 1]] }),
      museum({ artists: [['Other', 5], ['Band', 2]], albums: [['Band', 'Same', 2]] }),
    );
    expect(finding).toMatchObject({ kind: 'bridge', name: 'Band', playsA: 2, playsB: 2 });
  });

  it('names the artist both museums play the most', () => {
    const { finding } = face(
      museum({ artists: [['Björk', 9], ['A', 1]] }),
      museum({ artists: [['bjork', 4], ['B', 1]] }),
    );
    expect(plain(pairHeadline(finding, 'en'))).toBe('Nobody is played more than Björk in either museum');
    expect(plain(pairHeadline(finding, 'es'))).toBe('Nadie suena más que Björk en ninguno de los dos museos');
    expect(pairHeadline(finding, 'he')).toContain(isolate('Björk'));
  });

  it('otherwise picks the artist with the most common ground, not the biggest sum', () => {
    const { finding, overlap } = face(
      museum({ artists: [['Giant', 900], ['Both', 300], ['A', 100]] }),
      museum({ artists: [['B', 50], ['Both', 30], ['Giant', 1]] }),
    );
    expect(overlap.shared[0].name).toBe('Giant');
    expect(plain(pairHeadline(finding, 'en'))).toBe('Both plays in both museums: 300 times in A and 30 times in B');
    expect(plain(pairHeadline({ kind: 'bridge', name: 'Both', playsA: 1, playsB: 1200 }, 'es')))
      .toBe('Both suena en los dos museos: una vez en el A y 1.200 veces en el B');
  });

  it('only says that no artist repeats when both catalogues are complete', () => {
    const a = museum({ artists: [['North', 9], ['A', 1]] });
    const b = museum({ artists: [['South', 8], ['B', 1]] });
    expect(plain(pairHeadline(face(a, b).finding, 'en')))
      .toBe('North leads one museum, South the other, and no artist plays in both');
    const cut = museum({ artists: [['South', 8], ['B', 1]], unique: 400 });
    expect(plain(pairHeadline(face(a, cut).finding, 'en')))
      .toBe('North leads one museum, South the other, and no name on view repeats');
  });

  it('says how many names were compared when none repeats', () => {
    const one = museum({ artists: [['North', 9]] });
    const many = museum({ artists: [['South', 8], ['B', 1]] });
    expect(comparedHeadline(compareArtistOverlap(many, one), 'es')).toBe('Se compararon 2 nombres del museo A con 1 del museo B');
    expect(comparedHeadline(compareArtistOverlap(one, many), 'en')).toBe('1 name from museum A was checked against 2 from museum B');
  });

  it('calls nobody a leader when the first two tie', () => {
    const { finding } = face(
      museum({ artists: [['North', 3], ['A', 3]] }),
      museum({ artists: [['South', 8], ['B', 1]] }),
    );
    expect(finding).toEqual({ kind: 'apart', leaders: null, certain: true });
    expect(pairHeadline(finding, 'es')).toBe('Ningún artista suena en los dos museos');
  });

  it('says which museum is silent instead of comparing with nothing', () => {
    const heard = museum({ artists: [['North', 9]] });
    expect(pairHeadline(face(museum({}), heard).finding, 'es')).toBe('Solo el museo B tiene música para comparar');
    expect(pairHeadline(face(museum({}), museum({})).finding, 'en')).toBe('Neither museum has music yet');
  });
});

describe('wings', () => {
  const a = museum({
    artists: [['Both', 300, 'Rock', 'Unknown'], ['Also', 100], ['Mine', 90]],
    albums: [['Both', 'First', 200], ['Both', 'Second', 20]],
  });
  const near = museum({
    artists: [['Both', 150, 'Pop', 'France'], ['Also', 120, 'Unclassified']],
    albums: [['Both', 'Second', 90]],
    songs: [['Also', 'Hit', 60]],
  });

  it('draws plays on one scale when the museums are of a similar size', () => {
    const { wings } = face(a, near);
    expect(wings.mode).toBe('plays');
    expect(wings.rows.map(row => [row.name, row.a.length, row.b.length]))
      .toEqual([['Both', 1, 0.5], ['Also', 100 / 300, 0.4]]);
  });

  it('switches to the part of each museum when one is several times bigger', () => {
    const { wings } = face(a, museum({ artists: [['Both', 30], ['Also', 10], ['Theirs', 10]] }));
    expect(wings).toMatchObject({ mode: 'share', bigger: 'a', factor: 9 });
    const both = wings.rows.find(row => row.name === 'Both')!;
    expect(both.a.share).toBeCloseTo(300 / 490);
    expect(both.b.share).toBeCloseTo(0.6);
    // Ten times fewer plays, and yet almost as big a part of its own museum.
    expect(both.a.length).toBe(1);
    expect(both.b.length).toBeCloseTo(0.6 / (300 / 490));
  });

  it('shows the record each museum plays most, a song without one, and nothing invented', () => {
    const [both, also] = face(a, near).wings.rows;
    expect([both.a.record?.title, both.b.record?.title]).toEqual(['First', 'Second']);
    expect(also.a.record).toBeNull();
    expect(also.b.record).toMatchObject({ title: 'Hit', kind: 'track' });
    expect(both).toMatchObject({ genre: 'Rock', country: 'France' });
    expect(also).toMatchObject({ genre: '', country: '' });
  });

  it('asks the full catalogue only for what the top lists do not know', () => {
    const catalog = [{
      artistKey: 'Deep', name: 'Deep', plays: 2, automaticGenre: 'Ambient', automaticFamily: 'Ambient', country: 'Japan', source: 'catalog' as const,
    }];
    const { wings } = face(
      museum({ artists: [['Top', 9]], catalog, unique: 1 }),
      museum({ artists: [['Deep', 3]] }),
    );
    expect(wings.rows).toHaveLength(1);
    expect(wings.rows[0]).toMatchObject({ name: 'Deep', genre: 'Ambient', country: 'Japan' });
  });

  it('puts the couple the headline names first', () => {
    const { wings, finding } = face(
      museum({ artists: [['Same', 50], ['Wide', 49]] }),
      museum({ artists: [['Same', 10], ['Wide', 10]] }),
    );
    expect(finding.kind).toBe('same-leader');
    expect(meetingCouples(finding, wings, 1).map(row => row.name)).toEqual(['Same']);
    expect(byCommonGround(wings.rows)).toHaveLength(2);
    expect(storyIn(a, 'both')?.name).toBe('Both');
    expect(storyIn(a, 'nobody')).toBeNull();
  });

  it('counts which museum the shared artists lean to', () => {
    const { wings } = face(a, near);
    expect(wingsHeadline(wings, 2, 'es')).toBe('Los 2 artistas en común no se inclinan por ninguno de los dos museos');
    const lean = { ...wings, rows: wings.rows.slice(0, 1) };
    expect(wingsHeadline(lean, 1, 'en')).toBe('The one artist in common plays more in museum A');
    expect(wingsHeadline({ ...lean, rows: [lean.rows[0], lean.rows[0]] }, 2, 'es'))
      .toBe('Los 2 artistas en común suenan más en el museo A');
    const three = { ...wings, rows: [wings.rows[0], wings.rows[0], wings.rows[1]] };
    expect(wingsHeadline(three, 3, 'en')).toBe('2 of the 3 artists in common play more in museum A');
    // The chart is cut, so the sentence says what it counted.
    expect(wingsHeadline(three, 40, 'en')).toBe('2 of the 3 most played artists in common play more in museum A');
    expect(wingsHeadline({ ...three, mode: 'share' }, 3, 'es')).toMatch(/pesan? más en el museo/);
  });

  it('tells how each museum plays the artist they meet in', () => {
    const { wings, finding } = face(a, near);
    const [both, also] = wings.rows;
    expect(plain(meetingHeadline(both, finding, 'es'))).toBe('De Both, en el museo A suena más First y en el B, Second');
    expect(plain(meetingHeadline(also, finding, 'en'))).toBe('The Also song museum B plays most is Hit');
  });
});

it('opens only rooms that exist, under the name the ranking uses', () => {
  const roomOf = artistRooms(museum({ artists: [['Björk', 9], ['bjork', 2], ['!!!', 1]] }));
  expect(roomOf('BJORK')).toBe('Björk');
  expect(roomOf('!!!')).toBe('!!!');
  expect(roomOf('Radiohead')).toBeNull();
});

describe('what only one museum plays', () => {
  const both = (a: MuseumSeed, b: MuseumSeed) => compareArtistOverlap(museum(a), museum(b));

  it('claims "only" from complete lists and speaks of the names on view otherwise', () => {
    const a: MuseumSeed = { artists: [['Shared', 5], ['Mine', 4]] };
    const b: MuseumSeed = { artists: [['Shared', 5], ['Iris', 3]] };
    expect(plain(soloHeadline(both(a, b), 'es'))).toBe('Solo el museo A tiene a Mine, y solo el B tiene a Iris');
    expect(plain(soloHeadline(both(a, { ...b, unique: 900 }), 'es')))
      .toBe('Entre los nombres a la vista, solo el museo A tiene a Mine y solo el B a Iris');
  });

  it('notices when one museum fits inside the other, or both are the same', () => {
    const wide: MuseumSeed = { artists: [['Shared', 5], ['Mine', 4]] };
    const small: MuseumSeed = { artists: [['Shared', 5]] };
    expect(soloHeadline(both(wide, small), 'en')).toBe('Every artist in museum B also plays in museum A');
    expect(soloHeadline(both(wide, { ...small, unique: 30 }), 'en'))
      .toBe('Every name on view from museum B also plays in museum A');
    expect(soloHeadline(both(small, small), 'en')).toBe('Both museums hold exactly the same artists');
  });

  it('never praises an empty museum for fitting inside the other', () => {
    const some: MuseumSeed = { artists: [['Shared', 5]] };
    expect(soloHeadline(both({}, some), 'es')).toBe('Todos los artistas de aquí vienen del museo B');
    expect(soloHeadline(both(some, {}), 'en')).toBe('Every artist here comes from museum A');
    expect(soloHeadline(both({}, {}), 'en')).toBe('There are no artists to show yet');
  });

  it('brings each artist with the record that museum keeps', () => {
    const data = museum({ artists: [['Mine', 4, 'Unclassified', 'Chile']], albums: [['Mine', 'Mío', 3]] });
    expect(readSolo(data, data.top_artists)).toEqual([{
      name: 'Mine', plays: 4, genre: '', country: 'Chile',
      record: { artist: 'Mine', title: 'Mío', plays: 3, kind: 'album' },
    }]);
  });
});

describe('sizes', () => {
  const plays = (a: number, b: number) => compareCoreMetrics(museum({ total: a }), museum({ total: b }))[0];

  it('never claims more than the count', () => {
    expect(sizeHeadline(plays(83, 82_661), 'es')).toBe('Por cada reproducción del museo A hay más de 995 en el museo B');
    expect(sizeHeadline(plays(400, 100), 'en')).toBe('For every play in museum B there are 4 in museum A');
    expect(sizeHeadline(plays(1000, 1005), 'en')).toBe('Both museums hold almost the same number of plays');
    expect(sizeHeadline(plays(7, 7), 'en')).toBe('Both museums hold the same number of plays');
    expect(sizeHeadline(plays(0, 7), 'es')).toBe('Todas las reproducciones están en el museo B');
    expect(sizeHeadline(plays(0, 0), 'es')).toBe('Todavía no hay reproducciones que medir');
  });

  it('says the very figure that the first bar prints', () => {
    const more = plays(50_476, 82_661);
    expect(plain(sizeHeadline(more, 'es'))).toBe('En el museo B hay un 63,8 % más de reproducciones que en el museo A');
    expect(plain(formatChange(more.diffPct, 'es'))).toBe('+63,8 %');
    const fewer = plays(82_661, 50_476);
    expect(plain(sizeHeadline(fewer, 'en'))).toBe('There are 38.9% fewer plays in museum B than in museum A');
    expect(plain(formatChange(fewer.diffPct, 'en'))).toBe('-38.9%');
  });

  it('formats shares and changes without a false zero', () => {
    expect(plain(formatShare(0.482, 'es'))).toBe('48,2 %');
    expect(plain(formatShare(0.00001, 'en'))).toBe('<0.1%');
    expect(formatShare(0, 'en')).toBe('0%');
    expect(formatOverlap(0, 3, 'es')).toBe('Menos del 0,1');
    expect(formatOverlap(0, 0, 'es')).toBe('0');
    expect(formatOverlap(4.2, 9, 'es')).toBe('4,2');
    expect(plain(formatChange(4097.1, 'es'))).toBe('+4.097,1 %');
    expect(formatChange(null, 'en')).toBe('—');
  });
});

it('writes every sentence of every kind of archive without a gap', () => {
  const archives = [
    flagship,
    museum({}),
    museum({ artists: [['Only', 1]] }),
    museum({ artists: [['Only', 2]], songs: [['Only', 'Hit', 2]] }),
    museum({ artists: [['Bring Me the Horizon', 3], ['הדג נחש', 2]], albums: [['הדג נחש', 'לזוז', 2]], total: 5 }),
    museum({ artists: [['Deafheaven', 4], ['!!!', 2]], albums: [['Deafheaven', 'Infinite Granite', 4]], unique: 50 }),
  ];
  for (const lang of LANGS) {
    for (const a of archives) {
      const opening = readOpening(a);
      const sentences = [openingHeadline(opening, lang)];
      const companion = readCompanion(a, opening);
      if (companion) sentences.push(companionHeadline(companion, lang));
      for (const b of archives) {
        const { overlap, wings, finding } = face(a, b);
        sentences.push(pairHeadline(finding, lang), soloHeadline(overlap, lang));
        sentences.push(sizeHeadline(compareCoreMetrics(a, b)[0], lang));
        if (wings.rows.length) sentences.push(wingsHeadline(wings, overlap.sharedCount, lang));
        const meeting = meetingRow(finding, wings);
        if (meeting) sentences.push(meetingHeadline(meeting, finding, lang));
      }
      for (const sentence of sentences) {
        expect(sentence).toMatch(/\S/);
        expect(sentence).not.toMatch(/undefined|NaN|null|\[object/);
      }
    }
  }
});
