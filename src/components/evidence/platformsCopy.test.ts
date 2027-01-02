import { describe, expect, it } from 'vitest';
import type { SourceSummary } from '../../types';
import type { Lang } from '../../utils/i18n';
import {
  amountOf,
  eventsHeadline,
  familyName,
  localPercents,
  pairHeadline,
  platformsHeadline,
  platformsWords,
  readDeviceClaim,
  trustHeadline,
} from './platformsCopy';
import { dealStep, shelfProps } from './platformsShelf';
import { buildPlatformsWall, namesDevice, type PlatformFamily } from './platformsWall';

const LANGS: Lang[] = ['en', 'es', 'he'];
const family = (name: string, plays: number): PlatformFamily => ({ family: name, plays });
const publicShelf = [
  family('Android phone', 39819), family('Windows desktop', 20602), family('Smart TV', 2850),
  family('Cast', 2181), family('YouTube import', 2018), family('PlayStation', 865),
  family('Android tablet', 145), family('Other', 8), family('Web player', 2),
];

describe('amounts', () => {
  it('only claims more than a share when the plays are really past it', () => {
    expect(amountOf(100, 100)).toBe('all');
    expect(amountOf(90, 100)).toBe('nearlyAll');
    expect(amountOf(89, 100)).toBe('threeQuarters');
    expect(amountOf(75, 100)).toBe('twoThirds');
    expect(amountOf(66, 100)).toBe('half');
    expect(amountOf(50, 100)).toBe('third');
    expect(amountOf(33, 100)).toBe('most');
  });
});

