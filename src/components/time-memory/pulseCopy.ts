import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, isolate } from './roomText';

export const REFRESH_PULSE_COPY = {
  en: {
    snapshot: 'Snapshot saved',
    refresh: 'Refresh Pulse',
    boundary: 'No live sync is active. Import a newer listening export to refresh this Pulse.',
  },
  es: {
    snapshot: 'Instantánea guardada',
    refresh: 'Actualizar Pulso',
    boundary: 'No hay sincronización en vivo. Importa un export de escucha más reciente para actualizar este Pulso.',
  },
  he: {
    snapshot: 'תמונת מצב שמורה',
    refresh: 'רענון הדופק',
    boundary: 'אין סנכרון חי. כדי לרענן את הדופק, יש לייבא ייצוא האזנה חדש יותר.',
  },
} as const;

export const VISITOR_PULSE_COPY = {
  en: {
    title: 'Current snapshot unavailable for this archive',
    body: 'Current Pulse is a dated local Spotify snapshot that belongs only to the flagship exhibition. Nova never relabels it as a visitor’s present listening.',
    next: 'Import a compatible recent listening export when you want this archive to receive its own current-vs-history comparison.',
  },
  es: {
    title: 'La instantánea actual no está disponible para este archivo',
    body: 'Pulso Actual es una instantánea local fechada de Spotify que pertenece únicamente a la exposición insignia. Nova nunca la presenta como la escucha presente de un visitante.',
    next: 'Importa un export reciente compatible cuando quieras crear una comparación propia entre presente e historial.',
  },
  he: {
    title: 'תמונת המצב הנוכחית אינה זמינה לארכיון הזה',
    body: 'הדופק הנוכחי הוא תמונת מצב מקומית ומתוארכת של Spotify ששייכת רק לתערוכת הדגל. Nova לעולם לא מציגה אותה כהאזנה הנוכחית של מבקר.',
    next: 'כדי ליצור השוואה אישית בין ההווה להיסטוריה, יש לייבא ייצוא האזנה עדכני ותואם.',
  },
} as const;

