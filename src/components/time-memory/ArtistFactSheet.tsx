import { useApp } from '../../context/AppContext';
import { localizeCountryName, localizeGenreName } from '../../utils/localizedDatasetText';
import { pickLanguage, type Lang } from '../../utils/i18n';
import type { ArtistFacts } from './roomFacts';
import { formatCount, joinList } from './roomText';
import './time-memory.css';

interface FactRow {
  id: string;
  label: string;
  value: string;
  /** Names keep their own direction inside a Hebrew line. */
  foreign?: boolean;
}

const MOST_MEMBERS = 5;

/** Rows for what is known about an artist. A gap leaves no row behind. */
export function artistFactRows(facts: ArtistFacts, lang: Lang): FactRow[] {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const { card } = facts;
  const rows: FactRow[] = [];

  if (facts.plays !== null && facts.rank !== null) {
    rows.push({
      id: 'plays',
      label: t('In the whole archive', 'En todo el archivo', 'בכל הארכיון'),
      value: t(
        `${formatCount(facts.plays, lang)} plays, number ${facts.rank}`,
        `${formatCount(facts.plays, lang)} reproducciones, número ${facts.rank}`,
        `${formatCount(facts.plays, lang)} השמעות, מקום ${facts.rank}`,
      ),
    });
  }
  if (facts.genre) {
    rows.push({
      id: 'genre',
      label: t('Sound', 'Sonido', 'סגנון'),
      value: localizeGenreName(facts.genre, lang),
    });
  }
  if (facts.country) {
    rows.push({
      id: 'country',
      label: t('Country', 'País', 'מדינה'),
      value: localizeCountryName(facts.country, lang),
    });
  }
  if (card?.begin) {
    const place = card.city ? `, ${card.city}` : '';
    const years = card.end ? `${card.begin}–${card.end}` : String(card.begin);
    rows.push({
      id: 'formed',
      label: card.end
        ? t('Active', 'En activo', 'שנות פעילות')
        : t('Formed', 'Se formó en', 'הוקמה'),
      value: `${years}${place}`,
    });
  }
  if (card?.members?.length) {
    const shown = card.members.slice(0, MOST_MEMBERS);
    const rest = card.members.length - shown.length;
    rows.push({
      id: 'members',
      label: t('Line-up', 'Formación', 'הרכב'),
      value: rest > 0
        ? `${shown.join(', ')} ${t(`and ${rest} more`, `y ${rest} más`, `ועוד ${rest}`)}`
        : joinList(shown, lang),
      foreign: true,
    });
  }
  if (facts.yearsLed.length > 1) {
    rows.push({
      id: 'led',
      label: t('Led the year in', 'Lideró el año en', 'בראש השנה'),
      value: joinList(facts.yearsLed.map(String), lang),
    });
  }
  return rows;
}

/** The facts beside an artist photo, set like the credits of a sleeve. */
export default function ArtistFactSheet({ facts }: { facts: ArtistFacts }) {
  const { lang } = useApp();
  const rows = artistFactRows(facts, lang);
  if (rows.length === 0) return null;

  return (
    <dl className="tm-facts">
      {rows.map(row => (
        <div key={row.id} className="tm-facts__row">
          <dt>{row.label}</dt>
          <dd>{row.foreign ? <bdi>{row.value}</bdi> : row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
