/**
 * Identity and credit rules for band-member portraits.
 *
 * A portrait found by NAME can be a namesake: a footballer, a baseball player,
 * a church clock signed by a man with the drummer's name. So no photo ships
 * unless `src/data/member_image_credits.json` holds a record that says who the
 * source page names, who took the photo and under which licence.
 *
 * The functions here are pure and offline. The data test and the portrait
 * scripts share them, so a photo that was rejected once stays rejected.
 */
import { createHash } from 'node:crypto';

import { mediaKey, wikimediaFileKey } from './commonsPortraits.mjs';

/** Where the source itself names the person. A face is never evidence. */
export const IDENTITY_BASES = new Set(['title', 'description', 'category', 'wikipedia']);

const OPEN_LICENSE = /^(?:CC BY(?:-SA)? [1-4]\.\d(?: [A-Z]{2})?|CC0|Public domain)$/;
const LICENSE_URL = /^https:\/\/creativecommons\.org\/(?:licenses|publicdomain)\/[a-z-]+\/\d\.\d\/(?:[a-z]{2}\/)?$/;

/** Lowercase, accent-free words in any script this archive uses. */
function words(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .split(/[^a-z\u0590-\u05ff]+/)
    .filter((word) => word.length > 1);
}

/** "GeorgHólm" also reads as two words, while "McCoy" still reads as one. */
function wordSet(text) {
  const composed = String(text ?? '').normalize('NFC');
  const spaced = composed.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');
  return new Set([...words(composed), ...words(spaced)]);
}

/**
 * True when the text carries every word of the name, or of one of its aliases.
 * Whole words only: "Jordan Fisher" must never pass for Jordan Fish.
 */
export function namesMember(text, member, aliases = []) {
  const present = wordSet(text);
  return [member, ...aliases].some((name) => {
    const needed = words(name);
    return needed.length > 0
      && (needed.every((word) => present.has(word)) || present.has(needed.join('')));
  });
}

const fileKey = (name) => String(name ?? '').normalize('NFC').replace(/_/g, ' ').toLowerCase();
const urlKey = (url) => wikimediaFileKey(url).normalize('NFC');

/** The recorded reason why this file must not represent this member, if any. */
export function findRejectedPhoto(credits, member, url) {
  const key = mediaKey(member);
  const file = urlKey(url);
  return credits.rejectedPhotos.find((entry) => (
    entry.member === key && fileKey(entry.file) === file
  )) ?? null;
}

/** The recorded reason why this Wikidata item is somebody else, if any. */
export function findRejectedEntity(credits, member, wikidataId) {
  const key = mediaKey(member);
  return credits.rejectedEntities.find((entry) => (
    entry.member === key && entry.wikidata === wikidataId
  )) ?? null;
}

/**
 * Wikimedia keeps each file in a folder named after the MD5 of its file name.
 * An address with any other folder answers 404, so it is caught here, offline.
 */
function hasBrokenFolder(url) {
  const path = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?([0-9a-f]\/[0-9a-f]{2})\/([^/?]+)/
    .exec(url);
  if (!path) return false;
  const hash = createHash('md5').update(decodeURIComponent(path[2])).digest('hex');
  return path[1] !== `${hash[0]}/${hash.slice(0, 2)}`;
}

/**
 * Two musicians can share a name but never a MusicBrainz id (Wikidata P434).
 * Matching on it is what keeps actor Jordan Fisher away from Jordan Fish.
 */
export function wikidataMatchesMusicBrainz(entity, musicBrainzId) {
  if (!musicBrainzId) return false;
  return (entity?.claims?.P434 ?? [])
    .some((claim) => claim.mainsnak?.datavalue?.value === musicBrainzId);
}

function creditProblems(file, credit) {
  if (!credit) return [`"${file}" has no credit record`];
  const problems = [];
  if (!credit.author?.trim()) problems.push(`"${file}" has no author`);
  if (!OPEN_LICENSE.test(credit.license ?? '')) {
    problems.push(`"${file}" has no recognised open licence (${credit.license ?? 'none'})`);
  }
  if (credit.license !== 'Public domain' && !LICENSE_URL.test(credit.licenseUrl ?? '')) {
    problems.push(`"${file}" has no licence address`);
  }
  if (!credit.source?.startsWith('https://commons.wikimedia.org/wiki/File:')) {
    problems.push(`"${file}" has no source page`);
  }
  return problems;
}

function identityProblems(member, photo, aliases) {
  const bases = photo.identity ?? [];
  if (!bases.length || bases.some((basis) => !IDENTITY_BASES.has(basis))) {
    return ['identity was not checked against the source page'];
  }
  const problems = [];
  if (bases.includes('title') && !namesMember(photo.file, member, aliases)) {
    problems.push('the file title does not name this member');
  }
  if (
    (bases.includes('description') || bases.includes('category'))
    && !namesMember(photo.evidence, member, aliases)
  ) {
    problems.push('the quoted description or category does not name this member');
  }
  if (bases.includes('wikipedia') && !/wikipedia|wikidata/i.test(photo.evidence ?? '')) {
    problems.push('the Wikipedia or Wikidata evidence is missing');
  }
  return problems;
}

/**
 * Lists every reason why a shipped member photo may not ship. An empty list
 * means that each one names the right person and carries a full credit.
 */
export function auditMemberPortraits({ memberImages, enrichment, credits }) {
  const problems = [];
  const shipped = [
    ...Object.entries(memberImages).map(([member, url]) => ['member_images', member, url]),
    ...Object.entries(enrichment)
      .filter(([, entry]) => entry.photo)
      .map(([member, entry]) => ['member_enrichment', member, entry.photo]),
  ];
  const creditByFile = new Map(
    Object.entries(credits.files).map(([file, credit]) => [fileKey(file), credit]),
  );

  for (const [dataset, member, url] of shipped) {
    const report = (reason) => problems.push(`${dataset} › ${member}: ${reason}`);
    const rejected = findRejectedPhoto(credits, member, url);
    if (rejected) {
      report(`"${rejected.file}" was rejected, it shows ${rejected.shows}`);
      continue;
    }
    const portrait = credits.portraits[member];
    const photo = portrait?.photos.find((entry) => fileKey(entry.file) === urlKey(url));
    if (!photo) {
      report(`no identity record for ${url}`);
      continue;
    }
    if (hasBrokenFolder(url)) report(`the address cannot load, its folder is wrong: ${url}`);
    identityProblems(member, photo, portrait.alsoKnownAs).forEach(report);
    creditProblems(photo.file, creditByFile.get(fileKey(photo.file))).forEach(report);
  }
  return problems;
}
