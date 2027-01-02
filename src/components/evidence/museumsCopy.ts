import { pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, isolate } from './stories';
import { museumName, type MuseumSide } from './museums';

/**
 * Every sentence of the museums room that is not computed in `museums.ts`.
 * It loads with the room, so a first visit never pays for it.
 */

const MUSEUM_COPY = {
  en: {
    intro: 'Upload a second listening history (yours or someone else\'s) and put both museums face to face: artist-name overlap, dominant moods and side-by-side metrics. Everything compares locally; the second file never replaces your active museum.',
    primaryMuseumLabel: 'Museum A · Your active museum',
    secondaryMuseumLabel: 'Museum B',
    secondaryPlaceholderTitle: 'Upload a second museum',
    secondaryPlaceholderBody: 'Drop a Nova backup, a Last.fm/Apple Music CSV, or a Spotify/YouTube/ListenBrainz JSON to compare against your active museum.',
    browseButton: 'Browse files',
    clearSecondaryButton: 'Remove museum B',
    processing: 'Processing the second museum...',
    topArtistLabel: 'Anchor artist',
    totalPlaysLabel: 'Total plays',
    overlapTitle: 'Artist-name overlap',
    overlapBody: (pct: string, shared: number) => `${pct}% overlap: ${shared} normalized keys appear in both museums.`,
    sharedArtistsLabel: 'Shared artist names',
    onlyInA: (label: string, count: string) => `Only in ${label}: ${count} ${count === '1' ? 'name' : 'names'}`,
    onlyInB: (label: string, count: string) => `Only in ${label}: ${count} ${count === '1' ? 'name' : 'names'}`,
    noOverlapArtists: 'No artist name appears in both museums yet.',
    metricsTitle: 'Side-by-Side Metrics',
    metricsHint: 'The percentage shows how much Museum B changes relative to Museum A for each metric.',
    moodTitle: 'Moods Face to Face',
    moodSameNarrative: (mood: string) => `Both museums share the same dominant emotional climate: ${mood}.`,
    moodDiffNarrative: (moodA: string, moodB: string) => `The museums diverge: A vibrates in ${moodA}, while B vibrates in ${moodB}.`,
  },
  es: {
    intro: 'Sube un segundo historial de escucha (tuyo o de otra persona) y enfrenta ambos museos: coincidencia de nombres de artista, moods dominantes y métricas lado a lado. Todo se compara localmente; el segundo archivo nunca reemplaza tu museo activo.',
    primaryMuseumLabel: 'Museo A · Tu museo activo',
    secondaryMuseumLabel: 'Museo B',
    secondaryPlaceholderTitle: 'Sube un segundo museo',
    secondaryPlaceholderBody: 'Arrastra un backup de Nova, un CSV de Last.fm/Apple Music o un JSON de Spotify/YouTube/ListenBrainz para comparar contra tu museo activo.',
    browseButton: 'Examinar archivos',
    clearSecondaryButton: 'Quitar museo B',
    processing: 'Procesando el segundo museo...',
    topArtistLabel: 'Artista ancla',
    totalPlaysLabel: 'Plays totales',
    overlapTitle: 'Coincidencia de nombres de artista',
    overlapBody: (pct: string, shared: number) => `${pct}% de coincidencia: ${shared} claves normalizadas aparecen en ambos museos.`,
    sharedArtistsLabel: 'Nombres compartidos',
    onlyInA: (label: string, count: string) => `Solo en ${label}: ${count} ${count === '1' ? 'nombre' : 'nombres'}`,
    onlyInB: (label: string, count: string) => `Solo en ${label}: ${count} ${count === '1' ? 'nombre' : 'nombres'}`,
    noOverlapArtists: 'Ningún nombre de artista se repite entre ambos museos todavía.',
    metricsTitle: 'Métricas Lado a Lado',
    metricsHint: 'El porcentaje muestra cuánto cambia el Museo B respecto al Museo A en cada métrica.',
    moodTitle: 'Moods Enfrentados',
    moodSameNarrative: (mood: string) => `Ambos museos comparten el mismo clima emocional dominante: ${mood}.`,
    moodDiffNarrative: (moodA: string, moodB: string) => `Los museos divergen: el A vibra en ${moodA}, mientras el B vibra en ${moodB}.`,
  },
  he: {
    intro: 'העלה היסטוריית האזנה שנייה — שלך או של אדם אחר — והשווה בין שני המוזיאונים: חפיפת שמות אמנים, מצבי רוח דומיננטיים ומדדים זה לצד זה. ההשוואה כולה מקומית; הקובץ השני לעולם אינו מחליף את המוזיאון הפעיל שלך.',
    primaryMuseumLabel: 'מוזיאון א׳ · המוזיאון הפעיל שלך',
    secondaryMuseumLabel: 'מוזיאון ב׳',
    secondaryPlaceholderTitle: 'העלה מוזיאון שני',
    secondaryPlaceholderBody: 'שחרר גיבוי של Nova, קובץ CSV של Last.fm או Apple Music, או קובץ JSON של Spotify, YouTube או ListenBrainz כדי להשוות מול המוזיאון הפעיל שלך.',
    browseButton: 'עיין בקבצים',
    clearSecondaryButton: 'הסר את מוזיאון ב׳',
    processing: 'מעבד את המוזיאון השני...',
    topArtistLabel: 'אמן עוגן',
    totalPlaysLabel: 'סך ההשמעות',
    overlapTitle: 'חפיפת שמות אמנים',
    overlapBody: (pct: string, shared: number) => `${pct}% חפיפה: ${shared} מפתחות מנורמלים מופיעים בשני המוזיאונים.`,
    sharedArtistsLabel: 'שמות אמנים משותפים',
    onlyInA: (label: string, count: string) => `רק אצל ${label}: ${count === '1' ? 'שם אחד' : `${count} שמות`}`,
    onlyInB: (label: string, count: string) => `רק אצל ${label}: ${count === '1' ? 'שם אחד' : `${count} שמות`}`,
    noOverlapArtists: 'עדיין אין שם אמן שמופיע בשני המוזיאונים.',
    metricsTitle: 'מדדים זה לצד זה',
    metricsHint: 'האחוז מראה עד כמה מוזיאון ב׳ שונה ממוזיאון א׳ בכל מדד.',
    moodTitle: 'השוואת מצבי רוח',
    moodSameNarrative: (mood: string) => `שני המוזיאונים חולקים את אותו אקלים רגשי דומיננטי: ${mood}.`,
    moodDiffNarrative: (moodA: string, moodB: string) => `המוזיאונים מתפצלים: האקלים של מוזיאון א׳ הוא ${moodA}, ואילו האקלים של מוזיאון ב׳ הוא ${moodB}.`,
  },
};

