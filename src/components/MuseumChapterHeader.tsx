import StudioRelicsA from './StudioRelicsA';
import StudioRelicsB from './StudioRelicsB';
import { ChapterInstruments } from './ChapterInstruments';
import React, { useId } from 'react';

import type { MusicDnaData } from '../types';
import { getArtistOriginGeography } from '../utils/analytics';
import { localizeCountryName, localizeGenreName } from '../utils/localizedDatasetText';
import { directionFor, localeFor, pickLanguage, type Lang } from '../utils/i18n';
import {
  MUSEUM_CHAPTER_TABS,
  museumVisualFor,
  type MuseumChapterMotif,
  type MuseumChapterTab,
} from './museumVisualIdentity';
import './MuseumChapterHeader.css';
import { RoomCrystal, RoomPanorama } from './RoomDecor';

export type { MuseumChapterTab } from './museumVisualIdentity';
export { MUSEUM_CHAPTER_TABS } from './museumVisualIdentity';

type MetricKind =
  | 'plays'
  | 'artists'
  | 'tracks'
  | 'albums'
  | 'hours'
  | 'activeDays'
  | 'lifetimeActiveDays'
  | 'years'
  | 'peakYear'
  | 'topArtist'
  | 'topArtistPlays'
  | 'topGenre'
  | 'countries'
  | 'topCountry'
  | 'obsessions'
  | 'streak'
  | 'maxDay'
  | 'allTimeMaxDay'
  | 'matchRate'
  | 'sessions'
  | 'sources'
  | 'platforms';

type LocalizedText = Record<Lang, string>;

interface ChapterDefinition {
  number: string;
  emoji: string;
  eyebrow: LocalizedText;
  title: LocalizedText;
  description: LocalizedText;
  metrics: readonly [MetricKind, MetricKind];
}

interface MuseumChapterHeaderProps {
  activeTab: string;
  data: MusicDnaData;
  lang: Lang;
  density?: 'compact' | 'cinematic';
  routePosition?: {
    current: number;
    total: number;
  };
}

interface ChapterMetric {
  label: string;
  value: string;
}

