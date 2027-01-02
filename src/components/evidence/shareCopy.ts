import { localeFor, type Lang } from '../../utils/i18n';
import type { ShareCard } from './shareCard';
import { floorPercent, formatCount, isolate, listYears } from './stories';

export type SharePerspective = 'listener' | 'musician' | 'creator';
export type ShareStatus = 'copied-link' | 'copied-feedback' | 'shared' | 'cancelled' | 'error';

/** Public totals, the same ones a link preview of the museum shows. */
export interface ShareTotals {
  plays: number;
  tracks: number;
  artists: number;
}

/** A note of feedback in the parts it is printed in. */
export interface ShareNote {
  subject: string;
  perspective: string;
  body: string;
  museum: string;
  /** Apart from its label, because an address never mirrors. */
  address: string;
}

/** Years an artist has been active, when the reviewed catalogue knows them. */
export interface ActiveYears {
  begin: number | null;
  end: number | null;
}

interface ShareWords {
  localOnly: string;
  title: string;
  intro: string;
  nativeShare: string;
  whatsapp: string;
  copyLink: string;
  feedbackTitle: string;
  feedbackIntro: string;
  perspectiveLabel: string;
  perspectives: Record<SharePerspective, string>;
  feedbackLabel: string;
  feedbackPlaceholder: string;
  copyFeedback: string;
  sendFeedbackWhatsapp: string;
  privacyTitle: string;
  privacyBody: string;
  invalidUrl: string;
  statuses: Record<ShareStatus, string>;
  inviteText: (title: string, inviterName?: string) => string;
  note: (title: string, perspective: string, feedback: string, shareUrl: string) => ShareNote;

  /** The sentence that opens the room. */
  headline: (songs: string) => string;
  /** Units of the three totals, in the order plays, songs, artists. */
  units: readonly [string, string, string];
  wall: (records: string, title: string, artist: string) => string;
  opens: string;
  coversFailed: string;
  /** Why the first record is the one on the label. */
  label: (plays: string) => string;
  labelShare: (share: number, artist: string) => string;
  cover: (records: string) => string;
  active: (begin: number, end: number | null) => string;
  led: (years: string) => string;
  records: (records: string) => string;
  plays: (count: string) => string;
  messageHint: string;
  replyHeadline: string;
  noteHint: string;
  locked: string;
}

