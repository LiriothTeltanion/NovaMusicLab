import { pickLanguage, type Lang } from '../../utils/i18n';
import type { ArtistOverlapResult, CoreMetricComparison } from '../../utils/museumCompare';
import {
  formatShare,
  museumName,
  otherSide,
  sameTitle,
  wingValue,
  type MuseumCompanion,
  type MuseumOpening,
  type MuseumSide,
  type PairFinding,
  type WingRow,
  type Wings,
} from './museums';
import { artistHeadline, formatCount, isolate } from './stories';

/**
 * The sentence at the top of each spread of the museums room. Every one of them
 * is a claim about the two archives, so the wording changes with what can be
 * proven: a partial list of artists never says "only" or "no artist".
 */

/** The sentence above a single museum. Always answers, also for an empty archive. */
export function openingHeadline({ record, story }: MuseumOpening, lang: Lang): string {
  if (story) return artistHeadline(story, lang);
  if (record) {
    const title = isolate(record.title);
    const artist = isolate(record.artist);
    return record.kind === 'album'
      ? pickLanguage(lang, {
        en: `The record this museum plays most is ${title} by ${artist}`,
        es: `El disco que más suena en este museo es ${title}, de ${artist}`,
        he: `האלבום המושמע ביותר במוזיאון הזה הוא ${title} של ${artist}`,
      })
      : pickLanguage(lang, {
        en: `The song this museum plays most is ${title} by ${artist}`,
        es: `La canción que más suena en este museo es ${title}, de ${artist}`,
        he: `השיר המושמע ביותר במוזיאון הזה הוא ${title} של ${artist}`,
      });
  }
  return pickLanguage(lang, {
    en: 'This museum has no music to show yet',
    es: 'Este museo todavía no tiene música que mostrar',
    he: 'במוזיאון הזה עדיין אין מוזיקה להציג',
  });
}

/** Sentence about the companion artist. */
export function companionHeadline({ story, alone }: MuseumCompanion, lang: Lang): string {
  if (!alone) return artistHeadline(story, lang);
  const name = isolate(story.name);
  return pickLanguage(lang, {
    en: `Everything this museum plays is ${name}`,
    es: `Todo lo que suena en este museo es de ${name}`,
    he: `כל מה שמושמע במוזיאון הזה הוא של ${name}`,
  });
}