const VISITOR_COPY = {
  en: {
    flagshipLabel: "Kevin's public flagship",
    loadingFlagship: "Opening Kevin's public museum for comparison…",
    loadFlagship: "Compare with Kevin's public museum",
    flagshipReady: 'Public reference',
    flagshipError: "Kevin's public museum could not be loaded. Your private archive is unchanged.",
    fullScope: (artistsA: string, artistsB: string) =>
      `Complete catalog coverage · ${artistsA} vs ${artistsB} normalized artist-name keys`,
    partialScope: (comparedA: string, archiveA: string, comparedB: string, archiveB: string) =>
      `Visible scope only · ${comparedA}/${archiveA} vs ${comparedB}/${archiveB} artist-name entries. The percentage does not describe the complete archives.`,
  },
  es: {
    flagshipLabel: 'Museo público de Kevin',
    loadingFlagship: 'Abriendo el museo público de Kevin para comparar…',
    loadFlagship: 'Comparar con el museo público de Kevin',
    flagshipReady: 'Referencia pública',
    flagshipError: 'No se pudo cargar el museo público de Kevin. Tu archivo privado no cambió.',
    fullScope: (artistsA: string, artistsB: string) =>
      `Cobertura completa · ${artistsA} vs ${artistsB} claves normalizadas de nombres de artista`,
    partialScope: (comparedA: string, archiveA: string, comparedB: string, archiveB: string) =>
      `Alcance visible solamente · ${comparedA}/${archiveA} vs ${comparedB}/${archiveB} entradas de nombres de artista. El porcentaje no describe los archivos completos.`,
  },
  he: {
    flagshipLabel: 'המוזיאון הציבורי של Kevin',
    loadingFlagship: 'פותחים את המוזיאון הציבורי של Kevin לצורך השוואה…',
    loadFlagship: 'השוואה למוזיאון הציבורי של Kevin',
    flagshipReady: 'נקודת ייחוס ציבורית',
    flagshipError: 'לא ניתן היה לטעון את המוזיאון הציבורי של Kevin. הארכיון הפרטי שלך לא השתנה.',
    fullScope: (artistsA: string, artistsB: string) =>
      `כיסוי קטלוג מלא · ${artistsA} מול ${artistsB} מפתחות מנורמלים של שמות אמנים`,
    partialScope: (comparedA: string, archiveA: string, comparedB: string, archiveB: string) =>
      `טווח גלוי בלבד · ${comparedA}/${archiveA} מול ${comparedB}/${archiveB} רשומות שמות אמנים. האחוז אינו מתאר את הארכיונים המלאים.`,
  },
};

