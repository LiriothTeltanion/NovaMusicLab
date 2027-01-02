import type { EmotionalMoodKey } from '../../engines/emotionalEngine';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import type { MoodEvidence } from './moodRule';
import type { ArtistFinding, SkyFinding } from './planetariumFindings';

/** Keeps a Latin name in one piece inside a Hebrew sentence. */
export const isolate = (value: string) => `\u2068${value}\u2069`;

export interface PlanetariumWords {
  number: (value: number) => string;
  percent: (share: number) => string;
  list: (items: string[]) => string;
  sky: (finding: SkyFinding, mood: (key: string) => string) => string;
  deck: (artists: number, plays: string) => string;
  howWithPointer: string;
  howWithTouch: string;
  boundary: string;
  group: (stars: number, families: number) => string;
  star: (name: string, plays: string, mood: string, rank: number, count: number, years: string) => string;
  plays: (value: string) => string;
  playsIn: (value: string, mood: string) => string;
  led: (years: string) => string;
  finding: (finding: ArtistFinding) => string;
  place: (rank: number, count: number, mood: string) => string;
  why: string;
  reason: (evidence: MoodEvidence, mood: string, moodKey: string, genre: string) => string;
  notMeasured: string;
  wholeSky: string;
  meet: (mood: string) => string;
  constellation: (mood: string, count: number) => string;
  year: string;
  yearLine: (artist: string, inSky: boolean) => string;
  yearPlays: (value: string) => string;
  yearSong: (title: string) => string;
  towers: string;
  play: string;
  pause: string;
  nextYear: string;
  table: (count: number) => string;
  columns: { artist: string; plays: string; world: string; years: string };
  emptyBody: string;
  photo: string;
  photoOf: (name: string) => string;
  worlds: string;
  worldLead: (name: string, mood: string, share: string) => string;
  worldAlone: (name: string, mood: string) => string;
  worldPlays: (mood: string, count: number) => string;
  worldShare: (share: string) => string;
  residents: (count: number, mood: string) => string;
  meaning: (mood: string) => string;
  rule: (moodKey: string, mood: string) => string;
  order: string;
  dossier: (mood: string) => string;
}

const EXAMPLES: Record<Lang, Record<EmotionalMoodKey, string>> = {
  en: {
    futurismo: 'synth, wave, electronic or industrial',
    romanticismo: 'romantic, ballad or love',
    melancolia: 'blackgaze, shoegaze, ambient or post-rock',
    rebeldia: 'metalcore, hardcore, death or metal',
    energia: 'metalcore, hardcore, death or metal',
    dopamina: 'funk, dance, latin or pop punk',
    calma: '',
    nostalgia: '',
  },
  es: {
    futurismo: '«synth», «wave», «electronic» o «industrial»',
    romanticismo: '«romantic», «ballad» o «love»',
    melancolia: '«blackgaze», «shoegaze», «ambient» o «post-rock»',
    rebeldia: '«metalcore», «hardcore», «death» o «metal»',
    energia: '«metalcore», «hardcore», «death» o «metal»',
    dopamina: '«funk», «dance», «latin» o «pop punk»',
    calma: '',
    nostalgia: '',
  },
  he: {
    futurismo: '\u2068synth, wave, electronic\u2069 או \u2068industrial\u2069',
    romanticismo: '\u2068romantic, ballad\u2069 או \u2068love\u2069',
    melancolia: '\u2068blackgaze, shoegaze, ambient\u2069 או \u2068post-rock\u2069',
    rebeldia: '\u2068metalcore, hardcore, death\u2069 או \u2068metal\u2069',
    energia: '\u2068metalcore, hardcore, death\u2069 או \u2068metal\u2069',
    dopamina: '\u2068funk, dance, latin\u2069 או \u2068pop punk\u2069',
    calma: '',
    nostalgia: '',
  },
};

