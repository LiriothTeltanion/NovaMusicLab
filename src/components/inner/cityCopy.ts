/** Every word the city says by itself. The authored readings come from the room and are never mixed in here. */
import { localeFor, type Lang } from '../../utils/i18n';
import { lightLevel, type CityModel } from './neopolisModel';
import { formatCount, isolate, oneInEvery } from './towerStory';

const clock = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

export const CITY_COPY: Record<Lang, {
  plays: string;
  walk: string;
  hourLabel: string;
  yearsLabel: string;
  yearOff: string;
  photo: string;
  open(name: string): string;
  quarter(families: string, artists: string, plays: string, count: number): string;
  choose(families: string): string;
  reading: string;
  goTo(name: string): string;
  legendTitle: string;
  legendPeriod(from: string, to: string): string;
  legend: {
    height: [string, string];
    light: [string, string];
    lightMissing: [string, string];
    beam: [string, string];
    horizon: [string, (from: string, to: string) => string];
    place: [string, string];
    scenery: [string, string];
  };
}> = {
  en: {
    plays: 'plays',
    walk: 'Scroll to walk the avenue, or touch a tower to go to it.',
    hourLabel: 'Hour of the day',
    yearsLabel: 'Light the most played artist of a year',
    yearOff: 'Back to the whole city',
    photo: 'Photo',
    open: name => `Open the profile of ${name}`,
    quarter: (families, artists, plays, count) => `${families}. ${artists} ${count === 1 ? 'artist' : 'artists'}, ${plays} plays.`,
    choose: families => `Artists of the quarter: ${families}`,
    reading: 'A personal reading of the music, not a measurement.',
    goTo: name => `Go to the tower of ${name}`,
    legendTitle: 'What you are looking at',
    legendPeriod: (from, to) => `${from} to ${to}`,
    legend: {
      height: ['Height', 'The number of plays, straight from the archive. Twice the plays, twice the height. The shortest towers keep one floor so nobody disappears.'],
      light: ['Lit windows', 'The hour of the day. At the busiest hour the light reaches the roofs; at any other hour it climbs in proportion to the plays of that hour, over the whole archive.'],
      lightMissing: ['Lit windows', 'Scenery here: this archive does not say at what hour the music played.'],
      beam: ['Beam over a roof', 'One for every year in which that artist was the most played.'],
      horizon: ['Skyline far away', (from, to) => `One building per month, from ${from} to ${to}, as tall as the plays of that month.`],
      place: ['Quarter', 'The museum groups the genres into quarters, and that grouping is its own. They line the avenue from the lowest to the tallest, and inside each one the most played stand beside the avenue.'],
      scenery: ['Only scenery', 'Rain, traffic, clouds and the shape of the buildings. They carry no data.'],
    },
  },
  es: {
    plays: 'reproducciones',
    walk: 'Baja para recorrer la avenida o toca una torre para ir hasta ella.',
    hourLabel: 'Hora del día',
    yearsLabel: 'Iluminar al artista más escuchado de un año',
    yearOff: 'Volver a toda la ciudad',
    photo: 'Foto',
    open: name => `Abrir la ficha de ${name}`,
    quarter: (families, artists, plays, count) => `${families}. ${artists} ${count === 1 ? 'artista' : 'artistas'}, ${plays} reproducciones.`,
    choose: families => `Artistas del barrio: ${families}`,
    reading: 'Una lectura personal de la música, no una medición.',
    goTo: name => `Ir a la torre de ${name}`,
    legendTitle: 'Qué estás viendo',
    legendPeriod: (from, to) => `de ${from} a ${to}`,
    legend: {
      height: ['Altura', 'El número de reproducciones, tal como está en el archivo. El doble de reproducciones, el doble de altura. Las torres más bajas conservan un piso para que nadie desaparezca.'],
      light: ['Ventanas encendidas', 'La hora del día. A la hora con más música la luz llega a las azoteas; a cualquier otra sube en proporción a las reproducciones de esa hora, en todo el archivo.'],
      lightMissing: ['Ventanas encendidas', 'Aquí son decorado: este archivo no dice a qué hora sonó la música.'],
      beam: ['Haz sobre la azotea', 'Uno por cada año en que ese artista fue el más escuchado.'],
      horizon: ['Edificios del fondo', (from, to) => `Uno por mes, de ${from} a ${to}, tan alto como las reproducciones de ese mes.`],
      place: ['Barrio', 'El museo agrupa los géneros en barrios, y esa agrupación es suya. Bordean la avenida del más bajo al más alto y, dentro de cada uno, los más escuchados están junto a la avenida.'],
      scenery: ['Solo decorado', 'La lluvia, el tráfico, las nubes y la forma de los edificios. No llevan datos.'],
    },
  },
  he: {
    plays: 'השמעות',
    walk: 'גללו כדי ללכת לאורך השדרה, או געו במגדל כדי להגיע אליו.',
    hourLabel: 'שעה ביום',
    yearsLabel: 'להאיר את האמן המושמע ביותר של שנה',
    yearOff: 'חזרה לכל העיר',
    photo: 'צילום',
    open: name => `פתיחת הפרופיל של ${isolate(name)}`,
    quarter: (families, artists, plays, count) => (count === 1 ? `${families}. אמן אחד, ${plays} השמעות.` : `${families}. ${artists} אמנים, ${plays} השמעות.`),
    choose: families => `אמני הרובע: ${families}`,
    reading: 'קריאה אישית של המוזיקה, לא מדידה.',
    goTo: name => `אל המגדל של ${isolate(name)}`,
    legendTitle: 'מה רואים כאן',
    legendPeriod: (from, to) => `${from} עד ${to}`,
    legend: {
      height: ['גובה', 'מספר ההשמעות, בדיוק כמו בארכיון. פי שניים השמעות, פי שניים גובה. גם למגדלים הנמוכים ביותר יש קומה אחת, כדי שאף אחד לא ייעלם.'],
      light: ['חלונות מוארים', 'השעה ביום. בשעה העמוסה ביותר האור מגיע עד הגגות; בכל שעה אחרת הוא עולה ביחס למספר ההשמעות באותה שעה, בכל הארכיון.'],
      lightMissing: ['חלונות מוארים', 'כאן הם תפאורה: הארכיון הזה לא אומר באיזו שעה התנגנה המוזיקה.'],
      beam: ['אלומה מעל הגג', 'אחת לכל שנה שבה האמן הזה היה המושמע ביותר.'],
      horizon: ['הבניינים באופק', (from, to) => `בניין אחד לכל חודש, מ${from} עד ${to}, בגובה ההשמעות של אותו חודש.`],
      place: ['רובע', 'המוזיאון מקבץ את הז׳אנרים לרבעים, והקיבוץ הזה הוא שלו. הרבעים מסודרים לאורך השדרה מהנמוך לגבוה, ובתוך כל רובע המושמעים ביותר עומדים ליד השדרה.'],
      scenery: ['תפאורה בלבד', 'הגשם, התנועה, העננים וצורת הבניינים. אין בהם נתונים.'],
    },
  },
};

