import { pickLanguage, type Lang } from '../../utils/i18n';
import type { DayMemory } from './dayMemories';
import { formatCount, formatDuration, isolate, joinList } from './roomText';

export type Evidence = 'observed' | 'derived' | 'unavailable';

export interface OnThisDayCopy {
  eyebrow: string;
  intro: string;
  previousDay: string;
  nextDay: string;
  today: string;
  showingDay: (date: string) => string;
  evidence: Record<Evidence, string>;
  yearsTitle: string;
  yearsBody: string;
  playsUnit: string;
  silentDay: string;
  totalAcrossYears: (plays: string, years: number) => string;
  loudestYear: (year: number) => string;
  yearsUnavailable: string;
  firstTitle: string;
  firstBody: string;
  firstPlayedIn: (year: number) => string;
  yearsAgo: (years: number) => string;
  playsSince: (plays: string) => string;
  archiveStartNote: string;
  openArtist: (name: string) => string;
  noFirstToday: string;
  upcomingTitle: string;
  inDays: (days: number) => string;
  firstUnavailable: string;
  firstUnavailableBody: string;
  loopsTitle: string;
  loopsBody: string;
  loopCount: (count: number) => string;
  noLoops: string;
  method: {
    eyebrow: string;
    title: string;
    subtitle: string;
    observedPeriod: string;
    firstListenNames: string;
    points: ReadonlyArray<{ title: string; tag: string; body: string }>;
  };
}

