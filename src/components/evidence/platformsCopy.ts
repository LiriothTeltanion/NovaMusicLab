import type { SourceSummary } from '../../types';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import { localizePlatformName } from '../../utils/localizedDatasetText';
import { namesDevice, type PlatformFamily } from './platformsWall';
import { floorPercent, formatCount, isolate } from './stories';

/**
 * Sentences of the platforms room. The headline is chosen from whole-number
 * comparisons, never from a rounded percentage, so it cannot say more than the
 * plays do.
 */

/** Strongest true amount, from everything down to "more than any other". */
export type Amount = 'all' | 'nearlyAll' | 'threeQuarters' | 'twoThirds' | 'half' | 'third' | 'most';

export function amountOf(part: number, whole: number): Amount {
  if (part >= whole) return 'all';
  if (part * 10 >= whole * 9) return 'nearlyAll';
  if (part * 4 > whole * 3) return 'threeQuarters';
  if (part * 3 > whole * 2) return 'twoThirds';
  if (part * 2 > whole) return 'half';
  if (part * 3 > whole) return 'third';
  return 'most';
}

export interface DeviceClaim {
  /** Most played family that names a device. */
  family: string;
  amount: Amount;
  /**
   * `archive` when the amount holds even if every play without a device came
   * from somewhere else. Otherwise the sentence has to say that it only speaks
   * of the plays whose device is known.
   */
  scope: 'archive' | 'known';
}

/** What can be said about the leading device, or null when no family names one. */
export function readDeviceClaim(
  families: readonly PlatformFamily[],
  archivePlays: number,
): DeviceClaim | null {
  const named = families
    .filter(({ family }) => namesDevice(family))
    .toSorted((left, right) => right.plays - left.plays);
  const [lead, second] = named;
  if (!lead) return null;

  const counted = families.reduce((sum, { plays }) => sum + plays, 0);
  const known = named.reduce((sum, { plays }) => sum + plays, 0);
  const everything = Math.max(archivePlays, counted);
  const amount = amountOf(lead.plays, known);
  const holdsEverywhere = amount === 'most'
    ? lead.plays >= (second?.plays ?? 0) + everything - known
    : amountOf(lead.plays, everything) === amount;
  return { family: lead.family, amount, scope: holdsEverywhere ? 'archive' : 'known' };
}

/** A device the way a person would say it, with its article. */
interface DeviceNoun {
  en: string;
  es: string;
  he: string;
  /** Hebrew glues "from" to the word, and uses a hyphen before a Latin name. */
  heFrom: string;
}

const latin = (name: string) => ({ he: isolate(name), heFrom: `מ־${isolate(name)}` });

const NOUNS: Record<string, DeviceNoun> = {
  phone: { en: 'a phone', es: 'un teléfono', he: 'טלפון', heFrom: 'מטלפון' },
  'Android phone': {
    en: 'an Android phone', es: 'un teléfono Android', he: `טלפון ${isolate('Android')}`, heFrom: `מטלפון ${isolate('Android')}`,
  },
  'Apple mobile': {
    en: 'an iPhone or an iPad', es: 'un iPhone o un iPad',
    he: `${isolate('iPhone')} או ${isolate('iPad')}`, heFrom: `מ־${isolate('iPhone')} או מ־${isolate('iPad')}`,
  },
  computer: { en: 'a computer', es: 'una computadora', he: 'מחשב', heFrom: 'ממחשב' },
  'Windows desktop': {
    en: 'a Windows computer', es: 'una computadora con Windows', he: `מחשב ${isolate('Windows')}`, heFrom: `ממחשב ${isolate('Windows')}`,
  },
  Mac: { en: 'a Mac', es: 'una Mac', ...latin('Mac') },
  Linux: { en: 'a Linux computer', es: 'una computadora con Linux', he: `מחשב ${isolate('Linux')}`, heFrom: `ממחשב ${isolate('Linux')}` },
  'Smart TV': { en: 'a television', es: 'un televisor', he: 'טלוויזיה', heFrom: 'מטלוויזיה' },
  Cast: { en: 'a cast device', es: 'un dispositivo Cast', he: `מכשיר ${isolate('Cast')}`, heFrom: `ממכשיר ${isolate('Cast')}` },
  Roku: { en: 'a Roku', es: 'un Roku', ...latin('Roku') },
  PlayStation: { en: 'a PlayStation', es: 'una PlayStation', ...latin('PlayStation') },
  Xbox: { en: 'an Xbox', es: 'una Xbox', ...latin('Xbox') },
  'Android tablet': { en: 'a tablet', es: 'una tablet', he: 'טאבלט', heFrom: 'מטאבלט' },
  'Web player': { en: 'a web browser', es: 'un navegador', he: 'דפדפן', heFrom: 'מדפדפן' },
};

