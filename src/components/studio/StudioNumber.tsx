import { useApp } from '../../context/AppContext';
import { localeFor } from '../../utils/i18n';
import './studio.css';

interface StudioNumberProps {
  /** `null` when the active archive cannot support the figure. */
  value: number | null;
  label: string;
  /** What to say instead of inventing a number. */
  unavailable: string;
  format?: Intl.NumberFormatOptions;
}

/** The one big number of a spread, formatted for the interface language. */
export default function StudioNumber({ value, label, unavailable, format }: StudioNumberProps) {
  const { lang } = useApp();
  const known = value !== null && Number.isFinite(value);

  return (
    <p className="studio-number">
      {known ? (
        <data className="studio-number__value" value={value}>
          {new Intl.NumberFormat(localeFor(lang), format).format(value)}
        </data>
      ) : (
        <span className="studio-number__value studio-number__value--missing">{unavailable}</span>
      )}
      <span className="studio-number__label">{label}</span>
    </p>
  );
}
