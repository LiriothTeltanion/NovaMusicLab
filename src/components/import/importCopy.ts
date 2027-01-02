import { pickLanguage, type Lang } from '../../utils/i18n';
import type {
  ImportStage,
  ListeningSource,
  ReceiptFileStatus,
  RowSkipReason,
} from '../../workers/listeningImport/types';

/** `library` is MusicBee's own reader; `saving` is the browser writing the museum. */
export type ImportStep = ImportStage | 'library' | 'saving';

export const SOURCE_NAMES: Record<ListeningSource, string> = {
  lastfm: 'Last.fm',
  apple_music: 'Apple Music',
  spotify: 'Spotify',
  youtube: 'YouTube',
  listenbrainz: 'ListenBrainz',
};

interface ImportCopy {
  progress: {
    stages: Record<ImportStep, string>;
    stepOf: (step: number, total: number) => string;
    bytesRead: string;
    rowsRead: string;
    ofBytes: (total: string) => string;
    ofRows: (total: string) => string;
    years: string;
    cancel: string;
    cannotCancel: string;
    cancelled: string;
    workerFailed: string;
  };
  cover: {
    range: (from: string, to: string, artist: string, plays: string, total: string) => string;
    month: (month: string, artist: string, plays: string, total: string) => string;
    undated: (artist: string, plays: string, total: string) => string;
    onlyArtist: (artist: string, total: string) => string;
    week: (day: string, plays: string) => string;
    ridges: string;
    enter: string;
    connect: string;
  };
  receipt: {
    title: string;
    failedTitle: string;
    madeFrom: (files: number, filesText: string, bytes: string, when: string) => string;
    local: string;
    range: (from: string, to: string) => string;
    sums: string;
    rowsRead: string;
    leftOut: string;
    cameIn: string;
    merged: string;
    short: string;
    counted: string;
    closes: string;
    approximate: (counted: string) => string;
    bySource: string;
    byYear: string;
    why: string;
    reasons: Record<RowSkipReason, string>;
    nothingLeftOut: string;
    files: string;
    fileColumn: string;
    sizeColumn: string;
    resultColumn: string;
    fileRead: (accepted: string, rows: string) => string;
    statuses: Record<Exclude<ReceiptFileStatus, 'read'>, string>;
    unsupported: string;
    emptyArchive: string;
    unreadableArchive: string;
    unopened: (count: number, text: string) => string;
    unopenedWhy: string;
    andMore: (text: string) => string;
    sessions: (count: number, text: string) => string;
    noSessions: string;
    repeated: (count: number, text: string) => string;
  };
}