const COPY: Record<Lang, ShareWords> = {
  en: {
    localOnly: 'Local sharing',
    title: 'Invite someone into the museum',
    intro: 'Send the public exhibition, then let your friend return structured feedback without creating an account.',
    nativeShare: 'Share',
    whatsapp: 'Open WhatsApp',
    copyLink: 'Copy link',
    feedbackTitle: 'Feedback companion',
    feedbackIntro: 'Your friend can write here, then copy or send the message through WhatsApp. Nova does not receive it.',
    perspectiveLabel: 'Perspective',
    perspectives: { listener: 'Listener', musician: 'Musician', creator: 'Creator' },
    feedbackLabel: 'Notes',
    feedbackPlaceholder: 'What felt clear, beautiful, confusing, inaccurate or worth expanding?',
    copyFeedback: 'Copy feedback',
    sendFeedbackWhatsapp: 'Send feedback on WhatsApp',
    privacyTitle: 'Nothing is sent automatically',
    privacyBody: 'The note stays in this tab. Only the app you explicitly choose receives the text and link.',
    invalidUrl: 'A valid http or https museum link is required.',
    statuses: {
      'copied-link': 'Museum link copied.',
      'copied-feedback': 'Feedback copied.',
      shared: 'Share sheet opened.',
      cancelled: 'Sharing was cancelled.',
      error: 'The action could not be completed.',
    },
    inviteText: (title, inviterName) =>
      `${inviterName ? `${inviterName} invited you to explore` : 'Explore'} ${title}: a living personal music museum.`,
    note: (title, perspective, feedback, shareUrl) => ({
      subject: `${title} — feedback`,
      perspective: `Perspective: ${perspective}`,
      body: feedback.trim() || 'What I enjoyed:\n\nWhat confused me:\n\nArtist or media notes:\n\nOne idea to improve:',
      museum: 'Museum:',
      address: shareUrl,
    }),

    headline: songs => `The public museum and its ${songs} songs fit in one link`,
    units: ['plays', 'songs', 'artist names'],
    wall: (records, title, artist) => `A wall of ${records} covers from the public museum. The large one is ${title} by ${artist}.`,
    opens: 'The link always opens the public museum and sends nothing from your own archive.',
    coversFailed: 'The covers did not load this time. The invitation is the same.',
    label: plays => `It is on the label because it is the most played record of the public museum, with ${plays} plays.`,
    labelShare: (share, artist) => `${share}% of all ${artist} plays come from it.`,
    cover: records => `The cover is made of the ${records} most played ones.`,
    active: (begin, end) => (end ? `active from ${begin} to ${end}` : `active since ${begin}`),
    led: years => `most played in ${years}`,
    records: records => `See the ${records} records on the cover`,
    plays: count => `${count} plays`,
    messageHint: 'This is what the other person will read. In WhatsApp you can change it before you send it.',
    replyHeadline: 'The reply is written here too',
    noteHint: 'This is the note that gets copied or sent.',
    locked: 'These buttons need a valid museum link.',
  },
  es: {
    localOnly: 'Compartir localmente',
    title: 'Invita a alguien al museo',
    intro: 'Envía la exposición pública y permite que tu amigo devuelva feedback estructurado sin crear una cuenta.',
    nativeShare: 'Compartir',
    whatsapp: 'Abrir WhatsApp',
    copyLink: 'Copiar enlace',
    feedbackTitle: 'Compañero de feedback',
    feedbackIntro: 'Tu amigo puede escribir aquí y luego copiar o enviar el mensaje por WhatsApp. Nova no lo recibe.',
    perspectiveLabel: 'Perspectiva',
    perspectives: { listener: 'Oyente', musician: 'Músico', creator: 'Creador' },
    feedbackLabel: 'Notas',
    feedbackPlaceholder: '¿Qué fue claro, bonito, confuso, inexacto o merece expandirse?',
    copyFeedback: 'Copiar feedback',
    sendFeedbackWhatsapp: 'Enviar feedback por WhatsApp',
    privacyTitle: 'Nada se envía automáticamente',
    privacyBody: 'La nota permanece en esta pestaña. Solo la aplicación que elijas recibe el texto y el enlace.',
    invalidUrl: 'Se necesita un enlace válido del museo con http o https.',
    statuses: {
      'copied-link': 'Enlace del museo copiado.',
      'copied-feedback': 'Feedback copiado.',
      shared: 'Se abrió el menú para compartir.',
      cancelled: 'Se canceló la acción de compartir.',
      error: 'No fue posible completar la acción.',
    },
    inviteText: (title, inviterName) =>
      `${inviterName ? `${inviterName} te invita a explorar` : 'Explora'} ${title}: un museo musical personal y vivo.`,
    note: (title, perspective, feedback, shareUrl) => ({
      subject: `${title} — feedback`,
      perspective: `Perspectiva: ${perspective}`,
      body: feedback.trim() || 'Lo que disfruté:\n\nLo que me confundió:\n\nNotas sobre artistas o media:\n\nUna idea para mejorar:',
      museum: 'Museo:',
      address: shareUrl,
    }),

    headline: songs => `El museo público y sus ${songs} canciones caben en un enlace`,
    units: ['reproducciones', 'canciones', 'nombres de artistas'],
    wall: (records, title, artist) => `Un muro de ${records} portadas del museo público. La grande es ${title}, de ${artist}.`,
    opens: 'El enlace abre siempre el museo público y no envía nada de tu propio archivo.',
    coversFailed: 'Esta vez las portadas no cargaron. La invitación es la misma.',
    label: plays => `Va en la etiqueta porque es el disco más oído del museo público, con ${plays} reproducciones.`,
    labelShare: (share, artist) => `De ahí sale el ${share} % de todo lo que sonó de ${artist}.`,
    cover: records => `La portada está hecha con los ${records} más oídos.`,
    active: (begin, end) => (end ? `en activo de ${begin} a ${end}` : `en activo desde ${begin}`),
    led: years => `lo más oído de ${years}`,
    records: records => `Ver los ${records} discos de la portada`,
    plays: count => `${count} reproducciones`,
    messageHint: 'Esto es lo que leerá la otra persona. En WhatsApp puedes cambiarlo antes de enviarlo.',
    replyHeadline: 'La respuesta también se escribe aquí',
    noteHint: 'Así queda la nota que se copia o se envía.',
    locked: 'Estos botones necesitan un enlace válido del museo.',
  },
  he: {
    localOnly: 'שיתוף מקומי',
    title: 'הזמנה למוזיאון',
    intro: 'אפשר לשתף את התערוכה הציבורית ולקבל משוב מסודר מחבר, בלי לחייב אותו ליצור חשבון.',
    nativeShare: 'שיתוף',
    whatsapp: 'פתיחה ב־WhatsApp',
    copyLink: 'העתקת קישור',
    feedbackTitle: 'כלי עזר למשוב',
    feedbackIntro: 'אפשר לכתוב כאן, ואז להעתיק או לשלוח את ההודעה ב־WhatsApp. המשוב לא נשלח ל־Nova.',
    perspectiveLabel: 'נקודת מבט',
    perspectives: { listener: 'מאזין או מאזינה', musician: 'מוזיקאי או מוזיקאית', creator: 'יוצר או יוצרת' },
    feedbackLabel: 'הערות',
    feedbackPlaceholder: 'מה היה ברור, יפה, מבלבל, לא מדויק או ראוי להרחבה?',
    copyFeedback: 'העתקת המשוב',
    sendFeedbackWhatsapp: 'שליחת משוב ב־WhatsApp',
    privacyTitle: 'דבר אינו נשלח אוטומטית',
    privacyBody: 'ההערה נשארת בלשונית הזאת. רק היישום שנבחר במפורש מקבל את הטקסט והקישור.',
    invalidUrl: 'נדרש קישור תקין למוזיאון בפרוטוקול http או https.',
    statuses: {
      'copied-link': 'הקישור למוזיאון הועתק.',
      'copied-feedback': 'המשוב הועתק.',
      shared: 'תפריט השיתוף נפתח.',
      cancelled: 'פעולת השיתוף בוטלה.',
      error: 'לא ניתן היה להשלים את הפעולה.',
    },
    inviteText: (title, inviterName) =>
      `${inviterName ? `${inviterName} מזמין או מזמינה אותך לגלות את` : 'אפשר לגלות את'} ${title}: מוזיאון מוזיקה אישי וחי.`,
    note: (title, perspective, feedback, shareUrl) => ({
      subject: `${title} — משוב`,
      perspective: `נקודת מבט: ${perspective}`,
      body: feedback.trim() || 'מה אהבתי:\n\nמה בלבל אותי:\n\nהערות על אמנים או מדיה:\n\nרעיון אחד לשיפור:',
      museum: 'מוזיאון:',
      address: shareUrl,
    }),

    headline: songs => `המוזיאון הציבורי ו־${songs} השירים שבו נכנסים בקישור אחד`,
    units: ['השמעות', 'שירים', 'שמות אמנים'],
    wall: (records, title, artist) => `קיר של ${records} עטיפות מהמוזיאון הציבורי. הגדולה היא ${title} של ${artist}.`,
    opens: 'הקישור פותח תמיד את המוזיאון הציבורי, ושום דבר מהארכיון שלך לא נשלח.',
    coversFailed: 'הפעם העטיפות לא נטענו. ההזמנה לא השתנתה.',
    label: plays => `הוא על התווית כי זה האלבום המושמע ביותר במוזיאון הציבורי, עם ${plays} השמעות.`,
    labelShare: (share, artist) => `ממנו מגיעות ${share}% מכל ההשמעות של ${artist}.`,
    cover: records => `העטיפה עשויה מ־${records} האלבומים המושמעים ביותר.`,
    active: (begin, end) => (end ? `בפעילות בין ${begin} ל־${end}` : `בפעילות מאז ${begin}`),
    led: years => `במקום הראשון ב־${years}`,
    records: records => `להצגת ${records} האלבומים שעל העטיפה`,
    plays: count => `${count} השמעות`,
    messageHint: `כך ההודעה תיקרא בצד השני. ב־${isolate('WhatsApp')} אפשר לשנות אותה לפני השליחה.`,
    replyHeadline: 'גם את התשובה כותבים כאן',
    noteHint: 'זו ההערה שתועתק או תישלח.',
    locked: 'הכפתורים האלה דורשים קישור תקין למוזיאון.',
  },
};

