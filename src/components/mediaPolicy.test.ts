import { afterEach, describe, expect, it } from 'vitest';
import { localMediaOnly, mediaImage } from './mediaPolicy';

afterEach(() => { delete document.documentElement.dataset.mediaPolicy; });

describe('media source boundary', () => {
  it('keeps the existing online URL when the visitor has not opted in', () => {
    const source = 'https://example.test/cover.png';
    expect(localMediaOnly()).toBe(false);
    expect(mediaImage(source)).toBe(source);
  });

  it('returns an exact checked file or a bundled URL, never an unknown third-party address in local mode', () => {
    document.documentElement.dataset.mediaPolicy = 'local';
    expect(mediaImage('https://example.test/cover.png')).toBeUndefined();
    expect(mediaImage('//example.test/cover.png')).toBeUndefined();
    expect(mediaImage('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ac/Bring_Me_The_Horizon_Tons_of_Rock_2026.jpg/330px-Bring_Me_The_Horizon_Tons_of_Rock_2026.jpg')).toContain('bring-me-the-horizon-330');
    expect(mediaImage('/visuals/eras/era-2015.webp')).toBe('/visuals/eras/era-2015.webp');
  });
});
