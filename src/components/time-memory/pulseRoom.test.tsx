import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProvider } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import type { PulseSnapshot } from '../../utils/recentPulseSnapshot';
import RecentPulse from '../RecentPulse';
import { cablePath } from './PatchBay';

const archive = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/music_dna_compiled.json'), 'utf8'),
) as MusicDnaData;
const renderRoom = (snapshot?: PulseSnapshot) => render(
  <AppProvider><RecentPulse data={archive} {...(snapshot ? { snapshot } : {})} /></AppProvider>,
);

describe('cablePath', () => {
  it('joins the middle of both sockets', () => {
    expect(cablePath(0, 2)).toBe('M0 50 C45 50 55 250 100 250');
  });
});

describe('Current Pulse as a front page', () => {
  beforeEach(() => localStorage.setItem('nml_lang', 'en'));
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('opens with the leading artist of the day and their place in the archive', () => {
    renderRoom();
    expect(screen.getByRole('heading', {
      level: 2, name: /Oliver Tree.* led on July 2 and ranks number 23 of all time/,
    })).toBeInTheDocument();
    expect(screen.getByText(/4 of the archive’s 50 longest sessions, within three weeks/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'All 5 artists were already in the archive’s ranking' }))
      .toBeInTheDocument();
  });

  it('puts the archive side in the order of the whole archive', () => {
    renderRoom();
    const [now, all] = ['That day', 'Whole archive'].map(name => screen.getByRole('heading', { name }));
    expect(now).toBeInTheDocument();
    const list = all.parentElement!.querySelector<HTMLElement>('.pu-patch__archive')!;
    expect(within(list).getAllByRole('listitem').map(item => item.querySelector('bdi')?.textContent))
      .toEqual(['Oliver Tree', 'The Kid LAROI', 'Thekidszn', 'SMBDY ELSE', 'Bad Omens']);
  });

  it('marks an artist outside the ranking as new instead of plugging a cable', () => {
    const { container } = renderRoom({
      synced_at: '2026-07-02',
      source: 'test',
      top_artists: [{ name: 'Nobody We Know', image: '' }, { name: 'Bilmuri', image: '' }],
      top_tracks: [],
      recent_tracks: [],
    });
    expect(screen.getByRole('heading', { level: 2, name: /Nobody We Know.* is new to the ranking/ }))
      .toBeInTheDocument();
    expect(container.querySelectorAll('.pu-patch__cable')).toHaveLength(1);
    expect(screen.getByText('New on your radar')).toBeInTheDocument();
    expect(screen.queryByText(/of these 0 songs/)).not.toBeInTheDocument();
  });

  it('writes the front page in Hebrew', async () => {
    localStorage.setItem('nml_lang', 'he');
    renderRoom();
    expect(await screen.findByText(/כל 5 האמנים כבר היו בדירוג של הארכיון/)).toBeInTheDocument();
  });
});
