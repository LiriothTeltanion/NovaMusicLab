import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppProvider, useApp } from '../context/AppContext';
import sample from '../data/music_dna_compiled.json';
import type { MusicDnaData } from '../types';
import TimeCapsule from './TimeCapsule';
import WrappedCard from './WrappedCard';

const base = sample as unknown as MusicDnaData;
function Selection() {
  const { selectedTrackKey } = useApp();
  return <output data-testid="key">{selectedTrackKey}</output>;
}
afterEach(() => { cleanup(); window.localStorage.clear(); });
for (const Room of [TimeCapsule, WrappedCard]) {
  describe(Room.name, () => {
    it.each([['Guest'], ['Guest', 'Leader'], []].map(owners => ({ owners })))('checks attribution for $owners', ({ owners }) => {
      const data = {
        ...base, obsessions: [],
        yearly_eras: [2019, 2020, 2021].map((year, i) => ({
          ...base.yearly_eras[0], year, plays: 300 - i, top_artist: 'Leader', top_track: 'Visitor Song',
        })),
        top_tracks: owners.map(artist => ({ ...base.top_tracks[0], artist, title: 'Visitor Song' })),
      };
      render(<AppProvider><Room data={data} /><Selection /></AppProvider>);
      const button = screen.getByRole('button', { name: /Visitor Song/i });
      if (Room === TimeCapsule) {
        const link = screen.getByRole('link', { name: /Visitor Song/i });
        expect(decodeURIComponent(link.getAttribute('href')!)).toMatch(owners.length === 1 ? /\/Guest Visitor Song$/ : /\/Visitor Song$/);
      }
      fireEvent.click(button);
      if (owners.length === 1) expect(screen.getByTestId('key')).toHaveTextContent('Guest::Visitor Song');
      else expect(screen.getByTestId('key')).toBeEmptyDOMElement();
    });
  });
}
