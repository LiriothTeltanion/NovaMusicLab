import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../../context/AppContext';
import {
  StudioMeter,
  StudioNumber,
  StudioPhoto,
  StudioRoom,
  StudioSleeve,
  StudioSpread,
  StudioWave,
} from '.';
import { commonsFilePage, creditForPhoto } from './studioPhotoCredit';
import { studioWavePath } from './studioWavePath';

const COMMONS_THUMB = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example_Band.jpg/330px-Example_Band.jpg';

vi.mock('../ArtistAvatar', () => ({
  getArtistPrimaryImageCandidate: (name: string) => (
    name === 'Example Band' ? { url: COMMONS_THUMB, source: 'wikimedia' } : null
  ),
}));

const renderInRoom = (node: ReactElement) => render(
  <AppProvider>
    <StudioRoom data-testid="room">{node}</StudioRoom>
  </AppProvider>,
);

describe('analog studio kit', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('names a spread after its headline and places the picture on the chosen side', () => {
    renderInRoom(
      <StudioSpread headline="2021 was the loudest year" media={<p>Picture</p>} mediaSide="start" mediaFirst>
        <p>Why</p>
      </StudioSpread>,
    );

    const spread = screen.getByRole('region', { name: '2021 was the loudest year' });
    expect(spread).toHaveClass(
      'studio-spread--split',
      'studio-spread--media-start',
      'studio-spread--media-first',
    );
    expect(spread).not.toHaveClass('studio-panel');
    expect(screen.getByTestId('room')).toHaveClass('studio');
  });

  it('says that a figure is unavailable instead of showing a zero', () => {
    renderInRoom(
      <>
        <StudioNumber value={0} label="Plays" unavailable="No data" />
        <StudioNumber value={null} label="Sessions" unavailable="Not in this archive" />
      </>,
    );

    expect(screen.getByText('0')).toHaveAttribute('value', '0');
    expect(screen.getByText('Not in this archive')).toBeVisible();
  });

  it('keeps a meter inside its range and reads the written figure', () => {
    renderInRoom(<StudioMeter label="Phone" value={140} max={100} valueText="140 plays" />);

    const meter = screen.getByRole('meter', { name: 'Phone' });
    expect(meter).toHaveAttribute('aria-valuenow', '100');
    expect(meter).toHaveAttribute('aria-valuetext', '140 plays');
  });

  it('shows the record as decoration and the cover as the picture', () => {
    const { container } = renderInRoom(<StudioSleeve artist="Example Band" title="Example Album" />);

    expect(container.querySelector('.studio-sleeve__disc')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('img', { name: /Example Album/ })).toBeInTheDocument();
  });

  it('links a photo to the page that keeps its author and licence', () => {
    renderInRoom(<StudioPhoto artist="Example Band" />);

    expect(screen.getByRole('img', { name: 'Example Band' }).tagName).toBe('IMG');
    expect(screen.getByRole('link', { name: /Wikimedia Commons/ })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Example_Band.jpg',
    );
  });

  it('falls back to initials without a credit when the photo cannot load', () => {
    renderInRoom(<StudioPhoto artist="Example Band" size={900} />);

    fireEvent.error(screen.getByRole('img', { name: 'Example Band' }));
    fireEvent.error(screen.getByRole('img', { name: 'Example Band' }));

    const fallback = screen.getByRole('img', { name: 'Example Band' });
    expect(fallback).toHaveAttribute('data-initials', 'EB');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('draws nothing for an artist without a photo except the initials', () => {
    renderInRoom(<StudioPhoto artist="Unknown" />);

    expect(screen.getByRole('img', { name: 'Unknown' })).toHaveAttribute('data-initials', 'UN');
  });

  it('draws a wave only from usable values', () => {
    const { rerender } = render(<StudioWave values={[1, 4, 2]} label="Plays by month" />);
    expect(screen.getByRole('img', { name: 'Plays by month' })).toBeInTheDocument();

    rerender(<StudioWave values={[3]} label="Plays by month" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('studioWavePath', () => {
  it('starts at zero height and peaks at the highest value', () => {
    expect(studioWavePath([0, 10])?.line).toBe('M0 31 C50 31 50 1 100 1');
  });

  it('rejects values that cannot be plays', () => {
    expect(studioWavePath([1, -1])).toBeNull();
    expect(studioWavePath([1, Number.NaN])).toBeNull();
  });
});

describe('photo credit', () => {
  it('finds the Commons page from every address the data uses', () => {
    const page = 'https://commons.wikimedia.org/wiki/File:Example_Band.jpg';
    expect(commonsFilePage(COMMONS_THUMB)).toBe(page);
    expect(commonsFilePage('https://upload.wikimedia.org/wikipedia/commons/a/ab/Example_Band.jpg')).toBe(page);
    expect(commonsFilePage('https://commons.wikimedia.org/wiki/Special:FilePath/Example_Band.jpg?width=330')).toBe(page);
    expect(commonsFilePage('https://cdn-images.dzcdn.net/images/artist/abc/500x500.jpg')).toBeNull();
    expect(commonsFilePage('not an address')).toBeNull();
  });

  it('never guesses the source of a photo', () => {
    expect(creditForPhoto('https://example.com/a.jpg', 'deezer', 'es')).toEqual({ text: 'Foto: Deezer' });
    expect(creditForPhoto('https://example.com/a.jpg', 'other', 'en')).toEqual({
      text: 'Photo source not confirmed',
    });
  });
});