const CHAPTERS: Record<MuseumChapterTab, ChapterDefinition> = {
  dashboard: {
    number: '01', emoji: '🧭', metrics: ['plays', 'artists'],
    eyebrow: { es: 'Panorama maestro', en: 'Master overview', he: 'סקירת־על' },
    title: { es: 'Sala de Control', en: 'The Control Room', he: 'חדר הבקרה' },
    description: { es: 'Tu archivo completo se ordena como una exposición viva.', en: 'Your complete archive, arranged as a living exhibition.', he: 'הארכיון המלא שלך מסודר כתערוכה חיה.' },
  },
  aiassistant: {
    number: '02', emoji: '🔮', metrics: ['artists', 'tracks'],
    eyebrow: { es: 'Inteligencia curatorial', en: 'Curatorial intelligence', he: 'אוצרות חכמה' },
    title: { es: 'Oráculo de Escucha', en: 'The Listening Oracle', he: 'אורקל ההאזנה' },
    description: { es: 'Conversaciones guiadas por las huellas reales de tu colección.', en: 'Conversations guided by the real traces inside your collection.', he: 'שיחות המונחות בידי העקבות האמיתיים שבאוסף שלך.' },
  },
  eras: {
    number: '03', emoji: '⏳', metrics: ['years', 'peakYear'],
    eyebrow: { es: 'Cronología personal', en: 'Personal chronology', he: 'כרונולוגיה אישית' },
    title: { es: 'Archivo de Eras', en: 'The Era Archive', he: 'ארכיון התקופות' },
    description: { es: 'Cada año conserva un clima, un protagonista y una transformación.', en: 'Every year preserves a mood, a protagonist and a transformation.', he: 'כל שנה משמרת אווירה, דמות מובילה ושינוי.' },
  },
  top: {
    number: '04', emoji: '🏆', metrics: ['topArtist', 'topArtistPlays'],
    eyebrow: { es: 'Colección permanente', en: 'Permanent collection', he: 'אוסף קבוע' },
    title: { es: 'Panteón Sonoro', en: 'The Sonic Pantheon', he: 'היכל הצלילים' },
    description: { es: 'Los nombres y canciones que ganaron un lugar permanente.', en: 'The names and songs that earned a permanent place.', he: 'השמות והשירים שזכו במקום קבוע.' },
  },
  timecapsule: {
    number: '05', emoji: '🕰️', metrics: ['years', 'hours'],
    eyebrow: { es: 'Memoria en movimiento', en: 'Memory in motion', he: 'זיכרון בתנועה' },
    title: { es: 'Cámara del Tiempo', en: 'The Time Chamber', he: 'חדר הזמן' },
    description: { es: 'Momentos distantes vuelven a sonar dentro de una sola línea vital.', en: 'Distant moments sound again along one continuous life line.', he: 'רגעים רחוקים נשמעים מחדש לאורך קו חיים אחד רציף.' },
  },
  onthisday: {
    number: '22', emoji: '📅', metrics: ['years', 'activeDays'],
    eyebrow: { es: 'Aniversarios sonoros', en: 'Sonic anniversaries', he: 'ימי שנה מוזיקליים' },
    title: { es: 'En un día como hoy', en: 'On This Day', he: 'ביום זה' },
    description: { es: 'Una misma fecha, escuchada a través de todos los años del archivo.', en: 'One date, heard again across every year of the archive.', he: 'תאריך אחד, שנשמע מחדש לאורך כל שנות הארכיון.' },
  },
  personality: {
    number: '06', emoji: '🧠', metrics: ['topGenre', 'artists'],
    eyebrow: { es: 'Espejo conductual', en: 'Behavioral mirror', he: 'מראה התנהגותית' },
    title: { es: 'Espejo de Personalidad', en: 'The Personality Mirror', he: 'מראת האישיות' },
    description: { es: 'Tus patrones musicales se convierten en rasgos, tensiones y fortalezas.', en: 'Your musical patterns become traits, tensions and strengths.', he: 'הדפוסים המוזיקליים שלך הופכים לתכונות, מתחים וחוזקות.' },
  },
  emotions: {
    number: '07', emoji: '💗', metrics: ['topGenre', 'hours'],
    eyebrow: { es: 'Frecuencia afectiva', en: 'Emotional frequency', he: 'תדר רגשי' },
    title: { es: 'Galería Emocional', en: 'The Emotional Gallery', he: 'הגלריה הרגשית' },
    description: { es: 'La intensidad de tu escucha dibuja un paisaje de energía y refugio.', en: 'The intensity of your listening draws a landscape of energy and refuge.', he: 'עוצמת ההאזנה שלך מציירת נוף של אנרגיה ומפלט.' },
  },
  cultural: {
    number: '08', emoji: '🌍', metrics: ['countries', 'topCountry'],
    eyebrow: { es: 'Geografía de artistas', en: 'Artist geography', he: 'הגאוגרפיה של האמנים' },
    title: { es: 'Atlas de Orígenes', en: 'The Atlas of Origins', he: 'אטלס המקורות' },
    description: { es: 'Un mapa de los lugares que alimentan tu universo musical.', en: 'A map of the places that feed your musical universe.', he: 'מפה של המקומות שמזינים את היקום המוזיקלי שלך.' },
  },
  inner: {
    number: '09', emoji: '🎨', metrics: ['hours', 'activeDays'],
    eyebrow: { es: 'Paisaje simbólico', en: 'Symbolic landscape', he: 'נוף סמלי' },
    title: { es: 'Paisaje Interior', en: 'The Inner Landscape', he: 'הנוף הפנימי' },
    description: { es: 'Color, arquetipos y atmósfera revelan la forma de tu mundo íntimo.', en: 'Color, archetypes and atmosphere reveal the shape of your inner world.', he: 'צבע, ארכיטיפים ואווירה חושפים את צורת עולמך הפנימי.' },
  },
  artist: {
    number: '10', emoji: '✨', metrics: ['topArtist', 'topGenre'],
    eyebrow: { es: 'Territorio vivo de artistas', en: 'Living artist territory', he: 'מרחב אמנים חי' },
    title: { es: 'Atlas Vivo de Artistas', en: 'Living Artist Atlas', he: 'אטלס האמנים החי' },
    description: { es: 'Evidencia del archivo, imágenes y media oficial disponible convierten cada artista en un territorio explorable.', en: 'Archive evidence, imagery and available official media turn every artist into an explorable territory.', he: 'ראיות מן הארכיון, דימויים ומדיה רשמית זמינה הופכים כל אמן למרחב שאפשר לחקור.' },
  },
  obsessions: {
    number: '11', emoji: '🔁', metrics: ['obsessions', 'streak'],
    eyebrow: { es: 'Gravedad repetitiva', en: 'Repeat gravity', he: 'כוח המשיכה של החזרות' },
    title: { es: 'Bucle de Obsesiones', en: 'The Obsession Loop', he: 'לולאת האובססיות' },
    description: { es: 'Las repeticiones dejan de ser números y se vuelven rituales.', en: 'Repeats stop being numbers and become rituals.', he: 'החזרות מפסיקות להיות מספרים והופכות לטקסים.' },
  },
  insights: {
    number: '12', emoji: '🕵️', metrics: ['matchRate', 'tracks'],
    eyebrow: { es: 'Señales bajo la superficie', en: 'Signals beneath the surface', he: 'אותות מתחת לפני השטח' },
    title: { es: 'Cámara Oculta', en: 'The Hidden Chamber', he: 'החדר הנסתר' },
    description: { es: 'Anomalías y conexiones inesperadas emergen del archivo.', en: 'Anomalies and unexpected connections emerge from the archive.', he: 'חריגות וקשרים בלתי צפויים עולים מן הארכיון.' },
  },
  achievements: {
    number: '13', emoji: '🥇', metrics: ['streak', 'maxDay'],
    eyebrow: { es: 'Hitos de escucha', en: 'Listening milestones', he: 'אבני דרך בהאזנה' },
    title: { es: 'Salón de Logros', en: 'The Hall of Achievements', he: 'היכל ההישגים' },
    description: { es: 'Tus extremos, constancia y récords reciben su propia vitrina.', en: 'Your extremes, consistency and records receive their own display case.', he: 'השיאים, ההתמדה והרשומות שלך מקבלים ויטרינה משלהם.' },
  },
  wrapped: {
    number: '14', emoji: '🎁', metrics: ['plays', 'peakYear'],
    eyebrow: { es: 'Celebración condensada', en: 'Condensed celebration', he: 'חגיגה מרוכזת' },
    title: { es: 'Ritual Wrapped', en: 'The Wrapped Ritual', he: 'טקס ה־Wrapped' },
    description: { es: 'Una síntesis brillante de lo que más definió tu recorrido.', en: 'A vivid synthesis of what defined your journey most.', he: 'סינתזה זוהרת של הדברים שהגדירו יותר מכול את המסע שלך.' },
  },
  pulse: {
    number: '15', emoji: '📡', metrics: ['allTimeMaxDay', 'lifetimeActiveDays'],
    eyebrow: { es: 'Señal de escucha fechada', en: 'Dated listening signal', he: 'אות האזנה מתוארך' },
    title: { es: 'Pulso Reciente', en: 'The Recent Pulse', he: 'הדופק האחרון' },
    description: { es: 'Una instantánea reciente muestra qué estaba activo, sin presentarse como una conexión en vivo.', en: 'A recent snapshot shows what was active without presenting itself as a live connection.', he: 'תמונת מצב עדכנית מראה מה היה פעיל, בלי להציג זאת כחיבור חי.' },
  },
  compare: {
    number: '16', emoji: '⚖️', metrics: ['sources', 'plays'],
    eyebrow: { es: 'Fuentes en diálogo', en: 'Sources in dialogue', he: 'מקורות בדיאלוג' },
    title: { es: 'Sala de Contrastes', en: 'The Contrast Room', he: 'חדר הניגודים' },
    description: { es: 'Plataformas distintas cuentan versiones complementarias de la misma historia.', en: 'Different platforms tell complementary versions of the same story.', he: 'פלטפורמות שונות מספרות גרסאות משלימות של אותו סיפור.' },
  },
  museums: {
    number: '17', emoji: '🪞', metrics: ['artists', 'albums'],
    eyebrow: { es: 'Colecciones paralelas', en: 'Parallel collections', he: 'אוספים מקבילים' },
    title: { es: 'Museos Paralelos', en: 'Parallel Museums', he: 'מוזיאונים מקבילים' },
    description: { es: 'Dos archivos se encuentran para mostrar coincidencias y singularidades.', en: 'Two archives meet to reveal overlaps and singularities.', he: 'שני ארכיונים נפגשים כדי לחשוף חפיפות וייחודיות.' },
  },
  platforms: {
    number: '18', emoji: '🎛️', metrics: ['platforms', 'sources'],
    eyebrow: { es: 'Infraestructura de escucha', en: 'Listening infrastructure', he: 'תשתית ההאזנה' },
    title: { es: 'Mesa de Dispositivos', en: 'The Device Console', he: 'קונסולת המכשירים' },
    description: { es: 'Contextos, plataformas y formatos trazan cómo llega la música a ti.', en: 'Contexts, platforms and formats trace how music reaches you.', he: 'הקשרים, פלטפורמות ופורמטים משרטטים כיצד המוזיקה מגיעה אליך.' },
  },
  quality: {
    number: '19', emoji: '🛡️', metrics: ['matchRate', 'tracks'],
    eyebrow: { es: 'Transparencia del archivo', en: 'Archive transparency', he: 'שקיפות הארכיון' },
    title: { es: 'Laboratorio de Evidencia', en: 'The Evidence Lab', he: 'מעבדת הראיות' },
    description: { es: 'Cobertura, límites y confianza permanecen visibles junto a los hallazgos.', en: 'Coverage, limits and confidence remain visible beside every finding.', he: 'הכיסוי, המגבלות ורמת הביטחון נשארים גלויים לצד כל ממצא.' },
  },
  statsdeep: {
    number: '20', emoji: '📊', metrics: ['activeDays', 'sessions'],
    eyebrow: { es: 'Observación de alta resolución', en: 'High-resolution observation', he: 'תצפית ברזולוציה גבוהה' },
    title: { es: 'Observatorio Estadístico', en: 'The Statistics Observatory', he: 'המצפה הסטטיסטי' },
    description: { es: 'Ritmos, densidad y evolución se estudian con el máximo detalle.', en: 'Rhythm, density and evolution are studied at maximum detail.', he: 'קצב, צפיפות והתפתחות נבחנים ברמת הפירוט המרבית.' },
  },
  report: {
    number: '21', emoji: '📜', metrics: ['plays', 'hours'],
    eyebrow: { es: 'Conclusión curatorial', en: 'Curatorial conclusion', he: 'סיכום אוצרותי' },
    title: { es: 'Archivo Final', en: 'The Final Archive', he: 'הארכיון הסופי' },
    description: { es: 'La exposición termina en un retrato completo, listo para conservar.', en: 'The exhibition closes with a complete portrait, ready to preserve.', he: 'התערוכה נחתמת בדיוקן שלם, מוכן לשימור.' },
  },
};