export interface CityHeadline { title: string; deck: string }

/** The opening line of the city, computed from whatever archive is loaded. */
export function cityHeadline(model: CityModel, lang: Lang): CityHeadline {
  const top = model.towers[0];
  const towers = model.towers.length;
  if (!top) {
    return {
      en: { title: 'No towers yet', deck: 'This archive holds no artist with plays. Import your listening and the first tower goes up on this avenue.' },
      es: { title: 'Todavía no hay torres', deck: 'Este archivo no tiene artistas con reproducciones. Importa tu escucha y la primera torre se levantará en esta avenida.' },
      he: { title: 'עדיין אין מגדלים', deck: 'בארכיון הזה אין אמנים עם השמעות. ייבאו את ההאזנה שלכם והמגדל הראשון יקום בשדרה הזו.' },
    }[lang];
  }
  const plays = formatCount(top.plays, lang);
  if (towers === 1) {
    return {
      en: { title: `One artist, one tower: ${top.name}`, deck: `${plays} plays and nobody to compare them with yet. The next artist will stand beside this tower, at its true height.` },
      es: { title: `Un artista, una torre: ${top.name}`, deck: `${plays} reproducciones y nadie con quien compararlas todavía. El próximo artista se levantará junto a esta torre, a su altura real.` },
      he: { title: `אמן אחד, מגדל אחד: ${isolate(top.name)}`, deck: `${plays} השמעות, ועדיין אין למי להשוות. האמן הבא יקום ליד המגדל הזה, בגובהו האמיתי.` },
    }[lang];
  }
  const every = oneInEvery(top.share);
  const many = formatCount(towers, lang);
  const share = every === null
    ? { en: `It stands for ${plays} plays.`, es: `Son ${plays} reproducciones.`, he: `אלה ${plays} השמעות.` }[lang]
    : {
      en: `One play in every ${formatCount(every, lang)} is theirs.`,
      es: `Una de cada ${formatCount(every, lang)} reproducciones es suya.`,
      he: `אחת מכל ${formatCount(every, lang)} השמעות היא שלהם.`,
    }[lang];
  return {
    en: { title: `${top.name} built the tallest tower`, deck: `${share} Each of these ${many} towers is an artist: twice the plays, twice the height.` },
    es: { title: `${top.name} levantó la torre más alta`, deck: `${share} Cada una de estas ${many} torres es un artista: el doble de reproducciones, el doble de altura.` },
    he: { title: `המגדל הגבוה ביותר: ${isolate(top.name)}`, deck: `${share} כל אחד מ־${many} המגדלים הוא אמן: פי שניים השמעות, פי שניים גובה.` },
  }[lang];
}

