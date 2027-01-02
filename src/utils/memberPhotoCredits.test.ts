import { describe, expect, it } from 'vitest';

import memberEnrichment from '../data/member_enrichment.json';
import memberImages from '../data/member_images.json';
import { memberPhotoUrl } from './memberPhoto';
import { commonsFileName, commonsFilePage, loadMemberPhotoCredits } from './memberPhotoCredits';
import { rejectMemberPortrait } from './memberPortraitPolicy';

describe('member photo credits', () => {
  it('finds the author, licence and source page of every member photo that is shown', async () => {
    const credits = await loadMemberPhotoCredits();
    const names = [...new Set([...Object.keys(memberImages), ...Object.keys(memberEnrichment)])];
    const shown = names.filter(name => memberPhotoUrl(name));
    const incomplete = shown.filter(name => {
      const url = memberPhotoUrl(name)!;
      const credit = credits[commonsFileName(url) ?? ''];
      return !credit?.author || !credit.license
        || decodeURIComponent(commonsFilePage(url)!) !== decodeURIComponent(credit.source);
    });

    expect(shown.length).toBeGreaterThan(190);
    expect(incomplete).toEqual([]);
  });

  it('reads the file name from every address Wikimedia uses', () => {
    const file = 'Ada Drummer (2020), 1.jpg';
    const name = 'Ada_Drummer_(2020)%2C_1.jpg';

    expect(commonsFileName(`https://upload.wikimedia.org/wikipedia/commons/a/ab/${name}`)).toBe(file);
    expect(commonsFileName(`https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${name}/330px-${name}`)).toBe(file);
    expect(commonsFileName('https://commons.wikimedia.org/wiki/Special:FilePath/Ada%20Drummer%20(2020)%2C%201.jpg?width=500')).toBe(file);
    expect(commonsFileName('https://cdn-images.dzcdn.net/images/artist/abc/1000x1000.jpg')).toBeNull();
    expect(commonsFileName('not an address')).toBeNull();
  });
});

describe('memberPhotoUrl', () => {
  it('reads a name however the system wrote its accents', () => {
    const composed = 'Anders Nystr\u00f6m';
    expect(memberPhotoUrl(composed)).toContain('Bloodbath');
    expect(memberPhotoUrl(composed.normalize('NFD'))).toBe(memberPhotoUrl(composed));
  });

  it('never returns a photo that the avatar would refuse', () => {
    const names = [...Object.keys(memberImages), ...Object.keys(memberEnrichment)];
    expect(names.filter(name => rejectMemberPortrait(name, memberPhotoUrl(name)))).toEqual([]);
  });

  it('has nothing for a member without a checked photo', () => {
    expect(memberPhotoUrl('Sean Price')).toBeUndefined();
    expect(memberPhotoUrl('Zzz Unphotographed Person')).toBeUndefined();
  });
});