function formatNumber(value: number, lang: Lang) {
  return new Intl.NumberFormat(localeFor(lang), { maximumFractionDigits: 0 }).format(value);
}

function getMetric(kind: MetricKind, data: MusicDnaData, lang: Lang): ChapterMetric {
  const core = data.core_metrics;
  const eras = data.yearly_eras ?? [];
  const observedEras = eras.filter(era => era.plays > 0 && Number.isFinite(era.year));
  const years = observedEras.map(era => era.year);
  const minYear = years.length > 0 ? Math.min(...years) : null;
  const maxYear = years.length > 0 ? Math.max(...years) : null;
  const peakEra = [...observedEras].sort((a, b) => b.plays - a.plays)[0];
  const topArtist = data.top_artists?.[0];
  const sourceSummary = data.source_summary;
  const sourceCount = sourceSummary
    ? [sourceSummary.lastfm_plays, sourceSummary.spotify_plays, sourceSummary.youtube_plays, sourceSummary.apple_music_plays, sourceSummary.listenbrainz_plays]
      .filter(value => value > 0).length
    : 0;
  const platformCount = new Set((data.platform_breakdown ?? []).filter(item => item.plays > 0).map(item => item.platform)).size;

  const numeric = (value: number) => formatNumber(value, lang);
  const label = (values: Record<Lang, string>) => pickLanguage(lang, values);
  const unavailable = label({ es: 'No disponible', en: 'Unavailable', he: 'לא זמין' });

  switch (kind) {
    case 'plays': return { label: label({ es: 'reproducciones', en: 'total plays', he: 'סך ההשמעות' }), value: numeric(core.total_plays) };
    case 'artists': return { label: label({ es: 'entradas del catálogo', en: 'catalog entries', he: 'רשומות קטלוג' }), value: numeric(core.unique_artists) };
    case 'tracks': return { label: label({ es: 'canciones únicas', en: 'unique tracks', he: 'שירים ייחודיים' }), value: numeric(core.unique_tracks) };
    case 'albums': return { label: label({ es: 'álbumes únicos', en: 'unique albums', he: 'אלבומים ייחודיים' }), value: numeric(core.unique_albums) };
    case 'hours': return { label: label({ es: 'horas de escucha', en: 'listening hours', he: 'שעות האזנה' }), value: numeric(core.listening_hours) };
    case 'activeDays': return { label: label({ es: 'días activos', en: 'active days', he: 'ימי פעילות' }), value: numeric(core.active_days) };
    case 'lifetimeActiveDays': return {
      label: label({ es: 'días activos históricos', en: 'lifetime active days', he: 'ימי פעילות בכל הארכיון' }),
      value: numeric(core.active_days),
    };
    case 'years': return {
      label: label({ es: 'arco temporal', en: 'time span', he: 'טווח הזמן' }),
      value: minYear === null || maxYear === null
        ? unavailable
        : minYear === maxYear ? String(maxYear) : `${minYear}—${maxYear}`,
    };
    case 'peakYear': return {
      label: label({
        es: 'año observado con más reproducciones',
        en: 'highest-volume observed year',
        he: 'השנה הנצפית עם מספר ההשמעות הגבוה ביותר',
      }),
      value: peakEra ? String(peakEra.year) : unavailable,
    };
    case 'topArtist': return { label: label({ es: 'obra central', en: 'central artist', he: 'האמן המרכזי' }), value: topArtist?.name ?? '—' };
    case 'topArtistPlays': return { label: label({ es: 'plays del artista #1', en: '#1 artist plays', he: 'השמעות של האמן במקום הראשון' }), value: numeric(topArtist?.plays ?? 0) };
    case 'topGenre': {
      const genre = data.top_genres
        ?.map(entry => entry.name)
        .find(name => !['unclassified', 'unknown', 'alternative'].includes(name.trim().toLowerCase()))
        ?? (
          topArtist?.genre
          && !['unclassified', 'unknown', 'alternative'].includes(topArtist.genre.trim().toLowerCase())
            ? topArtist.genre
            : null
        );
      return {
        label: label({ es: 'lenguaje dominante', en: 'dominant language', he: 'השפה הדומיננטית' }),
        value: genre ? localizeGenreName(genre, lang) : unavailable,
      };
    }
    case 'countries': {
      const originGeography = getArtistOriginGeography(data);
      return { label: label({ es: 'países con origen resuelto', en: 'resolved origin countries', he: 'מדינות שמקור האמנים בהן זוהה' }), value: numeric(originGeography.countries.length) };
    }
    case 'topCountry': {
      const originGeography = getArtistOriginGeography(data);
      const country = originGeography.countries[0]?.country;
      return {
        label: label({ es: 'origen principal', en: 'leading origin', he: 'המקור המוביל' }),
        value: country ? localizeCountryName(country, lang) : '—',
      };
    }
    case 'obsessions': return { label: label({ es: 'obsesiones detectadas', en: 'detected obsessions', he: 'אובססיות שזוהו' }), value: numeric(data.obsessions?.length ?? 0) };
    case 'streak': return { label: label({ es: 'días de racha máxima', en: 'longest streak days', he: 'ימים ברצף הארוך ביותר' }), value: numeric(data.records?.longest_streak_days ?? 0) };
    case 'maxDay': return { label: label({ es: 'plays en el día récord', en: 'plays on the record day', he: 'השמעות ביום השיא' }), value: numeric(data.records?.max_day_plays ?? 0) };
    case 'allTimeMaxDay': return {
      label: label({ es: 'récord diario histórico', en: 'all-time daily record', he: 'שיא יומי בכל הארכיון' }),
      value: numeric(data.records?.max_day_plays ?? 0),
    };
    case 'matchRate': return {
      label: label({ es: 'cobertura de coincidencias', en: 'match coverage', he: 'כיסוי ההתאמות' }),
      value: `${core.match_rate_pct.toLocaleString(localeFor(lang), { maximumFractionDigits: 1 })}%`,
    };
    case 'sessions': return { label: label({ es: 'sesiones analizadas', en: 'analyzed sessions', he: 'סשנים שנותחו' }), value: numeric(data.sessions?.length ?? 0) };
    case 'sources': return { label: label({ es: 'fuentes con actividad', en: 'active sources', he: 'מקורות פעילים' }), value: numeric(sourceCount) };
    case 'platforms': return { label: label({ es: 'plataformas detectadas', en: 'detected platforms', he: 'פלטפורמות שזוהו' }), value: numeric(platformCount) };
  }
}