/** Plain word for a family, unless the shelf has another device of the same kind. */
function nounFor(family: string, families: readonly PlatformFamily[]): DeviceNoun {
  const has = (...names: string[]) => families.some(item => names.includes(item.family));
  if (family === 'Android phone' && !has('Apple mobile')) return NOUNS.phone;
  if (family === 'Windows desktop' && !has('Mac', 'Linux')) return NOUNS.computer;
  return NOUNS[family];
}

const HEADLINES: Record<DeviceClaim['scope'], Record<Amount, Record<Lang, (noun: DeviceNoun) => string>>> = {
  archive: {
    all: {
      en: ({ en }) => `All of this music came out of ${en}`,
      es: ({ es }) => `Toda esta música salió de ${es}`,
      he: ({ heFrom }) => `כל המוזיקה הזאת יצאה ${heFrom}`,
    },
    nearlyAll: {
      en: ({ en }) => `Nearly all of this music came out of ${en}`,
      es: ({ es }) => `Casi toda esta música salió de ${es}`,
      he: ({ heFrom }) => `כמעט כל המוזיקה הזאת יצאה ${heFrom}`,
    },
    threeQuarters: {
      en: ({ en }) => `More than three quarters of this music came out of ${en}`,
      es: ({ es }) => `Más de tres cuartas partes de esta música salieron de ${es}`,
      he: ({ heFrom }) => `יותר משלושת רבעי המוזיקה הזאת יצאו ${heFrom}`,
    },
    twoThirds: {
      en: ({ en }) => `More than two thirds of this music came out of ${en}`,
      es: ({ es }) => `Más de dos tercios de esta música salieron de ${es}`,
      he: ({ heFrom }) => `יותר משני שלישים מהמוזיקה הזאת יצאו ${heFrom}`,
    },
    half: {
      en: ({ en }) => `More than half of this music came out of ${en}`,
      es: ({ es }) => `Más de la mitad de esta música salió de ${es}`,
      he: ({ heFrom }) => `יותר ממחצית המוזיקה הזאת יצאה ${heFrom}`,
    },
    third: {
      en: ({ en }) => `More than a third of this music came out of ${en}`,
      es: ({ es }) => `Más de un tercio de esta música salió de ${es}`,
      he: ({ heFrom }) => `יותר משליש מהמוזיקה הזאת יצא ${heFrom}`,
    },
    most: {
      en: ({ en }) => `No device played more of this music than ${en}`,
      es: ({ es }) => `Ningún aparato puso más de esta música que ${es}`,
      he: ({ he }) => `אף מכשיר לא השמיע יותר מהמוזיקה הזאת מאשר ${he}`,
    },
  },
  known: {
    all: {
      en: ({ en }) => `When the device is known, it is always ${en}`,
      es: ({ es }) => `Cuando se sabe en qué sonó, siempre fue ${es}`,
      he: ({ he }) => `כשהמכשיר ידוע, זה תמיד ${he}`,
    },
    nearlyAll: {
      en: ({ en }) => `When the device is known, it is nearly always ${en}`,
      es: ({ es }) => `Cuando se sabe en qué sonó, casi siempre fue ${es}`,
      he: ({ he }) => `כשהמכשיר ידוע, זה כמעט תמיד ${he}`,
    },
    threeQuarters: {
      en: ({ en }) => `When the device is known, it is ${en} more than three times out of four`,
      es: ({ es }) => `Cuando se sabe en qué sonó, más de tres de cada cuatro veces fue ${es}`,
      he: ({ he }) => `כשהמכשיר ידוע, ביותר משלוש פעמים מתוך ארבע זה ${he}`,
    },
    twoThirds: {
      en: ({ en }) => `When the device is known, it is ${en} more than two times out of three`,
      es: ({ es }) => `Cuando se sabe en qué sonó, más de dos de cada tres veces fue ${es}`,
      he: ({ he }) => `כשהמכשיר ידוע, ביותר מפעמיים מתוך שלוש זה ${he}`,
    },
    half: {
      en: ({ en }) => `When the device is known, it is ${en} more than half the time`,
      es: ({ es }) => `Cuando se sabe en qué sonó, más de la mitad de las veces fue ${es}`,
      he: ({ he }) => `כשהמכשיר ידוע, ביותר ממחצית הפעמים זה ${he}`,
    },
    third: {
      en: ({ en }) => `When the device is known, it is ${en} more than one time in three`,
      es: ({ es }) => `Cuando se sabe en qué sonó, más de una de cada tres veces fue ${es}`,
      he: ({ he }) => `כשהמכשיר ידוע, ביותר מפעם אחת מתוך שלוש זה ${he}`,
    },
    most: {
      en: ({ en }) => `When the device is known, nothing comes up more often than ${en}`,
      es: ({ es }) => `Cuando se sabe en qué sonó, nada aparece más que ${es}`,
      he: ({ heFrom }) => `כשהמכשיר ידוע, אף מכשיר לא חוזר יותר ${heFrom}`,
    },
  },
};