/** One sentence over two museums. */
export function pairHeadline(finding: PairFinding, lang: Lang): string {
  if (finding.kind === 'silent') {
    if (!finding.heard) {
      return pickLanguage(lang, {
        en: 'Neither museum has music yet',
        es: 'Ninguno de los dos museos tiene música todavía',
        he: 'באף אחד משני המוזיאונים עדיין אין מוזיקה',
      });
    }
    const museum = museumName(finding.heard, lang);
    return pickLanguage(lang, {
      en: `Only ${museum} has music to compare`,
      es: `Solo el ${museum} tiene música para comparar`,
      he: `רק ב${museum} יש מוזיקה להשוות`,
    });
  }

  if (finding.kind === 'same-record') {
    const title = isolate(finding.record.title);
    const artist = isolate(finding.record.artist);
    return finding.record.kind === 'album'
      ? pickLanguage(lang, {
        en: `Both museums play the same record most, ${title} by ${artist}`,
        es: `El disco más oído es el mismo en los dos museos, ${title} de ${artist}`,
        he: `האלבום המושמע ביותר זהה בשני המוזיאונים, ${title} של ${artist}`,
      })
      : pickLanguage(lang, {
        en: `Both museums play the same song most, ${title} by ${artist}`,
        es: `La canción más oída es la misma en los dos museos, ${title} de ${artist}`,
        he: `השיר המושמע ביותר זהה בשני המוזיאונים, ${title} של ${artist}`,
      });
  }

  if (finding.kind === 'same-leader') {
    const name = isolate(finding.name);
    return pickLanguage(lang, {
      en: `Nobody is played more than ${name} in either museum`,
      es: `Nadie suena más que ${name} en ninguno de los dos museos`,
      he: `בשני המוזיאונים אף אחד לא הושמע יותר מ־${name}`,
    });
  }

  if (finding.kind === 'bridge') {
    const name = isolate(finding.name);
    const [a, b] = [finding.playsA, finding.playsB];
    const en = (plays: number) => (plays === 1 ? 'once' : `${formatCount(plays, lang)} times`);
    const es = (plays: number) => (plays === 1 ? 'una vez' : `${formatCount(plays, lang)} veces`);
    return pickLanguage(lang, {
      en: `${name} plays in both museums: ${en(a)} in A and ${en(b)} in B`,
      es: `${name} suena en los dos museos: ${es(a)} en el A y ${es(b)} en el B`,
      he: `${name} בשני המוזיאונים: ${formatCount(a, lang)} השמעות במוזיאון א׳ ו־${formatCount(b, lang)} במוזיאון ב׳`,
    });
  }

  if (!finding.leaders) {
    return finding.certain
      ? pickLanguage(lang, {
        en: 'No artist plays in both museums',
        es: 'Ningún artista suena en los dos museos',
        he: 'אין אמן שמושמע בשני המוזיאונים',
      })
      : pickLanguage(lang, {
        en: 'No name on view repeats between the two museums',
        es: 'Ningún nombre a la vista se repite entre los dos museos',
        he: 'אף שם מבין המוצגים לא חוזר בשני המוזיאונים',
      });
  }
  const [leaderA, leaderB] = finding.leaders.map(isolate);
  return finding.certain
    ? pickLanguage(lang, {
      en: `${leaderA} leads one museum, ${leaderB} the other, and no artist plays in both`,
      es: `${leaderA} manda en un museo, ${leaderB} en el otro, y ningún artista suena en los dos`,
      he: `${leaderA} בראש מוזיאון אחד, ${leaderB} בראש השני, ואין אמן שמושמע בשניהם`,
    })
    : pickLanguage(lang, {
      en: `${leaderA} leads one museum, ${leaderB} the other, and no name on view repeats`,
      es: `${leaderA} manda en un museo, ${leaderB} en el otro, y ningún nombre a la vista se repite`,
      he: `${leaderA} בראש מוזיאון אחד, ${leaderB} בראש השני, ואף שם מבין המוצגים לא חוזר`,
    });
}

