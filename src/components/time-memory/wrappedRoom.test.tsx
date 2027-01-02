import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import WrappedCard from '../WrappedCard';

const posterToPng = vi.hoisted(() => vi.fn());
const downloadImage = vi.hoisted(() => vi.fn());
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('./posterExport', () => ({ posterToPng, downloadImage }));

const archive = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/music_dna_compiled.json'), 'utf8'),
) as MusicDnaData;
const renderRoom = () => render(<AppProvider><WrappedCard data={archive} /></AppProvider>);

describe('Wrapped as a poster', () => {
  beforeEach(() => localStorage.setItem('nml_lang', 'en'));
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('opens on the loudest year and credits its song to the band that recorded it', async () => {
    const user = userEvent.setup();
    renderRoom();
    expect(screen.getByRole('heading', { level: 2, name: 'No year played more than 2021' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '2017' }));
    const song = screen.getByRole('button', { name: /Vampires/ });
    expect(within(song).getByText(/The Midnight/)).toBeInTheDocument();
  });

  it('offers the contact sheet only to years that can fill it', async () => {
    const user = userEvent.setup();
    renderRoom();
    await user.click(screen.getByRole('radio', { name: 'Contact sheet' }));
    expect(screen.getByRole('radio', { name: 'Contact sheet' })).toBeChecked();

    await user.click(screen.getByRole('button', { name: '2017' }));
    expect(screen.getByRole('radio', { name: 'Contact sheet' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Cover' })).toBeChecked();
    expect(screen.getByText(/2017 does not keep enough dated records/)).toBeInTheDocument();
  });

  it('draws the months of the year on the record', async () => {
    const user = userEvent.setup();
    renderRoom();
    await user.click(screen.getByRole('radio', { name: 'Grooves' }));
    expect(screen.getAllByRole('img', { name: /Plays by month in 2021: January/ }).length).toBeGreaterThan(0);
  });

  it('saves the poster and says when it could not', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderRoom();

    posterToPng.mockResolvedValueOnce('data:image/png;base64,POSTER');
    await user.click(screen.getByRole('button', { name: 'Download PNG' }));
    await waitFor(() => expect(downloadImage)
      .toHaveBeenCalledWith('data:image/png;base64,POSTER', 'nova-wrapped-2021.png'));

    posterToPng.mockRejectedValueOnce(new Error('canvas'));
    await user.click(screen.getByRole('button', { name: 'Download PNG' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