/** What a record played, in words: "1 play" and "728 plays" both have to read well. */
function playsIn(plays: number, lang: Lang): string {
  const count = formatCount(plays, lang);
  return pickLanguage(lang, {
    en: plays === 1 ? '1 play' : `${count} plays`,
    es: plays === 1 ? '1 reproducción' : `${count} reproducciones`,
    he: plays === 1 ? 'השמעה אחת' : `${count} השמעות`,
  });
}

const STAGE_COPY = {
  en: {
    recordNote: (kind: 'album' | 'track', plays: string) => `The most played ${kind === 'album' ? 'record' : 'song'} here, ${plays}`,
    noRecord: 'No record or song is on file, so the sleeve carries the artist\'s name',
    blankMuseum: 'Nothing has played here yet',
    openArtist: (name: string) => `Open the ${isolate(name)} room`,
    dropHere: 'Let go of the file here',
    ready: (label: string) => `Museum B is ready: ${label}`,
    shared: (count: number, complete: boolean): string => (complete
      ? count === 1 ? 'artist plays in both museums' : 'artists play in both museums'
      : count === 1 ? 'name on view plays in both museums' : 'names on view play in both museums'),
    couplesNote: 'Each pair is one artist: their most played record or song in museum A beside the one in museum B.',
  },
  es: {
    recordNote: (kind: 'album' | 'track', plays: string) => `${kind === 'album' ? 'El disco más oído' : 'La canción más oída'} aquí, ${plays}`,
    noRecord: 'No hay discos ni canciones guardadas, así que la funda lleva el nombre del artista',
    blankMuseum: 'Aquí todavía no ha sonado nada',
    openArtist: (name: string) => `Abrir la sala de ${isolate(name)}`,
    dropHere: 'Suelta el archivo aquí',
    ready: (label: string) => `El museo B está listo: ${label}`,
    shared: (count: number, complete: boolean): string => (complete
      ? count === 1 ? 'artista suena en los dos museos' : 'artistas suenan en los dos museos'
      : count === 1 ? 'nombre a la vista suena en los dos museos' : 'nombres a la vista suenan en los dos museos'),
    couplesNote: 'Cada pareja es un mismo artista: su disco o canción más oída en el museo A junto a la del museo B.',
  },
  he: {
    recordNote: (kind: 'album' | 'track', plays: string) => `${kind === 'album' ? 'האלבום' : 'השיר'} המושמע ביותר כאן, ${plays}`,
    noRecord: 'אין כאן אלבומים או שירים שמורים, ולכן על העטיפה מופיע שם האמן',
    blankMuseum: 'כאן עדיין לא הושמע דבר',
    openArtist: (name: string) => `לחדר של ${isolate(name)}`,
    dropHere: 'אפשר לשחרר כאן את הקובץ',
    ready: (label: string) => `מוזיאון ב׳ מוכן: ${label}`,
    shared: (count: number, complete: boolean): string => (complete
      ? count === 1 ? 'אמן שמושמע בשני המוזיאונים' : 'אמנים שמושמעים בשני המוזיאונים'
      : count === 1 ? 'שם מוצג שמושמע בשני המוזיאונים' : 'שמות מוצגים שמושמעים בשני המוזיאונים'),
    couplesNote: 'כל זוג הוא אמן אחד: האלבום או השיר המושמע ביותר שלו במוזיאון א׳ לצד זה של מוזיאון ב׳.',
  },
};