/** The sentence that opens the room. */
export function platformsHeadline(
  families: readonly PlatformFamily[],
  archivePlays: number,
  lang: Lang,
): string {
  if (!families.length) {
    return pickLanguage(lang, {
      en: 'This archive does not say what the music played on',
      es: 'Este archivo no dice en qué sonó la música',
      he: 'הארכיון הזה לא מספר על איזה מכשיר התנגנה המוזיקה',
    });
  }
  const claim = readDeviceClaim(families, archivePlays);
  if (!claim) {
    return pickLanguage(lang, {
      en: 'Nova cannot tell which device played this music',
      es: 'Nova no sabe en qué aparato sonó esta música',
      he: `${isolate('Nova')} לא יודעת איזה מכשיר השמיע את המוזיקה הזאת`,
    });
  }
  return pickLanguage(lang, HEADLINES[claim.scope][claim.amount])(nounFor(claim.family, families));
}

/**
 * Name of a family on screen. "Other" means two things in the data: signatures
 * no rule recognises, and the last bar of the chart. Only the bar keeps it.
 */
export function familyName(family: string, lang: Lang): string {
  return family === 'Other'
    ? pickLanguage(lang, { en: 'Not identified', es: 'Sin identificar', he: 'לא מזוהה' })
    : localizePlatformName(family, lang);
}

/** "A and B" in the reader's language. */
export function joinNames(names: readonly string[], lang: Lang): string {
  return new Intl.ListFormat(localeFor(lang), { style: 'long', type: 'conjunction' }).format(names);
}

/** Percent sign the way each language sets it. */
export function percent(value: number, lang: Lang): string {
  const figure = value.toLocaleString(localeFor(lang), { maximumFractionDigits: 1 });
  return pickLanguage(lang, { en: `${figure}%`, es: `${figure}\u00a0%`, he: `${figure}%` });
}

/**
 * The shared strings print a share as a raw number. Spanish writes decimals
 * with a comma, and next to "39.819" a point would read as thousands.
 */
export function localPercents(text: string, lang: Lang): string {
  return text.replace(/(\d+(?:\.\d+)?)%/g, (_, figure: string) => percent(Number(figure), lang));
}

