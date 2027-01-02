import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  Clock,
  Database,
  Disc,
  FileUp,
  Headphones,
  History,
  LibraryBig,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { MusicDnaData } from '../types';
import CountUpCmp from './CountUp';
import { useApp } from '../context/AppContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import AnimatedParticles from './AnimatedParticles';
import ArtistAvatar, { getOpenKnowledgeArtistImageUrl } from './ArtistAvatar';
import CoverArt from './CoverArt';
import CreatorCvLink from './CreatorCvLink';
import NovaMark from './NovaMark';
import { paintMoodArt } from './MoodArtCanvas';
import { buildCoreEmotionalMapProfile } from '../engines/moodCore';
import { buildArchetypes } from '../utils/identityEngine';
import { playMuseumSound, type MuseumSoundCue } from '../audio/sonicFeedback';
import { deriveSourceSummary, getSourceTelemetry, type SourceTelemetryId } from '../utils/analytics';
import { localeFor, pickLanguage, type Lang } from '../utils/i18n';
import {
  getLocalDayKey,
  selectDailyArtistSatellites,
  type HeroConstellationArtist,
} from '../utils/heroArtistConstellation';
import { DEFAULT_MOTION_MODE, type MotionMode } from './museumVisualIdentity';
import ListeningTerrain, { TerrainReader } from './hero/ListeningTerrain';
import { buildHeroHorizonSeries, buildHeroRanges } from './hero/heroHorizonSeries';
import { createTerrainFocusStore, peakIndex } from './hero/terrainFocus';
import CoverStories from './hero/CoverStories';
import NovaReleaseStory, { NOVA_RELEASE_STORY_ID } from './hero/NovaReleaseStory';
import {
  CURRENT_NOVA_RELEASE,
  type NovaReleaseStatus,
} from '../releases/releaseHistory';
import './HeroSection.css';

interface HeroSectionProps {
  data: MusicDnaData;
  onEnter: () => void;
  onOpenTour?: () => void;
  onUpload: () => void;
  /** Distinguishes an uploaded/restored archive from the bundled demo museum. */
  isPersonalArchive?: boolean;
  /** True only after IndexedDB confirms that this exact active archive was saved. */
  isArchivePersisted?: boolean;
  /** Opens the AI Assistant tab; the welcome card's "Launch Chat Console" CTA needs it. */
  onOpenAssistant?: () => void;
  /** Opens the selected artist in the host app's artist-detail experience. */
  onOpenArtist?: (artistName: string) => void;
  /** User-selected ambient quality. System reduced-motion still wins. */
  motionMode?: MotionMode;
}

// Stable fallback: an inline object literal here would be a fresh reference on
// every render, silently defeating every useMemo that lists `metrics` as a dep.
const EMPTY_METRICS = {
  total_plays: 0,
  listening_hours: 0,
  unique_artists: 0,
  unique_tracks: 0,
  listening_days: 0,
  match_rate_pct: 0,
} as const;

const SOURCE_PLATFORM_VISUALS: Record<SourceTelemetryId, { label: string; from: string; to: string }> = {
  spotify: { label: 'Spotify', from: '#1DB954', to: '#1ed760' },
  lastfm: { label: 'Last.fm', from: '#d51007', to: '#e8334a' },
  youtube: { label: 'YouTube Music', from: '#ff0000', to: '#ff4f4f' },
  apple_music: { label: 'Apple Music', from: '#fa57c1', to: '#ff7ebd' },
  listenbrainz: { label: 'ListenBrainz', from: '#f59e0b', to: '#fbbf24' },
};

interface HeroProfileReportInput {
  scrobbles: string;
  hours: string;
  archetype: string;
  mood: string;
  moodPercentage: number;
  topArtist: string;
  topArtistPlays: string;
  peakSentence: string;
  sourceSentence: string;
}

interface HeroLocalCopy {
  sourceOverlap: string;
  flagshipBadge: string;
  flagshipSubtitle: string;
  flagshipSupport: string;
  personalBadge: (years: number) => string;
  personalTimelineUnavailable: string;
  personalSubtitle: string;
  personalSupport: string;
  flagshipQuestion: string;
  personalQuestion: string;
  exploreFlagship: string;
  explorePersonal: string;
  buildMuseum: string;
  uploadClarifier: string;
  personalOwner: string;
  fallbackArchetype: string;
  mergedSource: (matchRate: number) => string;
  singleSource: (source: string) => string;
  profileTitle: (owner: string, genre: string) => string;
  profileReport: (input: HeroProfileReportInput) => string;
  genreUnavailable: string;
  peakYearSentence: (year: number) => string;
  peakYearUnavailableSentence: string;
  archiveHighlights: string;
  assistantLink: string;
  playSignature: (artist: string) => string;
  scrollNote: string;
  archiveIntelligence: string;
  offlineReading: string;
  launchConsole: string;
  curiosityQuestion: string;
  constellationLabel: string;
  constellationSource: string;
  openArtist: (artist: string) => string;
  initializing: string;
  decryptingAtlas: (years: number | null) => string;
  personalArchiveState: string;
  personalArchiveDetail: string;
  personalArchiveTabOnlyDetail: string;
  flagshipArchiveState: string;
  flagshipArchiveDetail: string;
}

const bidiIsolate = (value: string | number) => `\u2068${value}\u2069`;