const FIGURE_COPY = {
  en: {
    barsPlays: 'Each bar is a number of plays, on one scale for both sides.',
    barsShare: (big: string, small: string, factor: string) => `There are at least ${factor} times as many plays in ${big} as in ${small}, so each bar shows how much of its own museum an artist takes up.`,
    covers: 'At each end stands the artist\'s most played record in that museum, or a song when there is no record on file. A sleeve without a picture prints the name.',
    firstOnly: (shown: number) => `The chart shows the ${shown} with the most plays across both museums.`,
    scopeComplete: 'Both museums brought their full list of artists, so nothing they share is left out.',
    scopePartial: 'At least one museum only brought its most played names, so they may share more artists than you see here.',
    openTable: 'See these numbers in a table',
    tableLabel: 'Shared artists table, scrolls sideways',
    artist: 'Artist',
    plays: (museum: string) => `Plays in ${museum}`,
    part: (museum: string) => `Part of ${museum}`,
    top: (museum: string) => `Most played in ${museum}`,
    missing: 'Not on file',
  },
  es: {
    barsPlays: 'Cada barra son reproducciones, con la misma escala a los dos lados.',
    barsShare: (big: string, small: string, factor: string) => `El ${big} tiene al menos ${factor} veces las reproducciones del ${small}, así que cada barra muestra qué parte de su propio museo ocupa cada artista.`,
    covers: 'En cada extremo está el disco del artista que más suena en ese museo, o una canción si no hay ningún disco suyo. Una funda sin foto lleva el nombre impreso.',
    firstOnly: (shown: number) => `La gráfica muestra los ${shown} que más suenan sumando los dos museos.`,
    scopeComplete: 'Los dos museos trajeron su lista completa de artistas, así que no falta ninguna coincidencia.',
    scopePartial: 'Al menos un museo solo trajo sus nombres más oídos, así que puede haber más artistas en común de los que ves aquí.',
    openTable: 'Ver estos números en una tabla',
    tableLabel: 'Tabla de artistas en común, se desplaza hacia los lados',
    artist: 'Artista',
    plays: (museum: string) => `Reproducciones en el ${museum}`,
    part: (museum: string) => `Parte del ${museum}`,
    top: (museum: string) => `Lo más oído en el ${museum}`,
    missing: 'Sin registro',
  },
  he: {
    barsPlays: 'כל פס הוא מספר השמעות, באותו קנה מידה בשני הצדדים.',
    barsShare: (big: string, small: string, factor: string) => `מספר ההשמעות ב${big} גדול לפחות פי ${factor} מזה שב${small}, ולכן כל פס מראה איזה חלק מהמוזיאון שלו תופס כל אמן.`,
    covers: 'בכל קצה מופיע האלבום המושמע ביותר של האמן באותו מוזיאון, או שיר כשאין אלבום שמור. על עטיפה בלי תמונה מודפס השם.',
    firstOnly: (shown: number) => `התרשים מציג את ${shown} האמנים עם הכי הרבה השמעות בשני המוזיאונים יחד.`,
    scopeComplete: 'שני המוזיאונים הביאו את רשימת האמנים המלאה שלהם, ולכן לא חסרה כאן אף התאמה.',
    scopePartial: 'לפחות אחד המוזיאונים הביא רק את השמות המושמעים ביותר שלו, ולכן ייתכנו אמנים משותפים נוספים שלא מופיעים כאן.',
    openTable: 'להצגת המספרים בטבלה',
    tableLabel: 'טבלת האמנים המשותפים, נגללת לצדדים',
    artist: 'אמן',
    plays: (museum: string) => `השמעות ב${museum}`,
    part: (museum: string) => `חלק מ${museum}`,
    top: (museum: string) => `המושמע ביותר ב${museum}`,
    missing: 'לא רשום',
  },
};