function MotifGeometry({ motif }: { motif: MuseumChapterMotif }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  switch (motif) {
    case 'atlas': return (
      <>
        {[0, 1, 2].map(row => [0, 1, 2, 3].map(column => (
          <rect key={`${row}-${column}`} className="museum-chapter__shape" x={52 + column * 58} y={34 + row * 50} width="38" height="28" rx="8" />
        )))}
        <path className="museum-chapter__line museum-chapter__line--secondary" d="M72 148C138 104 190 154 256 64" />
        <circle className="museum-chapter__node" cx="256" cy="64" r="8" />
      </>
    );
    case 'neural': return (
      <>
        <path className="museum-chapter__line museum-chapter__dash" d="M48 122L104 58l58 80 52-92 70 66" />
        <path className="museum-chapter__line museum-chapter__line--secondary" d="M104 58l110-12m-52 92 122-26M48 122l114 16" />
        {[[48, 122], [104, 58], [162, 138], [214, 46], [284, 112]].map(([cx, cy], index) => (
          <circle key={cx} className={index === 2 ? 'museum-chapter__node museum-chapter__pulse' : 'museum-chapter__node'} cx={cx} cy={cy} r={index === 2 ? 13 : 8} />
        ))}
      </>
    );
    case 'timeline': return (
      <>
        <defs>
          <linearGradient id={uid + '-record'} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#5e83a7" />
            <stop offset=".22" stopColor="#071a2e" />
            <stop offset=".64" stopColor="#12354e" />
            <stop offset=".81" stopColor="var(--chapter-primary)" />
            <stop offset="1" stopColor="#0b2437" />
          </linearGradient>
          <linearGradient id={uid + '-plinth'} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#477d95" />
            <stop offset=".15" stopColor="#122e42" />
            <stop offset="1" stopColor="#030d1e" />
          </linearGradient>
          <radialGradient id={uid + '-glint'}>
            <stop stopColor="white" stopOpacity=".9" />
            <stop offset=".22" stopColor="var(--chapter-primary)" stopOpacity=".55" />
            <stop offset="1" stopColor="var(--chapter-primary)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g style={{ isolation: 'isolate' }}>
          <ellipse cx="166" cy="181" rx="151" ry="19" fill="#00091c" opacity=".6" />
          <path d="M17 151L166 103 315 151 166 197Z" fill="#0c283d"
            stroke="var(--chapter-primary)" strokeOpacity=".42" />
          <path d="M17 151v10l149 46 149-46v-10l-149 46z"
            fill={`url(#${uid}-plinth)`} stroke="var(--chapter-secondary)" strokeOpacity=".35" />
          {[0,1,2,3].map(i => <path key={i} d={`M${45+i*30} ${142-i*10}l149 46m-149-6 149-46`}
            fill="none" stroke="var(--chapter-primary)" strokeOpacity=".14" />)}
          <g transform="translate(12 -8)">
            <g transform="translate(55 105) scale(.64)">
              <circle r="63" cy="6" fill="#020a12" stroke="#375b7d" strokeWidth="3" />
              <circle r="63" fill={`url(#${uid}-record)`} stroke="var(--chapter-primary)" strokeOpacity=".85" />
              {[21,28,33,39,46,52,57].map(r => <circle key={r} r={r} fill="none" stroke="#86c5e8" strokeOpacity=".29" />)}
              <circle r="19" fill="var(--chapter-secondary)" /><circle r="4" fill="#031523" />
              <path d="M-43 -36l21 25M21 36l28 12" stroke="#efffff" strokeOpacity=".42" strokeWidth="3" />
            </g>
            <g transform="translate(155 94)">
              <circle r="77" cy="5" fill="#040814" stroke="#6389b1" strokeWidth="3" />
              <circle r="77" fill={`url(#${uid}-record)`} stroke="var(--chapter-primary)" strokeWidth="1.8" />
              <g className="museum-chapter__spin">
                {[25,31,37,42,47,52,58,63,69,73].map(r => <circle key={r} r={r} fill="none" stroke="#aeeaff" strokeOpacity=".24" />)}
                <path d="M0 0L-48 -57A74 74 0 0 1 -22 -71Z" fill="white" opacity=".14" />
                <path d="M0 0L47 56A74 74 0 0 1 18 72Z" fill="white" opacity=".12" />
                <circle r="23" fill="var(--chapter-secondary)" stroke="#f0fbff" strokeOpacity=".72" />
                <circle r="18" fill="#112943" stroke="var(--chapter-primary)" />
                <path d="M-5 5v-12l11-3v12m-11 3a3 2 0 1 0-6 0 3 2 0 1 0 6 0m11-3a3 2 0 1 0-6 0 3 2 0 1 0 6 0"
                  fill="none" stroke="#dffcff" strokeWidth="1.8" />
              </g>
              <circle r="76" fill="none" stroke="white" strokeOpacity=".3" strokeDasharray="120 357" transform="rotate(219)" />
            </g>
            <g transform="translate(259 105) scale(.64)">
              <circle r="63" cy="6" fill="#020a12" stroke="#375b7d" strokeWidth="3" />
              <circle r="63" fill={`url(#${uid}-record)`} stroke="var(--chapter-secondary)" />
              {[24,30,35,42,48,55,59].map(r => <circle key={r} r={r} fill="none" stroke="#86c5e8" strokeOpacity=".29" />)}
              <circle r="19" fill="var(--chapter-primary)" /><circle r="4" fill="#031523" />
            </g>
          </g>
          <path d="M20 151H312" className="museum-chapter__line museum-chapter__dash" />
          {[32,99,166,233,300].map((cx,i) => <g key={cx}>
            <ellipse cx={cx} cy="151" rx="13" ry="6" fill="#08192a" stroke="var(--chapter-primary)" />
            <circle cx={cx} cy="151" r={i===2?5:3} fill={i===2?'#fff':'var(--chapter-tertiary)'} />
            <path d={`M${cx} 161v7`} stroke="var(--chapter-secondary)" strokeWidth="1.5" />
          </g>)}
          <circle className="museum-chapter__pulse" cx="166" cy="151" r="16" fill={`url(#${uid}-glint)`} />
        </g>
      </>
    );
    case 'crown': return (
      <>
        <path className="museum-chapter__shape museum-chapter__float" d="M54 142L38 62l62 40 66-68 64 68 66-40-18 80z" />
        <path className="museum-chapter__line museum-chapter__line--secondary" d="M54 142H278M84 166h164" />
        <circle className="museum-chapter__node museum-chapter__pulse" cx="166" cy="34" r="8" />
      </>
    );
    case 'hourglass': return (
      <>
        <path className="museum-chapter__line" d="M104 34h124M104 174h124M116 36c0 48 48 54 48 68s-48 24-48 68m100-136c0 48-48 54-48 68s48 24 48 68" />
        <path className="museum-chapter__shape museum-chapter__pulse" d="M140 76h52l-26 29z" />
        <path className="museum-chapter__line museum-chapter__line--secondary museum-chapter__dash" d="M166 106v35" />
      </>
    );
    case 'calendar': return (
      <>
        <rect className="museum-chapter__shape" x="96" y="46" width="140" height="128" rx="18" />
        <path className="museum-chapter__line" d="M96 84h140M128 34v24m76-24v24" />
        {[0, 1, 2].map(row => [0, 1, 2, 3].map(column => (
          <circle key={`${row}-${column}`} className="museum-chapter__node" cx={120 + column * 30} cy={106 + row * 22} r="4" />
        )))}
        <circle className="museum-chapter__node museum-chapter__pulse" cx="180" cy="128" r="11" />
        <path className="museum-chapter__line museum-chapter__line--secondary museum-chapter__dash" d="M34 150c40-24 22-70 62-86m174 86c-40-24-22-70-62-86" />
      </>
    );
    case 'orbit': return (
      <>
        <g className="museum-chapter__spin">
          <ellipse className="museum-chapter__line" cx="166" cy="106" rx="122" ry="54" transform="rotate(-18 166 106)" />
          <circle className="museum-chapter__node" cx="282" cy="79" r="9" />
        </g>
        <ellipse className="museum-chapter__line museum-chapter__line--secondary" cx="166" cy="106" rx="52" ry="92" transform="rotate(28 166 106)" />
        <circle className="museum-chapter__node museum-chapter__pulse" cx="166" cy="106" r="18" />
      </>
    );
    case 'wave': return (
      <>
        {[0, 1, 2, 3].map(index => (
          <path key={index} className={`museum-chapter__line ${index % 2 ? 'museum-chapter__line--secondary' : ''} museum-chapter__dash`} d={`M34 ${72 + index * 24}C82 ${28 + index * 30} 126 ${162 - index * 8} 174 ${92 + index * 12}S258 ${54 + index * 28} 306 ${92 + index * 12}`} />
        ))}
      </>
    );
    case 'globe': return (
      <>
        <g className="museum-chapter__float">
          <circle className="museum-chapter__line" cx="166" cy="106" r="82" />
          <ellipse className="museum-chapter__line museum-chapter__line--secondary" cx="166" cy="106" rx="35" ry="82" />
          <path className="museum-chapter__line museum-chapter__line--secondary" d="M85 106h162M102 65c38 18 90 18 128 0m-128 82c38-18 90-18 128 0" />
        </g>
        <circle className="museum-chapter__node museum-chapter__pulse" cx="218" cy="70" r="8" />
      </>
    );
    case 'prism': return (
      <>
        <path className="museum-chapter__shape museum-chapter__float" d="M146 36l70 132H76z" />
        <path className="museum-chapter__line" d="M34 104h108m75 0h90" />
        {[0, 1, 2, 3].map(index => <path key={index} className="museum-chapter__line museum-chapter__line--secondary" d={`M216 104l92 ${-46 + index * 31}`} />)}
      </>
    );
    case 'star': return (
      <>
        <path className="museum-chapter__shape museum-chapter__pulse" d="M166 30l18 52 55 1-44 33 16 53-45-31-45 31 16-53-44-33 55-1z" />
        <g className="museum-chapter__spin"><ellipse className="museum-chapter__line museum-chapter__line--secondary" cx="166" cy="104" rx="126" ry="58" transform="rotate(12 166 104)" /><circle className="museum-chapter__node" cx="287" cy="119" r="7" /></g>
      </>
    );
    case 'spiral': return <path className="museum-chapter__line museum-chapter__dash" d="M288 102c0 68-80 96-142 68-68-30-76-112-20-148 48-32 120-4 122 50 2 44-52 70-86 42-26-22-12-64 20-68 24-4 44 20 32 40-8 14-30 12-34-2" />;
    case 'anomaly': return (
      <>
        <path className="museum-chapter__line museum-chapter__dash" d="M32 122h68l16-18 18 20 22-80 24 124 22-68 18 22h88" />
        <rect className="museum-chapter__line museum-chapter__line--secondary museum-chapter__float" x="142" y="28" width="72" height="156" rx="18" />
        <circle className="museum-chapter__node museum-chapter__pulse" cx="156" cy="44" r="7" />
      </>
    );
    case 'medal': return (
      <>
        <path className="museum-chapter__shape" d="M112 28h42l12 58-52 22zM220 28h-42l-12 58 52 22z" />
        <circle className="museum-chapter__line museum-chapter__pulse" cx="166" cy="126" r="58" />
        <path className="museum-chapter__line museum-chapter__line--secondary" d="M166 96l10 21 23 3-17 16 4 23-20-11-20 11 4-23-17-16 23-3z" />
      </>
    );
    case 'burst': return (
      <>
        <g className="museum-chapter__spin">{Array.from({ length: 12 }, (_, index) => <path key={index} className="museum-chapter__line" d="M166 30v34" transform={`rotate(${index * 30} 166 106)`} />)}</g>
        <circle className="museum-chapter__shape museum-chapter__pulse" cx="166" cy="106" r="38" />
        <circle className="museum-chapter__line museum-chapter__line--secondary" cx="166" cy="106" r="70" />
      </>
    );
    case 'signal': return (
      <>
        {[0, 1, 2].map(index => <path key={index} className={`museum-chapter__line ${index ? 'museum-chapter__line--secondary' : ''} museum-chapter__dash`} d={`M${110 - index * 26} ${142 + index * 20}a${76 + index * 26} ${76 + index * 26} 0 0 1 ${112 + index * 52} 0`} />)}
        <path className="museum-chapter__line" d="M166 104v74" />
        <circle className="museum-chapter__node museum-chapter__pulse" cx="166" cy="98" r="12" />
      </>
    );
    case 'bridge': return (
      <>
        <circle className="museum-chapter__line" cx="78" cy="108" r="42" />
        <circle className="museum-chapter__line museum-chapter__line--secondary" cx="254" cy="108" r="42" />
        <path className="museum-chapter__line museum-chapter__dash" d="M118 108c30-60 66-60 96 0m-96 0c30 60 66 60 96 0" />
        <circle className="museum-chapter__node museum-chapter__pulse" cx="166" cy="61" r="8" />
      </>
    );
    case 'constellation': return (
      <>
        <path className="museum-chapter__line museum-chapter__line--secondary museum-chapter__dash" d="M46 136L98 56l74 62 52-76 64 94-116-18-74 46z" />
        {[[46, 136], [98, 56], [172, 118], [224, 42], [288, 136], [98, 164]].map(([cx, cy], index) => <circle key={cx + cy} className={index === 2 ? 'museum-chapter__node museum-chapter__pulse' : 'museum-chapter__node'} cx={cx} cy={cy} r={index === 2 ? 11 : 7} />)}
      </>
    );
    case 'devices': return (
      <>
        <rect className="museum-chapter__line" x="50" y="48" width="170" height="108" rx="14" />
        <path className="museum-chapter__line museum-chapter__line--secondary" d="M110 180h50m-25-24v24" />
        <rect className="museum-chapter__shape museum-chapter__float" x="214" y="76" width="68" height="112" rx="16" />
        <circle className="museum-chapter__node museum-chapter__pulse" cx="248" cy="170" r="6" />
      </>
    );
    case 'shield': return (
      <>
        <path className="museum-chapter__shape museum-chapter__float" d="M166 26l94 34v56c0 46-38 72-94 92-56-20-94-46-94-92V60z" />
        <path className="museum-chapter__line museum-chapter__pulse" d="M116 112l32 31 69-72" />
      </>
    );
    case 'spectrum': return (
      <>
        {[0, 1, 2, 3, 4, 5, 6].map(index => <rect key={index} className={index % 2 ? 'museum-chapter__shape museum-chapter__shape--secondary' : 'museum-chapter__shape'} x={42 + index * 38} y={164 - (index % 4 + 1) * 27} width="22" height={(index % 4 + 1) * 27} rx="7" />)}
        <path className="museum-chapter__line museum-chapter__dash" d="M38 94l58-30 48 44 48-68 52 46 54-32" />
      </>
    );
    case 'archive': return (
      <>
        <path className="museum-chapter__shape" d="M70 48h176l28 28v106H70z" />
        <path className="museum-chapter__line" d="M246 48v30h28M104 96h128M104 124h96M104 152h114" />
        <path className="museum-chapter__line museum-chapter__line--secondary museum-chapter__dash" d="M50 68v134h204" />
        <circle className="museum-chapter__node museum-chapter__pulse" cx="274" cy="182" r="8" />
      </>
    );
  }
}

