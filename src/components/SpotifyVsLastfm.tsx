import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { MusicDnaData } from '../types';
import {
  deriveSourceSummary,
  getNightRatio,
  getSourceTelemetry,
  getTwoYearPeak,
} from '../utils/analytics';
import { buildSourceReconciliation } from '../utils/chartIntegrity';
import { useApp } from '../context/AppContext';
import { useExperienceDepth } from '../context/ExperienceContext';
import BrandIcon from './BrandIcon';
import SectionNarrative from './SectionNarrative';
import { localizeSourceNote } from '../utils/localizedDatasetText';
import { ChartCanvas, ChartFrame } from './chartKit';
import { localeFor, pickLanguage } from '../utils/i18n';
import TwoDecksFigure from './evidence/TwoDecksFigure';
import { artistHeadline, isolate, readArtistStory } from './evidence/stories';
import { ArtistPhoto, LevelBar, LinerNotes, useOpenArtist } from './evidence/kit';
import { JoinMark, NoneMark } from './evidence/marks';
import { readTwoDecks } from './evidence/twoDecks';
import { useArrival } from './evidence/useArrival';
import { StudioNumber, StudioRoom, StudioSleeve, StudioSpread } from './studio';

interface SpotifyVsLastfmProps {
  data: MusicDnaData;
}

/** One finding, with the records it names or the share it measures. */
interface Insight {
  title: string;
  body: string;
  records?: Array<{ artist: string; title: string; note: string }>;
  ratio?: { value: number; label: string };
}