/** Every word of the room in one language. */
export function shareWords(lang: Lang): ShareWords {
  return COPY[lang];
}

/** The note as one text, the way it is copied and sent. */
export function noteText(note: ShareNote): string {
  return [note.subject, note.perspective, '', note.body, '', `${note.museum} ${note.address}`].join('\n');
}

/**
 * The three totals as the last line of a sleeve, "82,661 plays, 20,908 songs
 * and 6,593 artist names", cut so each figure can be set apart from its unit.
 */
export function creditLine(totals: ShareTotals, lang: Lang): Array<string | { figure: string; unit: string }> {
  const { units } = shareWords(lang);
  const figures = [totals.plays, totals.tracks, totals.artists].map((total, index) => ({
    figure: formatCount(total, lang),
    unit: units[index],
  }));
  // The list format owns the commas and the "and", which Hebrew glues to the next word.
  return new Intl.ListFormat(localeFor(lang), { style: 'long', type: 'conjunction' })
    .formatToParts(figures.map((_, index) => String(index)))
    // It writes that "and" with a plain hyphen where Hebrew has its own.
    .map(part => (part.type === 'element' ? figures[Number(part.value)] : part.value.replace('-', '\u05BE')));
}

/** Why the sleeve looks the way it does, as one short paragraph. */
export function sleeveNote(card: ShareCard, lang: Lang): string {
  const words = shareWords(lang);
  const [lead] = card.records;
  const share = card.story ? Math.min(100, floorPercent(lead.plays, card.story.plays)) : 0;
  return [
    words.label(formatCount(lead.plays, lang)),
    share > 0 ? words.labelShare(share, isolate(lead.artist)) : null,
    words.cover(formatCount(card.records.length, lang)),
  ].filter(sentence => sentence !== null).join(' ');
}

/** An artist and whatever the data knows about them: genre, country, years active, years led. */
export function artistLine({ name, genre, country, active, yearsLed }: {
  name: string;
  genre: string;
  country: string;
  active: ActiveYears | null;
  yearsLed: readonly number[];
}, lang: Lang): string {
  const words = shareWords(lang);
  const facts = [
    genre ? isolate(genre) : null,
    country && country !== 'Unknown' ? country : null,
    active?.begin ? words.active(active.begin, active.end) : null,
    yearsLed.length ? words.led(listYears(yearsLed, lang)) : null,
  ].filter(fact => fact !== null);
  return facts.length ? `${isolate(name)}: ${facts.join(', ')}.` : isolate(name);
}
