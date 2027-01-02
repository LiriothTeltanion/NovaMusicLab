import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadDefaultDataset } from '../../data/defaultDataset';
import type { MusicDnaData } from '../../types';
import ShareFeedbackHub from '../share/ShareFeedbackHub';
import { FULL_WALL } from './shareCard';

vi.mock('../../data/defaultDataset', async importOriginal => {
  const original = await importOriginal<typeof import('../../data/defaultDataset')>();
  return { loadDefaultDataset: vi.fn(original.loadDefaultDataset) };
});

const ADDRESS = 'https://liriothteltanion.github.io/NovaMusicLab/#/';

/** Gives the browser a feature, or takes it away with `undefined`. */
function setBrowser(feature: 'share' | 'clipboard', value: unknown) {
  Object.defineProperty(navigator, feature, { configurable: true, value });
}

const part = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Nothing matches ${selector}`);
  return found;
};

beforeEach(() => {
  setBrowser('share', undefined);
  setBrowser('clipboard', { writeText: vi.fn().mockResolvedValue(undefined) });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the invitation as a record', () => {
  it('draws the covers of the public museum and tells which record is on the label', async () => {
    render(<ShareFeedbackHub lang="es" shareUrl={ADDRESS} />);

    const wall = await screen.findByRole('img', { name: /^Un muro de 28 portadas del museo público/ });
    expect(wall.children).toHaveLength(FULL_WALL);
    expect(part('.share-record__label').querySelector('.ev-tile')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 3, name: 'Infinite Granite' })).toBeInTheDocument();
    expect(screen.getByText(/^Va en la etiqueta porque es el disco más oído del museo público, con 728 reproducciones\./)).toBeInTheDocument();
    expect(screen.getByText('Ver los 28 discos de la portada').closest('details')!.querySelectorAll('li')).toHaveLength(FULL_WALL);
  });

  it('is a finished sleeve before any cover is here, with the name of the museum on it', () => {
    render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);

    const sleeve = part('.share-sleeve');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(part('.share-wall').children).toHaveLength(FULL_WALL);
    expect(part('.share-wall .ev-tile__type')).toHaveAttribute('data-title', 'Nova Music Lab');
    expect(sleeve).toHaveTextContent('Explore Nova Music Lab: a living personal music museum.');
    expect(sleeve).toHaveTextContent('82,661 plays, 20,908 songs, and 6,593 artist names');
    expect(screen.queryByText(/did not load/)).not.toBeInTheDocument();
  });

  it('keeps a finished sleeve and every way to send it when the covers never arrive', async () => {
    vi.mocked(loadDefaultDataset).mockRejectedValueOnce(new Error('ChunkLoadError'));
    render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);

    expect(await screen.findByText('The covers did not load this time. The invitation is the same.')).toBeInTheDocument();
    expect(part('.share-sleeve')).toHaveTextContent('Explore Nova Music Lab');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open WhatsApp' })).toBeInTheDocument();
  });

  it('leaves the blocks of colour, without an excuse, when the museum has few records', async () => {
    vi.mocked(loadDefaultDataset).mockResolvedValueOnce({ top_albums: [], top_artists: [] } as unknown as MusicDnaData);
    await act(async () => {
      render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);
    });

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByText(/did not load/)).not.toBeInTheDocument();
  });

  it('keeps the record inside until it is seen, and never in a still museum', () => {
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      disconnect() {}
    });
    const { unmount } = render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);
    expect(part('.share-card')).toHaveAttribute('data-arrived', 'false');
    unmount();

    render(<div data-motion="static"><ShareFeedbackHub lang="en" shareUrl={ADDRESS} /></div>);
    expect(part('.share-card')).toHaveAttribute('data-arrived', 'true');
  });
});

describe('sending it', () => {
  it.each(['en', 'es', 'he'] as const)('has one region and one main heading about the public museum in %s', lang => {
    render(<ShareFeedbackHub lang={lang} shareUrl={ADDRESS} />);

    expect(screen.getAllByRole('region')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(lang === 'es' ? '20.908' : '20,908');
    expect(document.body.textContent).not.toMatch(/undefined|NaN|null/);
  });

  it('shows the message word for word as WhatsApp gets it', () => {
    render(<ShareFeedbackHub lang="es" shareUrl={ADDRESS} inviterName="Ana" />);

    const href = screen.getByRole('link', { name: 'Abrir WhatsApp' }).getAttribute('href')!;
    const [text, , address] = new URL(href).searchParams.get('text')!.split('\n');
    const lines = Array.from(part('.share-send .share-bubble').children, line => line.textContent);
    expect(lines).toEqual([text, address]);
    expect(text).toBe('Ana te invita a explorar Nova Music Lab: un museo musical personal y vivo.');
    expect(address).toBe(ADDRESS);
  });

  it('puts the native sheet first and lights only one button', () => {
    setBrowser('share', vi.fn().mockResolvedValue(undefined));
    render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);

    const actions = part('.share-send .share-actions');
    expect(Array.from(actions.children, action => action.textContent)).toEqual(['Share', 'Open WhatsApp', 'Copy link']);
    expect(actions.querySelectorAll('.ev-button--lead')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Share' })).toHaveClass('ev-button--lead');
  });

  it('lights WhatsApp instead where the browser has no sheet, and promises none', () => {
    render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);

    expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();
    expect(part('.share-send .share-actions').querySelectorAll('.ev-button--lead')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Open WhatsApp' })).toHaveClass('ev-button--lead');
  });

  it('tells the result beside the button that was used and reads it out once', async () => {
    const user = userEvent.setup();
    setBrowser('clipboard', { writeText: vi.fn().mockResolvedValue(undefined) });
    render(<ShareFeedbackHub lang="es" shareUrl={ADDRESS} />);

    await user.click(screen.getByRole('button', { name: 'Copiar enlace' }));
    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(ADDRESS);
    expect(screen.getByRole('status')).toHaveTextContent('Enlace del museo copiado.');
    expect(part('.share-send .share-state')).toHaveTextContent('Enlace del museo copiado.');
    expect(part('.share-panel .share-state')).toBeEmptyDOMElement();

    await user.click(screen.getByRole('button', { name: 'Copiar feedback' }));
    expect(screen.getByRole('status')).toHaveTextContent('Feedback copiado.');
    expect(part('.share-send .share-state')).toBeEmptyDOMElement();
    expect(part('.share-panel .share-state')).toHaveTextContent('Feedback copiado.');
  });

  it.each([
    [new DOMException('Closed', 'AbortError'), 'Sharing was cancelled.'],
    [new Error('No permission'), 'The action could not be completed.'],
  ])('says so when the sheet ends without sharing', async (reason, message) => {
    setBrowser('share', vi.fn().mockRejectedValue(reason));
    render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);

    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(message));
    expect(part('.share-send .share-state')).toHaveAttribute('data-done', 'false');
  });
});

describe('the reply', () => {
  it('shows the note while it is written and stops at its limit', async () => {
    const user = userEvent.setup();
    render(<ShareFeedbackHub lang="en" shareUrl={ADDRESS} />);
    const note = part('.share-reply__note');
    expect(note).toHaveTextContent('What I enjoyed:');

    await user.selectOptions(screen.getByLabelText('Perspective'), 'creator');
    await user.type(screen.getByLabelText('Notes'), 'More vinyl');
    expect(note).toHaveTextContent('Perspective: Creator');
    expect(note).toHaveTextContent('More vinyl');
    expect(note).not.toHaveTextContent('What I enjoyed:');
    expect(screen.getByLabelText('Notes')).toHaveAccessibleDescription('10/2000');
    expect(screen.getByRole('link', { name: 'Send feedback on WhatsApp' }))
      .toHaveAttribute('href', expect.stringContaining('More%20vinyl'));

    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'a'.repeat(2_500) } });
    expect(screen.getByLabelText('Notes')).toHaveValue('a'.repeat(2_000));
  });

  it('sends nothing without a valid address and says why where it happens', () => {
    render(<ShareFeedbackHub lang="es" shareUrl="javascript:alert(1)" />);

    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(document.querySelector('.share-bubble')).toBeNull();
    for (const name of ['Copiar feedback', 'Enviar feedback por WhatsApp']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
      expect(screen.getByRole('button', { name }))
        .toHaveAccessibleDescription('Estos botones necesitan un enlace válido del museo.');
    }
    expect(screen.getByLabelText('Notas')).toBeEnabled();
  });

  it('mirrors the words in Hebrew and leaves the covers and the address as they are', async () => {
    render(<ShareFeedbackHub lang="he" shareUrl={ADDRESS} />);

    const room = screen.getByRole('region', { name: 'הזמנה למוזיאון' });
    expect(room).toHaveAttribute('dir', 'rtl');
    const wall = await within(room).findByRole('img');
    expect(wall).toHaveAttribute('dir', 'ltr');
    expect(wall).toHaveAccessibleName('קיר של 28 עטיפות מהמוזיאון הציבורי. הגדולה היא \u2068Infinite Granite\u2069 של \u2068Deafheaven\u2069.');
    const addresses = within(room).getAllByText(ADDRESS, { exact: true });
    expect(addresses).toHaveLength(2);
    for (const address of addresses) expect(address).toHaveAttribute('dir', 'ltr');
    expect(part('.share-sleeve')).toHaveTextContent('82,661 השמעות, 20,908 שירים ו־6,593 שמות אמנים');
  });
});
