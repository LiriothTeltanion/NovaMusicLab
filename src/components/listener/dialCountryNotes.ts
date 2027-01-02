import type { Lang } from '../../utils/i18n';

interface CountryNote {
  /** Languages of the country, never a claim about the language of a song. */
  lang: string;
  scenes: string[];
}

/** Scenes written by hand for the flagship exhibition. */
const COUNTRY_NOTES: Record<string, Record<Lang, CountryNote>> = {
  'United States': {
    es: { lang: 'Inglés', scenes: ['Post-Hardcore', 'Metalcore', 'Emo Rap'] },
    en: { lang: 'English', scenes: ['Post-Hardcore', 'Metalcore', 'Emo Rap'] },
    he: { lang: 'אנגלית', scenes: ['פוסט־הארדקור', 'מטאלקור', 'אימו־ראפ'] },
  },
  'United Kingdom': {
    es: { lang: 'Inglés', scenes: ['Metalcore', 'Alt-Rock', 'Shoegaze'] },
    en: { lang: 'English', scenes: ['Metalcore', 'Alt-Rock', 'Shoegaze'] },
    he: { lang: 'אנגלית', scenes: ['מטאלקור', 'אלט־רוק', 'שוגייז'] },
  },
  Sweden: {
    es: { lang: 'Inglés/Sueco', scenes: ['Hard Rock', 'AOR', 'Death Melódico'] },
    en: { lang: 'English/Swedish', scenes: ['Hard Rock', 'AOR', 'Melodic Death'] },
    he: { lang: 'אנגלית/שוודית', scenes: ["הארד רוק", "AOR", "דת' מטאל מלודי"] },
  },
  Finland: {
    es: { lang: 'Finés/Inglés', scenes: ['Glam Rock', 'Death Metal Melódico'] },
    en: { lang: 'Finnish/English', scenes: ['Glam Rock', 'Melodic Death Metal'] },
    he: { lang: 'פינית/אנגלית', scenes: ["גלאם רוק", "דת' מטאל מלודי"] },
  },
  Germany: {
    es: { lang: 'Alemán/Inglés', scenes: ['Power Metal', 'Synth-Pop', 'Industrial'] },
    en: { lang: 'German/English', scenes: ['Power Metal', 'Synth-Pop', 'Industrial'] },
    he: { lang: 'גרמנית/אנגלית', scenes: ["פאוור מטאל", "סינת'־פופ", "אינדסטריאל"] },
  },
  France: {
    es: { lang: 'Francés/Inglés', scenes: ['Darksynth', 'Shoegaze', 'Ambient'] },
    en: { lang: 'French/English', scenes: ['Darksynth', 'Shoegaze', 'Ambient'] },
    he: { lang: 'צרפתית/אנגלית', scenes: ["דארקסינת'", "שוגייז", "אמביינט"] },
  },
  Israel: {
    es: { lang: 'Hebreo/Inglés', scenes: ['Rock Israelí', 'Hip-Hop', 'Punk'] },
    en: { lang: 'Hebrew/English', scenes: ['Israeli Rock', 'Hip-Hop', 'Punk'] },
    he: { lang: 'עברית/אנגלית', scenes: ['רוק ישראלי', 'היפ־הופ', 'פאנק'] },
  },
  Norway: {
    es: { lang: 'Noruego/Inglés', scenes: ['EDM', 'Metal', 'Black Metal'] },
    en: { lang: 'Norwegian/English', scenes: ['EDM', 'Metal', 'Black Metal'] },
    he: { lang: 'נורווגית/אנגלית', scenes: ['EDM', 'מטאל', 'בלאק מטאל'] },
  },
  'New Zealand': {
    es: { lang: 'Inglés', scenes: ['Indie', 'Phonk', 'Pop de Internet'] },
    en: { lang: 'English', scenes: ['Indie', 'Phonk', 'Internet Pop'] },
    he: { lang: 'אנגלית', scenes: ['אינדי', 'Phonk', 'פופ אינטרנטי'] },
  },
  'Puerto Rico': {
    es: { lang: 'Español', scenes: ['Trap Latino', 'Reggaeton'] },
    en: { lang: 'Spanish', scenes: ['Latin Trap', 'Reggaeton'] },
    he: { lang: 'ספרדית', scenes: ['טראפ לטיני', 'רגאטון'] },
  },
  Venezuela: {
    es: { lang: 'Español', scenes: ['Rock Venezolano', 'Pop Latino'] },
    en: { lang: 'Spanish', scenes: ['Venezuelan Rock', 'Latin Pop'] },
    he: { lang: 'ספרדית', scenes: ['רוק ונצואלי', 'פופ לטיני'] },
  },
  'Dominican Republic': {
    es: { lang: 'Español', scenes: ['Ritmos Caribeños'] },
    en: { lang: 'Spanish', scenes: ['Caribbean Rhythms'] },
    he: { lang: 'ספרדית', scenes: ['מקצבים קריביים'] },
  },
  Romania: {
    es: { lang: 'Rumano/Inglés', scenes: ['Metal/Rock Alternativo', 'Electro-Pop'] },
    en: { lang: 'Romanian/English', scenes: ['Metal/Alternative Rock', 'Electro-Pop'] },
    he: { lang: 'רומנית/אנגלית', scenes: ['מטאל/רוק אלטרנטיבי', 'אלקטרו־פופ'] },
  },
  Brazil: {
    es: { lang: 'Portugués/Inglés', scenes: ['Post-Hardcore Digital', 'Rock Alternativo'] },
    en: { lang: 'Portuguese/English', scenes: ['Digital Post-Hardcore', 'Alternative Rock'] },
    he: { lang: 'פורטוגזית/אנגלית', scenes: ['פוסט־הארדקור דיגיטלי', 'רוק אלטרנטיבי'] },
  },
  Spain: {
    es: { lang: 'Español', scenes: ['Folk Metal', 'Metal Juglaresco'] },
    en: { lang: 'Spanish', scenes: ['Folk Metal', 'Minstrel Metal'] },
    he: { lang: 'ספרדית', scenes: ['פולק מטאל', 'מטאל מינסטרלים'] },
  },
};

export const getCountryNote = (country: string, lang: Lang): CountryNote | undefined => COUNTRY_NOTES[country]?.[lang];
