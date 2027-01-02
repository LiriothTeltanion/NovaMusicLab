/**
 * Portraits the Eras room may show at magazine size: Wikimedia Commons files
 * that the knowledge manifest already links to an artist, kept only when the
 * file page itself states an author and a free licence. Sizes come from the
 * same page, so the room never asks for a width Commons cannot serve.
 *
 *   node scripts/eras/build_portraits.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const MANIFEST = 'src/data/artist_knowledge_manifest.json';
const EDITS = 'scripts/eras/portrait_edits.json';
const OUTPUT = 'src/components/eras/portraits.json';
const API = 'https://commons.wikimedia.org/w/api.php';
const FREE = /^(cc0|cc by(-sa)?( \d\.\d)?( [a-z]{2})?|public domain)$/i;

/** Same artist, different punctuation: "H.E.A.T" and "h e a t" meet here. */
export const portraitKey = name => String(name ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function commonsFile(url) {
  const name = url.match(/\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?]+)/)?.[1] ?? url.match(/FilePath\/([^/?]+)/)?.[1];
  return name ? decodeURIComponent(name).replace(/_/g, ' ') : null;
}

// One pass over the entities, so "&amp;quot;" stays the literal text &quot;
// instead of being unescaped twice into a quote.
const ENTITIES = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&#039;': "'" };
const plain = html => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&(?:amp|quot|#0?39);/g, entity => ENTITIES[entity]).replace(/\s+/g, ' ').trim();
/** A credit names a person. Addresses of any kind stay on the file page, one link away. */
const nameOnly = credit => String(credit ?? '').replace(/[,;\s]*\S+@\S+/g, '').replace(/\(?\s*(?:https?:\/\/|www\.)\S+/gi, '').trim();

async function fileFacts(names) {
  const facts = new Map();
  for (let at = 0; at < names.length; at += 40) {
    const query = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|size|extmetadata',
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl', titles: names.slice(at, at + 40).map(name => `File:${name}`).join('|'),
    });
    const answer = await fetch(`${API}?${query}`, { headers: { 'User-Agent': 'museum-portrait-builder/1.0' } });
    if (!answer.ok) throw new Error(`Commons answered ${answer.status}`);
    const { query: result } = await answer.json();
    const renamed = new Map((result.normalized ?? []).map(row => [row.to, row.from]));
    for (const page of result.pages ?? []) {
      const info = page.imageinfo?.[0];
      if (info) facts.set((renamed.get(page.title) ?? page.title).replace(/^File:/, ''), info);
    }
  }
  return facts;
}

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
/** `files` corrects what a file page says; `add` names reviewed files the manifest does not link yet. */
const { files: edits, add } = JSON.parse(readFileSync(EDITS, 'utf8'));
const names = new Map(manifest.artists.map(artist => [artist.id, artist.name]));
const wanted = new Map();
const want = (artist, file, first) => {
  const list = wanted.get(portraitKey(artist)) ?? [];
  if (file && !list.includes(file)) list[first ? 'unshift' : 'push'](file);
  wanted.set(portraitKey(artist), list);
};
for (const asset of manifest.visualAssets) {
  if (asset.provider === 'wikimedia-commons') want(names.get(asset.entityId) ?? asset.entityId.replace(/^artist:/, ''), commonsFile(asset.url), asset.role === 'primary');
}
for (const [key, files] of Object.entries(add)) for (const file of [...files].reverse()) want(key, file, true);
const facts = await fileFacts([...new Set([...wanted.values()].flat())]);

const portraits = {};
let dropped = 0;
for (const [key, files] of [...wanted].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
  const rows = [];
  for (const file of files) {
    const info = facts.get(file);
    const edit = edits[file] ?? {};
    const license = plain(info?.extmetadata?.LicenseShortName?.value);
    const credit = nameOnly(edit.credit ?? plain(info?.extmetadata?.Artist?.value));
    if (!info || edit.skip || !FREE.test(license) || !credit || !/\.(jpe?g|png)$/i.test(file)) { dropped += 1; continue; }
    rows.push({
      path: info.url.split('/commons/')[1].split('?')[0],
      width: info.width,
      height: info.height,
      credit,
      license,
      ...(info.extmetadata.LicenseUrl?.value ? { licenseUrl: info.extmetadata.LicenseUrl.value } : {}),
      ...(edit.focus ? { focus: edit.focus } : {}),
      ...(edit.order !== undefined ? { order: edit.order } : {}),
    });
  }
  rows.sort((a, b) => (a.order ?? 5) - (b.order ?? 5));
  if (rows.length > 0) portraits[key] = rows.slice(0, 3).map(({ order: _order, ...row }) => row);
}
writeFileSync(OUTPUT, `${JSON.stringify(portraits, null, 1)}\n`);
console.log(`${Object.keys(portraits).length} artists, ${Object.values(portraits).flat().length} portraits, ${dropped} left out`);
