import type { TopArtist } from '../../types';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import { localizeCountryName, localizeGenreName } from '../../utils/localizedDatasetText';
import { FILE_FACTS, type BareSleeves, type CheckId, type DateStopId, type FileFact, type Opening } from './qualityReport';
import { formatCount, isolate } from './stories';

/**
 * Every sentence the quality room writes itself, in its three languages.
 * Counts arrive as numbers and leave formatted, so no caller has to remember
 * the singular of a noun or the direction of a name.
 */

/** Names beyond this many become "and 12 more". */
const NAMED_OTHERS = 3;

function listFormat(lang: Lang, type: 'conjunction' | 'disjunction') {
  return new Intl.ListFormat(localeFor(lang), { style: 'long', type });
}

/** The Hebrew "and" joins a Latin name with a maqaf, like the rest of the museum. */
const withMaqaf = (text: string) => text.replaceAll('ו-', 'ו־');

const joinOr = (items: readonly string[], lang: Lang) => listFormat(lang, 'disjunction').format(items);

/** Spanish denies each noun in turn: "ni discos, ni foto". */
const joinNi = (items: readonly string[]) => items.map(item => `ni ${item}`).join(', ');

/** What a groove of the record stands for. */
const CHECK_LABELS: Record<Lang, Record<CheckId, string>> = {
  en: {
    plays: 'Plays by artists Nova knows',
    artists: 'Artists Nova knows',
    records: 'A list of records',
    description: 'A short description',
    members: 'Band members or roles',
    wikidata: 'A page on Wikidata',
    site: 'An official site on Wikidata',
    photo: 'A photo on Wikidata',
  },
  es: {
    plays: 'Escuchas de artistas que Nova conoce',
    artists: 'Artistas que Nova conoce',
    records: 'Una lista de discos',
    description: 'Una descripción corta',
    members: 'Integrantes o roles',
    wikidata: 'Una página en Wikidata',
    site: 'Un sitio oficial en Wikidata',
    photo: 'Una foto en Wikidata',
  },
  he: {
    plays: 'השמעות של אמנים ש־Nova מכירה',
    artists: 'אמנים ש־Nova מכירה',
    records: 'רשימת אלבומים',
    description: 'תיאור קצר',
    members: 'חברי להקה או תפקידים',
    wikidata: 'דף ב־Wikidata',
    site: 'אתר רשמי ב־Wikidata',
    photo: 'תמונה ב־Wikidata',
  },
};

/** Where each check looks, for visitors who want to repeat it. */
const CHECK_SOURCES: Record<Lang, Record<CheckId, string>> = {
  en: {
    plays: 'Plays of recognized artists over the plays of this whole list',
    artists: 'A match on MusicBrainz or a file written by hand',
    records: 'Release groups on MusicBrainz',
    description: 'From Wikidata or written by hand',
    members: 'A line-up on MusicBrainz, or members, occupations or instruments on Wikidata',
    wikidata: 'An entry with its own identifier',
    site: 'The official website property',
    photo: 'The image property',
  },
  es: {
    plays: 'Escuchas de artistas reconocidos sobre las de toda esta lista',
    artists: 'Una coincidencia en MusicBrainz o una ficha escrita a mano',
    records: 'Grupos de lanzamientos en MusicBrainz',
    description: 'De Wikidata o escrita a mano',
    members: 'Una formación en MusicBrainz, o integrantes, ocupaciones o instrumentos en Wikidata',
    wikidata: 'Una entrada con identificador propio',
    site: 'La propiedad de sitio web oficial',
    photo: 'La propiedad de imagen',
  },
  he: {
    plays: 'השמעות של אמנים מזוהים מתוך ההשמעות של כל הרשימה',
    artists: 'התאמה ב־MusicBrainz או כרטיס שנכתב ידנית',
    records: 'קבוצות הוצאה ב־MusicBrainz',
    description: 'מ־Wikidata או כתיבה ידנית',
    members: 'הרכב ב־MusicBrainz, או חברים, עיסוקים או כלי נגינה ב־Wikidata',
    wikidata: 'רשומה עם מזהה משלה',
    site: 'מאפיין האתר הרשמי',
    photo: 'מאפיין התמונה',
  },
};