describe('the sentence that opens the room', () => {
  it('speaks only of the known plays when the rest could change the amount', () => {
    // 39,819 is past half of the plays with a device and under half of 82,661.
    expect(readDeviceClaim(publicShelf, 82661)).toEqual({ family: 'Android phone', amount: 'half', scope: 'known' });
    expect(platformsHeadline(publicShelf, 82661, 'en')).toBe('When the device is known, it is a phone more than half the time');
    expect(platformsHeadline(publicShelf, 82661, 'es')).toBe('Cuando se sabe en qué sonó, más de la mitad de las veces fue un teléfono');
    expect(platformsHeadline(publicShelf, 82661, 'he')).toBe('כשהמכשיר ידוע, ביותר ממחצית הפעמים זה טלפון');
  });

  it('speaks of all the music when the amount holds for the whole archive', () => {
    const shelf = [family('Android phone', 60), family('Windows desktop', 40)];
    expect(platformsHeadline(shelf, 100, 'en')).toBe('More than half of this music came out of a phone');
    expect(platformsHeadline(shelf, 100, 'es')).toBe('Más de la mitad de esta música salió de un teléfono');
    expect(platformsHeadline(shelf, 100, 'he')).toBe('יותר ממחצית המוזיקה הזאת יצאה מטלפון');
  });

  it('calls a device the most played only when the unknown plays cannot overtake it', () => {
    const shelf = [family('Android phone', 30), family('Windows desktop', 28), family('Smart TV', 22), family('Cast', 20)];
    expect(readDeviceClaim(shelf, 102)).toMatchObject({ amount: 'most', scope: 'archive' });
    expect(readDeviceClaim(shelf, 103)).toMatchObject({ amount: 'most', scope: 'known' });
  });

  it('never leads with an import, because a file is not a device', () => {
    const shelf = [family('YouTube import', 70), family('PlayStation', 30)];
    expect(readDeviceClaim(shelf, 100)).toEqual({ family: 'PlayStation', amount: 'all', scope: 'known' });
    expect(platformsHeadline([family('YouTube import', 70)], 100, 'en')).toBe('Nova cannot tell which device played this music');
    expect(platformsHeadline([], 100, 'es')).toBe('Este archivo no dice en qué sonó la música');
  });

  it('says a phone, unless another kind of phone is on the same shelf', () => {
    expect(platformsHeadline([family('Android phone', 60), family('Apple mobile', 40)], 100, 'en'))
      .toBe('More than half of this music came out of an Android phone');
    expect(platformsHeadline([family('Windows desktop', 60), family('Mac', 40)], 100, 'es'))
      .toBe('Más de la mitad de esta música salió de una computadora con Windows');
  });

  it('has a whole sentence for every device, amount and language', () => {
    const devices = [
      'Android phone', 'Apple mobile', 'Windows desktop', 'Mac', 'Linux', 'Smart TV', 'Cast', 'Roku',
      'PlayStation', 'Xbox', 'Android tablet', 'Web player',
    ];
    const rest = ['YouTube import', 'Other'];
    for (const device of devices) {
      expect(namesDevice(device)).toBe(true);
      const other = device === 'Smart TV' ? 'Cast' : 'Smart TV';
      const third = device === 'Xbox' ? 'Roku' : 'Xbox';
      for (const share of [100, 95, 80, 70, 55, 40, 34, 30]) {
        const shelf = [family(device, share), family(other, Math.min(29, 100 - share)), family(third, Math.max(0, 71 - share))]
          .filter(({ plays }) => plays > 0);
        for (const lang of LANGS) {
          for (const archive of [100, 1000]) {
            const sentence = platformsHeadline([...shelf, ...rest.map(name => family(name, 1))], archive, lang);
            expect(sentence).not.toMatch(/undefined|null|NaN|\$\{/);
            expect(sentence.length).toBeGreaterThan(20);
            expect(sentence.length).toBeLessThan(110);
          }
        }
      }
    }
  });

  it('keeps Latin names apart inside Hebrew', () => {
    expect(platformsHeadline([family('PlayStation', 10)], 10, 'he')).toBe('כל המוזיקה הזאת יצאה מ־\u2068PlayStation\u2069');
  });
});

describe('the other headlines', () => {
  it('adds up the leading pair and rounds down', () => {
    expect(pairHeadline(['Android phone', 'Windows desktop'], 60421, 68490, 'en'))
      .toBe('Android phone and Windows desktop add up to 88% of these plays');
    expect(pairHeadline(['Teléfono Android', 'Escritorio Windows'], 60421, 68490, 'es'))
      .toBe('Teléfono Android y Escritorio Windows suman el 88\u00a0% de estas reproducciones');
    expect(pairHeadline(['טלפון Android', 'מחשב Windows'], 60421, 68490, 'he'))
      .toBe('טלפון Android ומחשב Windows הם יחד 88% מההשמעות האלה');
    expect(pairHeadline(['Android phone'], 5, 5, 'en')).toBe('Android phone holds everything on this shelf');
    expect(pairHeadline([], 0, 5, 'en')).toBe('No play on this shelf names its device');
  });

  it('reads the event counters without rounding them up', () => {
    const source = { spotify_plays: 164847, spotify_short_plays: 98375, spotify_skips: 39940 } as SourceSummary;
    expect(eventsHeadline(source, true, 'en')).toBe('59% of Spotify events lasted under 30 seconds');
    expect(eventsHeadline({ ...source, spotify_short_plays: 0 }, true, 'en')).toBe('24% of Spotify events were skipped');
    expect(eventsHeadline(source, false, 'en')).toBe('The Spotify figures here are estimates, not events');
    expect(eventsHeadline({ ...source, spotify_plays: 0 }, false, 'es')).toBe('Nada de este archivo vino de Spotify');
  });

  it('counts the fields that come from the file', () => {
    for (const lang of LANGS) {
      expect(new Set([0, 1, 2, 3, 4].map(exact => trustHeadline(exact, lang))).size).toBe(5);
    }
  });

  it('writes decimals the way each language does', () => {
    expect(localPercents('lidera con 58.1% de 39.819', 'es')).toBe('lidera con 58,1\u00a0% de 39.819');
    expect(localPercents('leads with 58.1%', 'en')).toBe('leads with 58.1%');
  });

  it('names what nothing recognises without calling it a device', () => {
    expect(LANGS.map(lang => familyName('Other', lang))).toEqual(['Not identified', 'Sin identificar', 'לא מזוהה']);
    expect(familyName('Android phone', 'es')).toBe('Teléfono Android');
  });

  it('has the same words in every language', () => {
    const keys = (lang: Lang) => Object.keys(platformsWords(lang)).toSorted();
    expect(keys('es')).toEqual(keys('en'));
    expect(keys('he')).toEqual(keys('en'));
  });
});

describe('the shelf in numbers', () => {
  const records = Array.from({ length: 100 }, (_, index) => ({ artist: 'Example Band', title: `Record ${index}`, plays: 1 }));
  const shelf = (...rows: Array<[string, number]>) => shelfProps(
    buildPlatformsWall(rows.map(([platform, plays]) => ({ platform, plays })), records),
  );

  it('deals every wall in under two and a half seconds', () => {
    for (const covers of [1, 10, 20, 50, 100]) {
      expect(dealStep(covers) * (covers - 1) + 420).toBeLessThan(2500);
    }
  });

  it('gives each device one column and the last one what is left', () => {
    const { style } = shelf(['android', 60], ['windows', 40]);
    expect(String(style['--platforms-columns']).match(/var\(--platforms-unit\)/g)).toHaveLength(2);
    expect(String(style['--platforms-columns'])).toMatch(/minmax\(.+, 1fr\)$/);
    expect(style['--platforms-count']).toBe(2);
  });

  it('breaks a very long row into several', () => {
    const many = ['android', 'windows', 'iphone', 'mac', 'smart tv', 'cast', 'web player', 'tablet', 'ps4', 'linux'];
    expect(shelf(...many.map((name, index): [string, number] => [name, 20 - index]))['data-layout']).toBe('rows');
    expect(shelf(['android', 60], ['windows', 30], ['smart tv', 10])['data-layout']).toBe('beside');
    expect(shelfProps(null)['data-layout']).toBe('dark');
  });
});
