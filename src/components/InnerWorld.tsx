import { useCallback, useState } from 'react';
import { Building2, Orbit } from 'lucide-react';
import { MusicDnaData } from '../types';
import { useApp } from '../context/AppContext';
import { pickLanguage, type Lang } from '../utils/i18n';
import { playMuseumSound } from '../audio/sonicFeedback';
import SectionNarrative from './SectionNarrative';
import GenreConstellation from './GenreConstellation';
import NeopolisCity from './inner/NeopolisCity';
import type { DistrictReading } from './inner/DistrictPage';
import type { DistrictId } from './inner/neopolisModel';
import './InnerWorld.css';

interface InnerWorldProps {
  data: MusicDnaData;
  isPersonalArchive?: boolean;
}

interface InnerWorldLocalCopy {
  identityTab: string;
  constellationTab: string;
  gamerTags: string[];
  lyricalThemes: Array<{ tag: string; color: string }>;
  creativePaths: string[];
  moodTags: string[];
}

const INNER_WORLD_LOCAL_COPY: Record<Lang, InnerWorldLocalCopy> = {
  es: {
    identityTab: 'Identidad Artística',
    constellationTab: 'Constelación',
    gamerTags: ['🎮 Cyberpunk', '⚔️ Fantasía oscura', '🌌 Ciencia ficción', '🤖 Retrowave', '🎸 Cultura emo'],
    lyricalThemes: [
      { tag: '💔 Amor perdido', color: '#f72585' }, { tag: '🌙 Noche urbana', color: '#7209b7' },
      { tag: '⚡ Transformación', color: '#00f2fe' }, { tag: '🌊 Melancolía', color: '#4cc9f0' },
      { tag: '🔥 Catarsis', color: '#fb923c' }, { tag: '✨ Esperanza', color: '#34d399' },
      { tag: '🎮 Escape digital', color: '#a78bfa' }, { tag: '🧬 Identidad', color: '#facc15' },
      { tag: '🌌 Nostalgia', color: '#06b6d4' }, { tag: '⚔️ Resiliencia', color: '#ef4444' },
    ],
    creativePaths: [
      '🎵 Producción musical propia con raíces en metalcore y synthwave',
      '🎨 Arte digital oscuro con estética glassmorphism',
      '🎮 Diseño de sonido para videojuegos de fantasía futurista',
      '📖 Storytelling con universos inspirados en Deafheaven/TesseracT',
      '🎤 Letras que mezclan vulnerabilidad y épica personal',
    ],
    moodTags: ['🌌 Oscuro', '✨ Catártico', '🔮 Nostálgico', '⚡ Intenso', '🎧 Profundo', '🌱 Esperanzador'],
  },
  en: {
    identityTab: 'Artistic Identity',
    constellationTab: 'Genre Constellation',
    gamerTags: ['🎮 Cyberpunk', '⚔️ Dark Fantasy', '🌌 Sci-Fi', '🤖 Retrowave', '🎸 Emo Culture'],
    lyricalThemes: [
      { tag: '💔 Lost Love', color: '#f72585' }, { tag: '🌙 Urban Night', color: '#7209b7' },
      { tag: '⚡ Transformation', color: '#00f2fe' }, { tag: '🌊 Melancholy', color: '#4cc9f0' },
      { tag: '🔥 Catharsis', color: '#fb923c' }, { tag: '✨ Hope', color: '#34d399' },
      { tag: '🎮 Digital Escape', color: '#a78bfa' }, { tag: '🧬 Identity', color: '#facc15' },
      { tag: '🌌 Nostalgia', color: '#06b6d4' }, { tag: '⚔️ Resilience', color: '#ef4444' },
    ],
    creativePaths: [
      '🎵 Own music production with metalcore and synthwave roots',
      '🎨 Dark digital art with glassmorphism aesthetic',
      '🎮 Sound design for futuristic fantasy games',
      '📖 Storytelling with Deafheaven/TesseracT-inspired universes',
      '🎤 Lyrics mixing vulnerability and personal epic',
    ],
    moodTags: ['🌌 Dark', '✨ Cathartic', '🔮 Nostalgic', '⚡ Intense', '🎧 Deep', '🌱 Hopeful'],
  },
  he: {
    identityTab: 'זהות אמנותית',
    constellationTab: 'מפת הז׳אנרים',
    gamerTags: ['🎮 Cyberpunk', '⚔️ פנטזיה אפלה', '🌌 מדע בדיוני', '🤖 Retrowave', '🎸 תרבות Emo'],
    lyricalThemes: [
      { tag: '💔 אהבה שאבדה', color: '#f72585' }, { tag: '🌙 לילה עירוני', color: '#7209b7' },
      { tag: '⚡ שינוי', color: '#00f2fe' }, { tag: '🌊 מלנכוליה', color: '#4cc9f0' },
      { tag: '🔥 קתרזיס', color: '#fb923c' }, { tag: '✨ תקווה', color: '#34d399' },
      { tag: '🎮 בריחה דיגיטלית', color: '#a78bfa' }, { tag: '🧬 זהות', color: '#facc15' },
      { tag: '🌌 נוסטלגיה', color: '#06b6d4' }, { tag: '⚔️ חוסן', color: '#ef4444' },
    ],
    creativePaths: [
      '🎵 הפקת מוזיקה מקורית עם שורשים ב־metalcore וב־synthwave',
      '🎨 אמנות דיגיטלית אפלה באסתטיקת glassmorphism',
      '🎮 עיצוב סאונד למשחקי פנטזיה עתידניים',
      '📖 סיפור עולמות בהשראת Deafheaven ו־TesseracT',
      '🎤 כתיבת מילים שמחברות בין חשיפה רגשית לאפוס אישי',
    ],
    moodTags: ['🌌 אפל', '✨ קתרזי', '🔮 נוסטלגי', '⚡ עוצמתי', '🎧 עמוק', '🌱 מלא תקווה'],
  },
};