/** What the leading pair of devices adds up to. */
export function pairHeadline(
  names: readonly string[],
  plays: number,
  counted: number,
  lang: Lang,
): string {
  if (!names.length) {
    return pickLanguage(lang, {
      en: 'No play on this shelf names its device',
      es: 'Ninguna reproducción de esta repisa dice su aparato',
      he: 'אף השמעה על המדף הזה לא מציינת את המכשיר שלה',
    });
  }
  const list = joinNames(names, lang);
  if (plays >= counted) {
    return names.length > 1
      ? pickLanguage(lang, {
        en: `${list} add up to everything on this shelf`,
        es: `${list} suman todo lo de esta repisa`,
        he: `${list} הם יחד כל מה שעל המדף הזה`,
      })
      : pickLanguage(lang, {
        en: `${list} holds everything on this shelf`,
        es: `${list} tiene todo lo de esta repisa`,
        he: `${list}: כל מה שעל המדף הזה`,
      });
  }
  const share = percent(floorPercent(plays, counted), lang);
  return names.length > 1
    ? pickLanguage(lang, {
      en: `${list} add up to ${share} of these plays`,
      es: `${list} suman el ${share} de estas reproducciones`,
      he: `${list} הם יחד ${share} מההשמעות האלה`,
    })
    : pickLanguage(lang, {
      en: `${list} holds ${share} of these plays`,
      es: `${list} tiene el ${share} de estas reproducciones`,
      he: `${list}: ${share} מההשמעות האלה`,
    });
}

/** The clearest thing the service's own event counters say. */
export function eventsHeadline(source: SourceSummary, direct: boolean, lang: Lang): string {
  const spotify = isolate('Spotify');
  if (direct && source.spotify_short_plays > 0) {
    const share = percent(floorPercent(source.spotify_short_plays, source.spotify_plays), lang);
    return pickLanguage(lang, {
      en: `${share} of Spotify events lasted under 30 seconds`,
      es: `El ${share} de los eventos de Spotify duró menos de 30 segundos`,
      he: `${share} מאירועי ${spotify} נמשכו פחות מ־30 שניות`,
    });
  }
  if (direct && source.spotify_skips > 0) {
    const share = percent(floorPercent(source.spotify_skips, source.spotify_plays), lang);
    return pickLanguage(lang, {
      en: `${share} of Spotify events were skipped`,
      es: `El ${share} de los eventos de Spotify se saltó`,
      he: `${share} מאירועי ${spotify} דולגו`,
    });
  }
  if (direct) {
    return pickLanguage(lang, {
      en: 'Every Spotify event here comes straight from the file',
      es: 'Cada evento de Spotify viene directo del archivo',
      he: `כל אירוע של ${spotify} כאן הגיע ישירות מהקובץ`,
    });
  }
  if (source.spotify_plays > 0) {
    return pickLanguage(lang, {
      en: 'The Spotify figures here are estimates, not events',
      es: 'Las cifras de Spotify de aquí son estimaciones, no eventos',
      he: `נתוני ${spotify} כאן הם הערכות, לא אירועים`,
    });
  }
  return pickLanguage(lang, {
    en: 'Nothing in this archive came from Spotify',
    es: 'Nada de este archivo vino de Spotify',
    he: `שום דבר בארכיון הזה לא הגיע מ־${spotify}`,
  });
}

/** How many of the four technical fields are counted instead of guessed. */
export function trustHeadline(exact: number, lang: Lang): string {
  return pickLanguage(lang, {
    en: [
      'None of these four fields comes straight from the file',
      'One of these four fields comes straight from the file',
      'Two of these four fields come straight from the file',
      'Three of these four fields come straight from the file',
      'All four of these fields come straight from the file',
    ],
    es: [
      'Ninguno de estos cuatro campos viene directo del archivo',
      'Uno de estos cuatro campos viene directo del archivo',
      'Dos de estos cuatro campos vienen directo del archivo',
      'Tres de estos cuatro campos vienen directo del archivo',
      'Estos cuatro campos vienen directo del archivo',
    ],
    he: [
      'אף אחד מארבעת השדות האלה לא מגיע ישירות מהקובץ',
      'אחד מארבעת השדות האלה מגיע ישירות מהקובץ',
      'שניים מתוך ארבעת השדות האלה מגיעים ישירות מהקובץ',
      'שלושה מתוך ארבעת השדות האלה מגיעים ישירות מהקובץ',
      'כל ארבעת השדות האלה מגיעים ישירות מהקובץ',
    ],
  })[exact];
}

