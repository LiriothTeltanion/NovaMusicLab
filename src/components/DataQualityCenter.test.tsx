import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import compiledData from '../data/music_dna_compiled.json';
import offlineKnowledgeData from '../data/offline_artist_knowledge.json';
import publicDatasetManifest from '../data/public_dataset_manifest.json';
import type { MusicDnaData } from '../types';
import { AppProvider, STRINGS, useApp } from '../context/AppContext';
import { ExperienceProvider } from '../context/ExperienceContext';
import type { Lang } from '../utils/i18n';
import DataQualityCenter from './DataQualityCenter';
import { isolate } from './evidence/stories';

const baseData = compiledData as unknown as MusicDnaData;
const offlineKnowledge = offlineKnowledgeData as unknown as {
  artists: Array<{
    name: string;
    archive: { plays: number; genre: string; country: string };
  }>;
};
const data: MusicDnaData = {
  ...baseData,
  generated_at: '2026-08-06T21:44:39.498Z',
  snapshot_freshness: {
    observedFrom: '2015-03-01',
    observedThrough: '2026-08-06',
    datasetGeneratedAt: '2026-08-06T21:44:39.498Z',
    enrichmentGeneratedAt: '2026-07-29T00:00:00.000Z',
    recentPulseSyncedAt: '2026-07-02',
    liveConnection: false,
  },
  top_artists: offlineKnowledge.artists.map(artist => ({
    name: artist.name,
    plays: artist.archive.plays,
    genre: artist.archive.genre,
    country: artist.archive.country,
  })),
  daily_plays: {
    '2015-03-01': 1,
    '2026-08-06': 1,
  },
  knowledge_summary: {
    ...baseData.knowledge_summary!,
    matched_artists: 1,
    unmatched_artists: 99,
    wikidata_profile_count: 1,
  },
};

function renderQuality(
  depth: 'guided' | 'explore' | 'deep-dive' = 'explore',
  useBundledGenreCatalog = false,
) {
  window.localStorage.setItem('nml_lang', 'en');
  window.localStorage.setItem('nml_experience_depth', depth);
  return render(
    <AppProvider>
      <ExperienceProvider>
        <DataQualityCenter data={data} useBundledGenreCatalog={useBundledGenreCatalog} />
      </ExperienceProvider>
    </AppProvider>,
  );
}

