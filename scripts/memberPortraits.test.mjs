import { describe, expect, it } from 'vitest';

import memberImages from '../src/data/member_images.json';
import enrichment from '../src/data/member_enrichment.json';
import credits from '../src/data/member_image_credits.json';
import { wikimediaFileKey } from './lib/commonsPortraits.mjs';
import {
  auditMemberPortraits,
  findRejectedEntity,
  findRejectedPhoto,
  namesMember,
  wikidataMatchesMusicBrainz,
} from './lib/memberPortraits.mjs';

const photoUrl = (file) => (
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=500`
);

describe('shipped band-member portraits', () => {
  it('ships no photo without a checked identity and a full credit', () => {
    expect(auditMemberPortraits({ memberImages, enrichment, credits })).toEqual([]);
  });

  it('keeps no record for a photo that no longer ships', () => {
    const shipped = new Set([
      ...Object.values(memberImages),
      ...Object.values(enrichment).map((entry) => entry.photo).filter(Boolean),
    ].map((url) => wikimediaFileKey(url).normalize('NFC')));
    const recorded = Object.values(credits.portraits)
      .flatMap((portrait) => portrait.photos.map((photo) => photo.file));

    expect(recorded.filter((file) => !shipped.has(file.toLowerCase()))).toEqual([]);
    expect(Object.keys(credits.files).filter((file) => !recorded.includes(file))).toEqual([]);
  });

  it('explains what every rejected photo shows', () => {
    for (const entry of credits.rejectedPhotos) {
      expect(entry.shows, entry.file).toBeTruthy();
      expect(entry.source, entry.file).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(findRejectedPhoto(credits, entry.member, photoUrl(entry.file)), entry.file).toBe(entry);
    }
  });

  it('keeps the facts of a namesake out of the member cards', () => {
    expect(enrichment['jordan fish'].links.wikipedia).toBe('https://en.wikipedia.org/wiki/Jordan_Fish');
    expect(enrichment).not.toHaveProperty('chris roberts');
    expect(enrichment).not.toHaveProperty('jimmy jay');
    expect(enrichment).not.toHaveProperty('darren white');
  });
});

describe('the portrait gate', () => {
  const file = 'Ada Drummer 2020.jpg';
  const credit = {
    author: 'Sam Photographer',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Ada_Drummer_2020.jpg',
  };
  const photo = { file, identity: ['title'], evidence: 'Category: Example Band' };

  /** Runs the gate on one invented member, with only the given parts changed. */
  function audit({ member = 'ada drummer', photoPatch = {}, creditPatch = {}, rejected = [] } = {}) {
    return auditMemberPortraits({
      memberImages: { [member]: photoUrl(file) },
      enrichment: {},
      credits: {
        portraits: { 'ada drummer': { photos: [{ ...photo, ...photoPatch }] } },
        files: { [file]: { ...credit, ...creditPatch } },
        rejectedPhotos: rejected,
        rejectedEntities: [],
      },
    });
  }

  it('accepts a photo whose source names the member and that is fully credited', () => {
    expect(audit()).toEqual([]);
  });

  it.each([
    ['a member without any record', { member: 'somebody else' }, 'no identity record'],
    ['an unchecked identity', { photoPatch: { identity: [] } }, 'identity was not checked'],
    ['likeness as evidence', { photoPatch: { identity: ['face'] } }, 'identity was not checked'],
    [
      'a category that names somebody else',
      { photoPatch: { identity: ['category'], evidence: 'Category: 1905 footballers' } },
      'does not name this member',
    ],
    ['a missing author', { creditPatch: { author: '' } }, 'has no author'],
    ['a missing licence', { creditPatch: { license: null } }, 'no recognised open licence'],
    ['a non-commercial licence', { creditPatch: { license: 'CC BY-NC 4.0' } }, 'no recognised open licence'],
    ['a missing licence address', { creditPatch: { licenseUrl: null } }, 'no licence address'],
    ['a missing source page', { creditPatch: { source: '' } }, 'no source page'],
  ])('stops %s', (_case, change, reason) => {
    expect(audit(change).join('\n')).toContain(reason);
  });

  it('stops a rejected photo even when somebody adds a credit for it', () => {
    const rejected = [{ member: 'ada drummer', file, shows: 'a church clock' }];
    expect(audit({ rejected })).toEqual([
      `member_images › ada drummer: "${file}" was rejected, it shows a church clock`,
    ]);
  });

  it('stops a Wikimedia address whose folder does not match its file name', () => {
    const shippedAs = (url) => auditMemberPortraits({
      memberImages: { 'ada drummer': url },
      enrichment: {},
      credits: {
        portraits: { 'ada drummer': { photos: [photo] } },
        files: { [file]: credit },
        rejectedPhotos: [],
        rejectedEntities: [],
      },
    });
    const base = 'https://upload.wikimedia.org/wikipedia/commons';
    const name = 'Ada_Drummer_2020.jpg';

    expect(shippedAs(`${base}/thumb/d/dd/${name}/330px-${name}`)).toEqual([]);
    expect(shippedAs(`${base}/d/dd/${name}`)).toEqual([]);
    expect(shippedAs(`${base}/thumb/5/51/${name}/330px-${name}`).join('\n')).toContain('cannot load');
  });

  it('recognises a rejected file behind either Wikimedia address shape', () => {
    const thumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cd/James_Jay_1905.jpg/330px-James_Jay_1905.jpg';
    expect(findRejectedPhoto(credits, 'Jimmy Jay', thumb)?.shows).toContain('footballer');
    expect(findRejectedPhoto(credits, 'Jimmy Jay', photoUrl('James Jay 1905.jpg'))).toBeTruthy();
    expect(findRejectedPhoto(credits, 'Eric Rivers', thumb)).toBeNull();
  });
});

describe('member identity helpers', () => {
  it('reads a name through accents, order and punctuation but needs all of it', () => {
    expect(namesMember('Patrick, Richard (2008).jpg', 'richard patrick')).toBe(true);
    expect(namesMember('Mikael Akerfeldt 2024.jpg', 'mikael åkerfeldt')).toBe(true);
    expect(namesMember('Category: Archie Cruz', 'arttu kuosmanen')).toBe(false);
    expect(namesMember('Category: Archie Cruz', 'arttu kuosmanen', ['Archie Cruz'])).toBe(true);
    expect(namesMember('GeorgHólm.jpg', 'georg hólm')).toBe(true);
    expect(namesMember('Alexbeyrodt.png', 'alex beyrodt')).toBe(true);
    expect(namesMember('Jordan Fisher 2016.jpg', 'jordan fish')).toBe(false);
  });

  it('accepts a Wikidata person only through the MusicBrainz id of the member', () => {
    const entity = { claims: { P434: [{ mainsnak: { datavalue: { value: 'id-1' } } }] } };
    expect(wikidataMatchesMusicBrainz(entity, 'id-1')).toBe(true);
    expect(wikidataMatchesMusicBrainz(entity, 'id-2')).toBe(false);
    expect(wikidataMatchesMusicBrainz({ claims: {} }, 'id-1')).toBe(false);
    expect(wikidataMatchesMusicBrainz(entity, undefined)).toBe(false);
  });

  it('remembers the Wikidata namesakes that were rejected', () => {
    expect(findRejectedEntity(credits, 'Jordan Fish', 'Q19955856')?.is).toContain('actor');
    expect(findRejectedEntity(credits, 'Jordan Fish', 'Q50660075')).toBeNull();
  });
});
