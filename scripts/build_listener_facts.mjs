// Builds the small fact sheet the "who is listening" rooms read.
//
// The reviewed knowledge manifest already knows when a band formed, who plays
// in it today and who took each open portrait, but it weighs more than 600 KB.
// These rooms need five short fields per artist, so this script keeps only
// those and never adds anything the manifest does not say.
//
//   node scripts/build_listener_facts.mjs           rewrites the file
//   node scripts/build_listener_facts.mjs --check   fails when it is stale
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'src/components/listener/listenerFacts.json');
const MAX_MEMBERS = 6;

const readJson = relative => JSON.parse(fs.readFileSync(path.join(ROOT, relative), 'utf8'));

/** The Commons file behind a URL, whether it is a thumbnail or the original. */
export function commonsFileName(url) {
  const segments = new URL(url).pathname.split('/');
  const thumb = segments.indexOf('thumb');
  const file = thumb > 0 ? segments[thumb + 3] : segments.at(-1);
  return decodeURIComponent(file ?? '').replace(/ /g, '_');
}

function groupFacts(artist) {
  // For a solo artist MusicBrainz stores a birth date in the same field, so a
  // start year is only kept for entries it describes as a group.
  if (artist.artistType !== 'Group') return {};
  const facts = {};
  const since = Number.parseInt(artist.activeRange?.begin ?? '', 10);
  if (Number.isInteger(since)) facts.since = since;
  const city = (artist.areas ?? []).filter(area => !(artist.countries ?? []).includes(area)).at(-1);
  if (city) facts.city = city;
  const current = [...new Set((artist.members ?? []).filter(member => member.current).map(member => member.name))];
  // One remaining name usually means an incomplete line-up, not a solo band.
  if (current.length >= 2 && current.length <= MAX_MEMBERS && !artist.activeRange?.ended) facts.members = current;
  return facts;
}

export function buildListenerFacts({ manifest, openPrimaryImages }) {
  const assetsByFile = new Map();
  for (const asset of manifest.visualAssets) {
    if (asset.provider !== 'wikimedia-commons') continue;
    assetsByFile.set(commonsFileName(asset.url), asset);
  }

  const artists = {};
  for (const artist of manifest.artists) {
    const facts = groupFacts(artist);
    const imageUrl = openPrimaryImages[artist.normalizedName];
    const asset = imageUrl ? assetsByFile.get(commonsFileName(imageUrl)) : undefined;
    // A portrait is only offered with its author and licence attached.
    if (asset?.attribution?.creator && asset.license?.id) {
      facts.photo = {
        url: imageUrl,
        by: asset.attribution.creator,
        license: asset.license.id,
        source: asset.sourceUrl,
      };
    }
    if (Object.keys(facts).length > 0) artists[artist.normalizedName] = facts;
  }
  return Object.fromEntries(Object.entries(artists).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export const serializeListenerFacts = facts => `${JSON.stringify(facts, null, 1)}\n`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const next = serializeListenerFacts(buildListenerFacts({
    manifest: readJson('src/data/artist_knowledge_manifest.json'),
    openPrimaryImages: readJson('src/data/artist_open_primary_images.json'),
  }));
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(OUTPUT, 'utf8') !== next) {
      console.error('listenerFacts.json is stale. Run node scripts/build_listener_facts.mjs');
      process.exit(1);
    }
    console.log('listenerFacts.json matches the knowledge manifest.');
  } else {
    fs.writeFileSync(OUTPUT, next);
    console.log(`Wrote ${Object.keys(JSON.parse(next)).length} artists.`);
  }
}