/** A physical playback exhibit; the previous archive drawing remains a high-contrast alternative. */
function TurntableExhibit() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <g className="museum-chapter__turntable">
      <defs>
        <linearGradient id={id + '-deck'} x1="0" y1="0" x2=".8" y2="1">
          <stop stopColor="#d4e4ee" /><stop offset=".18" stopColor="#8296a7" /><stop offset=".45" stopColor="#394f61" /><stop offset=".72" stopColor="#445f73" /><stop offset="1" stopColor="#142635" />
        </linearGradient>
        <linearGradient id={id + '-edge'} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#31495b" /><stop offset=".33" stopColor="#081018" /><stop offset=".8" stopColor="#132b38" /><stop offset="1" stopColor="#03090e" />
        </linearGradient>
        <linearGradient id={id + '-chrome'} x1="0" y1="0" x2="1" y2=".8">
          <stop stopColor="#546e80" /><stop offset=".22" stopColor="#f2f7fc" /><stop offset=".4" stopColor="#687b8e" /><stop offset=".7" stopColor="#c4d4e2" /><stop offset="1" stopColor="#253e52" />
        </linearGradient>
        <radialGradient id={id + '-vinyl'}>
          <stop stopColor="#5d7794" /><stop offset=".38" stopColor="#111e2e" /><stop offset=".72" stopColor="#080d15" /><stop offset=".91" stopColor="#19283a" /><stop offset="1" stopColor="#060a10" />
        </radialGradient>
        <linearGradient id={id + '-sheen'} x1="0" y1="0" x2=".78" y2=".9">
          <stop stopColor="#d0e9ff" stopOpacity=".05" /><stop offset=".48" stopColor="#d0e9ff" stopOpacity=".42" /><stop offset=".56" stopColor="#d0e9ff" stopOpacity=".03" /><stop offset="1" stopColor="#6aa6f0" stopOpacity=".22" />
        </linearGradient>
      </defs>
      <ellipse cx="166" cy="193" rx="145" ry="12" fill="#02060a" opacity=".82" />
      <rect x="18" y="32" width="296" height="161" rx="12" fill={`url(#${id}-edge)`} stroke="#5c849b" strokeWidth="1.5" />
      <path d="M35 188v12h36v-12m190 0v12h36v-12" fill="#111e29" stroke="#627282" />
      <rect x="18" y="22" width="296" height="156" rx="12" fill={`url(#${id}-deck)`} stroke="#a0bdcf" />
      <g opacity=".16">{Array.from({length: 37}, (_, i) => <path key={i} d={`M23 ${31 + i * 3.8}H309`} stroke="#d4e3e9" strokeWidth=".5" />)}</g>
      {[29,303].map(x => [33,166].map(y => <g key={x + '-' + y}><circle cx={x} cy={y} r="3" fill="#2b4154" stroke="#9cb0be" /><path d={`M${x-1.4} ${y+1.4}l2.8 -2.8`} stroke="#a4b6c5" strokeWidth=".8" /></g>))}
      <g transform="translate(132 99) scale(1 .88)">
        <circle r="83" cy="5" fill="#01060b" stroke="#141e2b" strokeWidth="3" />
        <circle r="82" fill={`url(#${id}-chrome)`} stroke="#d0dce8" />
        <circle r="79" fill="#121923" stroke="#394d5e" strokeWidth="2" strokeDasharray="1.7 3" />
        <circle r="75" fill={`url(#${id}-vinyl)`} stroke="#233345" />
        <g className="museum-chapter__spin">
          {Array.from({length:25},(_, i) => <circle key={i} r={27 + i * 1.8} fill="none" stroke={i%3 ? '#8d9cae' : '#d4e5f0'} strokeOpacity={i%3 ? '.17' : '.27'} strokeWidth=".55" />)}
          <path d="M0 0L-63 -41A75 75 0 0 1 -37 -65Z M0 0L61 43A75 75 0 0 1 35 66Z" fill={`url(#${id}-sheen)`} />
          <circle r="24" fill="#d89132" stroke="#eec979" />
          <circle r="19.5" fill="#12334c" stroke="#edf2f4" strokeOpacity=".7" />
          <path d="M-13 -5H13M-9 8H9" stroke="#e4f2ff" strokeOpacity=".8" strokeWidth=".8" />
          <text x="0" y="-8" fontSize="5.2" fontFamily="sans-serif" fontWeight="700" fill="#f2f6fa" textAnchor="middle">NOVA</text>
          <text x="0" y="12" fontSize="4" fontFamily="monospace" fill="#d9e9fa" textAnchor="middle">33⅓ RPM</text>
        </g>
        <circle r="4.4" fill={`url(#${id}-chrome)`} stroke="#879daa" /><circle r="1.5" fill="#f7faff" />
      </g>
      <g>
        <ellipse cx="265" cy="47" rx="18" ry="16" fill="#14212e" stroke="#d0dce8" />
        <ellipse cx="265" cy="45" rx="13" ry="12" fill={`url(#${id}-chrome)`} stroke="#354b5e" />
        <circle cx="265" cy="45" r="5.5" fill="#263846" stroke="#d2e2ed" />
        <rect x="267" y="35" width="23" height="13" rx="5" fill={`url(#${id}-chrome)`} stroke="#394a56" />
        <path d="M264 44Q266 62 251 84L218 118Q209 125 195 123" stroke="#101923" strokeWidth="8" strokeLinecap="round" fill="none" />
        <path d="M264 42Q266 62 251 84L218 118Q209 125 195 123" stroke={`url(#${id}-chrome)`} strokeWidth="5.5" strokeLinecap="round" fill="none" />
        <path d="M196 116l-17 5 2 12 19 -5z" fill="#11222e" stroke="#dae6eb" strokeWidth="1" />
        <path d="M182 131l-3 4 1 -6z" fill="#f1d27f" /><circle cx="180" cy="135" r="1.5" fill="#d8efff" />
        <path d="M273 78v55" stroke="#131f2a" strokeWidth="7" strokeLinecap="round" /><path d="M273 78v55" stroke="#b7c7d5" strokeWidth="1" />
        <rect x="269" y="107" width="9" height="4" rx="1" fill="#dcebf3" stroke="#344e62" />
        <circle cx="285" cy="149" r="12" fill="#1a2937" stroke="#c5d5df" />
        <circle cx="285" cy="149" r="9" fill={`url(#${id}-chrome)`} /><path d="M285 141v5" stroke="#364554" strokeWidth="1.5" />
        <circle cx="244" cy="151" r="4.2" fill="#122e3d" stroke="#99b3bf" />
        <circle cx="244" cy="151" r="2.3" fill="#69ffdb" />
        <rect x="26" y="145" width="27" height="19" rx="3" fill="#162330" stroke="#c0d6dc" />
        <path d="M36 151l7 4 -7 4z" fill="#d9e5ed" />
        <rect x="61" y="157" width="13" height="6" rx="1" fill="#223342" stroke="#a9bfc9" />
        <rect x="77" y="157" width="13" height="6" rx="1" fill="#223342" stroke="#a9bfc9" />
      </g>
    </g>
  );
}

