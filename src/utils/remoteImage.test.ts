import { describe, expect, it } from 'vitest';
import { optimizeRemoteImageUrl } from './remoteImage';

describe('optimizeRemoteImageUrl', () => {
  it('shrinks Deezer portraits used by compact dashboard avatars', () => {
    expect(optimizeRemoteImageUrl(
      'https://cdn-images.dzcdn.net/images/artist/hash/1000x1000-000000-80-0-0.jpg',
      44,
    )).toContain('/250x250-');
  });

  it('right-sizes Wikimedia thumbnails while preserving their identity', () => {
    expect(optimizeRemoteImageUrl(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/photo.jpg/960px-photo.jpg',
      92,
    )).toContain('/330px-photo.jpg');
  });

  it('right-sizes a Wikimedia original instead of downloading it for an avatar', () => {
    // Regression: this portrait is 7.59 MiB at full resolution and was
    // requested unchanged for a 32px avatar; the 330px sibling is ~19 KiB.
    expect(optimizeRemoteImageUrl(
      'https://upload.wikimedia.org/wikipedia/commons/4/44/Primal_Fear_Rockharz_2018_33_%28cropped%29.jpg',
      32,
    )).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Primal_Fear_Rockharz_2018_33_%28cropped%29.jpg/330px-Primal_Fear_Rockharz_2018_33_%28cropped%29.jpg',
    );
    expect(optimizeRemoteImageUrl(
      'https://upload.wikimedia.org/wikipedia/commons/4/44/Primal_Fear_Rockharz_2018_33_%28cropped%29.jpg',
      640,
    )).toContain('/960px-');
  });

  it('leaves Wikimedia formats with different thumbnail naming untouched', () => {
    const svg = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.svg';
    expect(optimizeRemoteImageUrl(svg, 32)).toBe(svg);
  });

  it('uses the compact Cover Art Archive sibling for museum cards', () => {
    expect(optimizeRemoteImageUrl(
      'https://coverartarchive.org/release/example/front-500',
      96,
    )).toBe('https://coverartarchive.org/release/example/front-250');
  });

  it('does not trust provider names embedded in another host', () => {
    const spoofed = 'https://coverartarchive.org.evil.example/release/example/front-500';
    expect(optimizeRemoteImageUrl(spoofed, 96)).toBe(spoofed);
  });

  it('keeps compact Spotify profile art compact', () => {
    const url = 'https://i.scdn.co/image/ab67616100005174example';
    expect(optimizeRemoteImageUrl(url, 72)).toBe(url);
    expect(optimizeRemoteImageUrl(url, 320)).toContain('ab6761610000e5eb');
  });

  it('leaves unknown providers unchanged', () => {
    const url = 'https://images.example.test/artist.jpg';
    expect(optimizeRemoteImageUrl(url, 48)).toBe(url);
  });
});