export const WEEKLY_PULSE_COPY = {
  en: {
    eyebrow: 'Saved weekly view',
    title: 'Your week on Last.fm',
    dateRange: (from: string, to: string) => `${from} to ${to}`,
    scrobbles: 'Listens',
    artists: 'Artists',
    tracks: 'Tracks',
    albums: 'Albums',
    unavailable: 'Not available',
    fingerprint: 'Week fingerprint',
    fingerprintBody: (artistCount: string, listenCount: string) =>
      `${artistCount} artists across ${listenCount} listens in this saved week.`,
    leadArtist: 'Leading artist',
    leadTrack: 'Leading track',
    topArtists: 'Top artists',
    topTracks: 'Top tracks',
    noRanking: 'No ranked names were included in this snapshot.',
    guidedNote: 'Read this as one recent chapter. It can show what was active that week, but it does not replace your complete listening history.',
    simpleBoundary: 'This is a saved weekly summary, not a live account connection or a complete history.',
    technicalTitle: 'Source and limitations',
    sourceLabel: 'Source contract',
    sourceApi: 'Saved official Last.fm API summary',
    sourceExport: 'User-provided Last.fm export',
    capturedLabel: 'Captured',
    periodLabel: 'Covered period',
    countsLabel: 'Count semantics',
    countsValue: 'Direct values saved in the weekly snapshot; no totals are inferred from the rankings.',
    limitationsLabel: 'Known limitations',
    limitationCopy: {
      point_in_time_capture: 'The values can change after the capture date.',
      official_api_snapshot: 'This is a saved official API summary, not a live connection or raw listening events.',
      not_complete_history: 'This week is not evidence of the complete account history.',
      album_count_unavailable: 'The source did not provide a dependable album total.',
      rankings_may_change: 'Rankings may differ when Last.fm refreshes its reporting window.',
    },
  },
  es: {
    eyebrow: 'Vista semanal guardada',
    title: 'Tu semana en Last.fm',
    dateRange: (from: string, to: string) => `Del ${from} al ${to}`,
    scrobbles: 'Escuchas',
    artists: 'Artistas',
    tracks: 'Canciones',
    albums: 'Álbumes',
    unavailable: 'No disponible',
    fingerprint: 'Huella de la semana',
    fingerprintBody: (artistCount: string, listenCount: string) =>
      `${artistCount} artistas en ${listenCount} escuchas durante esta semana guardada.`,
    leadArtist: 'Artista principal',
    leadTrack: 'Canción principal',
    topArtists: 'Artistas principales',
    topTracks: 'Canciones principales',
    noRanking: 'Esta instantánea no incluyó nombres clasificados.',
    guidedNote: 'Léelo como un capítulo reciente. Puede mostrar qué estuvo activo esa semana, pero no sustituye tu historial completo.',
    simpleBoundary: 'Es un resumen semanal guardado, no una conexión viva con la cuenta ni un historial completo.',
    technicalTitle: 'Fuente y limitaciones',
    sourceLabel: 'Contrato de fuente',
    sourceApi: 'Resumen guardado de la API oficial de Last.fm',
    sourceExport: 'Export de Last.fm aportado por el usuario',
    capturedLabel: 'Capturado',
    periodLabel: 'Periodo cubierto',
    countsLabel: 'Significado de los conteos',
    countsValue: 'Valores directos guardados en el resumen semanal; los totales no se infieren desde los rankings.',
    limitationsLabel: 'Limitaciones conocidas',
    limitationCopy: {
      point_in_time_capture: 'Los valores pueden cambiar después de la fecha de captura.',
      official_api_snapshot: 'Es un resumen guardado de la API oficial, no una conexión viva ni eventos de escucha sin procesar.',
      not_complete_history: 'Esta semana no demuestra el historial completo de la cuenta.',
      album_count_unavailable: 'La fuente no proporcionó un total de álbumes confiable.',
      rankings_may_change: 'Los rankings pueden cambiar cuando Last.fm actualiza su periodo de reporte.',
    },
  },
  he: {
    eyebrow: 'תצוגה שבועית שמורה',
    title: 'השבוע שלך ב־Last.fm',
    dateRange: (from: string, to: string) => `${from} עד ${to}`,
    scrobbles: 'האזנות',
    artists: 'אמנים',
    tracks: 'שירים',
    albums: 'אלבומים',
    unavailable: 'לא זמין',
    fingerprint: 'טביעת האצבע של השבוע',
    fingerprintBody: (artistCount: string, listenCount: string) =>
      `${artistCount} אמנים לאורך ${listenCount} האזנות בשבוע השמור הזה.`,
    leadArtist: 'אמן מוביל',
    leadTrack: 'שיר מוביל',
    topArtists: 'אמנים מובילים',
    topTracks: 'שירים מובילים',
    noRanking: 'תמונת המצב לא כללה שמות מדורגים.',
    guidedNote: 'כדאי לקרוא זאת כפרק עדכני אחד. הוא מראה מה היה פעיל באותו שבוע, אך אינו מחליף את היסטוריית ההאזנה המלאה.',
    simpleBoundary: 'זהו סיכום שבועי שמור, לא חיבור חי לחשבון ולא היסטוריה מלאה.',
    technicalTitle: 'מקור ומגבלות',
    sourceLabel: 'חוזה מקור',
    sourceApi: 'סיכום שמור מה־API הרשמי של Last.fm',
    sourceExport: 'ייצוא Last.fm שסיפק המשתמש',
    capturedLabel: 'נשמר בתאריך',
    periodLabel: 'התקופה המכוסה',
    countsLabel: 'משמעות הספירות',
    countsValue: 'ערכים ישירים שנשמרו בסיכום השבועי; הסכומים אינם מוסקים מתוך הדירוגים.',
    limitationsLabel: 'מגבלות ידועות',
    limitationCopy: {
      point_in_time_capture: 'הערכים עשויים להשתנות לאחר תאריך השמירה.',
      official_api_snapshot: 'זהו סיכום שמור מה־API הרשמי, לא חיבור חי ולא אירועי האזנה גולמיים.',
      not_complete_history: 'השבוע הזה אינו מעיד על היסטוריית החשבון המלאה.',
      album_count_unavailable: 'המקור לא סיפק מספר אלבומים מהימן.',
      rankings_may_change: 'הדירוגים עשויים להשתנות כש־Last.fm מרעננת את חלון הדיווח.',
    },
  },
} as const;

export const SOURCE_SIGNALS = {
  en: {
    label: 'Listening sources represented here',
    spotify: 'Dated snapshot',
    lastfm: 'Historical context',
    lastfmWeekly: 'Saved week',
    youtube: 'Archive source',
  },
  es: {
    label: 'Fuentes de escucha representadas aquí',
    spotify: 'Instantánea fechada',
    lastfm: 'Contexto histórico',
    lastfmWeekly: 'Semana guardada',
    youtube: 'Fuente del archivo',
  },
  he: {
    label: 'מקורות ההאזנה המיוצגים כאן',
    spotify: 'תמונת מצב מתוארכת',
    lastfm: 'הקשר היסטורי',
    lastfmWeekly: 'שבוע שמור',
    youtube: 'מקור בארכיון',
  },
} as const;