// Decorative PCB language from the animated developer banner. It lives in
// its own edge strip, not over the archive figures or the gallery artwork.
// Neither the traces nor the waveform represent measured audio.
function ChapterCircuitRail() {
  const traces = 'M4 13H64L72 5H202L210 13H276L284 5H376 M34 13L42 21H110 M160 5L168 21H242';
  return (
    <div className="museum-chapter__circuit" aria-hidden="true">
      <svg className="museum-chapter__traces" viewBox="0 0 380 26" preserveAspectRatio="none" focusable="false">
        <path className="museum-chapter__trace" d={traces} />
        <path className="museum-chapter__trace-signal" pathLength="100" d={traces} />
        {[[4,13],[34,13],[110,21],[160,5],[242,21],[376,5]].map(([x,y]) =>
          <g className="museum-chapter__pad" key={x+':'+y}><circle cx={x} cy={y} r="2.5" /><circle cx={x} cy={y} r="1" /></g>
        )}
      </svg>
      <svg className="museum-chapter__chip" viewBox="0 0 52 27" focusable="false">
        <path className="museum-chapter__chip-leads" d="M16 1v5m10-5v5m10-5v5M16 21v5m10-5v5m10-5v5M2 10h8m-8 7h8m32-7h8m-8 7h8" />
        <rect className="museum-chapter__chip-case" x="10" y="6" width="32" height="15" rx="2"/>
        <rect className="museum-chapter__chip-die" x="16" y="9" width="20" height="9" rx="1"/>
        <path className="museum-chapter__chip-etch" d="M20 13h4l2-2 2 4 2-2h4"/>
        <circle className="museum-chapter__chip-pilot" cx="13" cy="9" r="1.2"/>
      </svg>
      <svg className="museum-chapter__traces museum-chapter__traces--end" viewBox="0 0 110 26" preserveAspectRatio="none" focusable="false">
        <path className="museum-chapter__trace" d="M2 12H34L42 20H90L98 12H106M58 20L66 4H104"/>
        <path className="museum-chapter__trace-signal" pathLength="100" d="M2 12H34L42 20H90L98 12H106"/>
        <g className="museum-chapter__pad"><circle cx="106" cy="12" r="2.4"/><circle cx="106" cy="12" r="1"/></g>
      </svg>
    </div>
  );
}

