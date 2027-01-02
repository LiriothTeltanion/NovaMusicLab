import { useId } from 'react';
import './studio.css';

interface StudioMeterProps {
  label: string;
  value: number;
  max: number;
  /** The figure as the visitor reads it, already formatted. */
  valueText: string;
}

/** Share of a whole shown as the lit segments of a mixing desk. */
export default function StudioMeter({ label, value, max, valueText }: StudioMeterProps) {
  const labelId = useId();
  const safeMax = Number.isFinite(max) && max > 0 ? max : 1;
  const safeValue = Number.isFinite(value) ? Math.min(safeMax, Math.max(0, value)) : 0;

  return (
    <div className="studio-meter">
      <div className="studio-meter__row">
        <span id={labelId} className="studio-meter__label">{label}</span>
        <span className="studio-meter__value">{valueText}</span>
      </div>
      <div
        className="studio-meter__track"
        role="meter"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={safeValue}
        aria-valuetext={valueText}
      >
        <div
          className="studio-meter__fill"
          style={{ inlineSize: `${(safeValue / safeMax) * 100}%` }}
        />
      </div>
    </div>
  );
}
