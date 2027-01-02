import { afterEach, describe, expect, it, vi } from 'vitest';

const toPng = vi.hoisted(() => vi.fn());
vi.mock('html-to-image', () => ({ toPng }));
const fetchBase64Image = vi.hoisted(() => vi.fn());
vi.mock('../../utils/imageLoader', () => ({ fetchBase64Image }));

import { posterToPng } from './posterExport';

const READABLE = 'https://covers.example/readable.jpg';
const BLOCKED = 'https://covers.example/blocked.jpg';

function posterWith(...sources: string[]): HTMLElement {
  const poster = document.createElement('article');
  for (const source of sources) {
    const image = document.createElement('img');
    image.src = source;
    poster.append(image);
  }
  return poster;
}

describe('posterToPng', () => {
  afterEach(() => vi.clearAllMocks());

  it('puts readable covers in the file, leaves the rest out and restores the page', async () => {
    fetchBase64Image.mockImplementation(async (url: string) => (
      url === READABLE ? 'data:image/png;base64,AAAA' : url
    ));
    const poster = posterWith(READABLE, BLOCKED);
    const [readable, blocked] = poster.querySelectorAll('img');

    toPng.mockImplementation(async (_node, options) => {
      expect(readable.src).toBe('data:image/png;base64,AAAA');
      expect(options.filter(readable)).toBe(true);
      expect(options.filter(blocked)).toBe(false);
      return 'data:image/png;base64,POSTER';
    });

    await expect(posterToPng(poster)).resolves.toBe('data:image/png;base64,POSTER');
    expect(toPng).toHaveBeenCalledOnce();
    expect(readable.src).toBe(READABLE);
  });

  it('restores the covers when drawing fails', async () => {
    fetchBase64Image.mockResolvedValue('data:image/png;base64,AAAA');
    toPng.mockRejectedValue(new Error('canvas'));
    const poster = posterWith(READABLE);

    await expect(posterToPng(poster)).rejects.toThrow('canvas');
    expect(poster.querySelector('img')?.src).toBe(READABLE);
  });
});