/** Which museum the shared artists lean to, in the measure the bars use. */
export function wingsHeadline(wings: Wings, sharedCount: number, lang: Lang): string {
  const { mode, rows } = wings;
  const shown = rows.length;
  const more = (side: MuseumSide) => rows
    .filter(row => wingValue(row[side], mode) > wingValue(row[otherSide(side)], mode)).length;
  const [countA, countB] = [more('a'), more('b')];
  const plays = mode === 'plays';

  if (countA === countB) {
    return shown === 1
      ? pickLanguage(lang, {
        en: `The one artist in common ${plays ? 'plays just as much' : 'takes up just as much'} in both museums`,
        es: `El único artista en común ${plays ? 'suena' : 'pesa'} lo mismo en los dos museos`,
        he: `לאמן המשותף היחיד ${plays ? 'אותו מספר השמעות' : 'אותו חלק'} בשני המוזיאונים`,
      })
      : pickLanguage(lang, {
        en: `The ${shown} artists in common lean to neither museum`,
        es: `Los ${shown} artistas en común no se inclinan por ninguno de los dos museos`,
        he: `${shown} האמנים המשותפים לא נוטים לאף אחד מהמוזיאונים`,
      });
  }

  const count = Math.max(countA, countB);
  const museum = museumName(countA > countB ? 'a' : 'b', lang);
  const verb = pickLanguage(lang, {
    en: plays ? ['plays more', 'play more'] : ['takes up more', 'take up more'],
    es: plays ? ['suena más', 'suenan más'] : ['pesa más', 'pesan más'],
    he: plays ? ['מושמע יותר', 'מושמעים יותר'] : ['תופס יותר מקום', 'תופסים יותר מקום'],
  })[count === 1 ? 0 : 1];
  const inMuseum = pickLanguage(lang, {
    en: plays ? `in ${museum}` : `of ${museum}`,
    es: `en el ${museum}`,
    he: `ב${museum}`,
  });
  if (shown === 1) {
    return pickLanguage(lang, {
      en: `The one artist in common ${verb} ${inMuseum}`,
      es: `El único artista en común ${verb} ${inMuseum}`,
      he: `האמן המשותף היחיד ${verb} ${inMuseum}`,
    });
  }
  // The chart stops at twelve names, so the sentence says which twelve it counted.
  const among = sharedCount > shown
    ? pickLanguage(lang, {
      en: `${shown} most played artists in common`,
      es: `${shown} artistas en común más oídos`,
      he: `${shown} האמנים המשותפים המושמעים ביותר`,
    })
    : pickLanguage(lang, {
      en: `${shown} artists in common`,
      es: `${shown} artistas en común`,
      he: `${shown} האמנים המשותפים`,
    });
  return count === shown
    ? pickLanguage(lang, {
      en: `All ${among} ${verb} ${inMuseum}`,
      es: `Los ${among} ${verb} ${inMuseum}`,
      he: `כל ${among} ${verb} ${inMuseum}`,
    })
    : pickLanguage(lang, {
      en: `${count} of the ${among} ${verb} ${inMuseum}`,
      es: `${count} de los ${among} ${verb} ${inMuseum}`,
      he: `${count} מתוך ${among} ${verb} ${inMuseum}`,
    });
}

/** What was compared when nothing was found, so the reader can weigh the silence. */
export function comparedHeadline(overlap: ArtistOverlapResult, lang: Lang): string {
  const { comparedArtists } = overlap.scopeA;
  const a = formatCount(comparedArtists, lang);
  const b = formatCount(overlap.scopeB.comparedArtists, lang);
  return comparedArtists === 1
    ? pickLanguage(lang, {
      en: `1 name from museum A was checked against ${b} from museum B`,
      es: `Se comparó 1 nombre del museo A con ${b} del museo B`,
      he: `שם אחד ממוזיאון א׳ הושווה ל־${b} ממוזיאון ב׳`,
    })
    : pickLanguage(lang, {
      en: `${a} names from museum A were checked against ${b} from museum B`,
      es: `Se compararon ${a} nombres del museo A con ${b} del museo B`,
      he: `${a} שמות ממוזיאון א׳ הושוו ל־${b} ממוזיאון ב׳`,
    });
}

/**
 * How each museum listens to the artist they meet in. When the room already
 * opened with the record both share, this one speaks of the artist's size.
 */
