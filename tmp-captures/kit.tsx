import { createRoot } from 'react-dom/client';
import '../src/index.css';
import { AppProvider, useApp } from '../src/context/AppContext';
import { localeFor, pickLanguage } from '../src/utils/i18n';
import data from '../src/data/music_dna_compiled.json';
import {
  StudioMeter, StudioNumber, StudioPhoto, StudioRoom, StudioSleeve, StudioSpread, StudioWave,
} from '../src/components/studio';

const loudest = [...data.yearly_eras].sort((a, b) => b.plays - a.plays)[0];
const months = data.monthly_activity.map(month => month.plays);
const records = data.top_albums.slice(0, 7);
const platforms = data.platform_breakdown.slice(0, 5);
const allPlatforms = data.platform_breakdown.reduce((sum, row) => sum + row.plays, 0);

function Sample() {
  const { lang } = useApp();
  const phone = window.innerWidth < 700;
  const number = new Intl.NumberFormat(localeFor(lang));
  const t = <T,>(es: T, en: T, he: T) => pickLanguage(lang, { es, en, he });
  return (
    <StudioRoom>
      <StudioSpread
        headline={t(`${loudest.year} fue el año con más música`, `${loudest.year} was the loudest year`, `${loudest.year} הייתה השנה העמוסה ביותר`)}
        mediaFirst
        media={<StudioPhoto artist={loudest.top_artist} ratio={phone ? '4 / 5' : '3 / 2'} size={900} priority />}
      >
        <StudioNumber value={loudest.plays} label={t('reproducciones ese año', 'plays that year', 'השמעות באותה שנה')} unavailable="" />
        <p className="studio-name">{loudest.top_artist}</p>
        <p className="studio-body">{t(
          'Fue el artista más escuchado de ese año en el archivo.',
          'The most played artist of that year in this archive.',
          'האמן המושמע ביותר באותה שנה בארכיון.',
        )}</p>
      </StudioSpread>

      <StudioSpread headline={t('Once años, mes a mes', 'Eleven years, month by month', 'אחת עשרה שנים, חודש אחר חודש')}>
        <div style={{ inlineSize: '100%' }}>
          <StudioWave values={months} label={t('Reproducciones por mes', 'Plays by month', 'השמעות לפי חודש')} />
        </div>
      </StudioSpread>

      <StudioSpread
        headline={t(
          `«${records[0].title}» es el disco más escuchado`,
          `“${records[0].title}” is the most played record`,
          `«${records[0].title}» הוא האלבום המושמע ביותר`,
        )}
        mediaSide="start"
        media={(
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: phone ? 10 : 22 }}>
            {records.map((record, index) => (
              <button key={record.title} type="button">
                <StudioSleeve artist={record.artist} title={record.title} size={(index === 0 ? 2 : 1) * (phone ? 92 : 128)} />
              </button>
            ))}
          </div>
        )}
      >
        <p className="studio-name">{records[0].artist}</p>
        <p className="studio-body">{number.format(records[0].plays)} {t('reproducciones', 'plays', 'השמעות')}</p>
      </StudioSpread>

      <StudioSpread panel headline={t('Casi la mitad sonó en el teléfono', 'Almost half played on the phone', 'כמעט חצי נוגן בטלפון')}
        media={(
          <div style={{ display: 'grid', gap: 18 }}>
            {platforms.map(row => (
              <StudioMeter key={row.platform} label={row.platform} value={row.plays} max={allPlatforms} valueText={number.format(row.plays)} />
            ))}
          </div>
        )}
      >
        <StudioNumber value={null} label={t('sesiones por dispositivo', 'sessions by device', 'האזנות לפי מכשיר')} unavailable={t('El archivo no lo registra', 'The archive does not record it', 'הארכיון לא מתעד זאת')} />
      </StudioSpread>

      <StudioSpread headline={t('Sin foto, sus iniciales', 'Without a photo, initials', 'ללא תמונה, ראשי תיבות')} media={<StudioPhoto artist="Zz Sample Artist" ratio="3 / 2" />} />
    </StudioRoom>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProvider>
    <div className="nova-app-root" data-motion="calm" style={{ background: 'radial-gradient(90% 60% at 80% 0%, color-mix(in srgb, var(--c1) 10%, var(--bg)), var(--bg))' }}>
      <main className="nova-room-main mx-auto p-4 md:p-8"><Sample /></main>
    </div>
  </AppProvider>,
);