/**
 * The same facts as bare nouns, for sentences that say what is not there. The
 * photo names its source, because the museum may hold one from elsewhere.
 */
const FACT_NOUNS: Record<Lang, Record<FileFact, string>> = {
  en: {
    records: 'records', description: 'description', members: 'band members',
    wikidata: 'Wikidata page', site: 'official site', photo: 'Wikidata photo',
  },
  es: {
    records: 'discos', description: 'descripción', members: 'integrantes',
    wikidata: 'página en Wikidata', site: 'sitio oficial', photo: 'foto en Wikidata',
  },
  he: {
    records: 'אלבומים', description: 'תיאור', members: 'חברי להקה',
    wikidata: 'דף ב־Wikidata', site: 'אתר רשמי', photo: 'תמונה ב־Wikidata',
  },
};

export const checkLabel = (id: CheckId, lang: Lang) => CHECK_LABELS[lang][id];
export const checkSource = (id: CheckId, lang: Lang) => CHECK_SOURCES[lang][id];

/** "92 of 100", in the reader's digits. */
export function outOf(have: number, total: number, lang: Lang): string {
  const [part, whole] = [formatCount(have, lang), formatCount(total, lang)];
  return pickLanguage(lang, { en: `${part} of ${whole}`, es: `${part} de ${whole}`, he: `${part} מתוך ${whole}` });
}

/** "played 355 times", without a plural for a single play. */
function timesPlayed(plays: number, lang: Lang): string {
  const count = formatCount(plays, lang);
  return pickLanguage(lang, {
    en: plays === 1 ? 'was played once' : `was played ${count} times`,
    es: plays === 1 ? 'sonó una vez' : `sonó ${count} veces`,
    he: plays === 1 ? 'השמעה אחת' : `${count} השמעות`,
  });
}

/** The count printed on a sleeve. */
export function playsLabel(plays: number, lang: Lang): string {
  const count = formatCount(plays, lang);
  return pickLanguage(lang, {
    en: plays === 1 ? '1 play' : `${count} plays`,
    es: plays === 1 ? '1 escucha' : `${count} escuchas`,
    he: plays === 1 ? 'השמעה אחת' : `${count} השמעות`,
  });
}

/** Genre and country on one line, or nothing when the archive has neither. */
export function aboutArtist({ genre, country }: Pick<TopArtist, 'genre' | 'country'>, lang: Lang): string {
  const stated = (value: string) => Boolean(value) && value !== 'Unknown';
  return [
    ...(stated(genre) ? [isolate(localizeGenreName(genre, lang))] : []),
    ...(stated(country) ? [isolate(localizeCountryName(country, lang))] : []),
  ].join(', ');
}

/* ── First spread ─────────────────────────────────────────────────────────── */