/** Sentences computed from the snapshot and the archive. */
export function pulseCopy(lang: Lang) {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const n = (value: number) => formatCount(value, lang);
  const day = (key: string) => {
    const date = new Date(`${key.slice(0, 10)}T00:00:00Z`);
    return Number.isNaN(date.getTime())
      ? key
      : date.toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  };

  return {
    leadHeadline: (artist: string, date: string, rank: number | null) => (rank === null
      ? t(
        `${isolate(artist)} led on ${day(date)} and is new to the ranking`,
        `${isolate(artist)} iba en cabeza el ${day(date)} y es nuevo en el ranking`,
        `${isolate(artist)} בראש ב־${day(date)}, ופנים חדשות בדירוג`,
      )
      : t(
        `${isolate(artist)} led on ${day(date)} and ranks number ${rank} of all time`,
        `${isolate(artist)} iba en cabeza el ${day(date)} y es el número ${rank} de siempre`,
        `${isolate(artist)} בראש ב־${day(date)}, ובמקום ${rank} בדירוג של כל הזמנים`,
      )),
    sessionsNear: (sessions: number, artist: string) => (sessions === 1
      ? t(
        `One of the archive’s 50 longest sessions, within three weeks of that day, was led by ${isolate(artist)}.`,
        `Una de las 50 sesiones más largas del archivo, a menos de tres semanas de ese día, la lideró ${isolate(artist)}.`,
        `אחד מ־50 הסשנים הארוכים בארכיון, בטווח של שלושה שבועות מאותו יום, היה עם ${isolate(artist)} בראש.`,
      )
      : t(
        `${sessions} of the archive’s 50 longest sessions, within three weeks of that day, were led by ${isolate(artist)}.`,
        `${sessions} de las 50 sesiones más largas del archivo, a menos de tres semanas de ese día, las lideró ${isolate(artist)}.`,
        `${sessions} מתוך 50 הסשנים הארוכים בארכיון, בטווח של שלושה שבועות מאותו יום, היו עם ${isolate(artist)} בראש.`,
      )),
    openAtlas: (artist: string) => t(
      `Open ${isolate(artist)} in the Atlas`,
      `Abrir ${isolate(artist)} en el Atlas`,
      `פתיחת ${isolate(artist)} באטלס`,
    ),

    patchHeadline: (matched: number, total: number) => (matched === total
      ? t(
        `All ${total} artists were already in the archive’s ranking`,
        `Los ${total} artistas ya estaban en el ranking del archivo`,
        `כל ${total} האמנים כבר היו בדירוג של הארכיון`,
      )
      : t(
        `${matched} of ${total} artists were already in the archive’s ranking`,
        `${matched} de ${total} artistas ya estaban en el ranking del archivo`,
        `${matched} מתוך ${total} האמנים כבר היו בדירוג של הארכיון`,
      )),
    patchBody: t(
      'Each cable goes from the order of that day to the order of the whole archive. Cables cross where the two orders differ.',
      'Cada cable va del orden de ese día al orden de todo el archivo. Los cables se cruzan donde los dos órdenes no coinciden.',
      'כל כבל מחבר בין הסדר של אותו יום לסדר של הארכיון כולו. הכבלים מצטלבים במקום שבו שני הסדרים שונים.',
    ),
    plays: (value: number) => t(`${n(value)} plays`, `${n(value)} reproducciones`, `${n(value)} השמעות`),
    nowColumn: t('That day', 'Ese día', 'באותו יום'),
    archiveColumn: t('Whole archive', 'Todo el archivo', 'כל הארכיון'),
    openTop: (artist: string) => t(
      `Open ${isolate(artist)} in All-Time Top`,
      `Abrir ${isolate(artist)} en Top Histórico`,
      `פתיחת ${isolate(artist)} בדירוג של כל הזמנים`,
    ),

    songsHeadline: (known: number, total: number, ranked: number) => (known === 0
      ? t(
        `None of these ${total} songs is in the archive’s top ${ranked}`,
        `Ninguna de estas ${total} canciones está entre las ${ranked} primeras del archivo`,
        `אף אחד מ־${total} השירים האלה לא נמצא ב־${ranked} הראשונים בארכיון`,
      )
      : t(
        `${known} of these ${total} songs ${known === 1 ? 'is' : 'are'} in the archive’s top ${ranked}`,
        `${known} de estas ${total} canciones ${known === 1 ? 'está' : 'están'} entre las ${ranked} primeras del archivo`,
        `${known} מתוך ${total} השירים האלה נמצאים ב־${ranked} הראשונים בארכיון`,
      )),
    savedAgo: (days: number) => (days === 0
      ? t('Saved today.', 'Guardada hoy.', 'נשמרה היום.')
      : days === 1
        ? t('Saved 1 day ago.', 'Guardada hace 1 día.', 'נשמרה לפני יום.')
        : t(`Saved ${n(days)} days ago.`, `Guardada hace ${n(days)} días.`, `נשמרה לפני ${n(days)} ימים.`)),
  };
}