function dateIn(lang: Lang, date: string): string {
  return new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString(localeFor(lang), {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

export function planetariumWords(lang: Lang): PlanetariumWords {
  const locale = localeFor(lang);
  const number = (value: number) => value.toLocaleString(locale);
  const percent = (share: number) => share.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 });
  const list = (items: string[]) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(items);
  const examples = (key: string) => EXAMPLES[lang][key as EmotionalMoodKey] ?? '';
  const shared = { number, percent, list };

  return pickLanguage<PlanetariumWords>(lang, {
    en: {
      ...shared,
      sky: (finding, mood) => {
        switch (finding.kind) {
          case 'empty': return 'This sky is waiting for its first star.';
          case 'lone': return `One star so far: ${finding.name}.`;
          case 'single': return `This whole sky is ${mood(finding.moodKey)}.`;
          case 'half': return `${mood(finding.moodKey)} holds ${percent(finding.share)} of this sky.`;
          case 'pair': return `${mood(finding.moodKeys[0])} and ${mood(finding.moodKeys[1])} hold ${percent(finding.share)} of this sky.`;
          default: return `${mood(finding.moodKey)} is the largest world here, with ${percent(finding.share)} of the plays.`;
        }
      },
      deck: (artists, plays) => `${artists === 1 ? '1 artist' : `${number(artists)} artists`}, ${plays} plays. Every star is an artist: the more plays, the bigger it shines. Its colour is its mood family.`,
      howWithPointer: 'Choose a star to fly to it, or a constellation to meet its artists.',
      howWithTouch: 'Tap a star to fly to it. Swipe sideways to turn the sky.',
      boundary: 'The moods come from genre rules. Nobody’s feelings were measured, and the finest dust is only atmosphere.',
      group: (stars, families) => `Night sky with ${stars} ${stars === 1 ? 'artist' : 'artists'} in ${families} ${families === 1 ? 'constellation' : 'constellations'}. The arrow keys move between stars, Enter flies to one and Escape returns to the whole sky.`,
      star: (name, plays, mood, rank, count, years) => `${name}. ${plays} plays. ${mood}, star ${rank} of ${count}.${years ? ` Most played artist of ${years}.` : ''}`,
      plays: value => `${value} plays`,
      playsIn: (value, mood) => `${value} plays · ${mood}`,
      led: years => `Most played of ${years}`,
      finding: finding => {
        switch (finding.kind) {
          case 'record': return finding.share >= 0.5
            ? `More than half of its plays are one record: “${finding.title}”.`
            : `One record, “${finding.title}”, holds ${percent(finding.share)} of its plays.`;
          case 'years': return `Most played artist of ${list(finding.years.map(String))}.`;
          case 'song': return `One song, “${finding.title}”, holds ${percent(finding.share)} of its plays.`;
          case 'day': return `“${finding.title}” played ${finding.count} times on ${dateIn('en', finding.date)}.`;
          default: return `One play in every ${number(finding.every)} of the whole archive.`;
        }
      },
      place: (rank, count, mood) => (count === 1
        ? `The only star in ${mood}.`
        : `Star ${rank} of ${count} in ${mood}. The most played artists take the corners of the figure.`),
      why: 'Why it hangs here',
      reason: (evidence, mood, moodKey, genre) => {
        if (evidence.where === 'genre') return `The ${mood} rule looks for words such as ${examples(moodKey)}. It found “${evidence.word}” in the genre label.`;
        if (evidence.where === 'name') return `The ${mood} rule found “${evidence.word}” in the artist’s own name.`;
        if (evidence.where === 'notes') return `The ${mood} rule looks for words such as ${examples(moodKey)}. It found “${evidence.word}” in Nova’s notes about the artist.`;
        return `No single word decided it. The balance of energy, focus and shadow the rules give to “${genre}” leads to ${mood}.`;
      },
      notMeasured: 'Nova did not listen to the audio or measure what anyone felt.',
      wholeSky: 'Whole sky',
      meet: mood => `Meet the artists of ${mood}`,
      constellation: (mood, count) => `${mood} constellation, ${count} ${count === 1 ? 'artist' : 'artists'}`,
      year: 'Year',
      yearLine: (artist, inSky) => (inSky ? `${artist} led the year.` : `${artist} led the year, but is not among these stars.`),
      yearPlays: value => `${value} plays in all.`,
      yearSong: title => `Song of the year: “${title}”.`,
      towers: 'The taller the tower, the more plays that year.',
      play: 'Play the years',
      pause: 'Pause',
      nextYear: 'Next year',
      table: count => `The ${count} stars as a table`,
      columns: { artist: 'Artist', plays: 'Plays', world: 'Constellation', years: 'Most played of' },
      emptyBody: 'There are no artists with plays in this archive yet. Add a listening history and each artist will light up here.',
      photo: 'Photo',
      photoOf: name => `${name}, photograph`,
      worlds: 'Choose a constellation',
      worldLead: (name, mood, share) => `${name} leads ${mood} with ${share} of its plays.`,
      worldAlone: (name, mood) => `${name} has ${mood} to itself.`,
      worldPlays: (mood, count) => (count === 1 ? `plays in ${mood}, all from one artist` : `plays in ${mood}, shared by ${count} artists`),
      worldShare: share => `${share} of this sky`,
      residents: (count, mood) => (count === 1 ? `The one artist of ${mood}` : `The ${count} artists of ${mood}`),
      meaning: mood => `What ${mood} means here`,
      rule: (moodKey, mood) => {
        if (moodKey === 'calma') return `An artist lands in ${mood} when no keyword matches and the rules read high focus with moderate energy.`;
        if (moodKey === 'nostalgia') return `An artist lands in ${mood} when no keyword matches and the rules read a strong memory with a bright tone.`;
        const base = `An artist lands in ${mood} when its genre label, its name or Nova’s notes contain words such as ${examples(moodKey)}`;
        if (moodKey === 'rebeldia') return `${base}, and the rules read a heavy shadow.`;
        if (moodKey === 'energia') return `${base}, and the rules read a lighter shadow.`;
        return `${base}.`;
      },
      order: 'In the sky, constellations hang higher when the rules read more energy and further right when they read a brighter tone.',
      dossier: mood => `Open the ${mood} dossier`,
    },
    es: {
      ...shared,
      sky: (finding, mood) => {
        switch (finding.kind) {
          case 'empty': return 'Este cielo espera su primera estrella.';
          case 'lone': return `Una sola estrella, por ahora: ${finding.name}.`;
          case 'single': return `Todo este cielo es ${mood(finding.moodKey)}.`;
          case 'half': return `${mood(finding.moodKey)} reúne el ${percent(finding.share)} de este cielo.`;
          case 'pair': return `${mood(finding.moodKeys[0])} y ${mood(finding.moodKeys[1])} reúnen el ${percent(finding.share)} de este cielo.`;
          default: return `${mood(finding.moodKey)} es el mundo más grande, con el ${percent(finding.share)} de las reproducciones.`;
        }
      },
      deck: (artists, plays) => `${artists === 1 ? '1 artista' : `${number(artists)} artistas`}, ${plays} reproducciones. Cada estrella es un artista: cuantas más reproducciones, más grande brilla. Su color es su familia de ánimo.`,
      howWithPointer: 'Elige una estrella para volar hasta ella, o una constelación para conocer a sus artistas.',
      howWithTouch: 'Toca una estrella para volar hasta ella. Desliza hacia los lados para girar el cielo.',
      boundary: 'Los ánimos salen de reglas de género. Nadie midió lo que sentiste, y el polvo más fino es solo ambiente.',
      group: (stars, families) => `Cielo nocturno con ${stars} ${stars === 1 ? 'artista' : 'artistas'} en ${families} ${families === 1 ? 'constelación' : 'constelaciones'}. Las flechas pasan de una estrella a otra, Intro vuela hasta ella y Escape vuelve al cielo entero.`,
      star: (name, plays, mood, rank, count, years) => `${name}. ${plays} reproducciones. ${mood}, estrella ${rank} de ${count}.${years ? ` Artista más escuchado de ${years}.` : ''}`,
      plays: value => `${value} reproducciones`,
      playsIn: (value, mood) => `${value} reproducciones · ${mood}`,
      led: years => `Más escuchado de ${years}`,
      finding: finding => {
        switch (finding.kind) {
          case 'record': return finding.share >= 0.5
            ? `Más de la mitad de sus reproducciones son un solo disco: «${finding.title}».`
            : `Un solo disco, «${finding.title}», reúne el ${percent(finding.share)} de sus reproducciones.`;
          case 'years': return `Artista más escuchado de ${list(finding.years.map(String))}.`;
          case 'song': return `Una sola canción, «${finding.title}», reúne el ${percent(finding.share)} de sus reproducciones.`;
          case 'day': return `«${finding.title}» sonó ${finding.count} veces el ${dateIn('es', finding.date)}.`;
          default: return `Una de cada ${number(finding.every)} reproducciones de todo el archivo.`;
        }
      },
      place: (rank, count, mood) => (count === 1
        ? `La única estrella de ${mood}.`
        : `Estrella ${rank} de ${count} en ${mood}. Los artistas más escuchados ocupan las esquinas de la figura.`),
      why: 'Por qué está aquí',
      reason: (evidence, mood, moodKey, genre) => {
        if (evidence.where === 'genre') return `La regla de ${mood} busca palabras como ${examples(moodKey)}. Encontró «${evidence.word}» en la etiqueta de género.`;
        if (evidence.where === 'name') return `La regla de ${mood} encontró «${evidence.word}» en el propio nombre del artista.`;
        if (evidence.where === 'notes') return `La regla de ${mood} busca palabras como ${examples(moodKey)}. Encontró «${evidence.word}» en las notas de Nova sobre el artista.`;
        return `No lo decidió una palabra. El equilibrio de energía, foco y sombra que las reglas dan a «${genre}» lleva a ${mood}.`;
      },
      notMeasured: 'Nova no escuchó el audio ni midió lo que nadie sintió.',
      wholeSky: 'Cielo entero',
      meet: mood => `Conoce a los artistas de ${mood}`,
      constellation: (mood, count) => `Constelación ${mood}, ${count} ${count === 1 ? 'artista' : 'artistas'}`,
      year: 'Año',
      yearLine: (artist, inSky) => (inSky ? `${artist} lideró el año.` : `${artist} lideró el año, pero no está entre estas estrellas.`),
      yearPlays: value => `${value} reproducciones en total.`,
      yearSong: title => `Canción del año: «${title}».`,
      towers: 'Cuanto más alta la torre, más reproducciones ese año.',
      play: 'Recorrer los años',
      pause: 'Pausar',
      nextYear: 'Año siguiente',
      table: count => `Las ${count} estrellas en una tabla`,
      columns: { artist: 'Artista', plays: 'Reproducciones', world: 'Constelación', years: 'Más escuchado de' },
      emptyBody: 'Este archivo todavía no tiene artistas con reproducciones. Añade un historial de escucha y cada artista se encenderá aquí.',
      photo: 'Foto',
      photoOf: name => `${name}, fotografía`,
      worlds: 'Elige una constelación',
      worldLead: (name, mood, share) => `${name} lidera ${mood} con el ${share} de sus reproducciones.`,
      worldAlone: (name, mood) => `${name} tiene ${mood} entero para sí.`,
      worldPlays: (mood, count) => (count === 1 ? `reproducciones en ${mood}, todas de un artista` : `reproducciones en ${mood}, repartidas entre ${count} artistas`),
      worldShare: share => `${share} de este cielo`,
      residents: (count, mood) => (count === 1 ? `El único artista de ${mood}` : `Los ${count} artistas de ${mood}`),
      meaning: mood => `Qué significa aquí ${mood}`,
      rule: (moodKey, mood) => {
        if (moodKey === 'calma') return `Un artista llega a ${mood} cuando ninguna palabra clave coincide y las reglas leen mucho foco con energía moderada.`;
        if (moodKey === 'nostalgia') return `Un artista llega a ${mood} cuando ninguna palabra clave coincide y las reglas leen mucha memoria con un tono luminoso.`;
        const base = `Un artista llega a ${mood} cuando su etiqueta de género, su nombre o las notas de Nova contienen palabras como ${examples(moodKey)}`;
        if (moodKey === 'rebeldia') return `${base}, y las reglas leen una sombra marcada.`;
        if (moodKey === 'energia') return `${base}, y las reglas leen una sombra más ligera.`;
        return `${base}.`;
      },
      order: 'En el cielo, las constelaciones están más altas cuando las reglas leen más energía y más a la derecha cuando leen un tono más luminoso.',
      dossier: mood => `Abrir el dossier de ${mood}`,
    },
    he: {
      ...shared,
      sky: (finding, mood) => {
        switch (finding.kind) {
          case 'empty': return 'השמיים האלה מחכים לכוכב הראשון שלהם.';
          case 'lone': return `בינתיים כוכב אחד: ${isolate(finding.name)}.`;
          case 'single': return `כל השמיים האלה הם ${mood(finding.moodKey)}.`;
          case 'half': return `${percent(finding.share)} מהשמיים האלה הם ${mood(finding.moodKey)}.`;
          case 'pair': return `${mood(finding.moodKeys[0])} ו${mood(finding.moodKeys[1])} מחזיקים ${percent(finding.share)} מהשמיים האלה.`;
          default: return `העולם הגדול ביותר כאן הוא ${mood(finding.moodKey)}, עם ${percent(finding.share)} מההשמעות.`;
        }
      },
      deck: (artists, plays) => `${artists === 1 ? 'אמן אחד' : `${number(artists)} אמנים`}, ${plays} השמעות. כל כוכב הוא אמן: ככל שיש יותר השמעות, הוא זוהר גדול יותר. הצבע הוא משפחת מצב הרוח שלו.`,
      howWithPointer: 'בחרו כוכב כדי לעוף אליו, או קבוצת כוכבים כדי להכיר את האמנים שלה.',
      howWithTouch: 'הקישו על כוכב כדי לעוף אליו. החליקו הצידה כדי לסובב את השמיים.',
      boundary: 'מצבי הרוח נקבעים לפי כללי ז׳אנר. איש לא מדד מה הרגשתם, והאבק העדין ביותר הוא רק אווירה.',
      group: (stars, families) => `שמי לילה עם ${stars === 1 ? 'אמן אחד' : `${stars} אמנים`} ב${families === 1 ? 'קבוצת כוכבים אחת' : `־${families} קבוצות כוכבים`}. מקשי החצים עוברים בין כוכבים, Enter עף אל כוכב ו־Escape חוזר לשמיים כולם.`,
      star: (name, plays, mood, rank, count, years) => `${isolate(name)}. ${plays} השמעות. ${mood}, כוכב ${rank} מתוך ${count}.${years ? ` האמן המושמע ביותר של ${years}.` : ''}`,
      plays: value => `${value} השמעות`,
      playsIn: (value, mood) => `${value} השמעות · ${mood}`,
      led: years => `המושמע ביותר של ${years}`,
      finding: finding => {
        switch (finding.kind) {
          case 'record': return finding.share >= 0.5
            ? `יותר ממחצית ההשמעות הן אלבום אחד: “${isolate(finding.title)}”.`
            : `אלבום אחד, “${isolate(finding.title)}”, מחזיק ${percent(finding.share)} מההשמעות.`;
          case 'years': return `האמן המושמע ביותר של ${list(finding.years.map(String))}.`;
          case 'song': return `שיר אחד, “${isolate(finding.title)}”, מחזיק ${percent(finding.share)} מההשמעות.`;
          case 'day': return `“${isolate(finding.title)}” הושמע ${finding.count} פעמים ב־${dateIn('he', finding.date)}.`;
          default: return `השמעה אחת מכל ${number(finding.every)} בארכיון כולו.`;
        }
      },
      place: (rank, count, mood) => (count === 1
        ? `הכוכב היחיד ב${mood}.`
        : `כוכב ${rank} מתוך ${count} ב${mood}. האמנים המושמעים ביותר יושבים בפינות הצורה.`),
      why: 'למה הוא כאן',
      reason: (evidence, mood, moodKey, genre) => {
        if (evidence.where === 'genre') return `הכלל של ${mood} מחפש מילים כמו ${examples(moodKey)}. הוא מצא “${isolate(evidence.word ?? '')}” בתגית הז׳אנר.`;
        if (evidence.where === 'name') return `הכלל של ${mood} מצא “${isolate(evidence.word ?? '')}” בשם האמן עצמו.`;
        if (evidence.where === 'notes') return `הכלל של ${mood} מחפש מילים כמו ${examples(moodKey)}. הוא מצא “${isolate(evidence.word ?? '')}” בהערות של Nova על האמן.`;
        return `שום מילה אחת לא הכריעה. האיזון בין אנרגיה, מיקוד וצל שהכללים נותנים ל“${isolate(genre)}” מוביל אל ${mood}.`;
      },
      notMeasured: 'Nova לא האזינה לאודיו ולא מדדה מה מישהו הרגיש.',
      wholeSky: 'כל השמיים',
      meet: mood => `להכיר את האמנים של ${mood}`,
      constellation: (mood, count) => `קבוצת הכוכבים ${mood}, ${count === 1 ? 'אמן אחד' : `${count} אמנים`}`,
      year: 'שנה',
      yearLine: (artist, inSky) => (inSky ? `${isolate(artist)} בראש השנה.` : `${isolate(artist)} בראש השנה, אך לא בין הכוכבים האלה.`),
      yearPlays: value => `${value} השמעות בסך הכול.`,
      yearSong: title => `שיר השנה: “${isolate(title)}”.`,
      towers: 'ככל שהמגדל גבוה יותר, היו יותר השמעות באותה שנה.',
      play: 'מסע בין השנים',
      pause: 'השהיה',
      nextYear: 'השנה הבאה',
      table: count => `${count} הכוכבים בטבלה`,
      columns: { artist: 'אמן', plays: 'השמעות', world: 'קבוצת כוכבים', years: 'המושמע ביותר של' },
      emptyBody: 'בארכיון הזה עדיין אין אמנים עם השמעות. הוסיפו היסטוריית האזנה וכל אמן יידלק כאן.',
      photo: 'צילום',
      photoOf: name => `${isolate(name)}, תצלום`,
      worlds: 'בחירת קבוצת כוכבים',
      worldLead: (name, mood, share) => `${share} מההשמעות של ${mood} שייכות ל־${isolate(name)}.`,
      worldAlone: (name, mood) => `${mood} כולה של ${isolate(name)}.`,
      worldPlays: (mood, count) => (count === 1 ? `השמעות ב${mood}, כולן של אמן אחד` : `השמעות ב${mood}, בין ${count} אמנים`),
      worldShare: share => `${share} מהשמיים האלה`,
      residents: (count, mood) => (count === 1 ? `האמן היחיד של ${mood}` : `${count} האמנים של ${mood}`),
      meaning: mood => `מה המשמעות של ${mood} כאן`,
      rule: (moodKey, mood) => {
        if (moodKey === 'calma') return `אמן מגיע אל ${mood} כששום מילת מפתח לא מתאימה והכללים קוראים מיקוד גבוה עם אנרגיה מתונה.`;
        if (moodKey === 'nostalgia') return `אמן מגיע אל ${mood} כששום מילת מפתח לא מתאימה והכללים קוראים זיכרון חזק עם גוון בהיר.`;
        const base = `אמן מגיע אל ${mood} כשתגית הז׳אנר, השם או ההערות של Nova כוללים מילים כמו ${examples(moodKey)}`;
        if (moodKey === 'rebeldia') return `${base}, והכללים קוראים צל כבד.`;
        if (moodKey === 'energia') return `${base}, והכללים קוראים צל קל יותר.`;
        return `${base}.`;
      },
      order: 'בשמיים, קבוצות הכוכבים גבוהות יותר כשהכללים קוראים יותר אנרגיה, וימינה יותר כשהם קוראים גוון בהיר יותר.',
      dossier: mood => `לפתוח את התיק של ${mood}`,
    },
  });
}