/** One sentence about who the catalog does not know well enough yet. */
export function openingHeadline(opening: Opening, lang: Lang): string {
  if (opening.kind === 'empty') {
    return pickLanguage(lang, {
      en: 'There are no artists to check here yet',
      es: 'Todavía no hay artistas que revisar aquí',
      he: 'עדיין אין כאן אמנים לבדוק',
    });
  }

  const { total } = opening;
  const all = formatCount(total, lang);

  if (opening.kind === 'unknown' || opening.kind === 'blank') {
    const name = isolate(opening.sleeves[0].name);
    if (total === 1) {
      return pickLanguage(lang, {
        en: `${name} is still a blank sleeve`,
        es: `La funda de ${name} sigue en blanco`,
        he: `העטיפה של ${name} עדיין ריקה`,
      });
    }
    if (opening.known === 0) {
      const second = opening.sleeves[1] ? isolate(opening.sleeves[1].name) : '';
      const rest = formatCount(total - 1, lang);
      return pickLanguage(lang, {
        en: total === 2
          ? `${name} and ${second} are still blank sleeves`
          : `${name} and the other ${rest} artists here are still blank sleeves`,
        es: total === 2
          ? `Las fundas de ${name} y de ${second} siguen en blanco`
          : `Las fundas de ${name} y de los otros ${rest} artistas siguen en blanco`,
        he: total === 2
          ? `העטיפות של ${name} ושל ${second} עדיין ריקות`
          : `העטיפות של ${name} ושל ${rest} האמנים האחרים כאן עדיין ריקות`,
      });
    }
    const known = formatCount(opening.known, lang);
    return pickLanguage(lang, {
      en: opening.known === total
        ? `Nova knows the ${all} most played artists here, but ${name} is still a blank sleeve`
        : `Nova knows ${known} of the ${all} most played artists here, but ${name} is still a blank sleeve`,
      es: opening.known === total
        ? `Nova conoce a los ${all} artistas más escuchados, pero la funda de ${name} sigue en blanco`
        : `Nova conoce a ${known} de los ${all} artistas más escuchados, pero la funda de ${name} sigue en blanco`,
      he: opening.known === total
        ? `Nova מכירה את ${all} האמנים המושמעים ביותר כאן, אבל העטיפה של ${name} עדיין ריקה`
        : `Nova מכירה ${known} מתוך ${all} האמנים המושמעים ביותר כאן, אבל העטיפה של ${name} עדיין ריקה`,
    });
  }

  const name = isolate(opening.lead.name);
  if (opening.kind === 'gaps') {
    const missing = opening.lead.missing.length;
    const share = outOf(missing, FILE_FACTS.length, lang);
    return pickLanguage(lang, {
      en: total === 1
        ? `Nova knows ${name}, but the file still has gaps`
        : `Nova knows the ${all} most played artists here, but ${name} still lacks ${missing === 1 ? 'one fact' : `${share} facts`}`,
      es: total === 1
        ? `Nova conoce a ${name}, pero su ficha todavía tiene huecos`
        : `Nova conoce a los ${all} artistas más escuchados, pero a ${name} todavía ${missing === 1 ? 'le falta un dato' : `le faltan ${share} datos`}`,
      he: total === 1
        ? `Nova מכירה את ${name}, אבל בכרטיס עדיין חסרים פרטים`
        : `Nova מכירה את ${all} האמנים המושמעים ביותר כאן, אבל ל־${name} עדיין ${missing === 1 ? 'חסר פרט אחד' : `חסרים ${share} פרטים`}`,
    });
  }

  const rest = formatCount(total - 1, lang);
  return pickLanguage(lang, {
    en: total === 1 ? `Nova has a full file on ${name}`
      : total === 2 ? `Nova has a full file on ${name} and on the other artist here`
        : `Nova has a full file on ${name} and on the other ${rest} artists here`,
    es: total === 1 ? `Nova tiene la ficha completa de ${name}`
      : total === 2 ? `Nova tiene la ficha completa de ${name} y la del otro artista de aquí`
        : `Nova tiene la ficha completa de ${name} y las de los otros ${rest} artistas`,
    he: total === 1 ? `ל־Nova יש כרטיס מלא על ${name}`
      : total === 2 ? `ל־Nova יש כרטיס מלא על ${name} ועל עוד אמן אחד כאן`
        : `ל־Nova יש כרטיס מלא על ${name} ועל ${rest} האמנים האחרים כאן`,
  });
}

