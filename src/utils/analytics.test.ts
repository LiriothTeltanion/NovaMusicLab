import { describe, expect, it } from 'vitest';
import {
  buildMonthlyActivity,
  countryCodeToName,
  formatNumber,
  getArtistOriginGeography,
  getMonthNames,
  getNightRatio,
  getRecords,
  getSourceTelemetry,
  getTwoYearPeak,
  normalizeGenre,
} from './analytics';
import type { MusicDnaData, SourceSummary, YearlyEra } from '../types';

describe('normalizeGenre', () => {
  // The cascade is ordered substring matching - these cases lock the ordering
  // so a reordered/added branch can't silently reclassify genres app-wide.
  it('classifies overlapping substrings by the intended branch', () => {
    expect(normalizeGenre('Post-Hardcore / Soul')).toBe('Post-Hardcore');
    expect(normalizeGenre('Metalcore / Alternative')).toBe('Metalcore');
    expect(normalizeGenre('Blackgaze / Post-Metal')).toBe('Post-Metal / Blackgaze');
    expect(normalizeGenre('Melodic Death Metal / Doom Metal')).toBe('Death Metal');
    expect(normalizeGenre('Hard Rock / Glam Metal')).toBe('Hard Rock');
    expect(normalizeGenre('Progressive Metal / Djent')).toBe('Progressive Metal');
    expect(normalizeGenre('Israeli Rock / Metal')).toBe('Israeli Rock');
  });

  it('resolves the finer metal families added with the honest-data recompile', () => {
    expect(normalizeGenre('Power Metal / Speed Metal')).toBe('Power / Speed Metal');
    expect(normalizeGenre('Speed Metal / Heavy Metal')).toBe('Power / Speed Metal'); // Enforcer
    expect(normalizeGenre('Folk Metal / Power Metal')).toBe('Folk Metal'); // Saurom: folk wins over power
    expect(normalizeGenre('Emo Groove / Alt-Metal')).toBe('Alt-Metal');
    expect(normalizeGenre('Instrumental Rock / Heavy Metal')).toBe('Heavy Metal');
    expect(normalizeGenre('Synthwave / Dreampop')).toBe('Synthwave / Darksynth');
  });

  it('never relabels unknown artists as Alternative (data honesty)', () => {
    // The old fallback painted every Unclassified long-tail artist as
    // "Alternative" - ~40K plays of fabricated genre attribution.
    expect(normalizeGenre('Unclassified')).toBe('Unclassified');
    expect(normalizeGenre('Unknown')).toBe('Unclassified');
    expect(normalizeGenre('')).toBe('Unclassified');
    expect(normalizeGenre()).toBe('Unclassified');
    // A real-but-unmapped genre still groups as Alternative (a judgment, not a fabrication).
    expect(normalizeGenre('Something Totally New')).toBe('Alternative');
  });

  // A quarter of artist_meta.json - 122 artists, 3,199 plays - carried a precise
  // hand-written genre and was displayed as "Alternative" anyway, because the
  // cascade only knew this archive's metal/hardcore/synthwave core. These lock
  // the families that were added to hold the rest of the record collection.
  it('keeps genres outside the metal core out of the Alternative bucket', () => {
    expect(normalizeGenre('Reggaeton / Latin Pop')).toBe('Latin');
    expect(normalizeGenre('Corridos Tumbados / Regional Mexican')).toBe('Latin');
    expect(normalizeGenre('K-Pop / Dance Pop')).toBe('K-Pop / J-Pop');
    expect(normalizeGenre('EDM / Electro House')).toBe('Electronic / EDM');
    expect(normalizeGenre('Trip Hop / Experimental')).toBe('Electronic / EDM');
    expect(normalizeGenre('R&B / Neo Soul')).toBe('R&B / Soul');
    expect(normalizeGenre('Gothic Metal / Doom Metal')).toBe('Symphonic / Gothic Metal');
    expect(normalizeGenre('Industrial Metal / Neue Deutsche Härte')).toBe('Gothic / Industrial');
    expect(normalizeGenre('Post-Rock / Instrumental')).toBe('Post-Rock');
    expect(normalizeGenre('Atmospheric Black Metal / Folk')).toBe('Black Metal');
    expect(normalizeGenre('Modern Classical')).toBe('Classical / Orchestral');
    expect(normalizeGenre('Indie Rock / Garage Rock')).toBe('Pop / Indie');
    expect(normalizeGenre('Hardcore Punk')).toBe('Punk / New Wave');
    expect(normalizeGenre('Country')).toBe('Folk / Country');
  });

  it('resolves the ordering traps the wider taxonomy introduced', () => {
    // Regional identity outranks the generic genre beside it.
    expect(normalizeGenre('Reggaeton / Latin Hip-Hop')).toBe('Latin');
    expect(normalizeGenre('K-Pop / Hip-Hop')).toBe('K-Pop / J-Pop');
    expect(normalizeGenre('Ska / Rock Venezolano')).toBe('Latin');
    // ...but a genuine hip-hop record still reaches the hip-hop branch.
    expect(normalizeGenre('Hip-Hop / G-Funk')).toBe('Hip-Hop / Rap');

    // These six regressed when 'alternative metal' and 'grunge' were placed
    // beside the other alt-metal spellings: each label's primary genre lost to
    // a rule that ran earlier. The alt-metal rescue now runs late instead.
    expect(normalizeGenre('Alternative Rock / Post-Grunge')).toBe('Alternative Rock');
    expect(normalizeGenre('Alternative Rock / Grunge')).toBe('Alternative Rock');
    expect(normalizeGenre('Grunge / Alternative Rock')).toBe('Alternative Rock');
    expect(normalizeGenre('Melodic Death Metal / Alternative Metal')).toBe('Death Metal');
    expect(normalizeGenre('Hard Rock / Alternative Metal')).toBe('Hard Rock');
    expect(normalizeGenre('Progressive Metal / Alternative Metal')).toBe('Progressive Metal');
    // ...while a record that really is alt-metal still lands there.
    expect(normalizeGenre('Alternative Metal / Post-Grunge')).toBe('Alt-Metal');

    // Substrings that must not fire: 'garage' inside garage rock, 'chamber'
    // inside chamber pop, and 'emo' inside a longer word.
    expect(normalizeGenre('Garage Rock / Blues Rock')).toBe('Rock');
    expect(normalizeGenre('Indie Folk / Chamber Pop')).toBe('Pop / Indie');
    expect(normalizeGenre('Emo Rap / Trap')).toBe('Emo Rap / Trap');
    expect(normalizeGenre('Emo / Indie Rock')).toBe('Pop / Indie');
    // Progressive rock is not progressive metal.
    expect(normalizeGenre('Progressive Rock')).toBe('Progressive Rock');
  });
});