const VISITOR_ARCHIVE_COPY: Record<Lang, { title: string; body: string; evidence: string }> = {
  en: {
    title: 'Archive-derived constellation',
    body: 'This imported archive contains listening evidence, but no trustworthy evidence about its owner’s gaming, lyrics, visual preferences, or creative intentions.',
    evidence: 'The authored flagship identity essay is hidden here. Only the genre relationships supported by this active archive are shown below.',
  },
  es: {
    title: 'Constelación derivada del archivo',
    body: 'Este archivo importado contiene evidencia de escucha, pero no evidencia fiable sobre videojuegos, letras, preferencias visuales o intenciones creativas de su propietario.',
    evidence: 'El ensayo de identidad escrito para la exposición insignia se oculta aquí. Abajo sólo aparecen relaciones de género respaldadas por este archivo activo.',
  },
  he: {
    title: 'מפת ז׳אנרים שנגזרה מהארכיון',
    body: 'הארכיון המיובא כולל עדויות האזנה, אך אינו כולל עדויות אמינות על משחקים, כתיבה, העדפות חזותיות או כוונות יצירתיות של בעליו.',
    evidence: 'מאמר הזהות שנכתב לתערוכת הדגל מוסתר כאן. למטה מוצגים רק קשרי ז׳אנר שנתמכים בארכיון הפעיל.',
  },
};

