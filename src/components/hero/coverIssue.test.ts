import { describe, expect, it } from 'vitest';

import type { MusicDnaData } from '../../types';
import facts from '../../data/cover_artist_facts.json';
import { buildCoverIssue } from './coverIssue';

type Source = NonNullable<Parameters<typeof buildCoverIssue>[0]>;
const artist = (name: string, plays: number, genre = '') => ({ name, plays, genre }) as MusicDnaData['top_artists'][number];
const source = (extra: Partial<Record<keyof Source, unknown>> = {}) => ({
  top_artists: [artist('First Band', 60, 'Metalcore'), artist('Second Band', 30)],
  core_metrics: { total_plays: 200 },
  ...extra,
}) as Source;

describe('buildCoverIssue', () => {
  it('tells each artist only with facts the archive holds', () => {
    const issue = buildCoverIssue(source({
      top_tracks: [{ artist: 'second band', title: 'Elsewhere', plays: 12 }, { artist: 'First Band', title: 'Opener', plays: 9 }],
      top_albums: [{ artist: 'FIRST BAND', title: 'Debut', plays: 40 }],
      yearly_eras: [
        { year: 2021, plays: 50, top_artist: 'First Band' },
        { year: 2019, plays: 50, top_artist: 'first band' },
        { year: 2018, plays: 0, top_artist: 'First Band' },
      ],
    }));

    expect(issue.stories[0]).toEqual({
      name: 'First Band', plays: 60, genre: 'Metalcore',
      topTrack: { title: 'Opener', plays: 9 }, topAlbum: { title: 'Debut', plays: 40 }, yearsLed: [2019, 2021],
    });
    expect(issue.stories[1]).toMatchObject({ genre: null, topAlbum: null, yearsLed: [] });
    expect(issue.plays).toBe(90);
    expect(issue.share).toBe(45);
  });

  it('writes the headline the data supports', () => {
    const track = (name: string) => ({ top_tracks: [{ artist: name, title: 'Song', plays: 1 }] });
    expect(buildCoverIssue(source(track('Second Band'))).headline).toEqual({ kind: 'split', artist: 'First Band', trackArtist: 'Second Band' });
    expect(buildCoverIssue(source(track('first band'))).headline).toEqual({ kind: 'double', artist: 'First Band' });
    expect(buildCoverIssue(source()).headline).toEqual({ kind: 'lead', artist: 'First Band', next: 'Second Band' });
    expect(buildCoverIssue(source({ top_artists: [artist('Only', 3)] })).headline).toEqual({ kind: 'alone', artist: 'Only' });
  });

  it('stays empty without artists and hides a share it cannot know', () => {
    expect(buildCoverIssue(undefined)).toEqual({ stories: [], headline: null, plays: 0, share: null });
    expect(buildCoverIssue(source({ top_artists: [artist('  ', 9), artist('Silent', 0)] })).stories).toEqual([]);
    expect(buildCoverIssue(source({ core_metrics: { total_plays: 10 } })).share).toBeNull();
  });
});

describe('cover portraits', () => {
  it('never show a photo without its author, licence and source page', () => {
    const entries = Object.entries(facts as Record<string, { credit?: string; license?: string; page?: string }>);
    expect(entries.length).toBeGreaterThan(0);
    for (const [artistKey, fact] of entries) {
      expect(fact.credit?.trim(), artistKey).toBeTruthy();
      expect(fact.license?.trim(), artistKey).toBeTruthy();
      expect(fact.page, artistKey).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });
});
