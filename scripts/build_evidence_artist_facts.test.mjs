import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildArtistFacts } from './build_evidence_artist_facts.mjs';

const readJson = file => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const manifest = readJson('../src/data/artist_knowledge_manifest.json');

describe('evidence artist facts', () => {
  it('match the reviewed manifest (run node scripts/build_evidence_artist_facts.mjs after changing it)', () => {
    expect(readJson('../src/components/evidence/artistFacts.json')).toEqual(buildArtistFacts(manifest));
  });

  it('never turn a birth year into active years', () => {
    const facts = buildArtistFacts({
      artists: [{
        id: 'artist:solo', name: 'Solo', artistType: 'Person',
        activeRange: { begin: '1986-03-26', ended: false },
        members: [{ name: 'Old Band', current: true }],
      }],
      visualAssets: [],
    });
    expect(facts.solo).toEqual({ begin: null, end: null, members: [], photo: null });
  });

  it('leave out a photo without an open licence or an author', () => {
    const artist = { id: 'artist:band', name: 'Band', artistType: 'Group', activeRange: { begin: '2001' } };
    const photo = { entityId: 'artist:band', role: 'primary', provider: 'wikimedia-commons', url: 'u', sourceUrl: 's' };
    const withAsset = asset => buildArtistFacts({ artists: [artist], visualAssets: [{ ...photo, ...asset }] }).band.photo;
    expect(withAsset({ license: { status: 'unknown' }, attribution: { creator: 'A' } })).toBeNull();
    expect(withAsset({ license: { status: 'declared', id: 'CC BY 4.0' }, attribution: {} })).toBeNull();
    expect(withAsset({ license: { status: 'declared', id: 'CC BY 4.0', url: 'l' }, attribution: { creator: 'A' } }))
      .toEqual({ url: 'u', author: 'A', license: 'CC BY 4.0', licenseUrl: 'l', sourceUrl: 's' });
  });
});