const HERO_LOCAL_COPY: Record<Lang, HeroLocalCopy> = {
  es: {
    sourceOverlap: 'de las canciones aparecen en más de una fuente',
    flagshipBadge: 'KEVIN CUSNIR / LIRIOTH TELTANION · ARCHIVO REAL',
    flagshipSubtitle: 'Una historia musical personal convertida en museo',
    flagshipSupport: 'Explora artistas, épocas, géneros, obsesiones y patrones emocionales creativos dentro del historial real de Kevin. Después puedes cargar tus propios archivos exportados y crear un museo privado en este navegador. Las lecturas son interpretativas, transparentes y no clínicas.',
    personalBadge: years => `✨ ${years} ${years === 1 ? 'Año' : 'Años'} en Tu Archivo`,
    personalTimelineUnavailable: '✨ Cronología del archivo no disponible',
    personalSubtitle: 'Tu Universo Musical',
    personalSupport: 'Tu archivo está listo. Explora artistas, épocas, géneros y patrones emocionales creativos; añade otras exportaciones cuando quieras. Todo permanece privado y local en este navegador, y ninguna lectura es un diagnóstico.',
    flagshipQuestion: '¿Qué puede contar una vida de escucha sobre la persona detrás de la música?',
    personalQuestion: '¿Qué historia aparece cuando miras toda tu escucha como un mapa?',
    exploreFlagship: 'Explorar el museo de Kevin',
    explorePersonal: 'Explorar mi museo',
    buildMuseum: 'Crear mi museo',
    uploadClarifier: 'Usa exportaciones de Spotify, Last.fm, YouTube o MusicBee XML · no archivos MP3',
    personalOwner: 'TU ARCHIVO',
    fallbackArchetype: 'Explorador Sónico',
    mergedSource: matchRate => `Hecho con varias exportaciones a la vez. El ${matchRate}% de las canciones aparece en más de una, y así se emparejaron entre sí.`,
    singleSource: source => `Hecho con una sola fuente: ${source}. Al no haber con qué contrastar, aquí no se afirma ningún cruce.`,
    profileTitle: (owner, genre) => `LECTURA LOCAL: ${owner} [FAMILIA ${genre.toUpperCase()}]`,
    profileReport: input => `Este archivo reúne ${input.scrobbles} reproducciones y ${input.hours} horas de escucha. Nova organiza esos datos como una lectura creativa: “${input.archetype}” es un nombre narrativo para patrones visibles, no una etiqueta psicológica. La capa emocional más presente es “${input.mood}” (${input.moodPercentage}% dentro de este modelo), y ${input.topArtist} encabeza el historial con ${input.topArtistPlays} reproducciones. ${input.peakSentence} ${input.sourceSentence}`,
    genreUnavailable: 'Género no disponible',
    peakYearSentence: year => `La era pico se centra en ${year}.`,
    peakYearUnavailableSentence: 'No hay datos anuales suficientes para identificar una era pico.',
    archiveHighlights: 'Destacados del archivo',
    assistantLink: 'Preguntar al guía local sobre la música',
    playSignature: artist => `Reproducir la firma sonora de ${artist}`,
    scrollNote: 'El archivo continúa',
    archiveIntelligence: 'Lectura del archivo',
    offlineReading: 'Análisis local · sin IA externa',
    launchConsole: 'Abrir guía local',
    curiosityQuestion: '¿Qué artista dio forma al mundo que escuchas hoy?',
    constellationLabel: 'Constelación de artistas de hoy',
    constellationSource: 'Retratos revisados de Wikimedia Commons · abre uno para ver su fuente y atribución en el Atlas',
    openArtist: artist => `Abrir el perfil de ${artist}`,
    initializing: 'ABRIENDO EL ARCHIVO VIVO',
    decryptingAtlas: years => years === null
      ? 'CRONOLOGÍA NO DISPONIBLE · ABRIENDO SEÑALES VERIFICADAS…'
      : `DESCIFRANDO ATLAS DE ${years} ${years === 1 ? 'AÑO' : 'AÑOS'}…`,
    personalArchiveState: 'Archivo personal',
    personalArchiveDetail: 'Privado · guardado localmente',
    personalArchiveTabOnlyDetail: 'Privado · activo solo en esta pestaña',
    flagshipArchiveState: 'Museo de Kevin',
    flagshipArchiveDetail: 'Archivo real de Kevin Cusnir / Lirioth Teltanion',
  },
  en: {
    sourceOverlap: 'of songs show up in more than one source',
    flagshipBadge: 'KEVIN CUSNIR / LIRIOTH TELTANION · REAL ARCHIVE',
    flagshipSubtitle: 'One personal music history, transformed into a museum',
    flagshipSupport: 'Explore artists, eras, genres, obsessions and creative emotional patterns in Kevin’s real listening history. Then upload your own exports to build a private museum in this browser. Readings are interpretive, transparent and non-clinical.',
    personalBadge: years => `✨ ${years} ${years === 1 ? 'Year' : 'Years'} in Your Archive`,
    personalTimelineUnavailable: '✨ Archive timeline unavailable',
    personalSubtitle: 'Your Musical Universe',
    personalSupport: 'Your archive is ready. Explore artists, eras, genres and creative emotional patterns; add other exports whenever you want. Everything stays private and local in this browser, and no reading is a diagnosis.',
    flagshipQuestion: 'What can a lifetime of listening reveal about the person behind the music?',
    personalQuestion: 'What story appears when you see your whole listening history as a map?',
    exploreFlagship: 'Explore Kevin’s museum',
    explorePersonal: 'Explore my museum',
    buildMuseum: 'Build my museum',
    uploadClarifier: 'Use Spotify, Last.fm, YouTube or MusicBee XML exports · not MP3 files',
    personalOwner: 'YOUR ARCHIVE',
    fallbackArchetype: 'Sonic Explorer',
    mergedSource: matchRate => `Built from several exports at once. ${matchRate}% of songs show up in more than one of them, which is how they were matched together.`,
    singleSource: source => `Built from one source: ${source}. With nothing to cross-check against, no overlap is claimed here.`,
    profileTitle: (owner, genre) => `LOCAL MUSIC READING: ${owner} [${genre.toUpperCase()} FAMILY]`,
    profileReport: input => `This archive contains ${input.scrobbles} plays across ${input.hours} listening hours. Nova organizes those records as a creative reading: “${input.archetype}” is a narrative name for visible patterns, not a psychological label. The most present emotional layer is “${input.mood}” (${input.moodPercentage}% inside this model), while ${input.topArtist} leads the history with ${input.topArtistPlays} plays. ${input.peakSentence} ${input.sourceSentence}`,
    genreUnavailable: 'Genre unavailable',
    peakYearSentence: year => `The peak era centers on ${year}.`,
    peakYearUnavailableSentence: 'Annual evidence is unavailable, so no peak era is claimed.',
    archiveHighlights: 'Archive highlights',
    assistantLink: 'Ask the local guide about the music',
    playSignature: artist => `Play the sonic signature of ${artist}`,
    scrollNote: 'The archive continues',
    archiveIntelligence: 'Archive reading',
    offlineReading: 'Local analysis · no external AI',
    launchConsole: 'Open local guide',
    curiosityQuestion: 'Which artist shaped the world you hear today?',
    constellationLabel: 'Today’s artist constellation',
    constellationSource: 'Reviewed Wikimedia Commons portraits · open one for its source and attribution in the Atlas',
    openArtist: artist => `Open ${artist} artist profile`,
    initializing: 'OPENING THE LIVING ARCHIVE',
    decryptingAtlas: years => years === null
      ? 'TIMELINE UNAVAILABLE · OPENING VERIFIED SIGNALS…'
      : `DECRYPTING ${years}-YEAR ATLAS…`,
    personalArchiveState: 'Personal archive',
    personalArchiveDetail: 'Private · saved locally',
    personalArchiveTabOnlyDetail: 'Private · active in this tab only',
    flagshipArchiveState: 'Kevin’s museum',
    flagshipArchiveDetail: 'A real archive by Kevin Cusnir / Lirioth Teltanion',
  },
  he: {
    sourceOverlap: 'מהשירים מופיעים ביותר ממקור אחד',
    flagshipBadge: 'KEVIN CUSNIR / LIRIOTH TELTANION · ארכיון אמיתי',
    flagshipSubtitle: 'היסטוריה מוזיקלית אישית שהפכה למוזיאון',
    flagshipSupport: 'אפשר לחקור אמנים, תקופות, ז׳אנרים, אובססיות ודפוסים רגשיים יצירתיים בהיסטוריית ההאזנה האמיתית של Kevin. אחר כך אפשר להעלות ייצואים אישיים ולבנות מוזיאון פרטי בדפדפן הזה. הקריאות פרשניות, שקופות ואינן קליניות.',
    personalBadge: years => years === 1 ? '✨ שנה אחת בארכיון שלך' : `✨ ${years} שנים בארכיון שלך`,
    personalTimelineUnavailable: '✨ ציר הזמן של הארכיון אינו זמין',
    personalSubtitle: 'היקום המוזיקלי שלך',
    personalSupport: 'הארכיון שלך מוכן. אפשר לחקור אמנים, תקופות, ז׳אנרים ודפוסים רגשיים יצירתיים ולהוסיף ייצואים נוספים בכל זמן. הכול נשאר פרטי ומקומי בדפדפן הזה, ואף קריאה אינה אבחנה.',
    flagshipQuestion: 'מה יכולה היסטוריית האזנה שלמה לספר על האדם שמאחורי המוזיקה?',
    personalQuestion: 'איזה סיפור מופיע כשמביטים בכל היסטוריית ההאזנה כמפה?',
    exploreFlagship: 'סיור במוזיאון של Kevin',
    explorePersonal: 'סיור במוזיאון שלי',
    buildMuseum: 'בניית המוזיאון שלי',
    uploadClarifier: 'משתמשים בייצואים של Spotify, Last.fm, YouTube או MusicBee XML · לא בקובצי MP3',
    personalOwner: 'הארכיון שלך',
    fallbackArchetype: 'החוקר הצלילי',
    mergedSource: matchRate => `בנוי מכמה ייצואים יחד. ${bidiIsolate(`${matchRate}%`)} מהשירים מופיעים ביותר מאחד מהם, וכך הם הותאמו זה לזה.`,
    singleSource: source => `בנוי ממקור אחד: ${bidiIsolate(source)}. אין מול מה להצליב, ולכן לא נטענת כאן שום חפיפה.`,
    profileTitle: (owner, genre) => `קריאה מוזיקלית מקומית: ${bidiIsolate(owner)} [משפחת ${bidiIsolate(genre)}]`,
    profileReport: input => `הארכיון כולל ${bidiIsolate(input.scrobbles)} השמעות לאורך ${bidiIsolate(input.hours)} שעות האזנה. Nova מארגנת את הרשומות כקריאה יצירתית: „${bidiIsolate(input.archetype)}” הוא שם סיפורי לדפוסים נראים, לא תווית פסיכולוגית. השכבה הרגשית הבולטת היא „${bidiIsolate(input.mood)}” (${bidiIsolate(`${input.moodPercentage}%`)} בתוך המודל), ו־${bidiIsolate(input.topArtist)} מוביל את ההיסטוריה עם ${bidiIsolate(input.topArtistPlays)} השמעות. ${input.peakSentence} ${input.sourceSentence}`,
    genreUnavailable: 'הז׳אנר אינו זמין',
    peakYearSentence: year => `תקופת השיא מתמקדת בשנת ${bidiIsolate(year)}.`,
    peakYearUnavailableSentence: 'אין נתונים שנתיים מספיקים, ולכן לא נטענת תקופת שיא.',
    archiveHighlights: 'נקודות השיא של הארכיון',
    assistantLink: 'שאלו את המדריך המקומי על המוזיקה',
    playSignature: artist => `נגן את החתימה הצלילית של ${bidiIsolate(artist)}`,
    scrollNote: 'הארכיון ממשיך',
    archiveIntelligence: 'קריאת הארכיון',
    offlineReading: 'ניתוח מקומי · ללא בינה חיצונית',
    launchConsole: 'פתיחת המדריך המקומי',
    curiosityQuestion: 'איזה אמן עיצב את העולם שאתה שומע היום?',
    constellationLabel: 'קבוצת האמנים של היום',
    constellationSource: `דיוקנאות שנבדקו מתוך ${bidiIsolate('Wikimedia Commons')} · פתח דיוקן כדי לראות מקור וייחוס באטלס`,
    openArtist: artist => `פתח את פרופיל האמן של ${bidiIsolate(artist)}`,
    initializing: 'פתיחת הארכיון החי',
    decryptingAtlas: years => years === null
      ? 'ציר הזמן אינו זמין · פותח אותות מאומתים…'
      : years === 1 ? 'מפענח אטלס של שנה אחת…' : `מפענח אטלס של ${years} שנים…`,
    personalArchiveState: 'ארכיון אישי',
    personalArchiveDetail: 'פרטי · שמור מקומית',
    personalArchiveTabOnlyDetail: 'פרטי · פעיל רק בכרטיסייה הזאת',
    flagshipArchiveState: 'המוזיאון של Kevin',
    flagshipArchiveDetail: 'ארכיון אמיתי של Kevin Cusnir / Lirioth Teltanion',
  },
};