function ChapterWaveDivider() {
  const bars = [1,2,3,5,2,7,4,3,9,2,4,6,3,10,4,6,2,5,7,3,9,5,3,4,8,2,6,3,4,8,5,10,4,7,2,4,6,2,5,3,4,2,1];
  return (
    <svg className="museum-chapter__wave" viewBox="0 0 168 24" preserveAspectRatio="none" focusable="false" aria-hidden="true">
      <path d="M0 12H168" className="museum-chapter__wave-baseline"/>
      {bars.map((h,i) => <path key={i} className="museum-chapter__wave-bar" d={'M'+(i*4)+' '+(12-h)+'v'+(2*h)} />)}
    </svg>
  );
}

function ChapterArtwork({ motif, lang, title }: { motif: MuseumChapterMotif; lang: Lang; title: string }) {
  const viewer = React.useRef<HTMLDialogElement>(null);
  const [classic, setClassic] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const label = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const original = motif === 'timeline' ? (
    <>
      <TurntableExhibit />
      <g className="museum-chapter__timeline-alternative"><MotifGeometry motif={motif} /></g>
    </>
  ) : <MotifGeometry motif={motif} />;
  const illustration = (
    <svg viewBox="0 0 332 212" focusable="false" aria-hidden="true">
      <ChapterInstruments motif={motif}>
        {(classic || motif === 'timeline' || motif === 'star') && original}
        {!classic && <>
          <StudioRelicsA motif={motif} />
          <StudioRelicsB motif={motif} />
        </>}
      </ChapterInstruments>
    </svg>
  );
  return (
    <div className="museum-chapter__art nml-case" data-design={classic ? 'classic' : 'studio'}>
      <span className="museum-chapter__halo museum-chapter__halo--one" />
      <span className="museum-chapter__halo museum-chapter__halo--two" />
      {illustration}
      <span className="museum-chapter__art-caption" aria-hidden="true">NOVA / {motif.toUpperCase()}</span>
      <button className="nml-case__open" type="button" aria-haspopup="dialog"
        aria-label={label('Inspect artwork', 'Ampliar ilustración', 'הגדלת האיור') + ': ' + title}
        onClick={() => { setOpen(true); viewer.current?.showModal(); }}>
        <span aria-hidden="true">⛶</span>
      </button>
      <dialog ref={viewer} className="nml-case__dialog" aria-label={title} data-pause={paused}
        onClose={() => { setOpen(false); setPaused(false); }}>
        {open && <>
          <div className="nml-case__toolbar"><strong>{title}</strong>
            <button type="button" aria-label={label('Close','Cerrar','סגירה')} onClick={() => viewer.current?.close()}>×</button>
          </div>
          <div className="nml-case__stage">{illustration}</div>
          <div className="nml-case__toolbar">
            <button type="button" onClick={() => setClassic(v => !v)}>{classic ? label('Studio','Estudio','אולפן') : label('Original drawing','Dibujo original','איור מקורי')}</button>
            <button className="nml-case__pause" type="button" onClick={() => setPaused(v => !v)}>{paused ? label('Resume','Reanudar','המשך') : label('Pause','Pausar','השהיה')}</button>
          </div>
        </>}
      </dialog>
    </div>
  );
}