describe('DataQualityCenter trust sources', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('uses the current offline archive instead of the stale embedded summary', () => {
    renderQuality('deep-dive');

    const recognizedLabel = screen.getByText('Artists recognized');
    expect(within(recognizedLabel.parentElement as HTMLElement).getByText('100/100'))
      .toBeInTheDocument();
    // 79 after the 2026-08 refresh, up from 78. The negative assertion is the
    // point of this test and stays: 80 is the figure frozen into the dataset's
    // legacy embedded summary, so seeing it would mean the room had gone back
    // to reading the stale copy instead of the live offline archive.
    expect(screen.getByText('79 Wikidata profiles')).toBeInTheDocument();
    expect(screen.queryByText('80 Wikidata profiles')).not.toBeInTheDocument();
  });

  it('surfaces the exact observed period and analysis timezone', () => {
    renderQuality('deep-dive');

    expect(screen.getByText(/Mar 1, 2015.*Aug 6, 2026.*Asia\/Jerusalem/i))
      .toBeInTheDocument();
  });

  it('separates archive, enrichment and pulse freshness without implying a live connection', () => {
    renderQuality('explore', true);

    const freshness = screen.getByTestId('snapshot-freshness');
    expect(within(freshness).getByText('Snapshot freshness')).toBeInTheDocument();
    expect(freshness).toHaveTextContent(/Mar 1, 2015.*Aug 6, 2026/);
    expect(freshness).toHaveTextContent(/Archive generated.*Aug 7, 2026/);
    expect(freshness).toHaveTextContent(/Artist enrichment.*Jul 29, 2026/);
    expect(freshness).toHaveTextContent(/Recent Pulse synced.*Jul 2, 2026/);
    expect(freshness).toHaveTextContent('Dated snapshots · no live connection');
    expect(freshness).toHaveTextContent(
      `${publicDatasetManifest.catalogIdentity.catalogEntryCount.toLocaleString('en-US')} exact artist-name catalog entries`,
    );
    expect(freshness).toHaveTextContent(
      `${publicDatasetManifest.catalogIdentity.knownNormalizedVariantGroups.toLocaleString('en-US')} known normalized name-variant groups`,
    );
  });

  it('answers three human questions in Explore and hides cache jargon', () => {
    renderQuality('explore');

    const summary = screen.getByTestId('data-quality-friendly-summary');
    expect(within(summary).getByText('What did Nova read?')).toBeInTheDocument();
    expect(within(summary).getByText('What is still incomplete?')).toBeInTheDocument();
    expect(within(summary).getByText('What is interpreted?')).toBeInTheDocument();
    expect(screen.queryByText(/Wikidata profiles/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Asia\/Jerusalem/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Artists recognized')).not.toBeInTheDocument();
  });

});

describe('DataQualityCenter as a room', () => {
  const jordyne = isolate('Jordyne');

  /** Shows where the museum would take the visitor. */
  function Whereabouts() {
    const { activeTab, selectedArtistName } = useApp();
    return <output>{`${activeTab}: ${selectedArtistName}`}</output>;
  }

  function renderRoom(
    archive: MusicDnaData,
    { depth = 'explore', lang = 'en' }: { depth?: 'guided' | 'explore' | 'deep-dive'; lang?: Lang } = {},
  ) {
    window.localStorage.setItem('nml_lang', lang);
    window.localStorage.setItem('nml_experience_depth', depth);
    return render(
      <AppProvider>
        <ExperienceProvider>
          <DataQualityCenter data={archive} />
          <Whereabouts />
        </ExperienceProvider>
      </AppProvider>,
    );
  }

  const emptyArchive = {
    project: 'Empty',
    generated_at: '2026-08-06T21:44:39.498Z',
    core_metrics: { ...baseData.core_metrics, total_plays: 0, unique_artists: 0, unique_tracks: 0 },
    top_artists: [], top_tracks: [], top_albums: [], top_genres: [],
    yearly_eras: [], obsessions: [], countries: [], heatmap: [],
  } as unknown as MusicDnaData;

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('opens with the most played artist whose file is blank, and with the way to their room', () => {
    const { container } = renderRoom(data);

    expect(screen.getByRole('heading', {
      level: 2,
      name: `Nova knows the 100 most played artists here, but ${jordyne} is still a blank sleeve`,
    })).toBeInTheDocument();
    const wall = container.querySelector('.qual-wall') as HTMLElement;
    expect(wall).toHaveTextContent('7 of 100 sleeves are blank. The others belong to NIGHTBREAKERS and SMBDY ELSE.');
    expect(within(wall).getByRole('button', { name: `Open the ${isolate('NIGHTBREAKERS')} room` })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: `Open the ${jordyne} room, 355 plays` }));
    expect(screen.getByRole('status')).toHaveTextContent('top: Jordyne');
  });

  it('shows the record at every depth and the tables only in the deep dive', () => {
    for (const depth of ['guided', 'explore', 'deep-dive'] as const) {
      const { container } = renderRoom(data, { depth });
      expect(screen.getByRole('img', { name: /A record with 8 grooves/ })).toBeInTheDocument();
      expect(screen.getByTestId('data-quality-friendly-summary')).toBeInTheDocument();
      expect(screen.getByTestId('snapshot-freshness')).toBeInTheDocument();
      expect(container.querySelector('.qual-signals') !== null).toBe(depth === 'deep-dive');
      cleanup();
    }
  });

  it('keeps every line of the deep dive', () => {
    const { container } = renderRoom(data, { depth: 'deep-dive' });
    const copy = STRINGS.en.dataQuality;
    const lines = [
      copy.sourceProfileTitle, copy.sourceTypeLabel, copy.eventCountLabel, copy.generatedAtLabel,
      'Heuristic completeness indicator',
      copy.lastfmLabel, copy.spotifyLabel, copy.youtubeLabel, copy.overlapLabel, copy.skipsLabel,
      copy.shortPlaysLabel, copy.platformLabel, copy.countryLabel,
      copy.knowledge.title, copy.knowledge.subtitle, copy.knowledge.sourceNote,
      copy.knowledge.matchedArtists, copy.knowledge.playCoverage, copy.knowledge.localCache,
      copy.knowledge.missingProfiles, copy.knowledge.topMatches, copy.knowledge.topMissing,
      copy.knowledge.noMissing, copy.knowledge.enrichmentQueueTitle, copy.knowledge.enrichmentQueueHint,
      copy.knowledge.queueScore, copy.knowledge.priorityLabels.critical, copy.knowledge.gaps.missing_wikidata,
      copy.mediaCoverage.title, copy.mediaCoverage.legalNote,
      copy.metricConfidenceTitle, copy.dynamicReadingTitle, copy.methodologyTitle,
      copy.glossaryTitle, copy.glossaryIntro, copy.checklistTitle,
      ...copy.metrics.flatMap(metric => [metric.label, metric.method]),
      ...copy.methodology.flatMap(method => [method.title, method.tag, method.body]),
      ...copy.glossary.flatMap(group => [group.group, ...group.terms.flatMap(term => [term.term, term.definition])]),
      ...copy.checklist,
    ];
    for (const line of lines) expect(container).toHaveTextContent(line);

    const queue = [...container.querySelectorAll('.qual-queue__row')];
    expect(queue).toHaveLength(12);
    expect(within(queue[0] as HTMLElement).getByText('critical')).toBeInTheDocument();
    expect(queue[0].querySelector('.qual-lights')).toHaveAttribute('aria-hidden', 'true');
  });

  it('reads the dated layers from the oldest to the newest', () => {
    const { container } = renderRoom(data);
    const stops = [...container.querySelectorAll('.qual-rail__stop')].map(stop => stop.textContent);
    expect(stops).toEqual([
      expect.stringMatching(/^Recent Pulse synced.*Jul 2, 2026$/),
      expect.stringMatching(/^Artist enrichment.*Jul 29, 2026.*27 days later$/),
      expect.stringMatching(/^Listening observed.*Mar 1, 2015 to Aug 6, 2026.*8 days later$/),
      expect.stringMatching(/^Archive generated.*Aug 7, 2026.*1 day later$/),
    ]);
  });

  it('meets a visitor whose artists the catalog has never heard of', () => {
    const { container } = renderRoom({
      ...data,
      top_artists: [
        { name: 'Signal Nomad', plays: 90, genre: 'Ambient', country: 'Iceland' },
        { name: 'Glass Harbour', plays: 60, genre: 'Art Pop', country: 'Canada' },
        { name: 'Paper Comet', plays: 10, genre: 'Ambient', country: 'Unknown' },
      ],
      top_albums: [], top_tracks: [],
    });

    expect(screen.getByRole('heading', {
      name: `${isolate('Signal Nomad')} and the other 2 artists here are still blank sleeves`,
    })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /The record stays dark/ })).toBeInTheDocument();
    expect(screen.getByText('0 of 160')).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/Jordyne|undefined|NaN/);
  });

  it('stays honest and whole without a single play', () => {
    for (const depth of ['explore', 'deep-dive'] as const) {
      const { container } = renderRoom(emptyArchive, { depth });
      expect(screen.getByRole('heading', { name: 'There are no artists to check here yet' })).toBeInTheDocument();
      expect(screen.getByText('No active history')).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: /A record with/ })).not.toBeInTheDocument();
      expect(screen.getByText('Listening observed: Not available in this archive.')).toBeInTheDocument();
      expect(screen.getByText('Nothing yet.')).toBeInTheDocument();
      expect(container).not.toHaveTextContent(/undefined|NaN|Invalid Date|0 counted listens/);
      cleanup();
    }
  });

  it('prints no share of nothing in the knowledge table', () => {
    renderRoom(emptyArchive, { depth: 'deep-dive' });
    const recognized = screen.getByText('Artists recognized').parentElement as HTMLElement;
    expect(recognized).toHaveTextContent('Artists recognized—Unavailable');
  });

  it('speaks Hebrew around Latin names and keeps the figures left to right', async () => {
    const { container } = renderRoom(data, { lang: 'he' });

    expect(await screen.findByRole('heading', {
      name: `Nova מכירה את 100 האמנים המושמעים ביותר כאן, אבל העטיפה של ${jordyne} עדיין ריקה`,
    })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'ל־30 מתוך 100 האמנים עדיין אין תמונה ב־Wikidata' })).toBeInTheDocument();
    expect(container.querySelector('.qual-record')).toHaveClass('nova-data-ltr');
    expect(container.querySelector('.qual-rail')).toHaveClass('nova-data-ltr');
    expect(screen.queryByText('Snapshot freshness')).not.toBeInTheDocument();
  });
});