export default function InnerWorld({ data, isPersonalArchive = false }: InnerWorldProps) {
  const [viewMode, setViewMode] = useState<'identity' | 'constellation'>('identity');
  const { lang, t, setActiveTab, setSelectedArtistName } = useApp();
  const localCopy = pickLanguage(lang, INNER_WORLD_LOCAL_COPY);
  const openArtist = useCallback((name: string) => {
    playMuseumSound('open');
    setSelectedArtistName(name);
    setActiveTab('artist');
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: 'auto' }));
  }, [setActiveTab, setSelectedArtistName]);

  if (isPersonalArchive) {
    const visitorCopy = pickLanguage(lang, VISITOR_ARCHIVE_COPY);
    return (
      <div className="inner-world" data-testid="visitor-inner-world">
        <NeopolisCity data={data} lang={lang} onOpenArtist={openArtist} />
        <section className="inner-world__note">
          <h3>{visitorCopy.title}</h3>
          <p>{visitorCopy.body}</p>
          <p>{visitorCopy.evidence}</p>
        </section>
        <GenreConstellation data={data} />
      </div>
    );
  }

  const text = t.innerWorld;
  const swatches = [
    { color: '#00f2fe', label: text.colorNeonCyan },
    { color: '#f72585', label: text.colorCyberPink },
    { color: '#7209b7', label: text.colorMysticPurple },
    { color: '#030712', label: text.colorAbyssBlack },
    { color: '#4cc9f0', label: text.colorElectricBlue },
  ];
  const versions = [
    { when: text.versionPast, song: 'Love Who Loves You Back', artist: 'Tokio Hotel', note: text.versionPastDesc },
    { when: text.versionPresent, song: 'In Blur', artist: 'Deafheaven', note: text.versionPresentDesc },
    { when: text.versionFuture, song: 'Aperol Spritz', artist: 'The Kid LAROI', note: text.versionFutureDesc },
  ];
  const archetypes = [
    { name: text.archetypeExplorerName, note: text.archetypeExplorerDesc },
    { name: text.archetypeWarriorName, note: text.archetypeWarriorDesc },
    { name: text.archetypeArchitectName, note: text.archetypeArchitectDesc },
    { name: text.archetypeFuturistName, note: text.archetypeFuturistDesc },
  ];

  /** The authored essay, one text per quarter of the city. */
  const readings: Record<Exclude<DistrictId, 'unmapped'>, DistrictReading> = {
    core: {
      title: text.imaginaryCityTitle,
      body: <p><strong>{text.imaginaryCityName}</strong>: {text.imaginaryCityBody}</p>,
    },
    haze: {
      title: text.emotionalLandscapeTitle,
      body: <p>{text.emotionalLandscapeBody}</p>,
    },
    synth: {
      title: text.colorPaletteTitle,
      body: (
        <>
          <p>{text.colorPaletteIntro}</p>
          <ul className="inner-palette">
            {swatches.map(({ color, label }) => (
              <li key={color}><i style={{ backgroundColor: color }} aria-hidden="true" /><span>{label}</span></li>
            ))}
          </ul>
        </>
      ),
    },
    steel: {
      title: text.gamerDnaTitle,
      body: (
        <>
          <p>{text.gamerDnaBody}</p>
          <ul className="inner-run">{localCopy.gamerTags.map(tag => <li key={tag}>{tag}</li>)}</ul>
        </>
      ),
    },
    prog: {
      title: text.creativeIdentityTitle,
      body: (
        <>
          <p>{text.creativeIdentityIntro}</p>
          <ul className="inner-lines">{localCopy.creativePaths.map(path => <li key={path} dir="auto">{path}</li>)}</ul>
        </>
      ),
    },
    rock: {
      title: text.archetypesTitle,
      body: (
        <dl className="inner-pairs">
          {archetypes.map(({ name, note }) => <div key={name}><dt>{name}</dt><dd>{note}</dd></div>)}
        </dl>
      ),
    },
    emo: {
      title: text.lyricalThemesTitle,
      body: <ul className="inner-run inner-run--large">{localCopy.lyricalThemes.map(({ tag }) => <li key={tag}>{tag}</li>)}</ul>,
    },
    open: {
      title: text.soundtrackTitle,
      body: (
        <dl className="inner-pairs">
          {versions.map(({ when, song, artist, note }) => (
            <div key={when}>
              <dt>{when}</dt>
              <dd><strong><bdi dir="auto">{song}</bdi></strong><span dir="auto"><bdi dir="auto">{artist}</bdi> · {note}</span></dd>
            </div>
          ))}
        </dl>
      ),
    },
  };

  const toolbar = (
    <div className="inner-world__views" role="group" aria-label={text.pageTitle}>
      <button type="button" onClick={() => setViewMode('identity')} aria-pressed={viewMode === 'identity'}>
        <Building2 aria-hidden="true" /><span>{localCopy.identityTab}</span>
      </button>
      <button type="button" onClick={() => setViewMode('constellation')} aria-pressed={viewMode === 'constellation'}>
        <Orbit aria-hidden="true" /><span>{localCopy.constellationTab}</span>
      </button>
    </div>
  );

  if (viewMode === 'constellation') {
    return (
      <div className="inner-world">
        <div className="inner-world__bar">{toolbar}</div>
        <SectionNarrative content={t.deepNarratives.inner} accent="c3" />
        <GenreConstellation data={data} />
      </div>
    );
  }

  return (
    <div className="inner-world">
      <NeopolisCity
        data={data}
        lang={lang}
        toolbar={toolbar}
        readings={readings}
        closing={(
          <div className="inner-world__closing">
            <h3>{text.bannerTitle}</h3>
            <p>{text.bannerBody}</p>
            <ul className="inner-run">{localCopy.moodTags.map(tag => <li key={tag}>{tag}</li>)}</ul>
          </div>
        )}
        onOpenArtist={openArtist}
      />
      <SectionNarrative content={t.deepNarratives.inner} accent="c3" />
    </div>
  );
}