/** What the headline means for that one artist. */
export function openingBody(opening: Opening, lang: Lang): string {
  if (opening.kind === 'empty') {
    return pickLanguage(lang, {
      en: 'Once a listening file is loaded, this room says what Nova can and cannot tell about each artist.',
      es: 'Cuando cargues un archivo de escuchas, esta sala dirá qué sabe Nova de cada artista y qué no.',
      he: 'אחרי טעינת קובץ האזנה, החדר הזה יראה מה Nova יודעת על כל אמן ומה עדיין לא.',
    });
  }
  if (opening.kind === 'complete') {
    return pickLanguage(lang, {
      en: 'Each file holds a list of records, a description, band members or roles, and a page, an official site and a photo on Wikidata.',
      es: 'Cada ficha tiene una lista de discos, una descripción, integrantes o roles, y en Wikidata una página, un sitio oficial y una foto.',
      he: 'בכל כרטיס יש רשימת אלבומים, תיאור, חברי להקה או תפקידים, וב־Wikidata דף, אתר רשמי ותמונה.',
    });
  }

  const lead = opening.kind === 'gaps' ? opening.lead : opening.sleeves[0];
  const name = isolate(lead.name);
  const played = timesPlayed(lead.plays, lang);
  const rank = formatCount(lead.rank, lang);
  const nouns = lead.missing.map(fact => FACT_NOUNS[lang][fact]);

  if (opening.kind === 'unknown') {
    return pickLanguage(lang, {
      en: `${name} ${played} and ranks number ${rank}, yet the catalog has no file under that name. The plays still count: they come from the listening files, not from the catalog.`,
      es: `${name} ${played} y ocupa el puesto ${rank}, pero el catálogo todavía no tiene una ficha con ese nombre. Sus escuchas cuentan igual: salen de los archivos de escucha, no del catálogo.`,
      he: `${played} ומקום ${rank}, אבל בקטלוג עדיין אין כרטיס בשם ${name}. ההשמעות נספרות בכל מקרה: הן מגיעות מקובצי ההאזנה, לא מהקטלוג.`,
    });
  }
  if (opening.kind === 'blank') {
    return pickLanguage(lang, {
      en: `${name} ${played} and ranks number ${rank}. The catalog has the name and nothing else Nova looks for: no ${joinOr(nouns, 'en')}.`,
      es: `${name} ${played} y ocupa el puesto ${rank}. El catálogo tiene el nombre y nada más de lo que Nova busca: ${joinNi(nouns)}.`,
      he: `${played} ומקום ${rank}. בקטלוג מופיע רק השם ${name}, בלי ${joinOr(nouns, 'he')}.`,
    });
  }
  return pickLanguage(lang, {
    en: `${name} ${played}. The file still has no ${joinOr(nouns, 'en')}.`,
    es: `${name} ${played}. En su ficha todavía no hay ${nouns.length > 1 ? `${nouns.slice(0, -1).join(', ')} ni ${nouns.at(-1)}` : nouns[0]}.`,
    he: `${played} של ${name}. בכרטיס עדיין אין ${joinOr(nouns, 'he')}.`,
  });
}

/** How many sleeves are blank in all. */
export function sleevesCount({ count, total }: Pick<BareSleeves, 'count' | 'total'>, lang: Lang): string {
  const share = outOf(count, total, lang);
  return pickLanguage(lang, {
    en: count === 1 ? `${share} sleeves is blank.` : `${share} sleeves are blank.`,
    es: count === 1 ? `${share} fundas está en blanco.` : `${share} fundas están en blanco.`,
    he: count === 1 ? `עטיפה אחת מתוך ${formatCount(total, lang)} ריקה.` : `${share} העטיפות ריקות.`,
  });
}

/** A piece of a sentence: plain words, or an artist to turn into a link. */
export type SentencePart = { text: string } | { artist: string };

/** Who did not fit on the wall, in pieces so that each name can open a room. */
export function otherSleeves(others: ReadonlyArray<{ name: string }>, lang: Lang): SentencePart[] {
  if (!others.length) return [];
  const shown = others.slice(0, others.length > NAMED_OTHERS + 1 ? NAMED_OTHERS : others.length);
  const left = others.length - shown.length;
  const count = formatCount(left, lang);
  const more = left
    ? [pickLanguage(lang, { en: `${count} more`, es: `${count} más`, he: `עוד ${count}` })]
    : [];
  const single = others.length === 1;
  let element = 0;
  const list = listFormat(lang, 'conjunction')
    .formatToParts([...shown.map(other => other.name), ...more])
    .map((part): SentencePart => {
      if (part.type === 'literal') return { text: withMaqaf(part.value) };
      const artist = shown[element]?.name;
      element += 1;
      return artist === undefined ? { text: part.value } : { artist };
    });
  return [
    {
      text: pickLanguage(lang, {
        en: single ? 'The other one belongs to ' : 'The others belong to ',
        es: single ? 'La otra es de ' : 'Las otras son de ',
        he: single ? 'האחרת היא של ' : 'האחרות הן של ',
      }),
    },
    ...list,
    { text: '.' },
  ];
}

/* ── The record ───────────────────────────────────────────────────────────── */