const COPY: Record<Lang, ImportCopy> = {
  en: {
    progress: {
      stages: {
        opening: 'Opening the archive',
        reading: 'Reading the files',
        checking: 'Checking every row',
        building: 'Building the museum',
        connecting: 'Finding who plays with whom',
        library: 'Reading the MusicBee library',
        saving: 'Saving it in this browser',
      },
      stepOf: (step, total) => `Step ${step} of ${total}`,
      bytesRead: 'read',
      rowsRead: 'rows checked',
      ofBytes: total => `of ${total}`,
      ofRows: total => `of ${total} found so far`,
      years: 'Your years, as they appear',
      cancel: 'Cancel the import',
      cannotCancel: 'This last step cannot be cancelled.',
      cancelled: 'Import cancelled. Your museum is exactly as it was.',
      workerFailed: 'The browser stopped the background reader, usually because memory ran out. Your museum was not changed. Try again with fewer files at a time, or on a computer.',
    },
    cover: {
      range: (from, to, artist, plays, total) => `Between ${from} and ${to}, nobody sounded more than ${artist}: ${plays} of your ${total} listens.`,
      month: (month, artist, plays, total) => `In ${month}, nobody sounded more than ${artist}: ${plays} of your ${total} listens.`,
      undated: (artist, plays, total) => `Nobody sounded more than ${artist}: ${plays} of your ${total} listens.`,
      onlyArtist: (artist, total) => `All ${total} listens in your files belong to ${artist}.`,
      week: (day, plays) => `Your busiest week began on ${day}: ${plays} listens.`,
      ridges: 'Each line is one year, January to December. It rises in the weeks you listened most.',
      enter: 'Enter my museum',
      connect: 'See who plays with whom',
    },
    receipt: {
      title: 'What came in, and what did not',
      failedTitle: 'Nothing came in. This is what the files held',
      madeFrom: (files, text, bytes, when) => `Made from ${text} ${files === 1 ? 'file' : 'files'}, ${bytes}, on ${when}.`,
      local: 'Everything was read in this browser. Nothing was uploaded.',
      range: (from, to) => `The history runs from ${from} to ${to}.`,
      sums: 'The sums',
      rowsRead: 'Rows read',
      leftOut: 'Left out',
      cameIn: 'Came in',
      merged: 'Same listen in two services, kept once',
      short: 'Spotify plays under 30 seconds, kept only for the skip rate',
      counted: 'Listens in your museum',
      closes: 'The sums close: every row read is either in your museum or explained here.',
      approximate: counted => `Your museum counts ${counted} listens. This breakdown is approximate: it does not match the museum row by row.`,
      bySource: 'By service',
      byYear: 'By year',
      why: 'Left out, and why',
      reasons: {
        'too-few-columns': 'the row had missing columns',
        'missing-name': 'no artist or no song',
        'unreadable-date': 'the date could not be read',
        'implausible-date': 'the year is before 2002 or in the future',
        unattributed: 'the export does not say who the artist is',
        podcast: 'podcast episodes and audiobooks',
        'not-music': 'videos not recognised as songs',
        'not-a-listen': 'entries that are not listens',
        other: 'the museum did not accept them',
      },
      nothingLeftOut: 'Nothing was left out.',
      files: 'File by file',
      fileColumn: 'File',
      sizeColumn: 'Size',
      resultColumn: 'Result',
      fileRead: (accepted, rows) => `${accepted} of ${rows} rows came in`,
      statuses: {
        'no-usable-rows': 'No row could be used',
        'no-history': 'No listening history inside',
        'invalid-json': 'Damaged: it could not be read',
        backup: 'Nova backup, restored whole',
        'invalid-backup': 'Damaged Nova backup, left out',
        'set-aside': 'Left out: a backup is restored on its own',
      },
      unsupported: 'Not a format Nova reads',
      emptyArchive: 'ZIP without listening history',
      unreadableArchive: 'ZIP that could not be opened',
      unopened: (count, text) => `${text} more ${count === 1 ? 'file' : 'files'} inside the ZIP stayed closed`,
      unopenedWhy: 'Their names do not belong to a listening history, so Nova never opened them.',
      andMore: text => `and ${text} more`,
      sessions: (count, text) => `${text} listening ${count === 1 ? 'session' : 'sessions'} found for the map of connected artists.`,
      noSessions: 'This import has no map of connected artists.',
      repeated: (count, text) => `${text} ${count === 1 ? 'row is an exact copy' : 'rows are exact copies'} of another one. They count in your totals; the map of artists uses each one once.`,
    },
  },
  es: {
    progress: {
      stages: {
        opening: 'Abriendo el archivo comprimido',
        reading: 'Leyendo los archivos',
        checking: 'Revisando fila por fila',
        building: 'Construyendo el museo',
        connecting: 'Buscando quién suena con quién',
        library: 'Leyendo la biblioteca de MusicBee',
        saving: 'Guardándolo en este navegador',
      },
      stepOf: (step, total) => `Paso ${step} de ${total}`,
      bytesRead: 'leídos',
      rowsRead: 'filas revisadas',
      ofBytes: total => `de ${total}`,
      ofRows: total => `de ${total} encontradas hasta ahora`,
      years: 'Tus años, según van apareciendo',
      cancel: 'Cancelar la importación',
      cannotCancel: 'Este último paso ya no se puede cancelar.',
      cancelled: 'Importación cancelada. Tu museo sigue exactamente como estaba.',
      workerFailed: 'El navegador detuvo la lectura en segundo plano, casi siempre por falta de memoria. Tu museo no cambió. Prueba con menos archivos a la vez o desde un computador.',
    },
    cover: {
      range: (from, to, artist, plays, total) => `Entre ${from} y ${to}, nadie sonó más que ${artist}: ${plays} de tus ${total} escuchas.`,
      month: (month, artist, plays, total) => `En ${month}, nadie sonó más que ${artist}: ${plays} de tus ${total} escuchas.`,
      undated: (artist, plays, total) => `Nadie sonó más que ${artist}: ${plays} de tus ${total} escuchas.`,
      onlyArtist: (artist, total) => `Las ${total} escuchas de tus archivos son de ${artist}.`,
      week: (day, plays) => `Tu semana más intensa empezó el ${day}: ${plays} escuchas.`,
      ridges: 'Cada línea es un año, de enero a diciembre. Sube en las semanas en que más escuchaste.',
      enter: 'Entrar en mi museo',
      connect: 'Ver quién suena con quién',
    },
    receipt: {
      title: 'Qué entró y qué no',
      failedTitle: 'No entró nada. Esto es lo que traían los archivos',
      madeFrom: (files, text, bytes, when) => `Hecho con ${text} ${files === 1 ? 'archivo' : 'archivos'}, ${bytes}, el ${when}.`,
      local: 'Todo se leyó en este navegador. No se subió nada.',
      range: (from, to) => `El historial va del ${from} al ${to}.`,
      sums: 'Las cuentas',
      rowsRead: 'Filas leídas',
      leftOut: 'Quedaron fuera',
      cameIn: 'Entraron',
      merged: 'La misma escucha en dos servicios, contada una vez',
      short: 'Reproducciones de Spotify de menos de 30 segundos, solo para la tasa de saltos',
      counted: 'Escuchas en tu museo',
      closes: 'Las cuentas cuadran: cada fila leída está en tu museo o explicada aquí.',
      approximate: counted => `Tu museo cuenta ${counted} escuchas. Este desglose es aproximado: no coincide fila por fila con el museo.`,
      bySource: 'Por servicio',
      byYear: 'Por año',
      why: 'Lo que quedó fuera y por qué',
      reasons: {
        'too-few-columns': 'a la fila le faltaban columnas',
        'missing-name': 'sin artista o sin canción',
        'unreadable-date': 'la fecha no se pudo leer',
        'implausible-date': 'el año es anterior a 2002 o está en el futuro',
        unattributed: 'la exportación no dice quién es el artista',
        podcast: 'episodios de pódcast y audiolibros',
        'not-music': 'videos que no se reconocieron como canciones',
        'not-a-listen': 'entradas que no son escuchas',
        other: 'el museo no las aceptó',
      },
      nothingLeftOut: 'No quedó nada fuera.',
      files: 'Archivo por archivo',
      fileColumn: 'Archivo',
      sizeColumn: 'Tamaño',
      resultColumn: 'Resultado',
      fileRead: (accepted, rows) => `Entraron ${accepted} de ${rows} filas`,
      statuses: {
        'no-usable-rows': 'Ninguna fila se pudo usar',
        'no-history': 'No trae historial de escucha',
        'invalid-json': 'Dañado: no se pudo leer',
        backup: 'Copia de Nova, restaurada entera',
        'invalid-backup': 'Copia de Nova dañada, quedó fuera',
        'set-aside': 'Quedó fuera: una copia se restaura sola',
      },
      unsupported: 'Nova no lee este formato',
      emptyArchive: 'ZIP sin historial de escucha',
      unreadableArchive: 'ZIP que no se pudo abrir',
      unopened: (count, text) => (count === 1
        ? `${text} archivo más del ZIP se quedó cerrado`
        : `${text} archivos más del ZIP se quedaron cerrados`),
      unopenedWhy: 'Por su nombre no son historial de escucha, así que Nova nunca los abrió.',
      andMore: text => `y ${text} más`,
      sessions: (count, text) => (count === 1
        ? `${text} sesión de escucha encontrada para el mapa de artistas conectados.`
        : `${text} sesiones de escucha encontradas para el mapa de artistas conectados.`),
      noSessions: 'Esta importación no tiene mapa de artistas conectados.',
      repeated: (count, text) => (count === 1
        ? `${text} fila es copia exacta de otra. Cuenta en tus totales; el mapa de artistas usa cada una una sola vez.`
        : `${text} filas son copias exactas de otra. Cuentan en tus totales; el mapa de artistas usa cada una una sola vez.`),
    },
  },
  he: {
    progress: {
      stages: {
        opening: 'פותחים את הקובץ הדחוס',
        reading: 'קוראים את הקבצים',
        checking: 'בודקים שורה אחר שורה',
        building: 'בונים את המוזיאון',
        connecting: 'מחפשים מי מתנגן עם מי',
        library: 'קוראים את ספריית MusicBee',
        saving: 'שומרים בדפדפן הזה',
      },
      stepOf: (step, total) => `שלב ${step} מתוך ${total}`,
      bytesRead: 'נקראו',
      rowsRead: 'שורות נבדקו',
      ofBytes: total => `מתוך ${total}`,
      ofRows: total => `מתוך ${total} שנמצאו עד עכשיו`,
      years: 'השנים שלך, כפי שהן מתגלות',
      cancel: 'ביטול הייבוא',
      cannotCancel: 'את השלב האחרון הזה כבר אי אפשר לבטל.',
      cancelled: 'הייבוא בוטל. המוזיאון שלך נשאר בדיוק כפי שהיה.',
      workerFailed: 'הדפדפן עצר את הקריאה ברקע, בדרך כלל בגלל מחסור בזיכרון. המוזיאון שלך לא השתנה. כדאי לנסות עם פחות קבצים בכל פעם, או ממחשב.',
    },
    cover: {
      range: (from, to, artist, plays, total) => `בין ${from} ל${to}, אף אחד לא התנגן יותר מ-${artist}: ${plays} מתוך ${total} ההשמעות שלך.`,
      month: (month, artist, plays, total) => `ב${month}, אף אחד לא התנגן יותר מ-${artist}: ${plays} מתוך ${total} ההשמעות שלך.`,
      undated: (artist, plays, total) => `אף אחד לא התנגן יותר מ-${artist}: ${plays} מתוך ${total} ההשמעות שלך.`,
      onlyArtist: (artist, total) => `כל ${total} ההשמעות בקבצים שלך הן של ${artist}.`,
      week: (day, plays) => `השבוע העמוס ביותר שלך התחיל ב-${day}: ${plays} השמעות.`,
      ridges: 'כל קו הוא שנה אחת, מינואר עד דצמבר. הוא עולה בשבועות שבהם האזנת הכי הרבה.',
      enter: 'כניסה למוזיאון שלי',
      connect: 'לראות מי מתנגן עם מי',
    },
    receipt: {
      title: 'מה נכנס ומה לא',
      failedTitle: 'שום דבר לא נכנס. זה מה שהיה בקבצים',
      madeFrom: (files, text, bytes, when) => (files === 1
        ? `נוצר מקובץ אחד, ${bytes}, ב-${when}.`
        : `נוצר מ-${text} קבצים, ${bytes}, ב-${when}.`),
      local: 'הכול נקרא בדפדפן הזה. שום דבר לא הועלה.',
      range: (from, to) => `ההיסטוריה נמשכת מ-${from} עד ${to}.`,
      sums: 'החשבון',
      rowsRead: 'שורות שנקראו',
      leftOut: 'נשארו בחוץ',
      cameIn: 'נכנסו',
      merged: 'אותה השמעה בשני שירותים, נספרה פעם אחת',
      short: 'השמעות Spotify של פחות מ-30 שניות, רק לשיעור הדילוגים',
      counted: 'השמעות במוזיאון שלך',
      closes: 'החשבון נסגר: כל שורה שנקראה נמצאת במוזיאון שלך או מוסברת כאן.',
      approximate: counted => `במוזיאון שלך ${counted} השמעות. הפירוט הזה משוער: הוא לא תואם למוזיאון שורה מול שורה.`,
      bySource: 'לפי שירות',
      byYear: 'לפי שנה',
      why: 'מה נשאר בחוץ, ולמה',
      reasons: {
        'too-few-columns': 'חסרו עמודות בשורה',
        'missing-name': 'בלי אמן או בלי שיר',
        'unreadable-date': 'לא ניתן היה לקרוא את התאריך',
        'implausible-date': 'השנה לפני 2002 או בעתיד',
        unattributed: 'הייצוא לא מציין מי האמן',
        podcast: 'פרקי פודקאסט וספרי שמע',
        'not-music': 'סרטונים שלא זוהו כשירים',
        'not-a-listen': 'רשומות שאינן השמעות',
        other: 'המוזיאון לא קיבל אותן',
      },
      nothingLeftOut: 'שום דבר לא נשאר בחוץ.',
      files: 'קובץ אחר קובץ',
      fileColumn: 'קובץ',
      sizeColumn: 'גודל',
      resultColumn: 'תוצאה',
      fileRead: (accepted, rows) => `נכנסו ${accepted} מתוך ${rows} שורות`,
      statuses: {
        'no-usable-rows': 'אף שורה לא הייתה שמישה',
        'no-history': 'אין בו היסטוריית האזנה',
        'invalid-json': 'פגום: לא ניתן היה לקרוא אותו',
        backup: 'גיבוי של Nova, שוחזר במלואו',
        'invalid-backup': 'גיבוי פגום של Nova, נשאר בחוץ',
        'set-aside': 'נשאר בחוץ: גיבוי משוחזר לבדו',
      },
      unsupported: 'Nova לא קוראת את הפורמט הזה',
      emptyArchive: 'קובץ ZIP בלי היסטוריית האזנה',
      unreadableArchive: 'קובץ ZIP שלא ניתן היה לפתוח',
      unopened: (count, text) => (count === 1
        ? 'עוד קובץ אחד בתוך ה-ZIP נשאר סגור'
        : `עוד ${text} קבצים בתוך ה-ZIP נשארו סגורים`),
      unopenedWhy: 'לפי השם הם אינם היסטוריית האזנה, ולכן Nova לא פתחה אותם.',
      andMore: text => `ועוד ${text}`,
      sessions: (count, text) => (count === 1
        ? 'נמצא מפגש האזנה אחד למפת האמנים המחוברים.'
        : `נמצאו ${text} מפגשי האזנה למפת האמנים המחוברים.`),
      noSessions: 'לייבוא הזה אין מפה של אמנים מחוברים.',
      repeated: (count, text) => (count === 1
        ? 'שורה אחת היא עותק מדויק של אחרת. היא נספרת בסיכומים שלך; מפת האמנים משתמשת בכל אחת פעם אחת.'
        : `${text} שורות הן עותקים מדויקים של אחרות. הן נספרות בסיכומים שלך; מפת האמנים משתמשת בכל אחת פעם אחת.`),
    },
  },
};

export function importCopy(lang: Lang): ImportCopy {
  return pickLanguage(lang, COPY);
}
