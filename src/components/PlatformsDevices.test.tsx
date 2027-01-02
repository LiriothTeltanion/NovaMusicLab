import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { AppProvider, useApp } from '../context/AppContext';
import musicData from '../data/music_dna_compiled.json';
import type { MusicDnaData } from '../types';
import PlatformsDevices from './PlatformsDevices';

const data = musicData as unknown as MusicDnaData;

describe('PlatformsDevices normalized distribution', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('shows privacy-safe device families based on the complete denominator', () => {
    localStorage.setItem('nml_lang', 'en');
    const fixture = {
      ...data,
      platform_breakdown: [
        { platform: 'Android OS 11 API 30 (Xiaomi, Mi 10)', plays: 70 },
        { platform: 'android', plays: 30 },
        { platform: 'Windows 10 (10.0.19041; x64; AppX)', plays: 50 },
        { platform: 'Partner android_tv Xiaomi;MIBOX4;756a522d9f1648b89e76e80be654456a;;tpapi', plays: 25 },
      ],
    } as MusicDnaData;
    render(<AppProvider><PlatformsDevices data={fixture} /></AppProvider>);

    expect(screen.getByText(/all 3 normalized families/i)).toBeInTheDocument();
    expect(screen.getAllByText('Android phone').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Android OS 11 API 30/)).not.toBeInTheDocument();
    expect(screen.queryByText(/756a522d9f1648b89e76e80be654456a/)).not.toBeInTheDocument();
  });

  it('localizes descriptive platform families in Hebrew', async () => {
    localStorage.setItem('nml_lang', 'he');
    const fixture = {
      ...data,
      platform_breakdown: [
        { platform: 'android', plays: 30 },
        { platform: 'web player', plays: 20 },
      ],
    } as MusicDnaData;

    render(<AppProvider><PlatformsDevices data={fixture} /></AppProvider>);

    expect((await screen.findAllByText('טלפון Android')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('נגן רשת').length).toBeGreaterThan(0);
    expect(screen.queryByText('Android phone')).not.toBeInTheDocument();
  });
});

/** Plays per family in the shape of a real archive: one tall phone, one monitor and a tail of small devices. */
const shelf = [
  { platform: 'Android phone', plays: 39819 },
  { platform: 'Windows desktop', plays: 20602 },
  { platform: 'Smart TV', plays: 2850 },
  { platform: 'Cast', plays: 2181 },
  { platform: 'YouTube import', plays: 2018 },
  { platform: 'PlayStation', plays: 865 },
  { platform: 'Android tablet', plays: 145 },
  { platform: 'Other', plays: 8 },
  { platform: 'Web player', plays: 2 },
];
const withShelf = {
  ...data,
  platform_breakdown: shelf,
  core_metrics: { ...data.core_metrics, total_plays: 82661 },
} as MusicDnaData;

/** Says where the app would go, so a link can be followed without the other rooms. */
function Whereabouts() {
  const { activeTab, selectedArtistName } = useApp();
  return <output data-testid="whereabouts">{`${activeTab} ${selectedArtistName}`}</output>;
}

function renderRoom(archive: MusicDnaData, lang: 'en' | 'es' | 'he' = 'en') {
  localStorage.setItem('nml_lang', lang);
  return render(<AppProvider><PlatformsDevices data={archive} /><Whereabouts /></AppProvider>);
}

/** Covers on each device, in the order they stand. */
const coversPerDevice = (container: HTMLElement) => (
  [...container.querySelectorAll('.platforms-shelf > li')].map(device => device.querySelectorAll('.platforms-cover').length)
);