/** Names the fact most files lack, with its exact count. */
export function recordHeadline(
  weakest: { id: FileFact; missing: number; total: number } | null,
  known: number,
  lang: Lang,
): string {
  if (!weakest) {
    return known === 0
      ? pickLanguage(lang, {
        en: 'The record stays dark until the catalog knows one of these artists',
        es: 'El disco sigue a oscuras hasta que el catálogo conozca a alguno de estos artistas',
        he: 'התקליט נשאר חשוך עד שהקטלוג יכיר אמן אחד לפחות',
      })
      : pickLanguage(lang, {
        en: 'Every groove is lit, because no file is missing anything',
        es: 'Todos los surcos tienen luz, porque a ninguna ficha le falta nada',
        he: 'כל החריצים מוארים, כי באף כרטיס לא חסר דבר',
      });
  }
  if (weakest.total === 1) {
    return pickLanguage(lang, {
      en: 'The only file here still has dark grooves',
      es: 'La única ficha de aquí todavía tiene surcos a oscuras',
      he: 'בכרטיס היחיד כאן עדיין יש חריצים חשוכים',
    });
  }

  const one = weakest.missing === 1;
  const share = outOf(weakest.missing, weakest.total, lang);
  const total = formatCount(weakest.total, lang);
  const label = CHECK_LABELS[lang][weakest.id];
  // The labels start with an article in English and Spanish; a denial drops it.
  const bare = label.replace(/^(An?|Una?) /, '');
  if (weakest.id === 'members') {
    return pickLanguage(lang, {
      en: `${share} files ${one ? 'does' : 'do'} not say who plays what yet`,
      es: `${share} fichas todavía no ${one ? 'dice' : 'dicen'} quién toca qué`,
      he: one
        ? `בכרטיס אחד מתוך ${total} עדיין לא כתוב מי מנגן מה`
        : `ב־${share} הכרטיסים עדיין לא כתוב מי מנגן מה`,
    });
  }
  return pickLanguage(lang, {
    en: `${share} artists ${one ? 'has' : 'have'} no ${bare} yet`,
    es: `${share} artistas todavía no ${one ? 'tiene' : 'tienen'} ${bare}`,
    he: one ? `לאמן אחד מתוך ${total} עדיין אין ${label}` : `ל־${share} האמנים עדיין אין ${label}`,
  });
}

/** Sentences around the record that do not depend on a single check. */
export function recordCopy(lang: Lang) {
  return pickLanguage(lang, {
    en: {
      body: 'Each groove is one check. The light starts at twelve o’clock and runs as far as the files reach.',
      figure: (count: number) => `A record with ${count} grooves, one for each check. The numbered list beside it holds the exact figure of every groove.`,
      album: (title: string, artist: string) => `On the label: ${isolate(title)} by ${isolate(artist)}, the most played record here. The cover is a picture, not a measurement.`,
      track: (title: string, artist: string) => `On the label: ${isolate(title)} by ${isolate(artist)}, the most played song here. The cover is a picture, not a measurement.`,
      most: 'The widest gap',
      scope: (artists: number, part: string, whole: string) => `${artists === 1 ? 'This artist holds' : 'These artists hold'} ${part} of the ${whole} plays in this archive. Nova does not check the rest.`,
      dated: (day: string) => `Catalog dated ${day}.`,
    },
    es: {
      body: 'Cada surco es una revisión. La luz empieza a las doce y llega hasta donde llegan las fichas.',
      figure: (count: number) => `Un disco con ${count} surcos, uno por cada revisión. La lista numerada de al lado tiene la cifra exacta de cada surco.`,
      album: (title: string, artist: string) => `En la etiqueta: ${isolate(title)} de ${isolate(artist)}, el disco más escuchado de aquí. La portada es una imagen, no una medida.`,
      track: (title: string, artist: string) => `En la etiqueta: ${isolate(title)} de ${isolate(artist)}, la canción más escuchada de aquí. La portada es una imagen, no una medida.`,
      most: 'El hueco más grande',
      scope: (artists: number, part: string, whole: string) => `${artists === 1 ? 'Este artista suma' : 'Estos artistas suman'} ${part} de las ${whole} escuchas de este archivo. Nova no revisa al resto.`,
      dated: (day: string) => `Catálogo con fecha del ${day}.`,
    },
    he: {
      body: 'כל חריץ הוא בדיקה אחת. האור מתחיל למעלה, בכיוון השעה 12, ונמשך עד היכן שהכרטיסים מגיעים.',
      figure: (count: number) => `תקליט עם ${count} חריצים, אחד לכל בדיקה. ברשימה הממוספרת שלצידו מופיע המספר המדויק של כל חריץ.`,
      album: (title: string, artist: string) => `על התווית: ${isolate(title)} של ${isolate(artist)}, האלבום המושמע ביותר כאן. העטיפה היא תמונה, לא מדידה.`,
      track: (title: string, artist: string) => `על התווית: ${isolate(title)} של ${isolate(artist)}, השיר המושמע ביותר כאן. העטיפה היא תמונה, לא מדידה.`,
      most: 'הפער הגדול ביותר',
      scope: (artists: number, part: string, whole: string) => `${artists === 1 ? 'לאמן הזה יש' : 'לאמנים האלה יש'} ${part} מתוך ${whole} ההשמעות בארכיון הזה. את השאר Nova לא בודקת.`,
      dated: (day: string) => `הקטלוג מתוארך ל־${day}.`,
    },
  });
}