export function meetingHeadline(row: WingRow, finding: PairFinding, lang: Lang): string {
  const name = isolate(row.name);
  const told = finding.kind === 'same-record';
  const recordA = told ? null : row.a.record;
  const recordB = told ? null : row.b.record;

  if (recordA && recordB) {
    const titleA = isolate(recordA.title);
    if (sameTitle(recordA, recordB)) {
      return recordA.kind === 'album'
        ? pickLanguage(lang, {
          en: `Both museums return most to the same ${name} record, ${titleA}`,
          es: `De ${name}, los dos museos vuelven sobre todo al mismo disco, ${titleA}`,
          he: `האלבום המושמע ביותר של ${name} זהה בשני המוזיאונים, ${titleA}`,
        })
        : pickLanguage(lang, {
          en: `Both museums return most to the same ${name} song, ${titleA}`,
          es: `De ${name}, los dos museos vuelven sobre todo a la misma canción, ${titleA}`,
          he: `השיר המושמע ביותר של ${name} זהה בשני המוזיאונים, ${titleA}`,
        });
    }
    const titleB = isolate(recordB.title);
    return pickLanguage(lang, {
      en: `From ${name}, museum A plays ${titleA} most and museum B plays ${titleB}`,
      es: `De ${name}, en el museo A suena más ${titleA} y en el B, ${titleB}`,
      he: `${name}: במוזיאון א׳ הושמע הכי הרבה ${titleA}, ובמוזיאון ב׳ ${titleB}`,
    });
  }

  const known = recordA ?? recordB;
  if (known) {
    const museum = museumName(recordA ? 'a' : 'b', lang);
    const title = isolate(known.title);
    return known.kind === 'album'
      ? pickLanguage(lang, {
        en: `The ${name} record ${museum} plays most is ${title}`,
        es: `El disco de ${name} que más suena en el ${museum} es ${title}`,
        he: `האלבום המושמע ביותר של ${name} ב${museum} הוא ${title}`,
      })
      : pickLanguage(lang, {
        en: `The ${name} song ${museum} plays most is ${title}`,
        es: `La canción de ${name} que más suena en el ${museum} es ${title}`,
        he: `השיר המושמע ביותר של ${name} ב${museum} הוא ${title}`,
      });
  }

  const [partA, partB] = [row.a, row.b].map(side => isolate(formatShare(side.share ?? 0, lang)));
  return pickLanguage(lang, {
    en: `${name} takes up ${partA} of museum A and ${partB} of museum B`,
    es: `${name} ocupa el ${partA} del museo A y el ${partB} del museo B`,
    he: `${name}: ${partA} ממוזיאון א׳ ו־${partB} ממוזיאון ב׳`,
  });
}

/**
 * What only one of them plays. "Only" is a claim about the other museum, so it
 * needs that museum's complete catalogue; with a partial list the sentence
 * speaks of the names on view and nothing else.
 */
export function soloHeadline(overlap: ArtistOverlapResult, lang: Lang): string {
  const [x, y] = [overlap.onlyA[0]?.name, overlap.onlyB[0]?.name];
  if (x && y) {
    const [a, b] = [isolate(x), isolate(y)];
    return overlap.scopeA.complete && overlap.scopeB.complete
      ? pickLanguage(lang, {
        en: `Only museum A has ${a}, and only museum B has ${b}`,
        es: `Solo el museo A tiene a ${a}, y solo el B tiene a ${b}`,
        he: `${a} רק במוזיאון א׳, ${b} רק במוזיאון ב׳`,
      })
      : pickLanguage(lang, {
        en: `Among the names on view, only museum A has ${a} and only museum B has ${b}`,
        es: `Entre los nombres a la vista, solo el museo A tiene a ${a} y solo el B a ${b}`,
        he: `מבין השמות המוצגים, ${a} רק במוזיאון א׳ ו־${b} רק במוזיאון ב׳`,
      });
  }
  // Said of an empty museum, "every artist also plays in the other" would be true and mean nothing.
  const empty: MuseumSide[] = [
    ...(overlap.scopeA.comparedArtists ? [] : ['a' as const]),
    ...(overlap.scopeB.comparedArtists ? [] : ['b' as const]),
  ];
  if (empty.length === 2) {
    return pickLanguage(lang, {
      en: 'There are no artists to show yet',
      es: 'Todavía no hay artistas que mostrar',
      he: 'עדיין אין אמנים להציג',
    });
  }
  if (empty.length === 1) {
    const museum = museumName(otherSide(empty[0]), lang);
    return pickLanguage(lang, {
      en: `Every artist here comes from ${museum}`,
      es: `Todos los artistas de aquí vienen del ${museum}`,
      he: `כל האמנים כאן מגיעים מ${museum}`,
    });
  }
  if (!x && !y) {
    return overlap.scopeA.complete && overlap.scopeB.complete
      ? pickLanguage(lang, {
        en: 'Both museums hold exactly the same artists',
        es: 'Los dos museos tienen exactamente los mismos artistas',
        he: 'בשני המוזיאונים בדיוק אותם אמנים',
      })
      : pickLanguage(lang, {
        en: 'The names on view are the same in both museums',
        es: 'Los nombres a la vista son los mismos en los dos museos',
        he: 'השמות המוצגים זהים בשני המוזיאונים',
      });
  }
  // One museum fits inside the other.
  const inside: MuseumSide = x ? 'b' : 'a';
  const [small, large] = [museumName(inside, lang), museumName(otherSide(inside), lang)];
  const complete = inside === 'a' ? overlap.scopeA.complete : overlap.scopeB.complete;
  return complete
    ? pickLanguage(lang, {
      en: `Every artist in ${small} also plays in ${large}`,
      es: `Todos los artistas del ${small} también suenan en el ${large}`,
      he: `כל האמנים של ${small} מושמעים גם ב${large}`,
    })
    : pickLanguage(lang, {
      en: `Every name on view from ${small} also plays in ${large}`,
      es: `Todos los nombres a la vista del ${small} también suenan en el ${large}`,
      he: `כל השמות המוצגים מ${small} מושמעים גם ב${large}`,
    });
}