/** What a pressed year key proves. Plays per artist and year are not in the archive, and the line says so. */
export function yearHeadline(model: CityModel, year: number, lang: Lang): CityHeadline | null {
  const entry = model.years.find(item => item.year === year);
  if (!entry?.leader) return null;
  const plays = formatCount(entry.plays, lang);
  const tower = entry.tower === null ? null : model.towers[entry.tower];
  if (!tower) {
    const many = formatCount(model.towers.length, lang);
    return {
      en: { title: `${entry.leader} led ${year}`, deck: `That year holds ${plays} plays. The city keeps the ${many} most played artists of the whole archive, and this one is not among them.` },
      es: { title: `${entry.leader} fue lo más escuchado de ${year}`, deck: `Ese año suma ${plays} reproducciones. La ciudad reúne a los ${many} artistas más escuchados de todo el archivo y este no está entre ellos.` },
      he: { title: `${isolate(entry.leader)} בראש שנת ${year}`, deck: `בשנה הזו יש ${plays} השמעות. העיר כוללת את ${many} האמנים המושמעים ביותר בארכיון כולו, והאמן הזה אינו ביניהם.` },
    }[lang];
  }
  const all = formatCount(tower.plays, lang);
  return {
    en: { title: `${tower.name} led ${year}`, deck: `That year holds ${plays} plays. The tower counts all ${all} plays of the archive, not only the ones of ${year}.` },
    es: { title: `${tower.name} fue lo más escuchado de ${year}`, deck: `Ese año suma ${plays} reproducciones. La torre cuenta las ${all} de todo el archivo, no solo las de ${year}.` },
    he: { title: `${isolate(tower.name)} בראש שנת ${year}`, deck: `בשנה הזו יש ${plays} השמעות. המגדל סופר את כל ${all} ההשמעות בארכיון, לא רק את אלה של ${year}.` },
  }[lang];
}

/** One sentence that says what lights the windows at an hour. */
export function hourSentence(model: CityModel, hour: number, lang: Lang): string {
  const { hours } = model;
  if (!hours) return CITY_COPY[lang].legend.lightMissing[1];
  const plays = formatCount(hours.plays[hour] ?? 0, lang);
  const time = clock(hour);
  if (hour === hours.peak) {
    return {
      en: `At ${time}, the busiest hour, ${plays} plays light every tower up to the roof.`,
      es: `${hour === 1 ? 'A la' : 'A las'} ${time}, la hora con más música, ${plays} reproducciones encienden cada torre hasta la azotea.`,
      he: `ב־${time}, השעה העמוסה ביותר, ${plays} השמעות מאירות כל מגדל עד הגג.`,
    }[lang];
  }
  const share = lightLevel(hours, hour).toLocaleString(localeFor(lang), { style: 'percent', maximumFractionDigits: 0 });
  return {
    en: `At ${time}, ${plays} plays. The light climbs ${share} of every tower.`,
    es: `${hour === 1 ? 'A la' : 'A las'} ${time}, ${plays} reproducciones. La luz sube un ${share} de cada torre.`,
    he: `ב־${time}, ${plays} השמעות. האור מטפס ${share} מכל מגדל.`,
  }[lang];
}

export function monthName(year: number, month: number, lang: Lang): string {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString(localeFor(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** One sentence for people who cannot see the picture. */
export function cityDescription(model: CityModel, lang: Lang): string {
  const top = model.towers[0];
  if (!top) return { en: 'An empty avenue at night.', es: 'Una avenida vacía de noche.', he: 'שדרה ריקה בלילה.' }[lang];
  const plays = formatCount(top.plays, lang);
  const towers = formatCount(model.towers.length, lang);
  return {
    en: `Picture of a city with ${towers} towers. The tallest belongs to ${top.name}, ${plays} plays. The lists on this page hold the same artists and numbers.`,
    es: `Imagen de una ciudad con ${towers} torres. La más alta es la de ${top.name}, ${plays} reproducciones. Las listas de esta página tienen los mismos artistas y cifras.`,
    he: `תמונה של עיר עם ${towers} מגדלים. הגבוה ביותר הוא של ${isolate(top.name)}, ${plays} השמעות. הרשימות בעמוד כוללות את אותם אמנים ומספרים.`,
  }[lang];
}