/** Count-up using native requestAnimationFrame — reliable across React versions */
function CountUp({ target, duration = 1.8, delay = 0 }: { target: number; duration?: number; delay?: number }) {
  return <CountUpCmp target={target} duration={duration} delay={delay} />;
}

export default function HeroSection({
  data,
  onEnter,
  onOpenTour,
  onUpload,
  isPersonalArchive = false,
  isArchivePersisted = false,
  onOpenAssistant,
  onOpenArtist,
  motionMode = DEFAULT_MOTION_MODE,
}: HeroSectionProps) {
  const metrics = data?.core_metrics || EMPTY_METRICS;
  const topArtist = data?.top_artists?.[0];
  const topTrack = data?.top_tracks?.[0];
  const { t, lang } = useApp();
  const compactCover = useMediaQuery('(max-width: 760px)');
  const shouldReduceMotion = Boolean(useReducedMotion()) || motionMode === 'static';
  const locale = localeFor(lang);
  const copy = pickLanguage(lang, HERO_LOCAL_COPY);
  const fmtNum = useCallback((num: number) => num.toLocaleString(locale), [locale]);
  const visualEntranceX = pickLanguage(lang, { es: 24, en: 24, he: -24 });
  const releaseStatusLabel = pickLanguage(lang, {
    en: {
      'private-candidate': 'private candidate',
      'private-checkpoint': 'private checkpoint',
      deployed: 'deployed',
      published: 'published',
      superseded: 'superseded',
    } satisfies Record<NovaReleaseStatus, string>,
    es: {
      'private-candidate': 'candidata privada',
      'private-checkpoint': 'checkpoint privado',
      deployed: 'desplegada',
      published: 'publicada',
      superseded: 'reemplazada',
    } satisfies Record<NovaReleaseStatus, string>,
    he: {
      'private-candidate': 'גרסה מועמדת פרטית',
      'private-checkpoint': 'נקודת ביקורת פרטית',
      deployed: 'נפרסה',
      published: 'פורסמה',
      superseded: 'הוחלפה',
    } satisfies Record<NovaReleaseStatus, string>,
  })[CURRENT_NOVA_RELEASE.status];
  const releaseJumpCopy = pickLanguage(lang, {
    en: {
      label: `v${CURRENT_NOVA_RELEASE.version} · ${releaseStatusLabel}`,
      action: 'Read what changed in this Nova version',
    },
    es: {
      label: `v${CURRENT_NOVA_RELEASE.version} · ${releaseStatusLabel}`,
      action: 'Leer qué cambió en esta versión de Nova',
    },
    he: {
      label: `v${CURRENT_NOVA_RELEASE.version} · ${releaseStatusLabel}`,
      action: 'מה השתנה בגרסה הזאת של Nova',
    },
  });

  // Peak year calculation helper
  const peakYear = useMemo(() => {
    if (!data?.yearly_eras || data.yearly_eras.length === 0) return null;
    return data.yearly_eras
      .filter(era => era.plays > 0 && Number.isFinite(era.year))
      .sort((a, b) => b.plays - a.plays)[0] ?? null;
  }, [data?.yearly_eras]);

  const horizonSeries = useMemo(
    () => buildHeroHorizonSeries({ monthly_activity: data?.monthly_activity, yearly_eras: data?.yearly_eras }),
    [data?.monthly_activity, data?.yearly_eras],
  );
  const horizonRanges = useMemo(() => buildHeroRanges(horizonSeries), [horizonSeries]);
  const terrainFocus = useMemo(() => createTerrainFocusStore(peakIndex(horizonSeries)), [horizonSeries]);
  const firstScreenRef = useRef<HTMLDivElement>(null);
  const portraitRef = useRef<HTMLButtonElement>(null);

  const archiveYearSpan = useMemo(() => {
    const years = (data?.yearly_eras ?? [])
      .filter((era) => era.plays > 0)
      .map((era) => era.year);
    if (years.length === 0) return null;
    if (years.length === 1) return 1;
    return Math.max(1, Math.max(...years) - Math.min(...years));
  }, [data?.yearly_eras]);

  // Derive source summary details
  const sourceSummary = useMemo(() => deriveSourceSummary(data), [data]);
  const sourceTelemetry = useMemo(() => getSourceTelemetry(sourceSummary), [sourceSummary]);

  const sourceLabel = t.heroSection.sourceLabels[sourceSummary.source_type];

  const introCopy = isPersonalArchive
    ? {
        badge: archiveYearSpan === null
          ? copy.personalTimelineUnavailable
          : copy.personalBadge(archiveYearSpan),
        subtitle: copy.personalSubtitle,
        support: copy.personalSupport,
      }
    : {
        badge: copy.flagshipBadge,
        subtitle: copy.flagshipSubtitle,
        support: copy.flagshipSupport,
      };

  const constellationDayKey = useMemo(() => getLocalDayKey(), []);
  const topArtistPortraitUrl = useMemo(
    () => topArtist ? getOpenKnowledgeArtistImageUrl(topArtist.name, 320) : null,
    [topArtist],
  );
  const constellationArtists = useMemo(() => {
    const reviewedArtists = (data?.top_artists ?? [])
      .slice(0, 24)
      .flatMap<HeroConstellationArtist>((artist) => {
        const imageUrl = getOpenKnowledgeArtistImageUrl(artist.name, 96);
        return imageUrl ? [{ ...artist, imageUrl }] : [];
      });

    return selectDailyArtistSatellites(
      reviewedArtists,
      topArtist?.name,
      constellationDayKey,
    );
  }, [constellationDayKey, data?.top_artists, topArtist?.name]);

  const dossierOwner = isPersonalArchive
    ? copy.personalOwner
    : 'KEVIN CUSNIR';
  const archiveState = isPersonalArchive
    ? {
        label: copy.personalArchiveState,
        detail: isArchivePersisted ? copy.personalArchiveDetail : copy.personalArchiveTabOnlyDetail,
      }
    : { label: copy.flagshipArchiveState, detail: copy.flagshipArchiveDetail };

  const dominantMood = useMemo(() => {
    const list = data?.top_artists || [];
    const profile = buildCoreEmotionalMapProfile(list, 24);
    const mood = profile.dominantMood;
    const name = pickLanguage(lang, mood.title);
    const percentage = profile.distribution[0]?.pct || 100;
    return {
      key: mood.key,
      name,
      percentage,
    };
  }, [data?.top_artists, lang]);

  // The mood texture is decorative, so it must not compete with the title or
  // anchor portrait on the critical render path. Its CSS texture is the stable
  // fallback; richer bitmap art is generated only while the browser is idle.
  const [heroArtUrl, setHeroArtUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let idleTask: number | null = null;
    let delayedTask: number | null = null;
    let objectUrl: string | null = null;
    setHeroArtUrl(null);

    // Static mode and OS reduced-motion both keep the lightweight visual
    // fallback and skip all decorative canvas/encoding work.
    if (shouldReduceMotion) return undefined;

    // DOM typings model idle callbacks as universally available, while some
    // supported browsers still omit them at runtime. Reflective lookup keeps
    // the fallback reachable without narrowing `window` to `never`.
    const requestIdle = Reflect.get(window, 'requestIdleCallback') as Window['requestIdleCallback'] | undefined;
    const cancelIdle = Reflect.get(window, 'cancelIdleCallback') as Window['cancelIdleCallback'] | undefined;

    const generateArtwork = () => {
      idleTask = null;
      delayedTask = null;
      const width = 960;
      const height = 600;
      const canvas = document.createElement('canvas');
      if (
        typeof canvas.toBlob !== 'function'
        || typeof URL.createObjectURL !== 'function'
      ) return;

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      paintMoodArt(ctx, width, height, dominantMood.key, `hero::${topArtist?.name ?? 'nova'}`);

      // Blob encoding is asynchronous, unlike toDataURL's main-thread PNG
      // serialization. The object URL is owned by this effect and revoked on
      // every dependency change or unmount.
      canvas.toBlob((blob) => {
        if (cancelled || !blob) return;
        const artUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(artUrl);
          return;
        }
        objectUrl = artUrl;
        setHeroArtUrl(artUrl);
      }, 'image/png');
    };

    if (typeof requestIdle === 'function') {
      idleTask = requestIdle.call(window, generateArtwork, { timeout: 1_400 });
    } else {
      delayedTask = window.setTimeout(generateArtwork, 120);
    }

    return () => {
      cancelled = true;
      if (idleTask !== null && typeof cancelIdle === 'function') {
        cancelIdle.call(window, idleTask);
      }
      if (delayedTask !== null) window.clearTimeout(delayedTask);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [dominantMood.key, shouldReduceMotion, topArtist?.name]);

  // Derived live from the real top_artists, per current language - matches
  // whichever archive (bundled demo or a visitor's own upload) is on screen.
  const heroArchetype = useMemo(() => {
    const list = data?.top_artists || [];
    return buildArchetypes(list, lang)[0]?.name || copy.fallbackArchetype;
  }, [copy.fallbackArchetype, data?.top_artists, lang]);

  // Custom offline AI dossier compiler
  const aiMusicProfile = useMemo(() => {
    if (!topArtist) return null;
    const scrobbles = metrics.total_plays;
    const hours = metrics.listening_hours;
    const artistGenre = topArtist.genre?.trim();
    const rankedGenre = data?.top_genres
      ?.find(entry => entry.plays > 0 && entry.name.trim().length > 0)
      ?.name.trim();
    const topGenre = artistGenre || rankedGenre;
    const moodLabel = dominantMood.name;
    const archetype = heroArchetype;
    const sourceProvenanceSentence = sourceSummary.source_type === 'merged'
      ? copy.mergedSource(metrics.match_rate_pct)
      : copy.singleSource(sourceLabel);
    const genreClass = topGenre?.split(' / ')[0] ?? copy.genreUnavailable;
    const reportInput: HeroProfileReportInput = {
      scrobbles: fmtNum(scrobbles),
      hours: fmtNum(hours),
      archetype,
      mood: moodLabel,
      moodPercentage: Math.round(dominantMood.percentage),
      topArtist: topArtist.name,
      topArtistPlays: fmtNum(topArtist.plays),
      peakSentence: peakYear
        ? copy.peakYearSentence(peakYear.year)
        : copy.peakYearUnavailableSentence,
      sourceSentence: sourceProvenanceSentence,
    };

    return {
      title: copy.profileTitle(dossierOwner, genreClass),
      report: copy.profileReport(reportInput),
    };
  }, [copy, data, metrics, topArtist, dominantMood, peakYear, dossierOwner, heroArchetype, sourceLabel, sourceSummary.source_type, fmtNum]);

  const archiveCards = [
    {
      icon: Headphones,
      accent: '#00f2fe',
      label: t.heroSection.archiveSnapshot.topArtist,
      value: topArtist?.name ?? t.heroSection.archiveSnapshot.unknown,
      detail: topArtist
        ? t.heroSection.archiveSnapshot.topArtistDetail(fmtNum(topArtist.plays))
        : t.heroSection.archiveSnapshot.pending,
      art: topArtist ? <ArtistAvatar name={topArtist.name} size={36} /> : null,
    },
    {
      icon: Disc,
      accent: '#f72585',
      label: t.heroSection.archiveSnapshot.topTrack,
      value: topTrack?.title ?? t.heroSection.archiveSnapshot.unknown,
      detail: topTrack
        ? t.heroSection.archiveSnapshot.topTrackDetail(topTrack.artist)
        : t.heroSection.archiveSnapshot.pending,
      art: topTrack ? <CoverArt artist={topTrack.artist} title={topTrack.title} kind="track" size={36} /> : null,
    },
    {
      icon: Trophy,
      accent: '#a78bfa',
      label: t.heroSection.archiveSnapshot.peakEra,
      value: peakYear ? String(peakYear.year) : t.heroSection.archiveSnapshot.unknown,
      detail: peakYear
        ? t.heroSection.archiveSnapshot.peakEraDetail(fmtNum(peakYear.plays))
        : t.heroSection.archiveSnapshot.pending,
      art: null,
    },
    {
      icon: ShieldCheck,
      accent: '#4cc9f0',
      label: t.heroSection.archiveSnapshot.dataTrust,
      value: sourceLabel,
      detail: t.heroSection.archiveSnapshot.dataTrustDetail(sourceLabel),
      art: null,
    },
  ];

  const coreStatCards = [
    { icon: Headphones, color: 'text-cyberCyan',   label: t.hero.scrobbles, val: metrics.total_plays,     d: 0.8 },
    { icon: Clock,      color: 'text-cyberPink',   label: t.hero.hours,     val: metrics.listening_hours, d: 0.9 },
    { icon: Disc,       color: 'text-cyberPurple', label: t.hero.artists,   val: metrics.unique_artists,  d: 1.0 },
    { icon: Play,       color: 'text-cyberBlue',   label: t.hero.tracks,    val: metrics.unique_tracks,   d: 1.1 },
    { icon: Calendar,   color: 'text-green-400',   label: t.hero.days,      val: metrics.listening_days,  d: 1.2 },
  ];

  const [isWarping, setIsWarping] = useState(false);
  const [isCorePulsing, setIsCorePulsing] = useState(false);

  const triggerCorePulse = (cue: MuseumSoundCue) => {
    if (isCorePulsing) return;
    setIsCorePulsing(true);
    setTimeout(() => setIsCorePulsing(false), 760);
    playMuseumSound(cue);
  };

  const handleEnter = () => {
    setIsWarping(true);
    triggerCorePulse('enter');
    setTimeout(onEnter, shouldReduceMotion ? 0 : 1200);
  };

  // Same warp-out ritual, but landing on the AI Assistant tab the welcome
  // card promises - not the generic dashboard.
  const handleLaunchAssistant = () => {
    if (!onOpenAssistant) return handleEnter();
    setIsWarping(true);
    triggerCorePulse('open');
    setTimeout(onOpenAssistant, shouldReduceMotion ? 0 : 1200);
  };

  const handleOpenArtist = (artistName: string) => {
    triggerCorePulse('open');
    onOpenArtist?.(artistName);
  };

  // Render one entry point, before the constellation on phones, in DOM and focus order.
  const enterMuseum = (
    <button type="button" onClick={handleEnter} className="nova-hero__cta nova-hero__cta--primary">
      <LibraryBig className="h-5 w-5" aria-hidden="true" />
      <span>{isPersonalArchive ? copy.explorePersonal : copy.exploreFlagship}</span>
      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
    </button>
  );

  const handleOpenReleaseStory = () => {
    document.getElementById(NOVA_RELEASE_STORY_ID)?.scrollIntoView({
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="nova-hero relative min-h-screen overflow-clip text-[var(--fg)]"
      data-motion={motionMode}
      aria-labelledby="nova-hero-title"
    >
      <div
        className="nova-hero__mood-art absolute inset-0 pointer-events-none"
        aria-hidden="true"
        data-art-source={heroArtUrl ? 'generated' : 'fallback'}
        style={heroArtUrl ? { backgroundImage: `url(${heroArtUrl})` } : undefined}
      />
      <div className="nova-hero__aurora nova-hero__aurora--cyan" aria-hidden="true" />
      <div className="nova-hero__aurora nova-hero__aurora--pink" aria-hidden="true" />
      <div className="nova-hero__grid absolute inset-0 pointer-events-none" aria-hidden="true" />
      {!shouldReduceMotion ? (
        <AnimatedParticles count={motionMode === 'expressive' ? 20 : 8} intensity="subtle" />
      ) : null}

      <div ref={firstScreenRef} className="nova-hero__first">
      <ListeningTerrain
        series={horizonSeries}
        ranges={horizonRanges}
        focus={terrainFocus}
        lang={lang}
        motion={shouldReduceMotion ? 'static' : motionMode}
        frameRef={firstScreenRef}
        sunRef={portraitRef}
      />
      <div className="nova-hero__viewport relative z-10" data-testid="hero-first-viewport">
        <motion.header
          initial={shouldReduceMotion ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5 }}
          className="nova-hero__masthead"
        >
          {/* No wordmark here. The h1 below carries the full lockup - mark and
              both words - so a second, smaller copy a few hundred pixels above
              it was the same mark twice on one screen. */}
          {/* Personal author mark, drawn from the original profile signature;
              not an archive owner name or a visitor-derived listening signal. */}
          <div className="nova-hero__author-rail" dir="ltr" aria-hidden="true">
            <svg className="nova-hero__author-signature" viewBox="35 20 678 244" focusable="false">
              <g className="nova-hero__author-ink">
              <path d="M156 35L137 94L119 151L102 203L80 213L96 162L115 105L133 45Z" />
              <path d="M133 111L166 87L199 61L233 34L210 44L177 72L144 98L111 121Z" />
              <path d="M134 114L158 139L183 163L211 185L188 195L161 174L135 150L111 124Z" />
              <path d="M352 71L326 50L292 51L259 74L238 113L236 151L253 180L283 187L316 176L344 150L321 160L293 187L261 198L231 190L213 162L215 124L237 84L269 62L303 61L329 81Z" />
              <path d="M430 37L412 91L394 140L378 182L405 181L433 175L463 164L440 174L411 186L382 192L356 192L372 151L389 102L408 47Z" />
              <path d="M591 54L573 98L555 142L538 186L516 196L533 153L550 108L569 64Z" />
              <path d="M506 65L564 52L622 51L679 61L657 71L600 62L541 63L484 75Z" />
              <path d="M203 188L222 197L244 199L267 193L259 197L236 202L215 201L196 192Z" />
              </g>
              <g fill="#d8f4ff" fillOpacity=".56">
              <path d="M156 35L137 94L119 151L102 203L91 208L108 157L126 99L144 40Z" />
              <path d="M133 111L166 87L199 61L233 34L222 39L188 67L155 92L122 116Z" />
              <path d="M134 114L158 139L183 163L211 185L199 190L172 169L147 145L122 119Z" />
              <path d="M352 71L326 50L292 51L259 74L238 113L236 151L253 180L283 187L316 176L344 150L332 155L304 181L272 193L242 185L225 157L227 118L248 79L280 57L314 56L340 76Z" />
              <path d="M430 37L412 91L394 140L378 182L405 181L433 175L463 164L451 169L422 181L394 187L367 187L383 146L401 96L419 42Z" />
              <path d="M591 54L573 98L555 142L538 186L527 191L544 148L562 103L580 59Z" />
              <path d="M506 65L564 52L622 51L679 61L668 66L611 57L552 58L495 70Z" />
              <path d="M203 188L222 197L244 199L267 193L263 195L240 201L218 199L199 190Z" />
              </g>
              <g className="nova-hero__author-traces" fill="none" strokeLinecap="round" strokeLinejoin="miter">
              <path d="M70 236H292L304 224H546L558 212H658" strokeWidth="4" />
              <path d="M63 229V220L52 209" strokeWidth="2.2" />
              <path d="M180 236L194 250H300" strokeWidth="2.6" />
              <path d="M425 224L451 250H480" strokeWidth="2.4" />
              <path d="M500 224L514 238H601" strokeWidth="2.6" />
              <path d="M672 212H683L692 203V190" strokeWidth="2.6" />
              <path d="M692 150V126L680 114" strokeWidth="2.2" />
                {[[63,236,7],[180,236,4],[303,250,4],[483,250,4],[665,212,7],[678,112,4]].map(([cx,cy,r]) => <circle key={cx} cx={cx} cy={cy} r={r} strokeWidth="2.8" />)}
                <g transform="translate(692 170)" strokeWidth="2.8">
                  <rect x="-13" y="-13" width="26" height="26" rx="3" />
                  <path d="M-20-7h7M-20 0h7M-20 7h7M13-7h7M13 0h7M13 7h7M-7 13v7M0 13v7M7 13v7M0-20v7" />
                  <rect x="-6" y="-6" width="12" height="12" fill="currentColor" opacity=".65" stroke="none" />
                </g>
              </g>
              <g transform="translate(355.3 148)">
                <path className="nova-hero__author-star" d="M0-15L3.64-4.2 13 0 3.64 4.2 0 15 -3.64 4.2 -13 0 -3.64-4.2Z" fill="#5994ff" />
                <path d="M0-15L3.64-4.2 13 0 3.64 4.2 0 15 -3.64 4.2 -13 0 -3.64-4.2Z" transform="scale(.46)" fill="#e4fdff" />
              </g>
            </svg>
            <svg className="nova-hero__author-wave" viewBox="0 0 132 28" focusable="false">
              <path d="M1 14H10L15 11 20 17 25 14 30 14 34 6 39 22 44 11 49 17 54 13 59 14 64 4 69 24 74 10 79 19 84 12 90 14 95 8 100 20 105 14 112 14 120 7H130"
                fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M1 25H25L30 20H54M78 25H103L114 20H130" stroke="currentColor" strokeWidth=".7" opacity=".47" fill="none" />
              <circle cx="1" cy="14" r="1.5" fill="currentColor" />
              <circle cx="130" cy="7" r="1.5" fill="currentColor" />
              <path className="nova-hero__author-signal" d="M1 14H10L15 11 20 17 25 14 30 14 34 6 39 22 44 11 49 17 54 13 59 14 64 4 69 24 74 10 79 19 84 12 90 14 95 8 100 20 105 14 112 14 120 7H130"
                stroke="#b2edff" fill="none" strokeWidth="1.6" pathLength="100" />
            </svg>
          </div>
          <div className="nova-hero__masthead-meta">
            <button
              type="button"
              className="nova-hero__release-jump"
              aria-controls={NOVA_RELEASE_STORY_ID}
              aria-label={`${releaseJumpCopy.label} · ${releaseJumpCopy.action}`}
              onClick={handleOpenReleaseStory}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span className="nova-hero__release-jump-label--full">
                {releaseJumpCopy.label}
              </span>
              <span
                className="nova-hero__release-jump-label--compact"
                aria-hidden="true"
              >
                v{CURRENT_NOVA_RELEASE.version}
              </span>
            </button>
            <div
              className="nova-hero__archive-state"
              aria-label={`${archiveState.label}: ${archiveState.detail}`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                <strong>{archiveState.label}</strong>
                <small>{archiveState.detail}</small>
              </span>
            </div>
            <div className="nova-hero__source">
              <span className="nova-hero__live-dot" aria-hidden="true" />
              <span>{sourceLabel}</span>
              {sourceSummary.source_type === 'merged' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span><bdi dir="ltr" className="nova-number-ltr">{metrics.match_rate_pct}%</bdi> {copy.sourceOverlap}</span>
                </>
              )}
            </div>
          </div>
        </motion.header>

        <div className="nova-hero__stage">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.7, delay: shouldReduceMotion ? 0 : 0.12 }}
            className="nova-hero__story nova-hero__story--opening"
          >
            <h1
              id="nova-hero-title"
              className="nova-hero__title"
              aria-label="NOVA MUSIC LAB"
            >
              {/* The visible lockup and its CSS-generated echoes are decorative
                  descendants. The h1 owns one stable, exact accessible name. */}
              <span className="nova-hero__title-mark">
                <NovaMark size="100%" />
              </span>
              <span className="nova-hero__title-words" aria-hidden="true">
                <span className="nova-hero__title-nova" data-word="NOVA">NOVA</span>
                <span className="nova-hero__title-accent" data-word="MUSIC LAB">MUSIC LAB</span>
              </span>
            </h1>

            <p
              className="nova-hero__question"
              dir={lang === 'he' ? 'rtl' : 'ltr'}
              lang={lang}
            >
              {isPersonalArchive ? copy.personalQuestion : copy.flagshipQuestion}
            </p>
            {compactCover && <div className="nova-hero__actions">{enterMuseum}</div>}
          </motion.div>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94, x: visualEntranceX }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.8, delay: shouldReduceMotion ? 0 : 0.2 }}
            className="nova-hero__visual"
          >
            <div className="nova-hero__sky">
            <div className="nova-hero__orbit nova-hero__orbit--outer" aria-hidden="true" />
            <div className="nova-hero__orbit nova-hero__orbit--inner" aria-hidden="true" />
            <div
              className="nova-hero__constellation"
              role="group"
              aria-label={copy.constellationLabel}
              data-testid="hero-artist-constellation"
            >
              {constellationArtists.map((artist, index) => (
                <button
                  key={artist.name}
                  type="button"
                  className={`nova-hero__satellite nova-hero__satellite--${index + 1}`}
                  onClick={() => handleOpenArtist(artist.name)}
                  aria-label={onOpenArtist
                    ? copy.openArtist(artist.name)
                    : copy.playSignature(artist.name)}
                >
                  {/* Eager on purpose. The satellites sit above the fold but
                      drift on an 11s float animation, and a lazy image the
                      browser defers never fires load - useImageLoadTimeout then
                      retires it to a generated avatar after 7s. On a cold cache
                      that silently stripped faces off the first screen a
                      visitor ever sees. */}
                  <ArtistAvatar
                    name={artist.name}
                    size={96}
                    tooltip={false}
                    overrideSrc={artist.imageUrl}
                    priority
                    fallbackToGallery={false}
                  />
                  <span className="nova-hero__satellite-name">
                    <bdi dir="auto">{artist.name}</bdi>
                  </span>
                </button>
              ))}
            </div>

            <button
              ref={portraitRef}
              type="button"
              onClick={() => topArtist ? handleOpenArtist(topArtist.name) : triggerCorePulse('open')}
              className={'nova-hero__artist-focus' + (isCorePulsing ? ' is-pulsing' : '')}
              aria-label={topArtist
                ? onOpenArtist
                  ? `${copy.openArtist(topArtist.name)} · ${copy.playSignature(topArtist.name)}`
                  : copy.playSignature(topArtist.name)
                : copy.playSignature('Nova Music Lab')}
            >
              <span className="nova-hero__portrait">
                {topArtist && topArtistPortraitUrl ? (
                  <ArtistAvatar
                    name={topArtist.name}
                    size={320}
                    tooltip={false}
                    overrideSrc={topArtistPortraitUrl}
                    priority
                    fallbackToGallery={false}
                  />
                ) : (
                  <NovaMark size={160} />
                )}
              </span>
              <span className="nova-hero__scan" aria-hidden="true" />
              <span className="nova-hero__pulse-control" aria-hidden="true">
                <Play className="h-5 w-5 fill-current" />
              </span>
            </button>

            </div>

            <div className="nova-hero__coverline">
            <div className="nova-hero__artist-caption">
              <span>{t.heroSection.archiveSnapshot.topArtist}</span>
              <strong><bdi dir="auto">{topArtist?.name ?? t.heroSection.archiveSnapshot.unknown}</bdi></strong>
              <small>
                {topArtist
                  ? t.heroSection.archiveSnapshot.topArtistDetail(fmtNum(topArtist.plays))
                  : t.heroSection.archiveSnapshot.pending}
              </small>
            </div>

            {topTrack && (
              <div className="nova-hero__track-note">
                <CoverArt artist={topTrack.artist} title={topTrack.title} kind="track" size={42} />
                <span>
                  <small>{t.heroSection.archiveSnapshot.topTrack}</small>
                  <strong><bdi dir="auto">{topTrack.title}</bdi></strong>
                </span>
              </div>
            )}

            {constellationArtists.length > 0 && (
              <p className="nova-hero__constellation-source" dir="auto">
                {copy.constellationSource} · {' '}
                <a href={import.meta.env.BASE_URL + 'portrait-credits.html'} className="underline underline-offset-2">
                  {pickLanguage(lang, { en: 'Photo credits', es: 'Créditos de las fotos', he: 'קרדיטים לתמונות' })}
                </a>
              </p>
            )}
            </div>
          </motion.div>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.7, delay: shouldReduceMotion ? 0 : 0.2 }}
            className="nova-hero__story nova-hero__story--words"
          >
            <p className="nova-hero__subtitle">{introCopy.subtitle}</p>
            <p className="nova-hero__lede">{introCopy.support}</p>
            <p className="nova-hero__byline">{introCopy.badge}</p>

            <div className="nova-hero__actions">
              {!compactCover && enterMuseum}
              <button
                type="button"
                onClick={onUpload}
                className="nova-hero__cta nova-hero__cta--secondary"
                aria-describedby="nova-hero-upload-help"
              >
                <FileUp className="h-5 w-5" aria-hidden="true" />
                <span>{copy.buildMuseum}</span>
              </button>
            </div>
            <p id="nova-hero-upload-help" className="nova-hero__upload-help">
              {copy.uploadClarifier}
            </p>

            <div className="nova-hero__utility-links">
              {onOpenTour && (
                <button type="button" data-tour-trigger="hero" aria-haspopup="dialog"
                  onClick={onOpenTour} className="nova-hero__assistant-link">
                  {t.onboarding.reopenLabel}
                </button>
              )}
              <button type="button" onClick={handleLaunchAssistant} className="nova-hero__assistant-link">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{copy.assistantLink}</span>
                <span aria-hidden="true">↗</span>
              </button>
              <CreatorCvLink lang={lang} variant="hero" />
            </div>
          </motion.div>
        </div>

        <div className="nova-hero__ledger">
          <dl className="nova-hero__stats" aria-label={copy.archiveHighlights}>
            <div>
              <dt>{t.hero.scrobbles}</dt>
              <dd><CountUp target={metrics.total_plays} duration={shouldReduceMotion ? 0 : 1.4} /></dd>
            </div>
            <div>
              <dt>{t.hero.hours}</dt>
              <dd>
                <CountUp
                  target={metrics.listening_hours}
                  duration={shouldReduceMotion ? 0 : 1.4}
                  delay={shouldReduceMotion ? 0 : 0.08}
                />
              </dd>
            </div>
            <div>
              <dt>{t.heroSection.archiveSnapshot.peakEra}</dt>
              <dd>{peakYear?.year ?? '—'}</dd>
            </div>
          </dl>
          <TerrainReader series={horizonSeries} focus={terrainFocus} lang={lang} />
        </div>

        <div className="nova-hero__scroll-note" aria-hidden="true">
          <span>{copy.scrollNote}</span>
          <i />
        </div>
      </div>
      </div>

      <CoverStories data={data} lang={lang} onOpenArtist={onOpenArtist ? handleOpenArtist : undefined} />

      <NovaReleaseStory lang={lang} />

      <div className="nova-hero__deep relative z-10" data-testid="hero-deep-archive">
        <div className="nova-hero__section-heading">
          <span>{copy.archiveIntelligence}</span>
          <h2>{t.heroSection.archiveTitle}</h2>
          <p>{t.heroSection.archiveSubtitle}</p>
        </div>

        <div className="nova-hero__deep-grid">
          {aiMusicProfile && (
            <article className="nova-hero__panel nova-hero__dossier">
              <div className="nova-hero__panel-kicker">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{copy.offlineReading}</span>
              </div>
              <h3 dir="auto">{aiMusicProfile.title}</h3>
              <p dir="auto">{aiMusicProfile.report}</p>
              <button type="button" onClick={handleLaunchAssistant} className="nova-hero__panel-action">
                {copy.launchConsole}
                <span className="nova-mirror-rtl" aria-hidden="true">→</span>
              </button>
            </article>
          )}

          {sourceTelemetry.rawEvents > 0 && (
            <article className="nova-hero__panel nova-hero__telemetry">
              <div className="nova-hero__panel-header">
                <div className="nova-hero__panel-kicker">
                  <Database className="h-4 w-4" aria-hidden="true" />
                  <span>{t.heroSection.telemetry.title}</span>
                </div>
                <span className="nova-hero__panel-badge">{t.heroSection.telemetry.badge}</span>
              </div>

              <div
                className="nova-data-ltr nova-hero__source-bar"
                dir="ltr"
                role="img"
                aria-label={t.heroSection.telemetry.barAria + ': ' + sourceTelemetry.segments
                  .map((segment) => SOURCE_PLATFORM_VISUALS[segment.id].label + ' ' + segment.sharePct.toFixed(1) + '%')
                  .join(', ')}
              >
                {sourceTelemetry.segments.map((segment) => {
                  const visual = SOURCE_PLATFORM_VISUALS[segment.id];
                  return (
                    <span
                      key={segment.id}
                      data-testid={'source-segment-' + segment.id}
                      aria-hidden="true"
                      style={{
                        width: segment.barWidthPct + '%',
                        background: 'linear-gradient(to right, ' + visual.from + ', ' + visual.to + ')',
                        boxShadow: '0 0 8px ' + visual.from,
                      }}
                    />
                  );
                })}
              </div>

              <div className="nova-data-ltr nova-hero__source-legend" dir="ltr">
                {sourceTelemetry.segments.map((segment) => {
                  const visual = SOURCE_PLATFORM_VISUALS[segment.id];
                  return (
                    <div key={segment.id}>
                      <i style={{ backgroundColor: visual.from, boxShadow: '0 0 6px ' + visual.from }} />
                      <span><bdi dir="ltr">{visual.label}</bdi></span>
                      <strong className="nova-number-ltr">{fmtNum(segment.plays)}</strong>
                      <small>{segment.sharePct.toFixed(1)}%</small>
                    </div>
                  );
                })}
              </div>

              <dl className="nova-hero__telemetry-totals">
                <div>
                  <dt>{t.heroSection.telemetry.rawInputLabel}</dt>
                  <dd>{fmtNum(sourceTelemetry.rawEvents)} {t.heroSection.telemetry.eventsUnit}</dd>
                </div>
                <div>
                  <dt>{t.heroSection.telemetry.skipsLabel}</dt>
                  <dd>{fmtNum(sourceSummary.spotify_skips)} {t.heroSection.telemetry.eventsUnit}</dd>
                </div>
                <div>
                  <dt>{t.heroSection.telemetry.countedLabel}</dt>
                  <dd>{fmtNum(sourceSummary.merged_plays)} {t.heroSection.telemetry.listensUnit}</dd>
                </div>
              </dl>
            </article>
          )}
        </div>

        <div className="nova-hero__archive-grid">
          {archiveCards.map(({ icon: Icon, accent, label, value, detail, art }) => (
            <article key={label} className="nova-hero__archive-card" style={{ '--archive-accent': accent } as React.CSSProperties}>
              <div className="nova-hero__archive-label">
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </div>
              <div className="nova-hero__archive-value">
                {art && <span>{art}</span>}
                <strong><bdi dir="auto">{value}</bdi></strong>
              </div>
              <p dir="auto">{detail}</p>
            </article>
          ))}
        </div>

        <div className="nova-hero__metric-grid">
          {coreStatCards.map(({ icon: Icon, color, label, val, d }) => (
            <div key={label} className="nova-hero__metric">
              <Icon className={'h-5 w-5 ' + color} aria-hidden="true" />
              <span>{label}</span>
              <strong>
                <CountUp
                  target={val}
                  duration={shouldReduceMotion ? 0 : 1.3}
                  delay={shouldReduceMotion ? 0 : d - 0.7}
                />
              </strong>
            </div>
          ))}
        </div>

        <footer className="nova-hero__sources">
          <p>{t.heroSection.ctaSupport}</p>
          <div>
            {t.heroSection.supportedSources.map(source => <span key={source}>{source}</span>)}
          </div>
        </footer>
      </div>

      {isWarping && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.25 }}
          className="nova-hero__warp fixed inset-0 z-[9999] flex items-center justify-center pointer-events-none"
          aria-live="polite"
        >
          <motion.div
            initial={shouldReduceMotion ? false : { scale: 0.25, opacity: 0 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { scale: 3.5, opacity: [0, 1, 0] }}
            transition={{ duration: shouldReduceMotion ? 0 : 1.15, ease: 'easeIn' }}
            className="nova-hero__warp-ring"
            aria-hidden="true"
          />
          <div className="nova-hero__warp-copy">
            <span className="nova-hero__live-dot" aria-hidden="true" />
            <strong>{copy.initializing}</strong>
            <small>{copy.decryptingAtlas(archiveYearSpan)}</small>
          </div>
        </motion.div>
      )}
    </main>
  );
}
