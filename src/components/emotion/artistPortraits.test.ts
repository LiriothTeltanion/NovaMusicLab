import { describe, expect, it } from 'vitest';
import manifest from '../../data/artist_knowledge_manifest.json';
import { galaxyKey } from '../../engines/emotionalGalaxy';
import index from './artistPortraits.json';
import { artistPortraits, licenseUrl, portraitAddress } from './artistPortraits';

interface ManifestAsset {
  entityId: string;
  provider: string;
  sourceUrl: string;
  license: { status: string; id: string };
  attribution: { label: string };
}

const nameById = new Map(manifest.artists.map(artist => [artist.id, galaxyKey(artist.name)]));
const fileOf = (url: string) => decodeURIComponent(url.slice(url.indexOf('/wiki/') + 6)).replaceAll('_', ' ');
const reviewed = new Map(
  (manifest.visualAssets as unknown as ManifestAsset[])
    .filter(asset => asset.provider === 'wikimedia-commons' && asset.license.status === 'declared')
    .map(asset => [`${nameById.get(asset.entityId)}|${fileOf(asset.sourceUrl)}`, asset]),
);

describe('the credited portraits', () => {
  it('carry the author and the licence the reviewed manifest declares', () => {
    const entries = Object.entries(index).flatMap(([name, photos]) => photos.map(photo => ({ name, photo })));
    expect(entries.length).toBeGreaterThan(90);
    for (const { name, photo } of entries) {
      const file = photo.path.slice(photo.path.lastIndexOf('/') + 1).replaceAll('_', ' ');
      const asset = reviewed.get(`${name}|File:${file}`);
      expect(asset, `${name}: ${file}`).toBeDefined();
      expect(photo.by).toBe(asset?.attribution.label);
      expect(photo.license).toBe(asset?.license.id);
      expect(photo.by.trim()).not.toBe('');
    }
  });

  it('link every licence that has a deed', () => {
    for (const photos of Object.values(index)) {
      for (const photo of photos) {
        if (photo.license === 'Public domain') expect(licenseUrl(photo.license)).toBeNull();
        else expect(licenseUrl(photo.license)).toMatch(/^https:\/\/creativecommons\.org\//);
      }
    }
  });

  it('ask Commons only for widths it serves and never for more than the original has', () => {
    for (const name of Object.keys(index)) {
      for (const portrait of artistPortraits(name)) {
        expect(portrait.files.length).toBeGreaterThan(0);
        for (const file of portrait.files) {
          const width = /\/(\d+)px-/.exec(file.url)?.[1];
          if (width) {
            expect([330, 500, 960, 1280, 1920]).toContain(Number(width));
            expect(Number(width)).toBeLessThan(portrait.width);
          } else {
            expect(file.width).toBe(portrait.width);
          }
          expect(file.url).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//);
        }
      }
    }
  });

  it('find an artist whatever the letter case and stay empty for the others', () => {
    expect(artistPortraits('DEAFHEAVEN ')[0].author).toBe(artistPortraits('Deafheaven')[0].author);
    expect(artistPortraits('Nobody At All')).toEqual([]);
  });

  it('pick a file large enough for its place', () => {
    const [portrait] = artistPortraits('Deafheaven');
    expect(portraitAddress(portrait, 150)).toContain('/330px-');
    expect(portraitAddress(portrait, 700)).toContain('/1280px-');
    expect(portraitAddress(portrait, 9000)).toBe(portrait.files[portrait.files.length - 1].url);
  });
});