/* ── The report in plain words ────────────────────────────────────────────── */

/** Strings of the summary for people who do not want the tables. */
export function friendlyCopyFor(lang: Lang) {
  const locale = localeFor(lang);
  return pickLanguage(lang, {
    en: {
      simpleTitle: 'What you can trust at a glance',
      simpleBody: 'Counts, dates and imported services are shown directly. Genres, emotions and personality are interpretations and keep their limits visible.',
      importedTitle: 'What did Nova read?',
      importedBody: (services: string, listens: string) => `Sources: ${services} · ${listens} counted listens.`,
      nothingRead: 'Nothing yet.',
      missingTitle: 'What is still incomplete?',
      missingBody: (missing: number) => missing
        ? `${missing.toLocaleString(locale)} artist profiles still need more trustworthy public information.`
        : 'Every artist shown here has a local information profile.',
      gapsBody: (count: number, total: number) => `${outOf(count, total, lang)} files still ${count === 1 ? 'has' : 'have'} at least one gap.`,
      allMissing: 'Everything, until a listening file is loaded.',
      interpretedTitle: 'What is interpreted?',
      interpretedBody: 'Genres, emotional patterns and personality language are discovery aids—not clinical or universal facts.',
      timelineReady: 'Timeline available',
      countsReady: 'Counts available',
      noData: 'No active history',
      heuristicLabel: 'Heuristic completeness indicator',
      heuristicBody: 'Internal formula: base 52 plus source, record, platform, monthly, top-list and overlap coverage bonuses; capped at 96. It is not an accuracy probability.',
    },
    es: {
      simpleTitle: 'En qué puedes confiar de un vistazo',
      simpleBody: 'Los conteos, fechas y servicios importados se muestran directamente. Los géneros, emociones y rasgos de personalidad son interpretaciones y mantienen sus límites visibles.',
      importedTitle: '¿Qué leyó Nova?',
      importedBody: (services: string, listens: string) => `Origen: ${services} · ${listens} escuchas contadas.`,
      nothingRead: 'Nada todavía.',
      missingTitle: '¿Qué falta completar?',
      missingBody: (missing: number) => missing
        ? `${missing.toLocaleString(locale)} perfiles de artistas todavía necesitan información pública más confiable.`
        : 'Todos los artistas mostrados tienen una ficha local de información.',
      gapsBody: (count: number, total: number) => `${outOf(count, total, lang)} fichas todavía ${count === 1 ? 'tiene' : 'tienen'} algún hueco.`,
      allMissing: 'Todo, hasta que cargues un archivo de escuchas.',
      interpretedTitle: '¿Qué es interpretación?',
      interpretedBody: 'Los géneros, patrones emocionales y rasgos de personalidad ayudan a descubrir; no son hechos clínicos ni universales.',
      timelineReady: 'Timeline disponible',
      countsReady: 'Conteos disponibles',
      noData: 'Sin historial activo',
      heuristicLabel: 'Indicador heurístico de completitud',
      heuristicBody: 'Fórmula interna: base 52 más bonos por fuentes, records, plataformas, meses, tops y overlap; máximo 96. No es una probabilidad de precisión.',
    },
    he: {
      simpleTitle: 'על מה אפשר לסמוך במבט מהיר',
      simpleBody: 'הספירות, התאריכים והשירותים שיובאו מוצגים ישירות. ז׳אנרים, רגשות ותכונות אישיות הם פרשנות, והמגבלות שלהם נשארות גלויות.',
      importedTitle: 'מה Nova קראה?',
      importedBody: (services: string, listens: string) => `מקורות: ${services} · ${listens} השמעות שנספרו.`,
      nothingRead: 'עדיין כלום.',
      missingTitle: 'מה עדיין חסר?',
      missingBody: (missing: number) => missing
        ? `${missing.toLocaleString(locale)} פרופילי אמנים עדיין זקוקים למידע ציבורי אמין יותר.`
        : 'לכל האמנים המוצגים יש פרופיל מידע מקומי.',
      gapsBody: (count: number, total: number) => (count === 1
        ? `בכרטיס אחד מתוך ${formatCount(total, lang)} עדיין חסר משהו.`
        : `ב־${outOf(count, total, lang)} הכרטיסים עדיין חסר משהו.`),
      allMissing: 'הכול, עד שייטען קובץ האזנה.',
      interpretedTitle: 'מהי פרשנות?',
      interpretedBody: 'ז׳אנרים, דפוסים רגשיים ושפת אישיות הם כלי גילוי — לא עובדות קליניות או אוניברסליות.',
      timelineReady: 'ציר זמן זמין',
      countsReady: 'ספירות זמינות',
      noData: 'אין היסטוריה פעילה',
      heuristicLabel: 'מדד היוריסטי לשלמות',
      heuristicBody: 'נוסחה פנימית: בסיס 52 ותוספות עבור מקורות, שיאים, פלטפורמות, חודשים, רשימות מובילות וחפיפה; עד 96. זו אינה הסתברות לדיוק.',
    },
  });
}

