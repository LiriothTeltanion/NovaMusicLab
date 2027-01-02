import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import ArtistAvatar, { getArtistPrimaryImageUrl, getOpenKnowledgeArtistImageUrl } from './ArtistAvatar';
import { localPortraitFor } from './localPortraits';
import { ensureArtistPhotoMap } from './artistPhotoMap';

afterEach(cleanup);

function avatar(name: string) {
  return (
    <AppProvider>
      <ArtistAvatar name={name} size={64} tooltip={false} />
    </AppProvider>
  );
}

describe('ArtistAvatar', () => {
  it('exposes only reviewed Wikimedia-hosted primary portraits', () => {
    expect(getOpenKnowledgeArtistImageUrl('Bring Me the Horizon', 96))
      .toMatch(/^https:\/\/upload\.wikimedia\.org\//);
    expect(getOpenKnowledgeArtistImageUrl('TesseracT', 96)).toBeNull();
    expect(getOpenKnowledgeArtistImageUrl('Rain City Drive', 96)).toBeNull();
    expect(getOpenKnowledgeArtistImageUrl('Unknown Artist', 96)).toBeNull();
  });

  it('keeps licensed portraits reachable through real punctuation and diacritics', async () => {
    expect(getOpenKnowledgeArtistImageUrl('H.E.A.T', 96))
      .toMatch(/^https:\/\/upload\.wikimedia\.org\//);
    expect(getOpenKnowledgeArtistImageUrl('nothing,nowhere.', 96))
      .toMatch(/^https:\/\/upload\.wikimedia\.org\//);
    // The diacritics half now checks the wide portrait index rather than the
    // curated open-licence set. Sigur Ros proved it from that set until the
    // 2026-08 refresh dropped them out of the top 100 - the open-licence index
    // is derived from it, and no decomposable name survives in there. The wide
    // index still carries 102 of them, so this is checked where the accented
    // names actually live. Not a formality: a macOS export writes the name
    // decomposed, and that is a different string from the composed key unless
    // the lookup normalises first.
    ensureArtistPhotoMap();
    await waitFor(() => {
      expect(getArtistPrimaryImageUrl('Sigur R\u00f3s', 96)).not.toBeNull();
    });
    expect(getArtistPrimaryImageUrl('Sigur Ro\u0301s', 96))
      .toBe(getArtistPrimaryImageUrl('Sigur R\u00f3s', 96));
  });

  it('resets a failed media chain when the selected artist changes', async () => {
    const { rerender } = render(avatar('Bring Me the Horizon'));

    fireEvent.error(screen.getByRole('img', { name: 'Bring Me the Horizon' }));
    fireEvent.error(screen.getByRole('img', { name: 'Bring Me the Horizon' }));
    fireEvent.error(screen.getByRole('img', { name: 'Bring Me the Horizon' }));

    rerender(avatar('Deafheaven'));

    await waitFor(() => {
      expect(screen.getByRole('img', { name: 'Deafheaven' })).toHaveAttribute('src');
    });
  });

  it('does not send a page referrer with remote artist media', () => {
    render(avatar('Bring Me the Horizon'));
    expect(screen.getByRole('img', { name: 'Bring Me the Horizon' })).toHaveAttribute(
      'referrerpolicy',
      'no-referrer',
    );
  });

  it('removes a redundant portrait name when adjacent copy already labels the artist', () => {
    const view = render(
      <AppProvider>
        <button type="button">
          <ArtistAvatar name="Bring Me the Horizon" size={40} tooltip={false} decorative />
          <span>Bring Me the Horizon</span>
        </button>
      </AppProvider>,
    );

    const button = view.getByRole('button', { name: 'Bring Me the Horizon' });
    expect(button).toBeInTheDocument();
    expect(button.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('never lends a band member the catalog photo of a namesake artist', async () => {
    // The catalog has a "Vixen", matched by name alone. Nothing ties it to the
    // Vixen in Marty Friedman's line-up, so that member shows initials.
    ensureArtistPhotoMap();
    await waitFor(() => expect(getArtistPrimaryImageUrl('Vixen', 96)).not.toBeNull());

    const { container } = render(
      <AppProvider>
        <ArtistAvatar bandMember name="Vixen" size={44} tooltip={false} />
      </AppProvider>,
    );

    await waitFor(() => expect(screen.getByRole('img', { name: 'Vixen' })).toBeInTheDocument());
    expect(container.querySelector('img')).toBeNull();
  });

  it('shows initials when the checked photo of a member fails to load', async () => {
    const { container } = render(
      <AppProvider>
        <ArtistAvatar bandMember name="Jonny Craig" size={44} tooltip={false} />
      </AppProvider>,
    );

    for (let attempt = 0; attempt < 6 && container.querySelector('img'); attempt += 1) {
      fireEvent.error(container.querySelector('img')!);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Jonny Craig' })).toBeInTheDocument();
  });
});

describe('reviewed local portraits', () => {
  it('covers every eligible daily satellite, not just the four shown today', async () => {
    // The normal jsdom fixture is deliberately not the published constellation.
    const { default: publicMuseum } = await vi.importActual<{ default: typeof import('../data/music_dna_compiled.json') }>(
      '../data/music_dna_compiled.json',
    );
    const candidates = publicMuseum.top_artists.slice(0, 24)
      .map(artist => getOpenKnowledgeArtistImageUrl(artist.name, 96))
      .filter((url): url is string => url !== null);
    const paths = candidates.map(localPortraitFor);
    expect(paths.length).toBeGreaterThanOrEqual(18);
    expect(paths).not.toContain(undefined);
    expect(new Set(paths).size).toBe(paths.length);
    const anchor = getOpenKnowledgeArtistImageUrl(publicMuseum.top_artists[0].name, 320);
    expect(localPortraitFor(anchor ?? undefined)).toContain('-960');
  });

  it('falls back to the same Commons file when the local thumbnail fails', () => {
    render(avatar('Deafheaven'));
    const photo = () => screen.getByRole('img', { name: 'Deafheaven' });
    const original = getOpenKnowledgeArtistImageUrl('Deafheaven', 64);
    expect(photo().getAttribute('srcset')).toContain('deafheaven-330');
    fireEvent.error(photo());
    expect(photo()).not.toHaveAttribute('srcset');
    expect(photo()).toHaveAttribute('src', original);
    fireEvent.load(photo());
    expect(photo()).toHaveClass('opacity-100');
  });

  it('does not replace a different selected photograph with a local namesake', () => {
    render(
      <AppProvider>
        <ArtistAvatar name="Alcest" overrideSrc="https://example.org/custom.jpg" tooltip={false} />
      </AppProvider>,
    );
    const image = screen.getByRole('img', { name: 'Alcest' });
    expect(image).not.toHaveAttribute('srcset');
    expect(image).toHaveAttribute('src', 'https://example.org/custom.jpg');
  });
});