describe('getTwoYearPeak', () => {
  const era = (year: number, plays: number) => ({ year, plays } as YearlyEra);

  it('handles empty and single-era inputs', () => {
    expect(getTwoYearPeak([])).toEqual({ label: 'N/A', plays: 0 });
    expect(getTwoYearPeak([era(2021, 500)])).toEqual({ label: '2021', plays: 500 });
  });

  it('finds the best consecutive-year window', () => {
    const eras = [era(2019, 100), era(2020, 900), era(2021, 800), era(2022, 50)];
    expect(getTwoYearPeak(eras)).toEqual({ label: '2020-2021', plays: 1700 });
  });
});

describe('buildMonthlyActivity', () => {
  it('passes through real monthly data unmodified, flagged as measured', () => {
    const data = {
      monthly_activity: [{ year: 2021, month: 0, plays: 42 }],
      yearly_eras: [],
    } as unknown as MusicDnaData;
    const result = buildMonthlyActivity(data);
    expect(result.estimated).toBe(false);
    expect(result.rows).toEqual([{ year: 2021, month: 0, plays: 42 }]);
  });

  it('flags fabricated estimates and keeps the formula deterministic', () => {
    const data = {
      monthly_activity: undefined,
      yearly_eras: [{ year: 2021, plays: 12000 }],
    } as unknown as MusicDnaData;
    const a = buildMonthlyActivity(data);
    const b = buildMonthlyActivity(data);
    expect(a.estimated).toBe(true);
    expect(a.rows).toHaveLength(12);
    // Deterministic: same input must always produce the same estimated rows.
    expect(a.rows).toEqual(b.rows);
    // Sanity: estimates stay in the same order of magnitude as the year total.
    const total = a.rows.reduce((sum, r) => sum + r.plays, 0);
    expect(total).toBeGreaterThan(12000 * 0.8);
    expect(total).toBeLessThan(12000 * 1.2);
  });
});

describe('getRecords', () => {
  it('prefers precomputed records when present', () => {
    const data = {
      records: { longest_streak_days: 68, max_day_plays: 350 },
      sessions: [],
    } as unknown as MusicDnaData;
    expect(getRecords(data).longest_streak_days).toBe(68);
  });

  it('falls back to session-derived values with honest zeros for unknowables', () => {
    const data = {
      records: undefined,
      sessions: [
        { duration_min: 120, tracks_count: 30, start: '2021-01-01T10:00:00Z' },
        { duration_min: 300, tracks_count: 20, start: '2021-02-01T10:00:00Z' },
      ],
    } as unknown as MusicDnaData;
    const records = getRecords(data);
    expect(records.longest_session_minutes).toBe(300);
    expect(records.best_session_tracks).toBe(30);
    // Streak/max-day can't be derived from sessions alone - must stay 0, not guessed.
    expect(records.longest_streak_days).toBe(0);
    expect(records.max_day_plays).toBe(0);
  });
});

