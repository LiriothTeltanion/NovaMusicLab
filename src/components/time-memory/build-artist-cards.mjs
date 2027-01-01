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
const TARGET = new URL('./artistCards.json', import.meta.url);

const yearOf = value => {
  const match = /^(\d{4})/.exec(value ?? '');
  return match ? Number(match[1]) : null;
};

/** Pure, so the test can compare its result with the committed file. */
export function buildArtistCards(manifest) {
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
    const card = {
      ...(artist.artistType ? { kind: isGroup ? 'group' : 'person' } : {}),
      ...(begin ? { begin } : {}),
      ...(end ? { end } : {}),
      ...(city ? { city } : {}),
      ...(members.length > 0 ? { members } : {}),
    };
    if (Object.keys(card).length > 0) cards[artist.normalizedName] = card;
  }
  return Object.fromEntries(Object.entries(cards).sort(([a], [b]) => a.localeCompare(b, 'en')));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const cards = buildArtistCards(JSON.parse(fs.readFileSync(MANIFEST, 'utf8')));
  fs.writeFileSync(TARGET, `${JSON.stringify(cards, null, 1)}\n`);
  process.stdout.write(`Wrote ${Object.keys(cards).length} artist cards.\n`);
}
