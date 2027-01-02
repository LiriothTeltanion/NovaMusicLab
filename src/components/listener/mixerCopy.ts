import { pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, formatShare, isolate, playsOf } from './listenerCopy';

/** Words of the mixing desk. Signal names arrive already localized. */
export const mixerCopy = (lang: Lang) => pickLanguage(lang, {
  en: {
    opening: (signal: string, artist: string) => `${signal} is the strongest signal, and ${isolate(artist)} leads it`,
    openingEmpty: 'No signal to read yet',
    emptyNote: 'The desk needs artists with a known genre. Add more listening and the channels will move.',
    desk: 'Seven signals, one desk',
    deskNote: 'Each fader stands where the plays put it. Choose a channel to hear which bands move it.',
    proof: (signal: string) => `The bands behind ${signal}`,
    proofNote: 'The share is each artist\'s part of this signal, counted in plays and weighted by genre.',
    share: (share: number) => `${formatShare(share, lang)} of this signal`,
    variety: (artists: number, plays: number) => `This channel has no band behind it. It compares how many artists are in the ranking with how much each one is played: ${formatCount(artists, lang)} artists share ${playsOf(plays, lang)}.`,
    map: (a: string, b: string) => `The map leans towards ${a} and ${b}`,
    mapFlat: 'The map is still flat',
    archetype: (artists: string) => `Built from ${artists}.`,
  },
  es: {
    opening: (signal: string, artist: string) => `${signal} es la señal más fuerte, y ${isolate(artist)} la encabeza`,
    openingEmpty: 'Todavía no hay señal que leer',
    emptyNote: 'La mesa necesita artistas con género conocido. Con más escuchas, los canales se moverán.',
    desk: 'Siete señales, una mesa',
    deskNote: 'Cada fader está donde lo ponen las escuchas. Elige un canal para saber qué bandas lo mueven.',
    proof: (signal: string) => `Las bandas detrás de ${signal}`,
    proofNote: 'El porcentaje es la parte de cada artista en esta señal, contada en escuchas y según su género.',
    share: (share: number) => `${formatShare(share, lang)} de esta señal`,
    variety: (artists: number, plays: number) => `Este canal no tiene una banda detrás. Compara cuántos artistas hay en el ranking con cuánto suena cada uno: ${formatCount(artists, lang)} artistas se reparten ${playsOf(plays, lang)}.`,
    map: (a: string, b: string) => `El mapa se inclina hacia ${a} y ${b}`,
    mapFlat: 'El mapa sigue plano',
    archetype: (artists: string) => `Sale de ${artists}.`,
  },
  he: {
    opening: (signal: string, artist: string) => `האות החזק ביותר הוא ${signal}, ובראשו ${isolate(artist)}`,
    openingEmpty: 'עדיין אין אות לקרוא',
    emptyNote: 'הקונסולה צריכה אמנים שהז׳אנר שלהם ידוע. עם עוד האזנות הערוצים יזוזו.',
    desk: 'שבעה אותות, קונסולה אחת',
    deskNote: 'כל פיידר עומד במקום שההשמעות קבעו לו. אפשר לבחור ערוץ ולגלות אילו להקות מזיזות אותו.',
    proof: (signal: string) => `הלהקות שמאחורי ${signal}`,
    proofNote: 'האחוז הוא חלקו של כל אמן באות הזה, לפי מספר ההשמעות והז׳אנר.',
    share: (share: number) => `${formatShare(share, lang)} מהאות הזה`,
    variety: (artists: number, plays: number) => `מאחורי הערוץ הזה אין להקה. הוא משווה בין מספר האמנים בדירוג לבין כמות ההשמעות של כל אחד: ${formatCount(artists, lang)} אמנים חולקים ${playsOf(plays, lang)}.`,
    map: (a: string, b: string) => `המפה נוטה אל ${a} ואל ${b}`,
    mapFlat: 'המפה עדיין שטוחה',
    archetype: (artists: string) => `נבנה מתוך ${artists}.`,
  },
});
