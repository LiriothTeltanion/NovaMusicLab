/**
 * Builds the compact artist facts used by the evidence rooms (sources,
 * museums, platforms, quality, statistics and share).
 *
 * The canonical knowledge manifest is close to a megabyte, so a room cannot
 * load it just to print "active since 2010" under a photo. This script keeps
 * the few reviewed fields those rooms show, for the same one hundred artists,
 * and copies each photo's author and licence next to its address. A portrait
 * without a declared open licence is left out instead of being shown large
 * without a credit.
 *
 *   node scripts/build_evidence_artist_facts.mjs          write the file
 *   node scripts/build_evidence_artist_facts.mjs --check  fail on drift
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = path.join(ROOT, 'src/data/artist_knowledge_manifest.json');
const OUTPUT = path.join(ROOT, 'src/components/evidence/artistFacts.json');
const MAX_MEMBERS = 6;

/** Year of an ISO-like date, or null when the source has none. */
function yearOf(value) {
  const match = /^(\d{4})/.exec(value ?? '');
  return match ? Number(match[1]) : null;
}

/** Primary portrait with a declared licence and a named author, or null. */
function creditedPhoto(assets) {
  const photo = assets.find(asset => (
    asset.role === 'primary'
    && asset.provider === 'wikimedia-commons'
    && asset.license?.status === 'declared'
    && asset.license.id
    && asset.attribution?.creator
  ));
  if (!photo) return null;
  return {
    url: photo.url,
    author: photo.attribution.creator,
    license: photo.license.id,
    licenseUrl: photo.license.url ?? null,
    sourceUrl: photo.sourceUrl,
  };
}

export function buildArtistFacts(manifest) {
  const assetsByArtist = Map.groupBy(manifest.visualAssets, asset => asset.entityId);
  const facts = {};
  for (const artist of manifest.artists) {
    // For a person the source's "begin" is a birth date, never the start of a
    // career, and its "members" are the groups they played in. Solo artists
    // carry neither here.
    const person = artist.artistType === 'Person';
    const members = (person ? [] : artist.members ?? [])
      .filter(member => member.current)
      .slice(0, MAX_MEMBERS)
      .map(member => member.name);
    facts[artist.name.normalize('NFC').trim().toLowerCase()] = {
      begin: person ? null : yearOf(artist.activeRange?.begin),
      end: !person && artist.activeRange?.ended ? yearOf(artist.activeRange?.end) : null,
      members,
      photo: creditedPhoto(assetsByArtist.get(artist.id) ?? []),
    };
  }
  return facts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const next = `${JSON.stringify(buildArtistFacts(manifest), null, 1)}\n`;
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
    if (current !== next) {
      console.error('[evidence-facts] artistFacts.json is stale. Run node scripts/build_evidence_artist_facts.mjs');
      process.exit(1);
    }
    console.log('[evidence-facts] artistFacts.json matches the knowledge manifest.');
  } else {
    fs.writeFileSync(OUTPUT, next);
    console.log(`[evidence-facts] wrote ${Object.keys(JSON.parse(next)).length} artists.`);
  }
}
