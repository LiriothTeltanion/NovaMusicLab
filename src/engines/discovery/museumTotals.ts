/**
 * The same answers for a museum that publishes totals instead of listens. It
 * never speaks of sessions: its threads are documented facts about the artists,
 * and its reasons are read from the yearly, daily and per-song totals.
 */
import type { MusicDnaData, TopArtist } from '../../types';
import { getArchiveNeighbors, getDocumentedArtistConnections } from '../../utils/artistConnections';
import { arrangeConstellation } from './constellation';
import type {
  ArtistFocus,
  ArtistLink,
  ArtistMap,
  Companion,
  DiscoveryArtist,
  DiscoveryHeadline,
  DiscoveryOverview,
  DiscoverySource,
  MapFrame,
  SetList,
  SetListEntry,
  SetListKind,
  Suggestion,
  TotalsReason,
  YearReading,
} from './model';
import { createNameSearch } from './nameSearch';

const COMPANIONS = 6;
const MAP_CANDIDATES = 48;
const SET_LIST_LENGTH = 15;
const MAX_STYLES = 3;
const THREADS_PER_ARTIST = 3;
/** A share below this says nothing special about one record or one song. */
const NOTABLE_SHARE = 0.2;

const LINK_RANK: Record<ArtistLink['kind'], number> = {
  'same-identity': 0,
  'shared-member': 1,
  'shared-style': 2,
  sessions: 3,
};

function linkStrength(link: ArtistLink): number {
  if (link.kind === 'same-identity') return 1;
  if (link.kind === 'shared-member') return 0.85;
  return link.kind === 'shared-style' ? 0.2 + 0.15 * Math.min(MAX_STYLES, link.styles.length) : 0.5;
}