describe('PlatformsDevices wall of records', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('opens with a sentence from the plays and one hundred different covers to count', () => {
    const { container } = renderRoom(withShelf);

    expect(screen.getAllByRole('heading', { level: 2 })[0])
      .toHaveTextContent('When the device is known, it is a phone more than half the time');
    expect(coversPerDevice(container)).toEqual([58, 30, 4, 3, 3, 2]);
    const hung = [...container.querySelectorAll('.platforms-cover')].map(cover => cover.getAttribute('title'));
    expect(new Set(hung).size).toBe(100);
    expect(hung[0]).toBe(`${data.top_albums[0].title}, ${data.top_albums[0].artist}`);
  });

  it('writes the count, the plays and what the covers cannot say beside the picture', () => {
    const { container } = renderRoom(withShelf);

    const phone = container.querySelector<HTMLElement>('.platforms-shelf > li')!;
    expect(phone).toHaveTextContent('Android phone');
    expect(phone).toHaveTextContent('58 covers');
    expect(phone).toHaveTextContent('39,819 plays');
    expect(screen.getByText(/one play in every hundred.*does not record which device played which record/i)).toBeInTheDocument();
    expect(screen.getByText('Names no device')).toBeInTheDocument();
  });

  it('says how many plays carry a platform and how many do not', () => {
    renderRoom(withShelf);

    expect(screen.getByTestId('platforms-denominator'))
      .toHaveTextContent('68,490 of the 82,661 in this archive. The other 14,171 carry none.');
  });

  it.each([
    [68490, 'All 68,490 plays in this archive carry a platform'],
    [500, 'Only plays with a platform on record stand on this shelf: 68,490.'],
  ])('claims nothing about missing platforms when the archive counts %i plays', (total, sentence) => {
    renderRoom({ ...withShelf, core_metrics: { ...withShelf.core_metrics, total_plays: total } });

    expect(screen.getByTestId('platforms-denominator')).toHaveTextContent(sentence);
    expect(screen.queryByText(/carry none/)).not.toBeInTheDocument();
  });

  it('names a family too small for a cover instead of hanging one', () => {
    renderRoom(withShelf);

    const note = screen.getByTestId('platforms-too-small');
    expect(note).toHaveTextContent(/less than one play in a hundred/i);
    expect(within(note).getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'Android tablet, 145 plays', 'Not identified, 8 plays', 'Web player, 2 plays',
    ]);
  });

  it('hangs fewer covers worth more plays when the archive lists fewer records', () => {
    const { container } = renderRoom({ ...withShelf, top_albums: data.top_albums.slice(0, 64) });

    expect(coversPerDevice(container)).toEqual([29, 15, 2, 2, 1, 1]);
    expect(screen.getByText(/Each cover is 2 plays in every hundred\. This archive lists 64 records and none hangs twice\./)).toBeInTheDocument();
  });

  it('shows plain lights when there are too few records for a wall', () => {
    const { container } = renderRoom({ ...withShelf, top_albums: data.top_albums.slice(0, 3) });

    expect(container.querySelectorAll('.platforms-cover--light')).toHaveLength(100);
    expect(container.querySelector('.platforms-shelf > li')).toHaveTextContent('58 lights');
    expect(screen.getByText(/too few records for a wall of covers/i)).toBeInTheDocument();
  });

  it('deals the covers when the largest device comes into view, and only once', () => {
    const seen: Array<{ target: Element; show: () => void }> = [];
    vi.stubGlobal('IntersectionObserver', class {
      private callback: IntersectionObserverCallback;
      constructor(callback: IntersectionObserverCallback) { this.callback = callback; }
      observe(target: Element) {
        const entry = { isIntersecting: true, target } as IntersectionObserverEntry;
        seen.push({ target, show: () => this.callback([entry], this as unknown as IntersectionObserver) });
      }
      unobserve() {}
      disconnect() {}
      takeRecords() { return []; }
    });
    const { container } = renderRoom(withShelf);
    const wall = container.querySelector('.platforms-wall')!;
    const lead = seen.find(({ target }) => target === container.querySelector('.platforms-shelf > li'));

    expect(wall).toHaveAttribute('data-arrived', 'false');
    act(() => lead!.show());
    expect(wall).toHaveAttribute('data-arrived', 'true');
    vi.unstubAllGlobals();
  });

  it('leads from the record that opens the wall to its artist', () => {
    renderRoom(withShelf);

    const opener = screen.getByTestId('platforms-opener');
    const first = data.top_albums[0];
    expect(opener).toHaveTextContent(`${first.title} by ${first.artist} opens the wall`);
    fireEvent.click(within(opener).getByRole('button', { name: first.artist }));
    expect(screen.getByTestId('whereabouts')).toHaveTextContent(`top ${first.artist}`);
  });

  it('keeps a key with every record of the wall', () => {
    const { container } = renderRoom(withShelf);

    expect(screen.getByText('The 100 records, in the order they hang')).toBeInTheDocument();
    expect(container.querySelectorAll('.platforms-key li')).toHaveLength(100);
  });

  it('keeps the exact table and exports the same file', () => {
    const files: Array<{ name: string; text: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
      files.push({ name: this.download, text: decodeURIComponent(this.href) });
    });
    renderRoom(withShelf);

    expect(screen.getByText('68,490 events · all 9 normalized families · top 5 + Other.')).toBeInTheDocument();
    const rows = within(screen.getByRole('table', { hidden: true })).getAllByRole('row', { hidden: true })
      .map(row => [...row.children].map(cell => cell.textContent));
    expect(rows[1]).toEqual(['Android phone', '39819', '58.1%']);
    expect(rows.at(-1)).toEqual(['Other', '1020', '1.5%']);
    expect(screen.getByText(/“Other” is the sum of PlayStation, Android tablet, Not identified, and Web player\./)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Export CSV/));
    expect(files[0].name).toBe('nova-platform-families.csv');
    expect(files[0].text).toContain('"Windows desktop","20602","30.1%"');
  });

  it('keeps the source, the event counters and how far each field can be trusted', () => {
    const { container } = renderRoom({
      ...withShelf,
      source_summary: {
        ...data.source_summary!,
        source_type: 'merged',
        spotify_plays: 164847,
        spotify_skips: 39940,
        spotify_skip_rate_pct: 24.23,
        spotify_short_plays: 98375,
        spotify_short_play_rate_pct: 59.68,
      },
    });

    const desk = container.querySelector<HTMLElement>('.platforms-desk')!;
    for (const fact of ['Combined sources', '164,847', '24.2%', '39,940 skips', '98,375', '59.7%', '68,490 events']) {
      expect(desk).toHaveTextContent(fact);
    }
    expect(screen.getByRole('heading', { name: '59% of Spotify events lasted under 30 seconds' })).toBeInTheDocument();
    const fields = screen.getByRole('list', { name: 'What Each Source Unlocks' });
    expect(within(fields).getAllByText('Exact')).toHaveLength(4);
    expect(within(fields).getByText('Connection country')).toBeInTheDocument();
    expect(screen.getByText('Spotify technical layer ready')).toBeInTheDocument();
    expect(screen.getByText('Local aggregate · no IP')).toBeInTheDocument();
  });

  it('never calls an estimate a direct event', () => {
    const { container } = renderRoom({
      ...withShelf,
      source_summary: { ...data.source_summary!, source_type: 'lastfm', spotify_plays: 67016 },
    });

    const lines = [...container.querySelectorAll('.platforms-desk__line')].map(line => line.textContent);
    expect(lines).toContain('Direct eventsUnavailable');
    expect(lines).toContain('Estimated events67,016');
    expect(screen.getByRole('heading', { name: 'The Spotify figures here are estimates, not events' })).toBeInTheDocument();
  });
});