const DETAIL_COPY = {
  en: {
    meetingTable: (name: string) => `${isolate(name)} in each museum`,
    detail: 'Detail',
    rows: {
      plays: 'Plays', part: 'Part of the museum', place: 'Place', led: 'Led the year',
      record: 'Top record', song: 'Top song', songs: 'Songs in the top 100',
    },
    noYear: 'No year',
    members: 'In the band:',
    active: (begin: number, end: number | null) => (end ? `active ${begin} to ${end}` : `active since ${begin}`),
    moodShare: (pct: number, artists: number) => (artists === 1
      ? `${pct}% of the plays of its only artist`
      : `${pct}% of the plays of its ${artists} most played artists`),
    moodFaces: (): string => 'Carried by',
    spellings: 'Names are what is compared, so an artist written two ways can stand on both sides.',
    moodNote: 'The mood comes from the genre of each artist, not from the sound itself or from how anyone felt.',
    moodMissing: 'There are no artists to read a mood from',
    moodNothing: 'There are no two moods to compare yet',
    activeDays: 'Days with plays',
    change: 'Museum B against museum A',
  },
  es: {
    meetingTable: (name: string) => `${isolate(name)} en cada museo`,
    detail: 'Detalle',
    rows: {
      plays: 'Reproducciones', part: 'Parte del museo', place: 'Puesto', led: 'Lideró',
      record: 'Disco más oído', song: 'Canción más oída', songs: 'Canciones en el top 100',
    },
    noYear: 'Ningún año',
    members: 'En la banda:',
    active: (begin: number, end: number | null) => (end ? `en activo de ${begin} a ${end}` : `en activo desde ${begin}`),
    moodShare: (pct: number, artists: number) => (artists === 1
      ? `${pct} % de lo que suena de su único artista`
      : `${pct} % de lo que suena de sus ${artists} artistas más oídos`),
    moodFaces: (artists: number): string => (artists === 1 ? 'Lo sostiene' : 'Lo sostienen'),
    spellings: 'Se comparan nombres, así que un artista escrito de dos formas puede salir en los dos lados.',
    moodNote: 'El mood sale del género de cada artista, no del sonido ni de lo que sintió nadie.',
    moodMissing: 'No hay artistas de los que leer un mood',
    moodNothing: 'Todavía no hay dos moods que comparar',
    activeDays: 'Días con música',
    change: 'Museo B respecto al museo A',
  },
  he: {
    meetingTable: (name: string) => `${isolate(name)} בכל מוזיאון`,
    detail: 'פרט',
    rows: {
      plays: 'השמעות', part: 'חלק מהמוזיאון', place: 'מקום', led: 'הוביל את שנת',
      record: 'האלבום המושמע ביותר', song: 'השיר המושמע ביותר', songs: 'שירים ב־100 המובילים',
    },
    noYear: 'אף שנה',
    members: 'בלהקה:',
    active: (begin: number, end: number | null) => (end ? `פעילות מ־${begin} עד ${end}` : `פעילות מאז ${begin}`),
    moodShare: (pct: number, artists: number) => (artists === 1
      ? `${pct}% מההשמעות של האמן היחיד בו`
      : `${pct}% מההשמעות של ${artists} האמנים המושמעים ביותר בו`),
    moodFaces: (): string => 'נשען על',
    spellings: 'ההשוואה היא בין שמות, ולכן אמן שנכתב בשתי צורות יכול להופיע בשני הצדדים.',
    moodNote: 'מצב הרוח נגזר מהז׳אנר של כל אמן, לא מהצליל עצמו ולא ממה שמישהו הרגיש.',
    moodMissing: 'אין אמנים שאפשר לגזור מהם מצב רוח',
    moodNothing: 'עדיין אין שני מצבי רוח להשוות',
    activeDays: 'ימים עם השמעות',
    change: 'מוזיאון ב׳ ביחס למוזיאון א׳',
  },
};

/** All the words of the room in the reader's language. */
export function museumsCopy(lang: Lang) {
  return {
    ...pickLanguage(lang, MUSEUM_COPY),
    visitor: pickLanguage(lang, VISITOR_COPY),
    stage: pickLanguage(lang, STAGE_COPY),
    figure: pickLanguage(lang, FIGURE_COPY),
    detail: pickLanguage(lang, DETAIL_COPY),
    playsIn: (plays: number) => playsIn(plays, lang),
    side: (side: MuseumSide) => museumName(side, lang),
  };
}

export type MuseumsCopy = ReturnType<typeof museumsCopy>;