export function createTotalsSource(data: MusicDnaData): DiscoverySource {
  const artists = data.top_artists;
  const byName = new Map(artists.map(artist => [artist.name, artist]));
  const findArtist = createNameSearch(artists.map(({ name }) => ({ key: name, name })));
  const totalPlays = data.core_metrics.total_plays;
  const describe = ({ name, plays }: TopArtist): DiscoveryArtist => ({ key: name, name, plays });
  const eras = [...data.yearly_eras].sort((a, b) => a.year - b.year);
  const lastYear = eras[eras.length - 1]?.year;

  const companionsOf = (() => {
    const cache = new Map<string, Companion[]>();
    return (name: string): Companion[] => {
      const known = cache.get(name);
      if (known) return known;
      const documented = getDocumentedArtistConnections(data, name, COMPANIONS);
      const neighbours = getArchiveNeighbors(data, name, documented.map(({ artist }) => artist.name), COMPANIONS);
      const companions: Companion[] = [
        ...documented.map(({ artist, kind, sharedMembers }): Companion => ({
          artist: describe(artist),
          link: kind === 'same-identity' ? { kind } : { kind, members: sharedMembers },
        })),
        ...neighbours
          .filter(({ sharedGenres }) => sharedGenres.length > 0)
          .map(({ artist, sharedGenres }): Companion => ({
            artist: describe(artist),
            link: { kind: 'shared-style', styles: sharedGenres.slice(0, MAX_STYLES) },
          })),
      ].slice(0, COMPANIONS);
      cache.set(name, companions);
      return companions;
    };
  })();

  const ledYears = (name: string) => eras.filter(era => era.top_artist === name).map(era => era.year);

  /** Facts about one artist that the totals can prove, most telling first. */
  const reasonsFor = (artist: TopArtist): TotalsReason[] => {
    const reasons: TotalsReason[] = [];
    const years = ledYears(artist.name);
    if (years.length) reasons.push({ kind: 'led-years', evidence: { years } });
    const day = [...data.obsessions]
      .filter(obsession => obsession.artist === artist.name)
      .sort((a, b) => b.count - a.count)[0];
    if (day) reasons.push({ kind: 'stuck-day', evidence: { track: day.track, date: day.date, count: day.count } });
    const record = data.top_albums.find(album => album.artist === artist.name);
    if (record && record.plays >= artist.plays * NOTABLE_SHARE) {
      reasons.push({ kind: 'one-record', evidence: { album: record.title, plays: record.plays, totalPlays: artist.plays } });
    }
    const song = data.top_tracks.find(track => track.artist === artist.name);
    if (song && song.plays >= artist.plays * NOTABLE_SHARE) {
      reasons.push({ kind: 'one-song', evidence: { track: song.title, plays: song.plays, totalPlays: artist.plays } });
    }
    reasons.push({ kind: 'share-of-plays', evidence: { plays: artist.plays, totalPlays } });
    return reasons;
  };

  const headline = (): DiscoveryHeadline | null => {
    if (artists.length === 0) return null;
    if (data.core_metrics.unique_artists === 1) return { kind: 'only-artist', artist: describe(artists[0]) };
    const leaders = new Map<string, number[]>();
    for (const era of eras) {
      if (!byName.has(era.top_artist)) continue;
      leaders.set(era.top_artist, [...(leaders.get(era.top_artist) ?? []), era.year]);
    }
    const best = [...leaders.entries()].sort((a, b) => (
      b[1].length - a[1].length || b[1][b[1].length - 1] - a[1][a[1].length - 1]
    ))[0];
    if (best && best[1].length > 1) return { kind: 'led-years', artist: describe(byName.get(best[0])!), years: best[1] };
    return { kind: 'first-artist', artist: describe(artists[0]), totalPlays };
  };

  const favouriteSong = (name: string) => data.top_tracks.find(track => track.artist === name)?.title ?? null;

  const setList = (kind: SetListKind, from?: string): SetList | null => {
    let entries: SetListEntry[] = [];
    if (kind === 'years') {
      // `top_track` is the song of the year, often by somebody else, so each
      // leader is paired with the song of their own that the museum knows.
      entries = eras.filter(era => byName.has(era.top_artist)).map(era => ({
        artistKey: era.top_artist,
        artist: era.top_artist,
        track: favouriteSong(era.top_artist),
        note: { kind: 'year', year: era.year },
      }));
    } else if (kind === 'repeat') {
      const seen = new Set<string>();
      entries = [...data.obsessions]
        .sort((a, b) => b.count - a.count)
        .filter(({ artist, track }) => {
          const id = `${artist}|||${track}`;
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .slice(0, SET_LIST_LENGTH)
        .map(({ artist, track, date, count }) => ({
          artistKey: artist, artist, track, note: { kind: 'day', date, count },
        }));
    } else if (kind === 'leaders') {
      entries = artists.slice(0, SET_LIST_LENGTH).flatMap(({ name }) => {
        const song = data.top_tracks.find(track => track.artist === name);
        return song ? [{ artistKey: name, artist: name, track: song.title, note: { kind: 'plays', plays: song.plays } }] : [];
      });
    } else if (kind === 'flow' && from && byName.has(from)) {
      entries = [byName.get(from)!, ...companionsOf(from).map(({ artist }) => byName.get(artist.key)!)]
        .map(artist => ({
          artistKey: artist.name,
          artist: artist.name,
          track: favouriteSong(artist.name),
          note: { kind: 'plays', plays: artist.plays },
        }));
      return entries.length > 1 ? { kind, from, entries } : null;
    }
    return entries.length > 1 ? { kind, entries } : null;
  };

  const map = (frame: MapFrame): ArtistMap => {
    const candidates = artists.slice(0, MAP_CANDIDATES);
    const names = new Set(candidates.map(({ name }) => name));
    const found = new Map<string, { a: string; b: string; link: ArtistLink }>();
    for (const { name } of candidates) {
      for (const { artist, link } of companionsOf(name).slice(0, THREADS_PER_ARTIST)) {
        if (!names.has(artist.key)) continue;
        const [a, b] = [name, artist.key].sort();
        const id = `${a}|||${b}`;
        const known = found.get(id);
        if (!known || LINK_RANK[link.kind] < LINK_RANK[known.link.kind]) found.set(id, { a, b, link });
      }
    }
    const links = [...found.values()].sort((x, y) => linkStrength(y.link) - linkStrength(x.link));
    const slot = new Map(candidates.map(({ name }, position) => [name, position]));
    const top = candidates[0]?.plays ?? 1;
    const { shown, places, threads } = arrangeConstellation(
      candidates.map(({ name, plays }) => ({ label: name, weight: plays / top })),
      links.map(({ a, b, link }) => ({ from: slot.get(a)!, to: slot.get(b)!, strength: linkStrength(link) })),
      frame,
      THREADS_PER_ARTIST,
    );
    const placed = shown.map(position => describe(candidates[position]));
    return {
      frame,
      artists: places.map((spot, position) => ({
        ...placed[position],
        ...spot,
        links: threads.filter(({ from, to }) => from === position || to === position).length,
      })),
      threads: threads.map(({ from, to, strength, source }) => ({
        from: placed[from].key,
        to: placed[to].key,
        link: links[source].link,
        strength,
      })),
    };
  };

  const focus = (artistKey: string): ArtistFocus | null => {
    const artist = byName.get(artistKey);
    if (!artist) return null;
    return { artist: describe(artist), companions: companionsOf(artistKey), years: [], reasons: reasonsFor(artist) };
  };

  const year = (wanted: number): YearReading | null => {
    const era = eras.find(candidate => candidate.year === wanted);
    const leader = era && byName.get(era.top_artist);
    if (!era || !leader) return null;
    // Plays per artist and year are not published, so none are claimed.
    return { year: wanted, artists: [{ artist: describe(leader), plays: null }], track: era.top_track || undefined };
  };

  const overview = (): DiscoveryOverview => {
    const used = new Set<string>();
    const take = (role: Suggestion['role'], artist: TopArtist | undefined, reasons: TotalsReason[]): Suggestion[] => {
      if (!artist || !reasons.length || used.has(artist.name)) return [];
      used.add(artist.name);
      return [{ role, artist: describe(artist), reasons }];
    };

    // Whoever led an early year and no later one is the closest thing to a
    // silent favourite that yearly totals can prove.
    const pastLeaders = eras
      .filter(era => lastYear !== undefined && era.year <= lastYear - 3)
      .map(era => byName.get(era.top_artist))
      .filter((artist): artist is TopArtist => artist !== undefined)
      .filter((artist, position, all) => all.indexOf(artist) === position)
      .filter(artist => Math.max(...ledYears(artist.name)) <= lastYear - 3)
      .reverse();

    const current = artists[0] && companionsOf(artists[0].name)
      .map(({ artist, link }) => ({ artist: byName.get(artist.key), link }))
      .find(({ artist }) => artist && !pastLeaders.includes(artist));
    const suggestions = [
      ...take('next', current?.artist, current
        ? [{ kind: 'linked', evidence: { withArtist: artists[0].name, link: current.link } }, ...reasonsFor(current.artist!)]
        : []),
      ...take('wake', pastLeaders[0], pastLeaders[0] ? reasonsFor(pastLeaders[0]) : []),
    ];
    // One intense day and few plays overall: a song that hides an artist.
    const quiet = [...data.obsessions]
      .map(({ artist }) => byName.get(artist))
      .filter((artist): artist is TopArtist => artist !== undefined && !used.has(artist.name))
      .sort((a, b) => a.plays - b.plays)[0];
    suggestions.push(...take('deeper', quiet, quiet ? reasonsFor(quiet).filter(({ kind }) => kind !== 'led-years') : []));

    return {
      basis: 'totals',
      totals: { plays: totalPlays, artists: data.core_metrics.unique_artists, sessions: null },
      range: data.snapshot_freshness?.observedFrom && data.snapshot_freshness.observedThrough
        ? { first: data.snapshot_freshness.observedFrom, last: data.snapshot_freshness.observedThrough }
        : null,
      headline: headline(),
      suggestions,
      asleep: pastLeaders.slice(1, 7).flatMap(artist => take('wake', artist, reasonsFor(artist))),
      setLists: (['years', 'repeat', 'leaders'] as const).flatMap(kind => {
        const list = setList(kind);
        return list ? [list] : [];
      }),
    };
  };

  return { basis: 'totals', overview, map, focus, setList, findArtist, year };
}