export default function SpotifyVsLastfm({ data }: SpotifyVsLastfmProps) {
  const [activeInsight, setActiveInsight] = useState(0);
  const { t, lang } = useApp();
  const openArtist = useOpenArtist();
  const [sourcesRef, sourcesArrived] = useArrival<HTMLUListElement>();
  const experienceDepth = useExperienceDepth();
  const isDeepDive = experienceDepth === 'deep-dive';
  const locale = localeFor(lang);
  const fmtNum = (n: number) => Math.round(n).toLocaleString(locale);
  const source = deriveSourceSummary(data);
  const sourceTelemetry = getSourceTelemetry(source);
  const sourceNote = localizeSourceNote(source, lang);
  const musicBeeSnapshot = data.musicbee_snapshot;
  const lastfmTotal = source.lastfm_plays;
  const spotifyDirectTotal = source.spotify_plays;
  const matchRate = data.core_metrics.match_rate_pct;
  const reconciliation = buildSourceReconciliation(source);
  const spotifyOnlyApprox = source.spotify_short_plays;
  const topArtist = data.top_artists[0];
  const topConsciousArtist = data.top_artists.find(artist => artist.name !== topArtist?.name) ?? data.top_artists[1];
  const twoYearPeak = getTwoYearPeak(data.yearly_eras);
  const night = getNightRatio(data);
  const decks = readTwoDecks(source);
  const labelRecord = data.top_albums[0];
  const leadStory = readArtistStory(data, labelRecord?.artist ?? topArtist?.name ?? '')
    ?? readArtistStory(data, topArtist?.name ?? '');
  const copy = pickLanguage(lang, {
    en: {
        reconciliationTitle: 'Source reconciliation',
        reconciliationSubtitle: 'Raw inbound events → countability filters → deduplicated listens. Every value comes from the active source summary.',
        reconciliationSummary: reconciliation.reconcilesExactly
          ? `${fmtNum(reconciliation.rawEvents)} raw events reconcile exactly to ${fmtNum(reconciliation.finalListens)} counted listens.`
          : `The source summary needs a visible ${fmtNum(Math.abs(reconciliation.adjustment))}-event adjustment to reconcile.`,
        raw: 'Raw source events', short: 'Under 30 seconds', duplicate: 'Cross-source duplicates',
        adjustment: 'Other declared filters', final: 'Final counted listens',
        capabilitiesTitle: 'Capability guide by export format',
        capabilitiesSubtitle: 'What each imported format can usually provide. This does not claim that every optional field was present.',
        metric: 'Signal', direct: '✅ Direct', unavailable: '— Unavailable', conditional: '◐ Export-dependent',
      timestamp: 'Timestamp', album: 'Album metadata', skips: 'Skip / short-play flag',
      context: 'Playlist context', device: 'Device / platform',
      ecosystemTitle: 'Source Observatory',
      ecosystemSubtitle: 'Every supported archive source is visible. Counts are raw inbound events before short-play filtering and cross-source deduplication.',
      friendlyEcosystemTitle: 'Where your listening history comes from',
      friendlyEcosystemSubtitle: 'See which music services contributed information and what each one adds to the story.',
      friendlyReconciliationSummary: reconciliation.adjustment === 0
        ? `After removing very short plays and repeated copies, ${fmtNum(reconciliation.rawEvents)} imported records became ${fmtNum(reconciliation.finalListens)} counted listens.`
        : `Nova kept ${fmtNum(reconciliation.finalListens)} counted listens from ${fmtNum(reconciliation.rawEvents)} imported records. An additional difference of ${fmtNum(Math.abs(reconciliation.adjustment))} records is explained by archive rules in Deep Dive.`,
      imported: 'Imported',
      notImported: 'Not in this archive',
      rawShare: 'of raw events',
      pairLensTitle: 'Detailed pair lens · Last.fm + Spotify',
      pairLensSubtitle: 'The two richest sources receive a deeper field-by-field comparison below; YouTube, Apple Music and ListenBrainz remain visible in the shared observatory.',
      friendlyPairLensTitle: 'What Last.fm and Spotify each add',
      friendlyPairLensSubtitle: 'Last.fm remembers when you listened; Spotify can add duration, skips, device and context when those fields exist in the export.',
      },
    es: {
        reconciliationTitle: 'Reconciliación de fuentes',
        reconciliationSubtitle: 'Eventos crudos → filtros de conteo → escuchas deduplicadas. Cada valor viene del resumen de la fuente activa.',
        reconciliationSummary: reconciliation.reconcilesExactly
          ? `${fmtNum(reconciliation.rawEvents)} eventos crudos reconcilian exactamente con ${fmtNum(reconciliation.finalListens)} escuchas contadas.`
          : `El resumen necesita un ajuste visible de ${fmtNum(Math.abs(reconciliation.adjustment))} eventos para reconciliar.`,
        raw: 'Eventos crudos por fuente', short: 'Menos de 30 segundos', duplicate: 'Duplicados entre fuentes',
        adjustment: 'Otros filtros declarados', final: 'Escuchas finales contadas',
        capabilitiesTitle: 'Guía de capacidades por formato',
        capabilitiesSubtitle: 'Lo que cada formato importado suele aportar. No afirma que todos los campos opcionales estuvieran presentes.',
        metric: 'Señal', direct: '✅ Directo', unavailable: '— Ausente', conditional: '◐ Depende del export',
        timestamp: 'Timestamp', album: 'Metadatos de álbum', skips: 'Skip / reproducción corta',
        context: 'Contexto de playlist', device: 'Dispositivo / plataforma',
        ecosystemTitle: 'Observatorio de Fuentes',
        ecosystemSubtitle: 'Todas las fuentes compatibles quedan visibles. Los conteos son eventos crudos antes de filtrar reproducciones cortas y deduplicar entre servicios.',
        friendlyEcosystemTitle: 'De dónde viene tu historial musical',
        friendlyEcosystemSubtitle: 'Mira qué servicios aportaron información y qué añade cada uno a la historia.',
        friendlyReconciliationSummary: reconciliation.adjustment === 0
          ? `Después de quitar reproducciones muy cortas y copias repetidas, ${fmtNum(reconciliation.rawEvents)} registros importados quedaron en ${fmtNum(reconciliation.finalListens)} escuchas contadas.`
          : `Nova conservó ${fmtNum(reconciliation.finalListens)} escuchas contadas de ${fmtNum(reconciliation.rawEvents)} registros importados. Una diferencia adicional de ${fmtNum(Math.abs(reconciliation.adjustment))} registros se explica con las reglas del archivo en A fondo.`,
        imported: 'Importado',
        notImported: 'No está en este archivo',
        rawShare: 'de eventos crudos',
        pairLensTitle: 'Lupa detallada · Last.fm + Spotify',
        pairLensSubtitle: 'Las dos fuentes más ricas reciben una comparación profunda; YouTube, Apple Music y ListenBrainz siguen visibles en el observatorio común.',
        friendlyPairLensTitle: 'Qué aporta Last.fm y qué aporta Spotify',
        friendlyPairLensSubtitle: 'Last.fm recuerda cuándo escuchaste; Spotify puede añadir duración, saltos, dispositivo y contexto cuando el export los incluye.',
      },
    he: {
        reconciliationTitle: 'התאמת מקורות',
        reconciliationSubtitle: 'אירועי מקור גולמיים ← מסנני ספירה ← השמעות לאחר הסרת כפילויות. כל ערך מגיע מסיכום המקור הפעיל.',
        reconciliationSummary: reconciliation.reconcilesExactly
          ? `${fmtNum(reconciliation.rawEvents)} אירועים גולמיים מתאימים בדיוק ל-${fmtNum(reconciliation.finalListens)} השמעות שנספרו.`
          : `כדי להשלים את ההתאמה נדרש תיקון גלוי של ${fmtNum(Math.abs(reconciliation.adjustment))} אירועים.`,
        raw: 'אירועי מקור גולמיים', short: 'פחות מ-30 שניות', duplicate: 'כפילויות בין מקורות',
        adjustment: 'מסננים מוצהרים נוספים', final: 'השמעות סופיות שנספרו',
        capabilitiesTitle: 'מדריך יכולות לפי פורמט הייצוא',
        capabilitiesSubtitle: 'מה כל פורמט שיובא יכול בדרך כלל לספק. אין זו טענה שכל שדה אופציונלי היה קיים.',
        metric: 'אות', direct: '✅ ישיר', unavailable: '— לא זמין', conditional: '◐ תלוי בקובץ הייצוא',
        timestamp: 'חותמת זמן', album: 'מטא-נתוני אלבום', skips: 'דילוג / השמעה קצרה',
        context: 'הקשר של פלייליסט', device: 'מכשיר / פלטפורמה',
        ecosystemTitle: 'מצפה מקורות',
        ecosystemSubtitle: 'כל מקורות הארכיון הנתמכים מוצגים. הספירות הן אירועים גולמיים לפני סינון השמעות קצרות והסרת כפילויות בין מקורות.',
        friendlyEcosystemTitle: 'מאין מגיעה היסטוריית ההאזנה שלך',
        friendlyEcosystemSubtitle: 'אפשר לראות אילו שירותים תרמו מידע ומה כל אחד מוסיף לסיפור.',
        friendlyReconciliationSummary: reconciliation.adjustment === 0
          ? `לאחר הסרת השמעות קצרות מאוד ורשומות כפולות, ${fmtNum(reconciliation.rawEvents)} רשומות שיובאו הפכו ל־${fmtNum(reconciliation.finalListens)} השמעות שנספרו.`
          : `Nova שמרה ${fmtNum(reconciliation.finalListens)} השמעות שנספרו מתוך ${fmtNum(reconciliation.rawEvents)} רשומות שיובאו. הבדל נוסף של ${fmtNum(Math.abs(reconciliation.adjustment))} רשומות מוסבר בכללי הארכיון במצב ״לעומק״.`,
        imported: 'יובא',
        notImported: 'לא נמצא בארכיון הזה',
        rawShare: 'מתוך האירועים הגולמיים',
        pairLensTitle: 'מבט מפורט · Last.fm + Spotify',
        pairLensSubtitle: 'שני המקורות העשירים ביותר מקבלים השוואה עמוקה; YouTube, Apple Music ו-ListenBrainz נשארים גלויים במצפה המשותף.',
        friendlyPairLensTitle: 'מה Last.fm ומה Spotify מוסיפים',
        friendlyPairLensSubtitle: 'Last.fm זוכר מתי האזנת; Spotify יכול להוסיף משך, דילוגים, מכשיר והקשר כאשר הייצוא כולל אותם.',
      },
  });

  const sourceProviders = [
    { id: 'lastfm', label: 'Last.fm', brand: 'lastfm', color: '#e8334a', plays: source.lastfm_plays },
    { id: 'spotify', label: 'Spotify', brand: 'spotify', color: '#1DB954', plays: source.spotify_plays },
    { id: 'youtube', label: 'YouTube', brand: 'youtube', color: '#ff0033', plays: source.youtube_plays },
    { id: 'apple_music', label: 'Apple Music', brand: 'applemusic', color: '#fa243c', plays: source.apple_music_plays },
    { id: 'listenbrainz', label: 'ListenBrainz', brand: 'listenbrainz', color: '#eb743b', plays: source.listenbrainz_plays },
  ] as const;
  const musicBeeCopy = pickLanguage(lang, {
    en: {
      eyebrow: 'Separate local-library snapshot',
      title: 'Your MusicBee library is connected',
      body: musicBeeSnapshot
        ? `${fmtNum(musicBeeSnapshot.track_count)} tracks across ${fmtNum(musicBeeSnapshot.artist_count)} artists are available for discovery.`
        : '',
      tracks: 'Library tracks',
      artists: 'Library artists',
      albums: 'Albums',
      aggregatePlays: 'MusicBee Play Count',
      playedTracks: 'Tracks with a play count',
      ratedTracks: 'Rated tracks',
      latest: 'Latest recorded play',
      noLatest: 'No last-play date in the XML',
      notAvailable: 'Not included in this XML',
      boundary: 'These are MusicBee library counters—not timestamped listening events. They are never added to Spotify, Last.fm, sessions or the source chart above.',
      simpleBoundary: 'MusicBee stays in its own library view, so Nova does not count the same listening activity twice.',
      technical: 'Technical limits',
      limitations: {
        aggregate_counts_not_timeline: 'Aggregate Play Count cannot reconstruct every historical listening timestamp.',
        separate_source_totals: 'MusicBee counters remain separate from timestamped Spotify, Last.fm and other service totals.',
        paths_and_ids_discarded: 'File locations, persistent IDs and library identifiers were discarded during import.',
      },
    },
    es: {
      eyebrow: 'Foto separada de biblioteca local',
      title: 'Tu biblioteca MusicBee está conectada',
      body: musicBeeSnapshot
        ? `${fmtNum(musicBeeSnapshot.track_count)} canciones de ${fmtNum(musicBeeSnapshot.artist_count)} artistas están disponibles para descubrir.`
        : '',
      tracks: 'Canciones en biblioteca',
      artists: 'Artistas en biblioteca',
      albums: 'Álbumes',
      aggregatePlays: 'Play Count de MusicBee',
      playedTracks: 'Canciones con reproducciones',
      ratedTracks: 'Canciones valoradas',
      latest: 'Última reproducción registrada',
      noLatest: 'El XML no incluye una última fecha',
      notAvailable: 'No está incluido en este XML',
      boundary: 'Son contadores de la biblioteca MusicBee, no eventos con timestamp. Nunca se suman a Spotify, Last.fm, sesiones ni al gráfico de fuentes de arriba.',
      simpleBoundary: 'MusicBee queda en su propia vista de biblioteca para que Nova no cuente dos veces la misma actividad musical.',
      technical: 'Límites técnicos',
      limitations: {
        aggregate_counts_not_timeline: 'El Play Count agregado no puede reconstruir cada timestamp histórico de escucha.',
        separate_source_totals: 'Los contadores de MusicBee quedan separados de los totales con timestamp de Spotify, Last.fm y otros servicios.',
        paths_and_ids_discarded: 'Las rutas de archivos, IDs persistentes e identificadores de biblioteca se descartaron al importar.',
      },
    },
    he: {
      eyebrow: 'תמונת מצב נפרדת של הספרייה המקומית',
      title: 'ספריית MusicBee שלך מחוברת',
      body: musicBeeSnapshot
        ? `${fmtNum(musicBeeSnapshot.track_count)} שירים של ${fmtNum(musicBeeSnapshot.artist_count)} אמנים זמינים לגילוי.`
        : '',
      tracks: 'שירים בספרייה',
      artists: 'אמנים בספרייה',
      albums: 'אלבומים',
      aggregatePlays: 'מונה ההשמעות של MusicBee',
      playedTracks: 'שירים עם מונה השמעות',
      ratedTracks: 'שירים שקיבלו דירוג',
      latest: 'ההשמעה האחרונה שנרשמה',
      noLatest: 'אין ב-XML תאריך השמעה אחרון',
      notAvailable: 'לא נכלל בקובץ ה-XML הזה',
      boundary: 'אלה מונים של ספריית MusicBee, לא אירועי האזנה עם חותמת זמן. הם לעולם אינם מתווספים ל-Spotify, ל-Last.fm, לסשנים או לתרשים המקורות למעלה.',
      simpleBoundary: 'MusicBee נשאר בתצוגת ספרייה נפרדת, כדי ש-Nova לא תספור את אותה פעילות מוזיקלית פעמיים.',
      technical: 'מגבלות טכניות',
      limitations: {
        aggregate_counts_not_timeline: 'מונה השמעות מצטבר אינו יכול לשחזר כל חותמת זמן היסטורית של האזנה.',
        separate_source_totals: 'מוני MusicBee נשארים נפרדים מסיכומי Spotify, Last.fm ושירותים אחרים המבוססים על חותמות זמן.',
        paths_and_ids_discarded: 'נתיבי קבצים, מזהים קבועים ומזהי ספרייה הוסרו בזמן הייבוא.',
      },
    },
  });

  const waterfallRows = [
    { stage: copy.raw, delta: reconciliation.rawEvents, runningTotal: reconciliation.rawEvents, start: 0, end: reconciliation.rawEvents, tone: 'anchor' },
    { stage: copy.short, delta: -reconciliation.shortEvents, runningTotal: reconciliation.afterShort, start: reconciliation.afterShort, end: reconciliation.rawEvents, tone: 'remove' },
    { stage: copy.duplicate, delta: -reconciliation.duplicateEvents, runningTotal: reconciliation.afterDeduplication, start: reconciliation.afterDeduplication, end: reconciliation.afterShort, tone: 'remove' },
    ...(reconciliation.adjustment !== 0 ? [{
      stage: copy.adjustment,
      delta: reconciliation.adjustment,
      runningTotal: reconciliation.finalListens,
      start: Math.min(reconciliation.afterDeduplication, reconciliation.finalListens),
      end: Math.max(reconciliation.afterDeduplication, reconciliation.finalListens),
      tone: reconciliation.adjustment > 0 ? 'add' : 'remove',
    }] : []),
    { stage: copy.final, delta: reconciliation.finalListens, runningTotal: reconciliation.finalListens, start: 0, end: reconciliation.finalListens, tone: 'final' },
  ];
  const waterfallMax = Math.max(1, reconciliation.rawEvents, reconciliation.finalListens);
  const available = (plays: number, value: string) => plays ? value : copy.unavailable;
  const capabilityRows = [
    {
      metric: copy.timestamp,
      lastfm: available(source.lastfm_plays, copy.direct),
      spotify: available(source.spotify_plays, copy.direct),
      youtube: available(source.youtube_plays, copy.direct),
      apple_music: available(source.apple_music_plays, copy.direct),
      listenbrainz: available(source.listenbrainz_plays, copy.direct),
    },
    {
      metric: copy.album,
      lastfm: available(source.lastfm_plays, copy.direct),
      spotify: available(source.spotify_plays, copy.direct),
      youtube: available(source.youtube_plays, copy.unavailable),
      apple_music: available(source.apple_music_plays, copy.conditional),
      listenbrainz: available(source.listenbrainz_plays, copy.conditional),
    },
    {
      metric: copy.skips,
      lastfm: copy.unavailable,
      spotify: available(source.spotify_plays, copy.conditional),
      youtube: copy.unavailable,
      apple_music: copy.unavailable,
      listenbrainz: copy.unavailable,
    },
    {
      metric: copy.device,
      lastfm: copy.unavailable,
      spotify: available(source.spotify_plays, copy.conditional),
      youtube: copy.unavailable,
      apple_music: copy.unavailable,
      listenbrainz: copy.unavailable,
    },
  ];

  const providerName = (id: string) => sourceProviders.find(provider => provider.id === id)?.label ?? id;
  const spoken = pickLanguage(lang, {
    en: {
      headline: decks.shared > 0
        ? `Two services wrote down the same play ${fmtNum(decks.shared)} times`
        : decks.decks.length
          ? `Every play here comes from ${decks.decks.map(deck => providerName(deck.id)).join(' and ')}`
          : 'No service has sent any plays yet',
      number: 'plays, each one counted once',
      figure: decks.decks.length > 1
        ? `Two records drawn to scale. ${providerName(decks.decks[0].id)} holds ${fmtNum(decks.decks[0].counted)} plays and ${providerName(decks.decks[1].id)} holds ${fmtNum(decks.decks[1].counted)}. They share ${fmtNum(decks.shared)}.`
        : 'One record: a single service sent every play.',
      label: labelRecord
        ? `The label both records share is the most played one here, ${isolate(labelRecord.title)} by ${isolate(labelRecord.artist)}. The archive does not store which service heard which artist.`
        : '',
      shared: 'Heard by two services', sharedWhy: 'Counted once, so they come off the sum',
      short: `After ${fmtNum(reconciliation.shortEvents)} plays under 30 seconds were set aside`,
      adjust: copy.adjustment, total: 'Plays Nova counts',
      open: (name: string) => `Open the ${isolate(name)} room`,
      match: 'of the music is on both sides',
      plays: 'plays',
      findings: 'Choose a finding',
      table: 'Capability table, scrolls sideways',
    },
    es: {
      headline: decks.shared > 0
        ? `Dos servicios anotaron la misma escucha ${fmtNum(decks.shared)} veces`
        : decks.decks.length
          ? `Todo lo que suena aquí viene de ${decks.decks.map(deck => providerName(deck.id)).join(' y ')}`
          : 'Ningún servicio ha enviado escuchas todavía',
      number: 'reproducciones, cada una contada una sola vez',
      figure: decks.decks.length > 1
        ? `Dos discos dibujados a escala. ${providerName(decks.decks[0].id)} tiene ${fmtNum(decks.decks[0].counted)} reproducciones y ${providerName(decks.decks[1].id)}, ${fmtNum(decks.decks[1].counted)}. Comparten ${fmtNum(decks.shared)}.`
        : 'Un solo disco: un único servicio envió todas las reproducciones.',
      label: labelRecord
        ? `La etiqueta que comparten los dos discos es el más escuchado de aquí, ${isolate(labelRecord.title)} de ${isolate(labelRecord.artist)}. El archivo no guarda qué servicio oyó a cada artista.`
        : '',
      shared: 'Oídas por dos servicios', sharedWhy: 'Se cuentan una sola vez, así que se restan',
      short: `Tras apartar ${fmtNum(reconciliation.shortEvents)} de menos de 30 segundos`,
      adjust: copy.adjustment, total: 'Reproducciones que cuenta Nova',
      open: (name: string) => `Abrir la sala de ${isolate(name)}`,
      match: 'de la música está en los dos lados',
      plays: 'reproducciones',
      findings: 'Elige un hallazgo',
      table: 'Tabla de capacidades, se desplaza hacia los lados',
    },
    he: {
      headline: decks.shared > 0
        ? `שני שירותים רשמו את אותה השמעה ${fmtNum(decks.shared)} פעמים`
        : decks.decks.length
          ? `כל ההשמעות כאן הגיעו מ־${decks.decks.map(deck => isolate(providerName(deck.id))).join(' ומ־')}`
          : 'אף שירות עדיין לא שלח השמעות',
      number: 'השמעות, כל אחת נספרה פעם אחת',
      figure: decks.decks.length > 1
        ? `שני תקליטים בקנה מידה. ב־${isolate(providerName(decks.decks[0].id))} יש ${fmtNum(decks.decks[0].counted)} השמעות וב־${isolate(providerName(decks.decks[1].id))} יש ${fmtNum(decks.decks[1].counted)}. המשותף לשניהם: ${fmtNum(decks.shared)}.`
        : 'תקליט אחד: שירות יחיד שלח את כל ההשמעות.',
      label: labelRecord
        ? `התווית המשותפת לשני התקליטים היא האלבום המושמע ביותר כאן, ${isolate(labelRecord.title)} של ${isolate(labelRecord.artist)}. הארכיון אינו שומר איזה שירות שמע כל אמן.`
        : '',
      shared: 'נשמעו בשני שירותים', sharedWhy: 'נספרות פעם אחת, ולכן מופחתות מהסכום',
      short: `אחרי שהוצאו ${fmtNum(reconciliation.shortEvents)} השמעות קצרות מ־30 שניות`,
      adjust: copy.adjustment, total: 'השמעות ש־Nova סופרת',
      open: (name: string) => `לחדר של ${isolate(name)}`,
      match: 'מהמוזיקה נמצאת בשני הצדדים',
      plays: 'השמעות',
      findings: 'בחירת ממצא',
      table: 'טבלת יכולות, נגללת לצדדים',
    },
  });

  const playsNote = (plays: number) => `${fmtNum(plays)} ${spoken.plays}`;
  const artistRecord = (name: string | undefined, note: string) => {
    const story = name ? readArtistStory(data, name) : null;
    return story?.record ? { artist: story.name, title: story.record.title, note } : null;
  };
  const isRecord = <T,>(value: T | null): value is T => value !== null;
  const peakYears = data.yearly_eras.filter(era => twoYearPeak.label.split('-').includes(String(era.year)));

  const insights: Insight[] = [
    {
      title: t.spotifyVsLastfm.insightDominantArtistsTitle,
      body: t.spotifyVsLastfm.insightDominantArtistsBody(
        topArtist?.name ?? t.spotifyVsLastfm.yourTopArtistFallback,
        fmtNum(topArtist?.plays ?? 0),
        topConsciousArtist?.name ?? t.spotifyVsLastfm.yourSecondWaveFallback,
      ),
      records: [topArtist, topConsciousArtist]
        .map(artist => artistRecord(artist?.name, playsNote(artist?.plays ?? 0)))
        .filter(isRecord),
    },
    {
      title: t.spotifyVsLastfm.insightSkipsTitle,
      body: t.spotifyVsLastfm.insightSkipsBody(fmtNum(spotifyOnlyApprox)),
      ratio: spotifyDirectTotal
        ? { value: spotifyOnlyApprox / spotifyDirectTotal, label: pickLanguage(lang, { en: 'of Spotify events lasted under 30 seconds', es: 'de los eventos de Spotify duró menos de 30 segundos', he: 'מאירועי Spotify נמשכו פחות מ־30 שניות' }) }
        : undefined,
    },
    {
      title: t.spotifyVsLastfm.insightTwoYearArcTitle(twoYearPeak.label),
      body: t.spotifyVsLastfm.insightTwoYearArcBody(fmtNum(twoYearPeak.plays)),
      records: peakYears
        .map(era => artistRecord(era.top_artist, pickLanguage(lang, {
          en: `Most played in ${era.year}`, es: `Lo más oído de ${era.year}`, he: `המושמע ביותר ב־${era.year}`,
        })))
        .filter(isRecord),
    },
    {
      title: t.spotifyVsLastfm.insightNightModeTitle,
      body: t.spotifyVsLastfm.insightNightModeBody(night),
      ratio: { value: night / 100, label: pickLanguage(lang, { en: 'of plays fall between midnight and six', es: 'de las escuchas cae entre la medianoche y las seis', he: 'מההשמעות הן בין חצות לשש בבוקר' }) },
    },
    {
      title: t.spotifyVsLastfm.insightOverlapTitle,
      body: t.spotifyVsLastfm.insightOverlapBody(source.overlap_unique_tracks),
      ratio: data.core_metrics.unique_tracks
        ? { value: source.overlap_unique_tracks / data.core_metrics.unique_tracks, label: pickLanguage(lang, { en: 'of the songs appear in two services', es: 'de las canciones aparece en dos servicios', he: 'מהשירים מופיעים בשני שירותים' }) }
        : undefined,
    },
  ];
  const insight = insights[activeInsight];

  const figures = [
    {
      label: copy.raw,
      value: fmtNum(reconciliation.rawEvents),
      note: pickLanguage(lang, { en: 'All inbound source counters', es: 'Todos los contadores de entrada', he: 'כל מוני האירועים שנקלטו' }),
    },
    {
      label: copy.short,
      value: fmtNum(reconciliation.shortEvents),
      note: pickLanguage(lang, { en: 'Excluded from counted listens', es: 'Excluidos de escuchas contadas', he: 'לא נכללו בהשמעות שנספרו' }),
    },
    {
      label: copy.duplicate,
      value: fmtNum(reconciliation.duplicateEvents),
      note: pickLanguage(lang, { en: 'Collapsed to one listen', es: 'Colapsados a una escucha', he: 'אוחדו להשמעה אחת' }),
    },
    {
      label: copy.final,
      value: fmtNum(reconciliation.finalListens),
      note: reconciliation.reconcilesExactly
        ? pickLanguage(lang, { en: 'Exact reconciliation', es: 'Reconciliación exacta', he: 'התאמה מדויקת' })
        : pickLanguage(lang, { en: 'Includes visible adjustment', es: 'Incluye ajuste visible', he: 'כולל תיקון גלוי' }),
    },
  ];

  const pairSides = [
    {
      id: 'lastfm',
      name: 'Last.fm',
      total: fmtNum(lastfmTotal),
      note: t.spotifyVsLastfm.verifiedScrobbles,
      rule: 'var(--ev-steel)',
      facts: [
        [true, t.spotifyVsLastfm.lastfmExactTimestamps],
        [true, t.spotifyVsLastfm.lastfmFullAlbumData],
        [false, t.spotifyVsLastfm.lastfmNoSkipData],
        [false, t.spotifyVsLastfm.lastfmNoPlaylistContext],
      ] as const,
    },
    {
      id: 'spotify',
      name: 'Spotify',
      total: spotifyDirectTotal ? fmtNum(spotifyDirectTotal) : '—',
      note: spotifyDirectTotal
        ? t.spotifyVsLastfm.measuredPlaysIncludesSkips
        : pickLanguage(lang, { en: 'No direct Spotify export', es: 'Sin export directo de Spotify', he: 'אין ייצוא ישיר מ-Spotify' }),
      rule: 'var(--ev-lead)',
      facts: [
        [true, t.spotifyVsLastfm.spotifySkipDataIncluded],
        [true, t.spotifyVsLastfm.spotifyPlaylistContext],
        [true, t.spotifyVsLastfm.spotifyOfflineDevice],
        [false, t.spotifyVsLastfm.spotifyEmptyPre2015],
      ] as const,
    },
  ];
  const pairSide = (side: (typeof pairSides)[number]) => (
    <div key={side.id} className="ev-pair__side" style={{ '--ev-pair-rule': side.rule } as React.CSSProperties}>
      <h3 className="studio-name flex items-center gap-3">
        <BrandIcon name={side.id} size={22} />
        <bdi>{side.name}</bdi>
      </h3>
      <p className="m-0">
        <span className="ev-figures__value nova-number-ltr block">{side.total}</span>
        <span className="ev-figures__note">{side.note}</span>
      </p>
      <ul className="ev-pair__list">
        {side.facts.map(([has, label]) => (
          <li key={label} data-has={has}>
            {has ? <Check aria-hidden="true" /> : <NoneMark aria-hidden="true" />}
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <StudioRoom className="ev-room">
      <StudioSpread
        headline={spoken.headline}
        media={(
          <figure className="m-0">
            <TwoDecksFigure model={decks} record={labelRecord} label={spoken.figure} />
            <figcaption>
              <dl className="ev-ledger">
                {decks.decks.map((deck, index) => (
                  <div key={deck.id} className="ev-ledger__row">
                    <dt>
                      <span className="ev-swatch" style={{ '--ev-swatch': index ? 'var(--ev-lead)' : 'var(--ev-steel)' } as React.CSSProperties} aria-hidden="true" />
                      <bdi>{providerName(deck.id)}</bdi>
                    </dt>
                    <dd className="nova-number-ltr">{fmtNum(deck.counted)}</dd>
                    {deck.id === 'spotify' && deck.raw !== deck.counted ? <dd className="ev-ledger__why">{spoken.short}</dd> : null}
                  </div>
                ))}
                {decks.singles.map(single => (
                  <div key={single.id} className="ev-ledger__row">
                    <dt>
                      <span className="ev-swatch" style={{ '--ev-swatch': 'var(--ev-steel-lo)' } as React.CSSProperties} aria-hidden="true" />
                      <bdi>{providerName(single.id)}</bdi>
                    </dt>
                    <dd className="nova-number-ltr">{fmtNum(single.counted)}</dd>
                  </div>
                ))}
                {decks.shared > 0 ? (
                  <div className="ev-ledger__row">
                    <dt><span className="ev-swatch ev-swatch--shared" aria-hidden="true" />{spoken.shared}</dt>
                    <dd className="nova-number-ltr">−{fmtNum(decks.shared)}</dd>
                    <dd className="ev-ledger__why">{spoken.sharedWhy}</dd>
                  </div>
                ) : null}
                {reconciliation.adjustment !== 0 ? (
                  <div className="ev-ledger__row">
                    <dt><span aria-hidden="true" />{spoken.adjust}</dt>
                    <dd className="nova-number-ltr">{reconciliation.adjustment > 0 ? '+' : '−'}{fmtNum(Math.abs(reconciliation.adjustment))}</dd>
                  </div>
                ) : null}
                <div className="ev-ledger__row ev-ledger__row--total">
                  <dt><span aria-hidden="true" />{spoken.total}</dt>
                  <dd className="nova-number-ltr">{fmtNum(reconciliation.finalListens)}</dd>
                </div>
              </dl>
              {spoken.label ? <p className="ev-note mt-4">{spoken.label}</p> : null}
            </figcaption>
          </figure>
        )}
      >
        <StudioNumber value={reconciliation.finalListens} label={spoken.number} unavailable="—" />
        <p data-testid="source-friendly-summary" className="studio-body">
          {copy.friendlyReconciliationSummary}
        </p>
      </StudioSpread>

      <SectionNarrative content={t.deepNarratives.compare} accent="c4" />

      {leadStory ? (
        <StudioSpread
          className="ev-quiet"
          mediaSide="start"
          headline={artistHeadline(leadStory, lang)}
          media={<ArtistPhoto name={leadStory.name} record={leadStory.record} size={820} />}
        >
          <LinerNotes story={leadStory} />
          <button type="button" className="ev-button" onClick={() => openArtist(leadStory.name)}>
            {spoken.open(leadStory.name)}
            <ArrowRight className="nova-mirror-rtl h-4 w-4" aria-hidden="true" />
          </button>
        </StudioSpread>
      ) : null}

      <div data-testid="source-ecosystem">
        <StudioSpread
          className="ev-quiet"
          headline={isDeepDive ? copy.ecosystemTitle : copy.friendlyEcosystemTitle}
          media={(
            <ul ref={sourcesRef} data-arrived={sourcesArrived} className="ev-sources studio-panel">
              {sourceProviders.map(provider => {
                const share = sourceTelemetry.segments.find(segment => segment.id === provider.id)?.sharePct ?? 0;
                const present = provider.plays > 0;
                return (
                  <li
                    key={provider.id}
                    data-testid={`source-provider-${provider.id}`}
                    data-present={present}
                    className="ev-sources__row"
                  >
                    <BrandIcon name={provider.brand} size={24} />
                    <h3 className="ev-sources__name">{provider.label}</h3>
                    <p className="ev-sources__count nova-number-ltr">{present ? fmtNum(provider.plays) : '—'}</p>
                    {present ? <LevelBar className="ev-sources__meter" ratio={share / 100} /> : null}
                    <p className="ev-sources__state">
                      {present
                        ? isDeepDive
                          ? `${share.toLocaleString(locale, { maximumFractionDigits: 1 })}% ${copy.rawShare}`
                          : copy.imported
                        : copy.notImported}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        >
          <p className="studio-body">{isDeepDive ? copy.ecosystemSubtitle : copy.friendlyEcosystemSubtitle}</p>
        </StudioSpread>
      </div>

      {musicBeeSnapshot ? (
        <section data-testid="musicbee-library-layer" className="ev-stack" aria-labelledby="sources-musicbee">
          <h2 id="sources-musicbee" className="ev-title flex items-center gap-3">
            <BrandIcon name="musicbee" size={28} />
            <span>{musicBeeCopy.title}</span>
          </h2>
          <p className="studio-body">{musicBeeCopy.body}</p>
          <dl className="ev-figures">
            {[
              [musicBeeCopy.tracks, fmtNum(musicBeeSnapshot.track_count)],
              [musicBeeCopy.artists, fmtNum(musicBeeSnapshot.artist_count)],
              [musicBeeCopy.albums, fmtNum(musicBeeSnapshot.album_count)],
              ...(isDeepDive ? [
                [
                  musicBeeCopy.aggregatePlays,
                  musicBeeSnapshot.capabilities.aggregate_play_counts
                    ? fmtNum(musicBeeSnapshot.total_play_count)
                    : musicBeeCopy.notAvailable,
                ],
                [
                  musicBeeCopy.playedTracks,
                  musicBeeSnapshot.capabilities.aggregate_play_counts
                    ? fmtNum(musicBeeSnapshot.played_track_count)
                    : musicBeeCopy.notAvailable,
                ],
                [musicBeeCopy.ratedTracks, fmtNum(musicBeeSnapshot.rated_track_count)],
                [
                  musicBeeCopy.latest,
                  musicBeeSnapshot.capabilities.last_played
                    ? musicBeeSnapshot.latest_played_at
                      ? new Date(musicBeeSnapshot.latest_played_at).toLocaleDateString(locale)
                      : musicBeeCopy.noLatest
                    : musicBeeCopy.notAvailable,
                ],
              ] : []),
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="ev-figures__value">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="ev-note">
            {musicBeeCopy.eyebrow}. {isDeepDive ? musicBeeCopy.boundary : musicBeeCopy.simpleBoundary}
          </p>
          {isDeepDive ? (
            <div className="ev-stack">
              <h3 className="studio-name">{musicBeeCopy.technical}</h3>
              <ul className="ev-note m-0 list-disc space-y-1 ps-5">
                {musicBeeSnapshot.limitations.map(limitation => (
                  <li key={limitation}>{musicBeeCopy.limitations[limitation]}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="ev-stack" aria-labelledby="sources-pair">
        <h2 id="sources-pair" className="ev-title">
          {isDeepDive ? copy.pairLensTitle : copy.friendlyPairLensTitle}
        </h2>
        <p className="studio-body">{isDeepDive ? copy.pairLensSubtitle : copy.friendlyPairLensSubtitle}</p>
        <div className="ev-pair mt-2">
          {pairSide(pairSides[0])}
          <div className="ev-pair__side">
            <StudioNumber
              value={matchRate / 100}
              format={{ style: 'percent', maximumFractionDigits: 2 }}
              label={spoken.match}
              unavailable="—"
            />
            <LevelBar ratio={matchRate / 100} />
            <p className="ev-note">{t.spotifyVsLastfm.artistsAndTracksOverlap}</p>
          </div>
          {pairSide(pairSides[1])}
        </div>
      </section>

      {isDeepDive ? (
        <>
          <dl className="ev-figures">
            {figures.map(item => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd className="ev-figures__value"><span className="nova-number-ltr">{item.value}</span></dd>
                <dd className="ev-figures__note">{item.note}</dd>
              </div>
            ))}
          </dl>

          <div className="studio-panel">
            <ChartFrame
              title={copy.reconciliationTitle}
              subtitle={copy.reconciliationSubtitle}
              summary={copy.reconciliationSummary}
              status={reconciliation.reconcilesExactly ? 'exact' : 'estimated'}
              tableRows={waterfallRows.map(({ stage, delta, runningTotal }) => ({ stage, delta, runningTotal }))}
              fileName="nova-source-reconciliation.csv"
            >
              <ChartCanvas className="ev-bridge" data-testid="source-reconciliation-waterfall">
                {waterfallRows.map(row => (
                  <div key={row.stage} className="ev-bridge__row">
                    <span dir="auto">{row.stage}</span>
                    <b>{row.tone === 'remove' ? '−' : row.tone === 'add' ? '+' : ''}{fmtNum(Math.abs(row.delta))}</b>
                    <span className="ev-bridge__track" aria-hidden="true">
                      <span
                        className="ev-bridge__bar"
                        data-tone={row.tone}
                        style={{
                          left: `${(Math.min(row.start, row.end) / waterfallMax) * 100}%`,
                          width: `${Math.max(0.6, (Math.abs(row.end - row.start) / waterfallMax) * 100)}%`,
                        }}
                      />
                    </span>
                  </div>
                ))}
              </ChartCanvas>
            </ChartFrame>
          </div>

          <section className="ev-stack" aria-labelledby="sources-guide">
            <h2 id="sources-guide" className="ev-title">{copy.capabilitiesTitle}</h2>
            <p className="studio-body">{copy.capabilitiesSubtitle}</p>
            <div data-testid="source-capability-matrix" className="ev-table" role="region" aria-label={spoken.table} tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">{copy.metric}</th>
                    {sourceProviders.map(provider => (
                      <th key={provider.id} scope="col">
                        <span className="inline-flex items-center gap-2">
                          <BrandIcon name={provider.brand} size={15} />
                          {provider.label}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {capabilityRows.map(row => (
                    <tr key={row.metric}>
                      <th scope="row">{row.metric}</th>
                      {sourceProviders.map(provider => <td key={provider.id}>{row[provider.id]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="ev-note flex items-start gap-2">
              <JoinMark className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {pickLanguage(lang, {
                en: 'This is a parser/format guide, not a field-presence receipt or a platform quality ranking.',
                es: 'Es una guía del parser y del formato, no un recibo de campos presentes ni un ranking de calidad entre plataformas.',
                he: 'זהו מדריך לפורמט ולמנתח, לא אישור אילו שדות היו בקובץ ולא דירוג איכות של הפלטפורמות.',
              })}
            </p>
          </section>
        </>
      ) : null}

      <StudioSpread
        className="ev-quiet"
        headline={t.spotifyVsLastfm.hiddenInsightsTitle}
        media={(
          <div className="ev-stack" aria-live="polite">
            <h3 className="studio-name">{insight.title}</h3>
            {insight.records?.length ? (
              <ul className="ev-findings__records">
                {insight.records.map(item => (
                  <li key={`${item.artist}-${item.note}`}>
                    <StudioSleeve artist={item.artist} title={item.title} size={168} />
                    <span>
                      <button type="button" className="ev-link font-semibold" onClick={() => openArtist(item.artist)}>
                        <bdi>{item.artist}</bdi>
                      </button>
                      <small><bdi>{item.title}</bdi></small>
                      <small>{item.note}</small>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {insight.ratio ? (
              <>
                <StudioNumber
                  value={insight.ratio.value}
                  format={{ style: 'percent', maximumFractionDigits: 0 }}
                  label={insight.ratio.label}
                  unavailable="—"
                />
                <LevelBar ratio={insight.ratio.value} />
              </>
            ) : null}
            <p className="studio-body">{insight.body}</p>
          </div>
        )}
      >
        <div className="ev-findings__list" role="group" aria-label={spoken.findings}>
          {insights.map((item, index) => (
            <button
              key={item.title}
              type="button"
              className="ev-findings__tab"
              aria-pressed={activeInsight === index}
              onClick={() => setActiveInsight(index)}
            >
              <span>{item.title.split(':')[0]}</span>
              <ArrowRight className="nova-mirror-rtl h-5 w-5" aria-hidden="true" />
            </button>
          ))}
        </div>
      </StudioSpread>

      <aside className="ev-stack" aria-labelledby="sources-note">
        <h2 id="sources-note" className="studio-name">{t.spotifyVsLastfm.dataQualityNoteTitle}</h2>
        <p className="ev-note">
          {sourceNote}
          {!spotifyDirectTotal && (
            <span> {pickLanguage(lang, { en: 'No Spotify count has been estimated.', es: 'No se ha estimado ningún conteo de Spotify.', he: 'לא הוערך מספר השמעות עבור Spotify.' })}</span>
          )}
        </p>
      </aside>
    </StudioRoom>
  );
}
