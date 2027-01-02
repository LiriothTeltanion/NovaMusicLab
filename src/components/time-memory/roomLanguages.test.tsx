import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ComponentType } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import Achievements from '../Achievements';
import OnThisDay from '../OnThisDay';
import RecentPulse from '../RecentPulse';
import TimeCapsule from '../TimeCapsule';
import WrappedCard from '../WrappedCard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const archive = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/music_dna_compiled.json'), 'utf8'),
) as MusicDnaData;

const rooms: [string, ComponentType<{ data: MusicDnaData }>][] = [
  ['Time Capsule', TimeCapsule],
  ['On This Day', OnThisDay],
  ['Wrapped', WrappedCard],
  ['Recent Pulse', RecentPulse],
  ['Achievements', Achievements],
];

describe.each(rooms)('%s in three languages', (_name, Room) => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  const openIn = async (lang: string) => {
    localStorage.setItem('nml_lang', lang);
    const { container } = render(<AppProvider><Room data={archive} /></AppProvider>);
    const [headline] = await screen.findAllByRole('heading', { level: 2 });
    return { container, headline: headline.textContent ?? '' };
  };

  it('opens with its own headline in each language', async () => {
    const headlines: string[] = [];
    for (const lang of ['en', 'es', 'he']) {
      headlines.push((await openIn(lang)).headline);
      cleanup();
    }
    expect(new Set(headlines).size).toBe(3);
    expect(headlines[2]).toMatch(/[א-ת]/);
  });

  it.each(['en', 'es', 'he'])('leaves no broken value or unnamed button on the page (%s)', async lang => {
    const { container } = await openIn(lang);
    expect(container.textContent).not.toMatch(/undefined|NaN|\[object|\bnull\b/);
    for (const button of screen.getAllByRole('button')) expect(button).toHaveAccessibleName();
    expect(container.querySelectorAll('h1')).toHaveLength(0);
  });
});