/** Fixed wording of the room, reviewed in the three languages. */
const ROOM_COPY: Record<Lang, OnThisDayCopy> = {
  es: {
    eyebrow: 'En un día como hoy',
    intro: 'Cada año tiene su versión de esta fecha. Esto es lo que el archivo escuchó en ella.',
    previousDay: 'Día anterior',
    nextDay: 'Día siguiente',
    today: 'Hoy',
    showingDay: date => `Mostrando el ${date}`,
    evidence: { observed: 'Observado', derived: 'Derivado', unavailable: 'No disponible' },
    yearsTitle: 'Esta fecha, año por año',
    yearsBody: 'Reproducciones registradas en este día del calendario en cada año observado. Un año fuera del periodo del archivo se omite; no cuenta como cero.',
    playsUnit: 'reproducciones',
    silentDay: 'en silencio',
    totalAcrossYears: (plays, years) => `${plays} reproducciones en ${years} ${years === 1 ? 'año' : 'años'}`,
    loudestYear: year => `Año más intenso: ${year}`,
    yearsUnavailable: 'Este archivo no tiene reproducciones por día, así que esta fecha no se puede leer año por año.',
    firstTitle: 'Primeras escuchas en este día',
    firstBody: 'Artistas cuya primera reproducción contada en este archivo cae en esta fecha.',
    firstPlayedIn: year => `Primera vez en ${year}`,
    yearsAgo: years => (years <= 0 ? 'este año' : years === 1 ? 'hace 1 año' : `hace ${years} años`),
    playsSince: plays => `${plays} reproducciones desde entonces`,
    archiveStartNote: 'Dentro del primer mes del archivo: la escucha pudo empezar antes.',
    openArtist: name => `Abrir a ${name} en el Atlas`,
    noFirstToday: 'Ninguna primera escucha de este archivo cae en esta fecha.',
    upcomingTitle: 'Próximamente esta semana',
    inDays: days => (days === 1 ? 'mañana' : `en ${days} días`),
    firstUnavailable: 'Las fechas de primera escucha todavía no forman parte de este archivo.',
    firstUnavailableBody: 'Los museos que importas en este navegador las calculan localmente. La exposición pública las mostrará cuando su instantánea se recompile y se revisen sus fechas exactas.',
    loopsTitle: 'Picos de repetición en este día',
    loopsBody: 'Loops de un solo día del top 50 curado del archivo que cayeron en esta fecha.',
    loopCount: count => `${count}× en un día`,
    noLoops: 'Ninguno de los picos de repetición curados cae en esta fecha.',
    method: {
      eyebrow: 'Método',
      title: 'Cómo se lee este día',
      subtitle: 'Cuatro capas, cada una con su propia clase de evidencia.',
      observedPeriod: 'Periodo observado',
      firstListenNames: 'Artistas con primera escucha',
      points: [
        { title: 'Reproducciones por año', tag: 'Observado', body: 'Contadas desde las reproducciones por día, en el calendario local con el que se compiló el archivo.' },
        { title: 'Primeras escuchas', tag: 'Derivado', body: 'La primera reproducción contada por nombre exacto de artista. No ve la escucha anterior al inicio del archivo y no fusiona variantes del nombre.' },
        { title: 'Sesiones largas', tag: 'Observado', body: 'Las 50 sesiones más largas del archivo, con el día en que empezaron en horario universal (UTC).' },
        { title: 'Picos de repetición', tag: 'Observado', body: 'Solo se revisan los 50 loops de un día curados del archivo, así que una fecha tranquila puede tener loops más pequeños.' },
      ],
    },
  },
  en: {
    eyebrow: 'On this day',
    intro: 'Every year has a version of this date. Here is what the archive heard on it.',
    previousDay: 'Previous day',
    nextDay: 'Next day',
    today: 'Today',
    showingDay: date => `Showing ${date}`,
    evidence: { observed: 'Observed', derived: 'Derived', unavailable: 'Unavailable' },
    yearsTitle: 'This date, year by year',
    yearsBody: 'Plays recorded on this calendar day in every observed year. A year outside the archive period is left out, not counted as zero.',
    playsUnit: 'plays',
    silentDay: 'silent',
    totalAcrossYears: (plays, years) => `${plays} plays across ${years} ${years === 1 ? 'year' : 'years'}`,
    loudestYear: year => `Loudest year: ${year}`,
    yearsUnavailable: 'This archive has no day-level plays, so this date cannot be read year by year.',
    firstTitle: 'First listens on this day',
    firstBody: 'Artists whose earliest counted play in this archive falls on this date.',
    firstPlayedIn: year => `First played in ${year}`,
    yearsAgo: years => (years <= 0 ? 'this year' : years === 1 ? '1 year ago' : `${years} years ago`),
    playsSince: plays => `${plays} plays since`,
    archiveStartNote: 'Within the archive’s first month: listening may have started earlier.',
    openArtist: name => `Open ${name} in the Atlas`,
    noFirstToday: 'No first listen in this archive falls on this date.',
    upcomingTitle: 'Coming up this week',
    inDays: days => (days === 1 ? 'tomorrow' : `in ${days} days`),
    firstUnavailable: 'First-listen dates are not part of this archive yet.',
    firstUnavailableBody: 'Museums you import in this browser compute them locally. The public exhibition will show them once its snapshot is recompiled and its exact dates are reviewed.',
    loopsTitle: 'Repeat peaks on this day',
    loopsBody: 'Single-day loops from the archive’s curated top 50 that landed on this date.',
    loopCount: count => `${count}× in one day`,
    noLoops: 'None of the curated repeat peaks fall on this date.',
    method: {
      eyebrow: 'Method',
      title: 'How this day is read',
      subtitle: 'Four layers, each with its own evidence class.',
      observedPeriod: 'Observed period',
      firstListenNames: 'Artists with a first listen',
      points: [
        { title: 'Plays per year', tag: 'Observed', body: 'Counted from day-level plays in the local calendar the archive was compiled in.' },
        { title: 'First listens', tag: 'Derived', body: 'The earliest counted play per exact artist name. It cannot see listening before the archive began, and name variants are not merged.' },
        { title: 'Long sessions', tag: 'Observed', body: 'The archive’s 50 longest sessions, on the day they began in universal time (UTC).' },
        { title: 'Repeat peaks', tag: 'Observed', body: 'Only the archive’s curated top 50 single-day loops are checked, so a quiet date can still hold smaller loops.' },
      ],
    },
  },
  he: {
    eyebrow: 'ביום זה',
    intro: 'לכל שנה יש גרסה משלה לתאריך הזה. זה מה שהארכיון שמע בו.',
    previousDay: 'היום הקודם',
    nextDay: 'היום הבא',
    today: 'היום',
    showingDay: date => `מוצג: ${date}`,
    evidence: { observed: 'נצפה', derived: 'נגזר', unavailable: 'לא זמין' },
    yearsTitle: 'התאריך הזה, שנה אחר שנה',
    yearsBody: 'השמעות שנרשמו ביום הזה בלוח השנה בכל שנה נצפית. שנה שמחוץ לתקופת הארכיון אינה מוצגת, ואינה נספרת כאפס.',
    playsUnit: 'השמעות',
    silentDay: 'שקט',
    totalAcrossYears: (plays, years) => `${plays} השמעות לאורך ${years === 1 ? 'שנה אחת' : years === 2 ? 'שנתיים' : `${years} שנים`}`,
    loudestYear: year => `השנה העמוסה ביותר: ${year}`,
    yearsUnavailable: 'בארכיון הזה אין השמעות ברמת היום, ולכן אי אפשר לקרוא את התאריך הזה שנה אחר שנה.',
    firstTitle: 'האזנות ראשונות ביום זה',
    firstBody: 'אמנים שההשמעה הראשונה שלהם שנספרה בארכיון הזה חלה בתאריך הזה.',
    firstPlayedIn: year => `הושמע לראשונה ב־${year}`,
    yearsAgo: years => (years <= 0 ? 'השנה' : years === 1 ? 'לפני שנה' : years === 2 ? 'לפני שנתיים' : `לפני ${years} שנים`),
    playsSince: plays => `${plays} השמעות מאז`,
    archiveStartNote: 'בחודש הראשון של הארכיון: ייתכן שההאזנה התחילה קודם.',
    openArtist: name => `פתיחת ${name} באטלס`,
    noFirstToday: 'אף האזנה ראשונה בארכיון הזה לא חלה בתאריך הזה.',
    upcomingTitle: 'בקרוב השבוע',
    inDays: days => (days === 1 ? 'מחר' : days === 2 ? 'בעוד יומיים' : `בעוד ${days} ימים`),
    firstUnavailable: 'תאריכי ההאזנה הראשונה עדיין אינם חלק מהארכיון הזה.',
    firstUnavailableBody: 'מוזיאונים שמייבאים בדפדפן הזה מחשבים אותם באופן מקומי. התערוכה הציבורית תציג אותם אחרי שתמונת המצב שלה תקומפל מחדש והתאריכים המדויקים ייבדקו.',
    loopsTitle: 'שיאי חזרה ביום זה',
    loopsBody: 'לופים של יום אחד מתוך 50 המובילים שנבחרו בארכיון, שחלו בתאריך הזה.',
    loopCount: count => `${count}× ביום אחד`,
    noLoops: 'אף אחד משיאי החזרה שנבחרו לא חל בתאריך הזה.',
    method: {
      eyebrow: 'שיטה',
      title: 'איך היום הזה נקרא',
      subtitle: 'ארבע שכבות, ולכל אחת סוג ראיות משלה.',
      observedPeriod: 'התקופה הנצפית',
      firstListenNames: 'אמנים עם האזנה ראשונה',
      points: [
        { title: 'השמעות לפי שנה', tag: 'נצפה', body: 'נספרות מההשמעות ברמת היום, לפי לוח השנה המקומי שבו הארכיון קומפל.' },
        { title: 'האזנות ראשונות', tag: 'נגזר', body: 'ההשמעה הראשונה שנספרה לכל שם אמן מדויק. היא אינה רואה האזנה שקדמה לתחילת הארכיון, וגרסאות שונות של שם אינן מאוחדות.' },
        { title: 'סשנים ארוכים', tag: 'נצפה', body: '50 הסשנים הארוכים ביותר בארכיון, לפי היום שבו התחילו בשעון העולמי (UTC).' },
        { title: 'שיאי חזרה', tag: 'נצפה', body: 'נבדקים רק 50 הלופים של יום אחד שנבחרו בארכיון, ולכן גם בתאריך שקט עשויים להיות לופים קטנים יותר.' },
      ],
    },
  },
};