/** Words of the room that did not exist before the wall. */
export function platformsWords(lang: Lang) {
  const count = (value: number) => formatCount(value, lang);
  return pickLanguage(lang, {
    en: {
      shelf: (covers: boolean, n: number) => `${count(n)} ${covers ? 'covers' : 'lights'}, shared out by how much each device played`,
      darkShelf: (record: boolean) => `A phone, a monitor and a speaker with dark screens${record ? ', and one record beside them' : ''}`,
      key: (n: number) => `The ${count(n)} records, in the order they hang`,
      covers: (n: number) => (n === 1 ? '1 cover' : `${count(n)} covers`),
      lights: (n: number) => (n === 1 ? '1 light' : `${count(n)} lights`),
      plays: (n: string) => `${n} plays`,
      namesNoDevice: 'Names no device',
      counted: (counted: number) => `Only plays with a platform on record stand on this shelf: ${count(counted)}.`,
      countedOf: (counted: number, archive: number) => `Only plays with a platform on record stand on this shelf: ${count(counted)} of the ${count(archive)} in this archive. The other ${count(archive - counted)} carry none.`,
      countedAll: (counted: number) => `All ${count(counted)} plays in this archive carry a platform, so all of them stand on this shelf.`,
      oneCover: (plays: number, records: number) => (plays === 1
        ? 'Each cover is one play in every hundred, rounded so that the hundred adds up.'
        : `Each cover is ${plays} plays in every hundred. This archive lists ${count(records)} records and none hangs twice.`),
      oneLight: 'Each light is one play in every hundred, rounded so that the hundred adds up. This archive lists too few records for a wall of covers.',
      notWhich: 'They are here to be counted: the archive does not record which device played which record.',
      tooSmall: (below: number, covers: boolean) => `Too few for ${covers ? 'a cover' : 'a light'}, ${below === 1 ? 'less than one play' : `fewer than ${below} plays`} in a hundred:`,
      nobody: (artist: string, n: number) => `Nobody has more covers on this wall than ${artist}, with ${n}`,
      firstOfTheirs: 'The four most played of them:',
      openRoom: (artist: string) => `Open the ${artist} room`,
      half: 'The thin mark on every bar is half of these plays.',
      grouped: (names: string) => `“Other” is the sum of ${names}.`,
      dark: 'The archive keeps what played and when, but it has no platform field, so these screens stay dark. What follows is the method, how far each figure can be trusted and what a Spotify export would add.',
      noSpotify: (name: string) => `The active source is shown as ${name}, and nothing in it came from Spotify.`,
      upload: 'Load a Spotify export',
    },
    es: {
      shelf: (covers: boolean, n: number) => `${count(n)} ${covers ? 'portadas' : 'luces'}, repartidas según lo que sonó en cada aparato`,
      darkShelf: (record: boolean) => `Un teléfono, un monitor y un parlante con las pantallas apagadas${record ? ', y un disco al lado' : ''}`,
      key: (n: number) => `Los ${count(n)} discos, en el orden en que cuelgan`,
      covers: (n: number) => (n === 1 ? '1 portada' : `${count(n)} portadas`),
      lights: (n: number) => (n === 1 ? '1 luz' : `${count(n)} luces`),
      plays: (n: string) => `${n} reproducciones`,
      namesNoDevice: 'No dice el aparato',
      counted: (counted: number) => `En esta repisa solo están las reproducciones que traen plataforma: ${count(counted)}.`,
      countedOf: (counted: number, archive: number) => `En esta repisa solo están las reproducciones que traen plataforma: ${count(counted)} de las ${count(archive)} de este archivo. Las otras ${count(archive - counted)} no traen ninguna.`,
      countedAll: (counted: number) => `Las ${count(counted)} reproducciones de este archivo traen plataforma, así que todas están en esta repisa.`,
      oneCover: (plays: number, records: number) => (plays === 1
        ? 'Cada portada es una de cada cien reproducciones, con redondeo para que la cuenta dé cien.'
        : `Cada portada son ${plays} de cada cien reproducciones. Este archivo lista ${count(records)} discos y ninguno se cuelga dos veces.`),
      oneLight: 'Cada luz es una de cada cien reproducciones, con redondeo para que la cuenta dé cien. Este archivo lista muy pocos discos para una pared de portadas.',
      notWhich: 'Están aquí para que las cuentes: el archivo no guarda en qué aparato sonó cada disco.',
      tooSmall: (below: number, covers: boolean) => `Muy pocas para ${covers ? 'una portada' : 'una luz'}, menos de ${below === 1 ? 'una' : below} de cada cien:`,
      nobody: (artist: string, n: number) => `Nadie tiene más portadas en esta pared que ${artist}, con ${n}`,
      firstOfTheirs: 'Las cuatro más escuchadas:',
      openRoom: (artist: string) => `Abrir la sala de ${artist}`,
      half: 'La marca fina de cada barra es la mitad de estas reproducciones.',
      grouped: (names: string) => `“Otros” es la suma de ${names}.`,
      dark: 'El archivo guarda qué sonó y cuándo, pero no trae el campo de plataforma, así que estas pantallas siguen apagadas. Lo que sigue es el método, cuánto se puede confiar en cada cifra y qué añadiría un export de Spotify.',
      noSpotify: (name: string) => `La fuente activa aparece como ${name} y nada de ella vino de Spotify.`,
      upload: 'Cargar un export de Spotify',
    },
    he: {
      shelf: (covers: boolean, n: number) => `${count(n)} ${covers ? 'עטיפות, מחולקות' : 'אורות, מחולקים'} לפי כמה השמיע כל מכשיר`,
      darkShelf: (record: boolean) => `טלפון, מסך ורמקול כבויים${record ? ', ואלבום אחד לידם' : ''}`,
      key: (n: number) => `${count(n)} האלבומים, לפי הסדר שבו הם תלויים`,
      covers: (n: number) => (n === 1 ? 'עטיפה אחת' : `${count(n)} עטיפות`),
      lights: (n: number) => (n === 1 ? 'אור אחד' : `${count(n)} אורות`),
      plays: (n: string) => `${n} השמעות`,
      namesNoDevice: 'לא מציין מכשיר',
      counted: (counted: number) => `על המדף הזה עומדות רק השמעות שרשומה להן פלטפורמה: ${count(counted)}.`,
      countedOf: (counted: number, archive: number) => `על המדף הזה עומדות רק השמעות שרשומה להן פלטפורמה: ${count(counted)} מתוך ${count(archive)} בארכיון. ל־${count(archive - counted)} האחרות לא רשומה אף פלטפורמה.`,
      countedAll: (counted: number) => `לכל ${count(counted)} ההשמעות בארכיון הזה רשומה פלטפורמה, ולכן כולן עומדות על המדף.`,
      oneCover: (plays: number, records: number) => (plays === 1
        ? 'כל עטיפה היא השמעה אחת מכל מאה, בעיגול, כך שהסכום הוא מאה.'
        : `כל עטיפה שווה ${plays} השמעות מכל מאה. בארכיון הזה רשומים ${count(records)} אלבומים, ואף אחד לא נתלה פעמיים.`),
      oneLight: 'כל אור הוא השמעה אחת מכל מאה, בעיגול, כך שהסכום הוא מאה. בארכיון הזה רשומים מעט מדי אלבומים לקיר של עטיפות.',
      notWhich: 'הן כאן כדי שאפשר יהיה לספור אותן: הארכיון לא שומר איזה מכשיר השמיע כל אלבום.',
      tooSmall: (below: number, covers: boolean) => `מעט מדי בשביל ${covers ? 'עטיפה' : 'אור'}, ${below === 1 ? 'פחות מהשמעה אחת' : `פחות מ־${below} השמעות`} מכל מאה:`,
      nobody: (artist: string, n: number) => `לאף אחד אין יותר עטיפות על הקיר הזה מאשר ל־${artist}: ${n}`,
      firstOfTheirs: 'ארבע המושמעות ביותר מביניהן:',
      openRoom: (artist: string) => `לחדר של ${artist}`,
      half: 'הקו הדק על כל פס מסמן את מחצית ההשמעות האלה.',
      grouped: (names: string) => `״אחר״ הוא הסכום של ${names}.`,
      dark: 'הארכיון שומר מה התנגן ומתי, אבל אין בו שדה פלטפורמה, ולכן המסכים האלה נשארים כבויים. בהמשך מופיעים השיטה, מידת הוודאות של כל נתון ומה יוסיף ייצוא של \u2068Spotify\u2069.',
      noSpotify: (name: string) => `המקור הפעיל מוצג כ־${isolate(name)}, ושום דבר בו לא הגיע מ־${isolate('Spotify')}.`,
      upload: 'טעינת ייצוא של \u2068Spotify\u2069',
    },
  });
}