export default function MuseumChapterHeader({ activeTab, data, lang, density = 'compact', routePosition }: MuseumChapterHeaderProps) {
  const definition = CHAPTERS[activeTab as MuseumChapterTab];
  const visualIdentity = museumVisualFor(activeTab);
  const reactId = useId();

  if (!definition) return null;

  const copy = (key: 'eyebrow' | 'title' | 'description') => definition[key][lang];
  const primaryMetric = getMetric(definition.metrics[0], data, lang);
  const secondaryMetric = getMetric(definition.metrics[1], data, lang);
  const topShare = Math.min(0.3, Math.max(0.02, (data.top_artists?.[0]?.plays ?? 0) / Math.max(data.core_metrics.total_plays, 1)));
  const archiveDensity = Math.min(0.9, Math.max(0.18, data.core_metrics.unique_artists / Math.max(data.core_metrics.unique_tracks, 1)));
  const tempoSeconds = Math.max(9, 17 - topShare * 24);
  const headingId = `museum-chapter-${reactId.replace(/:/g, '')}`;
  const displayChapter = routePosition
    ? String(routePosition.current).padStart(2, '0')
    : definition.number;
  const displayTotal = routePosition?.total ?? MUSEUM_CHAPTER_TABS.length;
  const style = {
    '--chapter-primary': visualIdentity.palette[0],
    '--chapter-secondary': visualIdentity.palette[1],
    '--chapter-tertiary': visualIdentity.palette[2],
    '--chapter-grid-opacity': 0.2 + archiveDensity * 0.34,
    '--chapter-scan-opacity': 0.08 + topShare * 0.4,
    '--chapter-halo-opacity': 0.16 + topShare * 0.6,
    '--chapter-beam-tempo': `${tempoSeconds.toFixed(1)}s`,
    '--chapter-scan-tempo': `${(tempoSeconds * 1.3).toFixed(1)}s`,
    '--chapter-ring-tempo': `${(tempoSeconds * 1.4).toFixed(1)}s`,
    '--chapter-dash-tempo': `${(tempoSeconds * 0.75).toFixed(1)}s`,
    '--chapter-spin-tempo': `${(tempoSeconds * 1.8).toFixed(1)}s`,
    '--chapter-float-tempo': `${(tempoSeconds * 0.55).toFixed(1)}s`,
    '--chapter-pulse-tempo': `${(tempoSeconds * 0.32).toFixed(1)}s`,
  } as React.CSSProperties & Record<`--${string}`, string | number>;

  return (
    <section
      className={`museum-chapter museum-chapter--${density}`}
      style={style}
      aria-labelledby={headingId}
      data-testid="museum-chapter"
      data-chapter={activeTab}
      data-family={visualIdentity.family}
      data-motif={visualIdentity.chapterMotif}
      data-density={density}
      dir={directionFor(lang)}
    >
      <div className="museum-chapter__ambient" aria-hidden="true">
        <RoomPanorama key={activeTab} room={activeTab} />
        <span className="museum-chapter__beam" />
        <span className="museum-chapter__scan" />
      </div>

      <ChapterCircuitRail />
      <div className="museum-chapter__content">
        <div className="museum-chapter__copy">
          <p className="museum-chapter__eyebrow">
            <span className="museum-chapter__insignia"><RoomCrystal key={activeTab} room={activeTab} fallback={definition.emoji} /></span>
            <span>{pickLanguage(lang, { es: 'Capítulo', en: 'Chapter', he: 'פרק' })} {displayChapter}</span>
            <span className="museum-chapter__eyebrow-separator" aria-hidden="true">/</span>
            <span>{copy('eyebrow')}</span>
          </p>

          <h1 id={headingId}>{copy('title')}</h1>
          <p className="museum-chapter__description">{copy('description')}</p>
        </div>

        <dl
          className="museum-chapter__metrics"
          aria-label={pickLanguage(lang, { es: 'Señales del archivo', en: 'Archive signals', he: 'אותות מהארכיון' })}
        >
          {[primaryMetric, secondaryMetric].map(metric => (
            <div className="museum-chapter__metric" key={`${metric.label}-${metric.value}`}>
              <dt>{metric.label}</dt>
              <dd title={metric.value}>{metric.value}</dd>
            </div>
          ))}
        </dl>

        <ChapterArtwork key={activeTab} motif={visualIdentity.chapterMotif} lang={lang} title={copy('title')} />
      </div>

      <div className="museum-chapter__footer" aria-hidden="true">
        <span className="museum-chapter__footer-wordmark">NOVA MUSIC LAB</span>
        <span className="museum-chapter__footer-line"><ChapterWaveDivider /></span>
        <bdi dir="ltr">{displayChapter} / {displayTotal}</bdi>
      </div>
    </section>
  );
}
