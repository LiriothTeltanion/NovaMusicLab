import { localizeCountryName } from '../../utils/localizedDatasetText';
import { pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, formatShare, isolate, playsOf } from './listenerCopy';

const WITH_ARTICLE = new Set(['United States', 'United Kingdom', 'Netherlands', 'Dominican Republic']);

/** Words of the radio receiver. */
export const dialCopy = (lang: Lang) => {
  const name = (country: string) => localizeCountryName(country, lang);
  const the = (country: string) => `${WITH_ARTICLE.has(country) ? 'the ' : ''}${country}`;
  return pickLanguage(lang, {
    en: {
      leads: (country: string, artist: string) => `${isolate(artist)} leads the music from ${the(country)}`,
      noArtist: (country: string) => `There are plays from ${the(country)}, but no artist in the ranking`,
      share: (plays: number, share: number) => `${playsOf(plays, lang)}, ${formatShare(share, lang, share < 0.01 ? 1 : 0)} of everything with a known origin.`,
      ranked: (count: number, total: number) => (count === 1
        ? `One of the ${formatCount(total, lang)} artists in the ranking comes from here.`
        : `${formatCount(count, lang)} of the ${formatCount(total, lang)} artists in the ranking come from here.`),
      scenes: 'Scenes',
      languages: 'Languages of the country',
      tuner: 'Country on the radio',
      tunerNote: 'Each country takes as much of the band as its plays. Drag the needle or use the buttons.',
      previous: 'Previous country',
      next: 'Next country',
      shelf: (country: string) => `More artists from ${the(country)}`,
      atlas: (count: number) => `${count} countries, one record wall`,
      noNote: ['Various', 'Varied'],
      atlasNote: 'The cover is the most played record of each country\'s first artist. A flag alone means no artist from there is in the ranking.',
      globeNote: 'The bigger the light, the more plays. The globe and the radio move together.',
      languageNote: 'Counted by the country of each artist, not song by song.',
      somewhereElse: 'Other',
    },
    es: {
      leads: (country: string, artist: string) => `${isolate(artist)} encabeza la música que llega de ${name(country)}`,
      noArtist: (country: string) => `Hay escuchas de ${name(country)}, pero ningún artista suyo en el ranking`,
      share: (plays: number, share: number) => `${playsOf(plays, lang)}, el ${formatShare(share, lang, share < 0.01 ? 1 : 0)} de todo lo que tiene origen conocido.`,
      ranked: (count: number, total: number) => (count === 1
        ? `Uno de los ${formatCount(total, lang)} artistas del ranking es de aquí.`
        : `${formatCount(count, lang)} de los ${formatCount(total, lang)} artistas del ranking son de aquí.`),
      scenes: 'Escenas',
      languages: 'Idiomas del país',
      tuner: 'País en la radio',
      tunerNote: 'Cada país ocupa en la banda tanto como sus escuchas. Arrastra la aguja o usa los botones.',
      previous: 'País anterior',
      next: 'País siguiente',
      shelf: (country: string) => `Más artistas de ${name(country)}`,
      atlas: (count: number) => `${count} países en una pared de discos`,
      noNote: ['Varios', 'Variado'],
      atlasNote: 'La portada es el disco más escuchado del primer artista de cada país. Si solo hay bandera, ningún artista de allí está en el ranking.',
      globeNote: 'Cuanto más grande la luz, más escuchas. El globo y la radio se mueven juntos.',
      languageNote: 'Contado por el país de cada artista, no canción por canción.',
      somewhereElse: 'Otros',
    },
    he: {
      leads: (country: string, artist: string) => `בין האמנים של ${name(country)}, ${isolate(artist)} במקום הראשון`,
      noArtist: (country: string) => `${name(country)}: יש השמעות, אבל אין אמן בדירוג`,
      share: (plays: number, share: number) => `${playsOf(plays, lang)}, ${formatShare(share, lang, share < 0.01 ? 1 : 0)} מכל ההשמעות שמוצאן ידוע.`,
      ranked: (count: number, total: number) => (count === 1
        ? `אמן אחד מתוך ${formatCount(total, lang)} בדירוג הגיע מכאן.`
        : `${formatCount(count, lang)} מתוך ${formatCount(total, lang)} האמנים בדירוג הגיעו מכאן.`),
      scenes: 'סצנות',
      languages: 'שפות המדינה',
      tuner: 'המדינה ברדיו',
      tunerNote: 'כל מדינה תופסת ברצועה מקום לפי ההשמעות שלה. אפשר לגרור את המחט או להשתמש בכפתורים.',
      previous: 'המדינה הקודמת',
      next: 'המדינה הבאה',
      shelf: (country: string) => `עוד אמנים: ${name(country)}`,
      atlas: (count: number) => `${count} מדינות על קיר אחד של תקליטים`,
      noNote: ['מגוון', 'סצנה מגוונת'],
      atlasNote: 'העטיפה היא האלבום המושמע ביותר של האמן הראשון מכל מדינה. דגל לבדו אומר שאין אמן משם בדירוג.',
      globeNote: 'ככל שהאור גדול יותר, יש יותר השמעות. הגלובוס והרדיו זזים יחד.',
      languageNote: 'נספר לפי המדינה של כל אמן, לא שיר אחר שיר.',
      somewhereElse: 'אחר',
    },
  });
};
