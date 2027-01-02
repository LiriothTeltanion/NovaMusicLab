import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProvider } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import OnThisDay from '../OnThisDay';

const archive = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/music_dna_compiled.json'), 'utf8'),
) as MusicDnaData;

const renderOn = (date: Date, data = archive) => render(
  <AppProvider><OnThisDay data={data} now={date} /></AppProvider>,
);

describe('On This Day as a calendar', () => {
  beforeEach(() => localStorage.setItem('nml_lang', 'en'));
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('opens with the loop of the date and the band that made it', () => {
    renderOn(new Date(2026, 6, 26, 12));
    expect(screen.getByText(/F\.I\.N\.E\..* played 31 times on this day in 2021/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: /Too Close To Touch.* is outside the top 100 and still had a day/ }))
      .toBeInTheDocument();
  });

  it('says that the cover is about the year when nothing was kept for the day', () => {
    renderOn(new Date(2026, 0, 2, 12));
    expect(screen.getByText(/The archive does not say who played on this one day\./)).toBeInTheDocument();
  });

  it('jumps to the closest loop and back to today', async () => {
    const user = userEvent.setup();
    renderOn(new Date(2026, 0, 2, 12));

    const loops = within(screen.getByTestId('on-this-day-loops'));
    await user.click(loops.getByRole('button', { name: /Go to January 3: .*Under Control/ }));
    expect(screen.getByRole('heading', { level: 2, name: 'January 3' })).toBeInTheDocument();
    expect(loops.getByText('17 times in 2017')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByRole('heading', { level: 2, name: 'January 2' })).toBeInTheDocument();
  });

  it('keeps an archive without plays honest', () => {
    renderOn(new Date(2026, 0, 2, 12), {
      ...archive, daily_plays: undefined, obsessions: [], sessions: [],
    });
    expect(screen.getByText('This archive does not keep single days')).toBeInTheDocument();
    expect(screen.queryByText('The closest loops on the calendar')).not.toBeInTheDocument();
  });

  it('writes the same sentences in Spanish and Hebrew', async () => {
    localStorage.setItem('nml_lang', 'es');
    renderOn(new Date(2026, 6, 26, 12));
    expect(screen.getByText(/sonó 31 veces este día de 2021/)).toBeInTheDocument();
    cleanup();

    localStorage.setItem('nml_lang', 'he');
    renderOn(new Date(2026, 6, 26, 12));
    expect(await screen.findByText(/הושמע 31 פעמים ביום הזה ב־2021/)).toBeInTheDocument();
  });
});
