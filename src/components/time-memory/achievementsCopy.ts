import { pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, isolate } from './roomText';

export function achievementsCopy(lang: Lang) {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const n = (value: number) => formatCount(value, lang);

  return {
    filterAria: t('Filter achievements by tier', 'Filtrar logros por nivel', 'סינון הישגים לפי דרגה'),
    viewDossier: t('View Dossier', 'Ver Expediente', 'פתח את תיק האמן'),

    headline: (plays: number, artist: string | null) => (artist
      ? t(
        `${n(plays)} plays, and ${isolate(artist)} leads them`,
        `${n(plays)} reproducciones, y ${isolate(artist)} va en cabeza`,
        `${n(plays)} השמעות, ו־${isolate(artist)} בראש`,
      )
      : t(`${n(plays)} plays`, `${n(plays)} reproducciones`, `${n(plays)} השמעות`)),
    wallSummary: (discs: number, years: number) => (years > 1
      ? t(
        `${discs} discs pressed from ${years} full years of listening. Each one names who earned it.`,
        `${discs} discos prensados con ${years} años completos de escucha. Cada uno dice quién se lo ganó.`,
        `${discs} תקליטים שהוטבעו מ־${years} שנים מלאות של האזנה. כל אחד אומר מי הרוויח אותו.`,
      )
      : t(
        `${discs} discs pressed from this archive. Each one names who earned it.`,
        `${discs} discos prensados con este archivo. Cada uno dice quién se lo ganó.`,
        `${discs} תקליטים שהוטבעו מהארכיון הזה. כל אחד אומר מי הרוויח אותו.`,
      )),
    discs: (count: number) => (count === 1
      ? t('1 disc', '1 disco', 'תקליט אחד')
      : t(`${count} discs`, `${count} discos`, `${count} תקליטים`)),
    points: (count: number) => t(`${n(count)} points`, `${n(count)} puntos`, `${n(count)} נקודות`),
    emptyTier: t(
      'No disc of this metal yet.',
      'Todavía no hay ningún disco de este metal.',
      'עדיין אין תקליט מהמתכת הזאת.',
    ),
    nextTier: (tier: string, at: string) => t(
      `${tier} starts at ${at}.`,
      `${tier} empieza en ${at}.`,
      `${tier}: החל מ־${at}.`,
    ),
    topTier: t('There is no higher metal.', 'No hay un metal más alto.', 'אין מתכת גבוהה יותר.'),

    pointsHeadline: (tier: string, points: number, total: number) => t(
      `${tier} discs bring ${n(points)} of ${n(total)} points`,
      `Los discos de nivel ${tier.toLocaleLowerCase('es')} dan ${n(points)} de ${n(total)} puntos`,
      `תקליטים בדרגת ${tier} נותנים ${n(points)} מתוך ${n(total)} נקודות`,
    ),
    rules: t(
      'The steps between metals are a rule of this game, the same for every archive. They do not measure how well anyone listens.',
      'Los escalones entre metales son una regla de este juego, igual para todos los archivos. No miden lo bien que escucha nadie.',
      'המדרגות בין המתכות הן כלל של המשחק הזה, זהה לכל ארכיון. הן לא מודדות כמה טוב מישהו מאזין.',
    ),

    deskHeadline: (share: number) => t(
      `There is music on ${n(share)}% of the observed days`,
      `Hay música en el ${n(share)}% de los días observados`,
      `יש מוזיקה ב־${n(share)}% מהימים שנצפו`,
    ),
    deskFallback: t('How this archive listens', 'Así escucha este archivo', 'כך הארכיון הזה מאזין'),
    deskBody: t(
      'Six faders, each with its own figure. They are counts, not grades, and a low one is not a fault.',
      'Seis faders, cada uno con su cifra. Son recuentos, no notas, y uno bajo no es un defecto.',
      'שישה פיידרים, לכל אחד נתון משלו. אלה ספירות, לא ציונים, ופיידר נמוך אינו חיסרון.',
    ),
    openAtlas: (artist: string) => t(
      `Open ${isolate(artist)} in the Atlas`,
      `Abrir ${isolate(artist)} en el Atlas`,
      `פתיחת ${isolate(artist)} באטלס`,
    ),
  };
}