describe('getNightRatio', () => {
  it('computes the 00-05h share of a heatmap', () => {
    const heatmap = Array.from({ length: 24 }, () => Array(7).fill(0));
    heatmap[2][0] = 30; // night
    heatmap[14][0] = 70; // afternoon
    const data = { heatmap } as unknown as MusicDnaData;
    expect(getNightRatio(data)).toBe(30);
  });

  it('returns 0 for an empty heatmap instead of NaN', () => {
    const data = { heatmap: Array.from({ length: 24 }, () => Array(7).fill(0)) } as unknown as MusicDnaData;
    expect(getNightRatio(data)).toBe(0);
  });
});

describe('countryCodeToName', () => {
  it('maps known codes and passes through unknowns honestly', () => {
    expect(countryCodeToName('IL')).toBe('Israel');
    expect(countryCodeToName('RO')).toBe('Romania');
    expect(countryCodeToName('ZZ')).toBe('Unknown'); // anonymized-proxy pseudo-code
    expect(countryCodeToName('')).toBe('Unknown');
    expect(countryCodeToName(undefined)).toBe('Unknown');
    expect(countryCodeToName('XQ')).toBe('XQ'); // unmapped real-looking code passes through
  });
});

describe('getSourceTelemetry', () => {
  it('uses one raw-event denominator across every supported source', () => {
    const summary: SourceSummary = {
      source_type: 'merged',
      lastfm_plays: 50_476,
      spotify_plays: 161_898,
      youtube_plays: 1_758,
      apple_music_plays: 44,
      listenbrainz_plays: 11,
      merged_plays: 81_604,
      spotify_skips: 0,
      spotify_skip_rate_pct: 0,
      spotify_short_plays: 0,
      spotify_short_play_rate_pct: 0,
      overlap_unique_tracks: 0,
      source_note: '',
    };

    const telemetry = getSourceTelemetry(summary);
    const spotify = telemetry.segments.find(segment => segment.id === 'spotify');

    expect(telemetry.rawEvents).toBe(214_187);
    expect(telemetry.segments.map(segment => segment.id)).toEqual([
      'spotify', 'lastfm', 'youtube', 'apple_music', 'listenbrainz',
    ]);
    expect(spotify?.sharePct).toBeLessThan(100);
    expect(telemetry.segments.reduce((sum, segment) => sum + segment.sharePct, 0)).toBeCloseTo(100, 10);
    // CSSOM can serialize widths to six significant digits, but the complete
    // bar must stay normalized after that conversion.
    const serializedWidths = telemetry.segments.map(segment => Number(segment.barWidthPct.toPrecision(6)));
    expect(serializedWidths.reduce((sum, width) => sum + width, 0)).toBeCloseTo(100, 10);
    for (const segment of telemetry.segments) {
      expect(segment.barWidthPct).toBeGreaterThanOrEqual(0);
      expect(segment.barWidthPct).toBeLessThanOrEqual(100);
      expect(Math.abs(segment.barWidthPct - segment.sharePct)).toBeLessThan(0.0001);
    }
  });
});

describe('getArtistOriginGeography', () => {
  it('uses the all-history aggregate instead of the truncated top-artist list', () => {
    const data = {
      core_metrics: { total_plays: 12 },
      artist_origin_countries: [
        { country: 'United States', plays: 3 },
        { country: 'Sweden', plays: 2 },
        { country: 'United States', plays: 4 },
        { country: 'Unknown', plays: 3 },
      ],
      top_artists: [{ country: 'Finland', plays: 12 }],
    } as unknown as MusicDnaData;

    expect(getArtistOriginGeography(data)).toMatchObject({
      isCompleteHistory: true,
      countries: [
        { country: 'United States', plays: 7 },
        { country: 'Sweden', plays: 2 },
      ],
      knownOriginPlays: 9,
      unresolvedOriginPlays: 3,
      coveragePct: 75,
    });
  });

  it('keeps legacy archives viewable while identifying their top-artist fallback', () => {
    const data = {
      core_metrics: { total_plays: 12 },
      top_artists: [
        { country: 'United States', plays: 8 },
        { country: 'Sweden', plays: 4 },
      ],
    } as unknown as MusicDnaData;

    expect(getArtistOriginGeography(data)).toMatchObject({
      isCompleteHistory: false,
      countries: [
        { country: 'United States', plays: 8 },
        { country: 'Sweden', plays: 4 },
      ],
    });
  });
});

describe('locale helpers', () => {
  it('produces 12 month names in calendar order for both locales', () => {
    expect(getMonthNames('en-US')).toHaveLength(12);
    expect(getMonthNames('es-ES')).toHaveLength(12);
    expect(getMonthNames('en-US')[0].toLowerCase()).toContain('jan');
  });

  it('formats numbers per locale', () => {
    expect(formatNumber(1234.6, 'en-US')).toBe('1,235');
  });
});