/** Sentences that are computed from what the archive kept for a date. */
export function onThisDayCopy(lang: Lang) {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const n = (value: number) => formatCount(value, lang);
  const plays = (value: number) => (value === 1
    ? t('1 play', '1 reproducción', 'השמעה אחת')
    : t(`${n(value)} plays`, `${n(value)} reproducciones`, `${n(value)} השמעות`));

  return {
    ...pickLanguage(lang, ROOM_COPY),
    plays,

    memoryHeadline: (memory: DayMemory) => {
      const artist = isolate(memory.artist);
      const title = isolate(memory.title);
      switch (memory.kind) {
        case 'loop':
          return t(
            `${title} played ${n(memory.amount)} times on this day in ${memory.year}`,
            `${title} sonó ${n(memory.amount)} veces este día de ${memory.year}`,
            `השיר ${title} הושמע ${n(memory.amount)} פעמים ביום הזה ב־${memory.year}`,
          );
        case 'session': {
          const length = formatDuration(memory.amount, lang);
          return t(
            `A session of ${length} began on this day in ${memory.year}, led by ${artist}`,
            `Este día de ${memory.year} empezó una sesión de ${length} con ${artist} al frente`,
            `ביום הזה ב־${memory.year} התחיל סשן של ${length}, ובראשו ${artist}`,
          );
        }
        default:
          return t(
            `This day was loudest in ${memory.year}, with ${plays(memory.amount)}`,
            `Este día sonó más que nunca en ${memory.year}, con ${plays(memory.amount)}`,
            `היום הזה היה העמוס ביותר ב־${memory.year}, עם ${plays(memory.amount)}`,
          );
      }
    },
    silentHeadline: t(
      'No year of this archive has music on this day',
      'Ningún año de este archivo tiene música en este día',
      'באף שנה בארכיון הזה אין מוזיקה ביום הזה',
    ),
    noDaysHeadline: t(
      'This archive does not keep single days',
      'Este archivo no guarda los días sueltos',
      'הארכיון הזה לא שומר ימים בודדים',
    ),
    memoryCaption: (memory: DayMemory) => {
      const artist = isolate(memory.artist);
      const title = isolate(memory.title);
      if (memory.kind === 'year') {
        const sleeve = memory.title === memory.artist ? '' : ` ${t(
          `On the sleeve: ${title}.`,
          `En la funda: ${title}.`,
          `על העטיפה: ${title}.`,
        )}`;
        return t(
          `${artist} led the whole of ${memory.year}. The archive does not say who played on this one day.`,
          `${artist} lideró todo ${memory.year}. El archivo no dice quién sonó en este día concreto.`,
          `${artist} בראש שנת ${memory.year} כולה. הארכיון לא מציין מי הושמע ביום הבודד הזה.`,
        ) + sleeve;
      }
      return memory.title === memory.artist
        ? artist
        : t(`${title}, by ${artist}`, `${title}, de ${artist}`, `${title}, מאת ${artist}`);
    },

    artistHeadline: (artist: string, rank: number | null, artists: number, ranked: number) => (rank === null
      ? t(
        `${isolate(artist)} is outside the top ${ranked} and still had a day`,
        `${isolate(artist)} no está entre los ${ranked} primeros y aun así tuvo su día`,
        `${isolate(artist)}: מחוץ ל־${ranked} הראשונים, ועדיין עם יום משלהם`,
      )
      : t(
        `${isolate(artist)} ranks number ${rank} among ${n(artists)} artists`,
        `${isolate(artist)} es el número ${rank} entre ${n(artists)} artistas`,
        `${isolate(artist)}: מקום ${rank} מתוך ${n(artists)} אמנים`,
      )),

    yearsHeadline: (heard: number, total: number) => (heard === total
      ? t(
        `Every observed year has music on this day`,
        `Todos los años observados tienen música este día`,
        `בכל השנים שנצפו יש מוזיקה ביום הזה`,
      )
      : t(
        `${heard} of ${total} years have music on this day`,
        `${heard} de ${total} años tienen música este día`,
        `ב־${heard} מתוך ${total} השנים יש מוזיקה ביום הזה`,
      )),
    yearLeaders: t(
      'The cover under each year belongs to the artist who led that whole year.',
      'La portada bajo cada año es del artista que lideró ese año entero.',
      'העטיפה מתחת לכל שנה היא של האמן שהוביל את השנה כולה.',
    ),

    keptHeadline: (loops: number, sessions: number) => {
      const parts = [
        loops === 0 ? null : loops === 1
          ? t('1 loop', '1 loop', 'לופ אחד')
          : t(`${loops} loops`, `${loops} loops`, `${loops} לופים`),
        sessions === 0 ? null : sessions === 1
          ? t('1 long session', '1 sesión larga', 'סשן ארוך אחד')
          : t(`${sessions} long sessions`, `${sessions} sesiones largas`, `${sessions} סשנים ארוכים`),
      ].filter((part): part is string => part !== null);
      const list = joinList(parts, lang);
      return t(`This date holds ${list}`, `Esta fecha guarda ${list}`, `התאריך הזה שומר ${list}`);
    },
    sessionFacts: (minutes: number, tracks: number, artists: number) => t(
      `${formatDuration(minutes, lang)}, ${n(tracks)} songs by ${n(artists)} artists`,
      `${formatDuration(minutes, lang)}, ${n(tracks)} canciones de ${n(artists)} artistas`,
      `${formatDuration(minutes, lang)}, ${n(tracks)} שירים של ${n(artists)} אמנים`,
    ),
    sessionLed: (artist: string) => t(
      `Long session led by ${isolate(artist)}`,
      `Sesión larga con ${isolate(artist)} al frente`,
      `סשן ארוך ובראשו ${isolate(artist)}`,
    ),

    nearestTitle: t(
      'The closest loops on the calendar',
      'Los loops más cercanos en el calendario',
      'הלופים הקרובים ביותר בלוח השנה',
    ),
    distance: (daysAway: number) => {
      const days = Math.abs(daysAway);
      const span = days === 1
        ? t('1 day', '1 día', 'יום')
        : days === 2 ? t('2 days', '2 días', 'יומיים') : t(`${days} days`, `${days} días`, `${days} ימים`);
      return daysAway < 0
        ? t(`${span} before`, `${span} antes`, `${span} לפני`)
        : t(`${span} after`, `${span} después`, `${span} אחרי`);
    },
    goToDay: (date: string, title: string, artist: string) => t(
      `Go to ${date}: ${isolate(title)}, ${isolate(artist)}`,
      `Ir al ${date}: ${isolate(title)}, ${isolate(artist)}`,
      `מעבר אל ${date}: ${isolate(title)}, ${isolate(artist)}`,
    ),
    timesIn: (count: number, year: number) => t(
      `${n(count)} times in ${year}`,
      `${n(count)} veces en ${year}`,
      `${n(count)} פעמים ב־${year}`,
    ),

    firstHeadline: (artists: number) => (artists === 1
      ? t(
        'One artist was heard for the first time on this day',
        'Un artista sonó por primera vez en este día',
        'אמן אחד הושמע לראשונה ביום הזה',
      )
      : t(
        `${artists} artists were heard for the first time on this day`,
        `${artists} artistas sonaron por primera vez en este día`,
        `${artists} אמנים הושמעו לראשונה ביום הזה`,
      )),
  };
}
