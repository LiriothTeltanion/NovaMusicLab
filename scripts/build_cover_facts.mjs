/**
 * Compact facts for the cover spread: who took each reviewed portrait, under
 * which licence, and who plays in the band today. Everything is copied from the
 * canonical knowledge manifest; nothing is fetched or inferred here.
 *
 *   node scripts/build_cover_facts.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const keyOf = value => String(value ?? '').normalize('NFC').trim().toLowerCase();
/** The same Commons file appears at several widths; the file name is what identifies it. */
const fileOf = url => decodeURIComponent(url.match(/\/commons\/(?:thumb\/)?.\/..\/([^/?]+)/)?.[1] ?? url.match(/FilePath\/([^/?]+)/)?.[1] ?? url).replace(/ /g, '_');

export function buildCoverFacts(manifest, portraits) {
  const artists = new Map((manifest.artists ?? []).map(artist => [keyOf(artist.name), artist]));
  const assets = new Map((manifest.visualAssets ?? []).filter(asset => asset.provider === 'wikimedia-commons').map(asset => [fileOf(asset.url), asset]));
  const facts = {};
  for (const key of Object.keys(portraits).sort()) {
    const asset = assets.get(fileOf(portraits[key]));
    if (!asset?.license?.id || !asset.sourceUrl) continue;
    const artist = artists.get(key);
    const members = artist?.artistType === 'Group'
      ? [...new Set((artist.members ?? []).filter(member => member.current).map(member => member.name))].slice(0, 6)
      : [];
    facts[key] = {
      credit: asset.attribution?.creator || asset.attribution?.label || 'Wikimedia Commons',
      license: asset.license.id,
      licenseUrl: asset.license.url,
      page: asset.sourceUrl,
      ...(members.length > 1 ? { members } : {}),
    };
  }
  return facts;
}

if (process.argv[1]?.endsWith('build_cover_facts.mjs')) {
  const facts = buildCoverFacts(read('src/data/artist_knowledge_manifest.json'), read('src/data/artist_open_primary_images.json'));
  writeFileSync('src/data/cover_artist_facts.json', `${JSON.stringify(facts, null, 1)}\n`);
  console.log(`${Object.keys(facts).length} portraits with credit`);
}