/** How big one museum is next to the other, never claiming more than the count. */
export function sizeHeadline(plays: Pick<CoreMetricComparison, 'a' | 'b' | 'diffPct'>, lang: Lang): string {
  const small = Math.min(plays.a, plays.b);
  const large = Math.max(plays.a, plays.b);
  const bigSide: MuseumSide = plays.a >= plays.b ? 'a' : 'b';
  const big = museumName(bigSide, lang);
  const other = museumName(otherSide(bigSide), lang);

  if (large <= 0) {
    return pickLanguage(lang, {
      en: 'There are no plays to measure yet',
      es: 'Todavía no hay reproducciones que medir',
      he: 'עדיין אין השמעות למדידה',
    });
  }
  if (small <= 0) {
    return pickLanguage(lang, {
      en: `All the plays are in ${big}`,
      es: `Todas las reproducciones están en el ${big}`,
      he: `כל ההשמעות נמצאות ב${big}`,
    });
  }
  // The same figure the first bar prints under this sentence, and measured from the same museum.
  const change = Math.abs(plays.diffPct ?? 0);
  if (change < 1) {
    return large === small
      ? pickLanguage(lang, {
        en: 'Both museums hold the same number of plays',
        es: 'Los dos museos tienen las mismas reproducciones',
        he: 'בשני המוזיאונים אותו מספר השמעות',
      })
      : pickLanguage(lang, {
        en: 'Both museums hold almost the same number of plays',
        es: 'Los dos museos tienen casi las mismas reproducciones',
        he: 'בשני המוזיאונים כמעט אותו מספר השמעות',
      });
  }
  const times = Math.floor(large / small);
  if (times < 2) {
    const amount = formatShare(change / 100, lang);
    const [a, b] = [museumName('a', lang), museumName('b', lang)];
    return bigSide === 'b'
      ? pickLanguage(lang, {
        en: `There are ${amount} more plays in ${b} than in ${a}`,
        es: `En el ${b} hay un ${amount} más de reproducciones que en el ${a}`,
        he: `ב${b} יש ${amount} יותר השמעות מאשר ב${a}`,
      })
      : pickLanguage(lang, {
        en: `There are ${amount} fewer plays in ${b} than in ${a}`,
        es: `En el ${b} hay un ${amount} menos de reproducciones que en el ${a}`,
        he: `ב${b} יש ${amount} פחות השמעות מאשר ב${a}`,
      });
  }
  const count = formatCount(times, lang);
  const exact = large % small === 0;
  return pickLanguage(lang, {
    en: `For every play in ${other} there are ${exact ? '' : 'more than '}${count} in ${big}`,
    es: `Por cada reproducción del ${other} hay ${exact ? '' : 'más de '}${count} en el ${big}`,
    he: `על כל השמעה ב${other} יש ${exact ? '' : 'יותר מ־'}${count} ב${big}`,
  });
}