/* ── The dates ────────────────────────────────────────────────────────────── */

/** Strings of the dated layers. Both counts arrive already formatted. */
export function freshnessCopyFor(lang: Lang, catalogEntryCount: string, variantGroupCount: string) {
  return pickLanguage(lang, {
    en: {
      title: 'Snapshot freshness',
      body: 'Nova combines dated local artifacts. These dates show what each layer actually covers; they are not a claim of live synchronization.',
      labels: {
        listening: 'Listening observed',
        archive: 'Archive generated',
        enrichment: 'Artist enrichment',
        pulse: 'Recent Pulse synced',
      } satisfies Record<DateStopId, string>,
      connection: 'Connection',
      dated: 'Dated snapshots · no live connection',
      unavailable: 'Not available in this archive',
      order: 'In the order they happened, not to scale.',
      identity: `${catalogEntryCount} exact artist-name catalog entries are preserved. ${variantGroupCount} known normalized name-variant groups remain separate until their evidence is reviewed.`,
    },
    es: {
      title: 'Vigencia de los snapshots',
      body: 'Nova combina artefactos locales con fecha. Estas fechas muestran qué cubre realmente cada capa; no afirman una sincronización en vivo.',
      labels: {
        listening: 'Escuchas observadas',
        archive: 'Archivo generado',
        enrichment: 'Enriquecimiento de artistas',
        pulse: 'Recent Pulse sincronizado',
      } satisfies Record<DateStopId, string>,
      connection: 'Conexión',
      dated: 'Snapshots con fecha · sin conexión en vivo',
      unavailable: 'No disponible en este archivo',
      order: 'En el orden en que ocurrieron, sin escala.',
      identity: `Se conservan ${catalogEntryCount} entradas exactas de nombres de artistas. Los ${variantGroupCount} grupos conocidos de variantes normalizadas permanecen separados hasta revisar su evidencia.`,
    },
    he: {
      title: 'עדכניות תמונות המצב',
      body: 'Nova משלבת קבצים מקומיים מתוארכים. התאריכים מראים מה כל שכבה מכסה בפועל; הם אינם טענה לסנכרון חי.',
      labels: {
        listening: 'האזנות שנצפו',
        archive: 'הארכיון נוצר',
        enrichment: 'העשרת אמנים',
        pulse: 'Recent Pulse סונכרן',
      } satisfies Record<DateStopId, string>,
      connection: 'חיבור',
      dated: 'תמונות מצב מתוארכות · ללא חיבור חי',
      unavailable: 'לא זמין בארכיון הזה',
      order: 'לפי סדר ההתרחשות, לא לפי קנה מידה.',
      identity: `נשמרות ${catalogEntryCount} רשומות מדויקות של שמות אמנים. ${variantGroupCount} קבוצות מוכרות של וריאציות שם מנורמלות נשארות נפרדות עד לבדיקת הראיות שלהן.`,
    },
  });
}

