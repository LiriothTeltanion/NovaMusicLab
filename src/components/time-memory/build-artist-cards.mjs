/**
 * Builds artistCards.json: the few reviewed facts that the time rooms print
 * next to an artist. The knowledge manifest they come from is close to a
 * megabyte, far too heavy to load for a line of text.
 *
 * Run it again after the manifest changes:
 *   node src/components/time-memory/build-artist-cards.mjs
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MANIFEST = new URL('../../data/artist_knowledge_manifest.json', import.meta.url);
const COVERS = new URL('../../data/album_images.json', import.meta.url);
const TARGET = new URL('./artistCards.json', import.meta.url);

const yearOf = value => {
  const match = /^(\d{4})/.exec(value ?? '');
  return match ? Number(match[1]) : null;
};

const keyOf = value => value.normalize('NFC').trim().toLowerCase();

const MOST_RECORDS = 6;
/** Live sets, remixes and boxes only fill a shelf that has nothing else. */
const SECONDARY = /\b(live|unplugged|best of|remix(es|ed)?|box set|presents|sessions?|anthology|kexp)\b|@/i;

/** The newest albums that already have a cover in the museum, oldest first. */
function recordsOf(artist, covers) {
  const seen = new Set();
  const all = artist.releases
    .filter(release => covers[`${keyOf(artist.name)}|||${keyOf(release.title)}`])
    .filter(release => yearOf(release.firstReleaseDate))
    .sort((a, b) => a.firstReleaseDate.localeCompare(b.firstReleaseDate))
    .filter(release => !seen.has(keyOf(release.title)) && seen.add(keyOf(release.title)));
  const main = all.filter(release => !SECONDARY.test(release.title));
  return (main.length > 0 ? main : all)
    .slice(-MOST_RECORDS)
    .map(release => [release.title, yearOf(release.firstReleaseDate)]);
}

/** Pure, so the test can compare its result with the committed file. */
export function buildArtistCards(manifest, covers) {
  const cards = {};
  for (const artist of manifest.artists) {
    const isGroup = artist.artistType === 'Group';
    // For a person these are a birth, a death and a birthplace, which a
    // listening museum has no reason to print. Only a band is formed.
    const begin = isGroup ? yearOf(artist.activeRange?.begin) : null;
    const ended = Boolean(artist.activeRange?.ended);
    const end = isGroup && ended ? yearOf(artist.activeRange?.end) : null;
    const members = isGroup && !ended
      ? artist.members.filter(member => member.current).map(member => member.name)
      : [];
    // The manifest lists countries and cities together. Only a city that is
    // not itself one of the countries says something new.
    const countries = new Set(artist.countries.map(country => country.toLowerCase()));
    const city = isGroup
      ? artist.areas.find(area => !countries.has(area.toLowerCase())) ?? null
      : null;
    const records = recordsOf(artist, covers);
    const card = {
      ...(artist.artistType ? { kind: isGroup ? 'group' : 'person' } : {}),
      ...(begin ? { begin } : {}),
      ...(end ? { end } : {}),
      ...(city ? { city } : {}),
      ...(members.length > 0 ? { members } : {}),
      ...(records.length > 0 ? { records } : {}),
    };
    if (Object.keys(card).length > 0) cards[artist.normalizedName] = card;
  }
  return Object.fromEntries(Object.entries(cards).sort(([a], [b]) => a.localeCompare(b, 'en')));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const readJson = url => JSON.parse(fs.readFileSync(url, 'utf8'));
  const cards = buildArtistCards(readJson(MANIFEST), readJson(COVERS));
  const lines = Object.entries(cards)
    .map(([name, card]) => `${JSON.stringify(name)}: ${JSON.stringify(card)}`);
  fs.writeFileSync(TARGET, `{\n${lines.join(',\n')}\n}\n`);
  process.stdout.write(`Wrote ${Object.keys(cards).length} artist cards.\n`);
}