describe('PlatformsDevices without an easy archive', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('keeps the devices dark and says what would light them', () => {
    const { container } = renderRoom({ ...data, platform_breakdown: undefined });

    expect(screen.getByRole('heading', { name: 'This archive does not say what the music played on' })).toBeInTheDocument();
    expect(container.querySelectorAll('.platforms-cover')).toHaveLength(0);
    expect(screen.getByRole('img', { name: /dark screens, and one record beside them/ })).toBeInTheDocument();
    expect(screen.getByText(/upload Spotify Extended Streaming History JSON/)).toBeInTheDocument();
    expect(screen.queryByText(/View exact data/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Load a Spotify export' }));
    expect(screen.getByTestId('whereabouts')).toHaveTextContent('upload');
  });

  it('speaks Hebrew from the headline to the small print', async () => {
    renderRoom(withShelf, 'he');

    expect(await screen.findByRole('heading', { name: 'כשהמכשיר ידוע, ביותר ממחצית הפעמים זה טלפון' })).toBeInTheDocument();
    expect(screen.getByTestId('platforms-denominator')).toHaveTextContent('68,490 מתוך 82,661');
    expect(screen.getByTestId('platforms-too-small')).toHaveTextContent('לא מזוהה, 8 השמעות');
    expect(screen.getByText(/עטיפה היא השמעה אחת מכל מאה/)).toBeInTheDocument();
  });

  it.each(['en', 'es', 'he'] as const)('never prints a hole in the data (%s)', async lang => {
    const nothing = {
      ...data,
      platform_breakdown: [],
      top_albums: [],
      top_tracks: [],
      top_artists: [],
      countries: [],
      yearly_eras: [],
      obsessions: [],
      source_summary: undefined,
      core_metrics: { ...data.core_metrics, total_plays: 0 },
    } as unknown as MusicDnaData;
    const oneArtist = {
      ...data,
      platform_breakdown: [{ platform: 'Partner sonos_imx6 Sonos;Play1;RINCON_7828CA', plays: 12 }],
      top_albums: data.top_albums.slice(0, 1),
      top_artists: data.top_artists.slice(0, 1),
      core_metrics: { ...data.core_metrics, total_plays: 12 },
    } as MusicDnaData;
    const unknownImport = {
      ...data,
      platform_breakdown: [{ platform: 'YouTube import', plays: 900 }, { platform: 'web player', plays: 40 }],
      top_albums: [],
    } as MusicDnaData;

    for (const archive of [nothing, oneArtist, unknownImport, { ...data, platform_breakdown: [] }]) {
      const { container, unmount } = renderRoom(archive, lang);
      if (lang === 'he') await screen.findByText('קריאה בהקשר');
      expect(container.textContent).not.toMatch(/undefined|NaN|\bnull\b|Infinity|RINCON|sonos/i);
      unmount();
    }
  });
});