/** "27 days later", said the way each language counts days. */
export function daysLater(days: number, lang: Lang): string {
  const count = formatCount(days, lang);
  if (days === 0) return pickLanguage(lang, { en: 'The same day', es: 'El mismo día', he: 'באותו יום' });
  return pickLanguage(lang, {
    en: days === 1 ? '1 day later' : `${count} days later`,
    es: days === 1 ? '1 día después' : `${count} días después`,
    // Hebrew counts days in the plural only up to ten.
    he: days === 1 ? 'אחרי יום' : days === 2 ? 'אחרי יומיים' : `אחרי ${count} ${days > 10 ? 'יום' : 'ימים'}`,
  });
}

/* ── Short labels ─────────────────────────────────────────────────────────── */

export function roomLabels(lang: Lang) {
  return pickLanguage(lang, {
    en: {
      open: (name: string) => `Open the ${isolate(name)} room`,
      openSleeve: (name: string, plays: string) => `Open the ${isolate(name)} room, ${plays}`,
      archiveKnows: (about: string) => `The listening archive does know more: ${about}.`,
      topRecord: (title: string, plays: string) => `Most played record: ${isolate(title)}, ${plays}.`,
      signal: 'Signal', count: 'Count', confidence: 'Confidence',
      place: 'Place', missing: 'Missing', priority: 'Priority',
      onFile: (count: number) => (count === 1 ? '1 record on file' : `${formatCount(count, lang)} records on file`),
      knownAs: (name: string) => `Listed as ${isolate(name)}`,
      since: (year: number) => `Since ${year}`,
    },
    es: {
      open: (name: string) => `Abrir la sala de ${isolate(name)}`,
      openSleeve: (name: string, plays: string) => `Abrir la sala de ${isolate(name)}, ${plays}`,
      archiveKnows: (about: string) => `El archivo de escuchas sí sabe más: ${about}.`,
      topRecord: (title: string, plays: string) => `Disco más escuchado: ${isolate(title)}, ${plays}.`,
      signal: 'Señal', count: 'Cantidad', confidence: 'Confianza',
      place: 'Puesto', missing: 'Falta', priority: 'Prioridad',
      onFile: (count: number) => (count === 1 ? '1 disco en la ficha' : `${formatCount(count, lang)} discos en la ficha`),
      knownAs: (name: string) => `Figura como ${isolate(name)}`,
      since: (year: number) => `Desde ${year}`,
    },
    he: {
      open: (name: string) => `לחדר של ${isolate(name)}`,
      openSleeve: (name: string, plays: string) => `לחדר של ${isolate(name)}, ${plays}`,
      archiveKnows: (about: string) => `ארכיון ההאזנה כן יודע יותר: ${about}.`,
      topRecord: (title: string, plays: string) => `האלבום המושמע ביותר: ${isolate(title)}, ${plays}.`,
      signal: 'אות', count: 'כמות', confidence: 'רמת ודאות',
      place: 'מקום', missing: 'חסר', priority: 'עדיפות',
      onFile: (count: number) => (count === 1 ? 'אלבום אחד בכרטיס' : `${formatCount(count, lang)} אלבומים בכרטיס`),
      knownAs: (name: string) => `מופיע בקטלוג בשם ${isolate(name)}`,
      since: (year: number) => `מאז ${year}`,
    },
  });
}
