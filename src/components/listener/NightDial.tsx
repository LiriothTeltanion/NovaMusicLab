import { useRef, type CSSProperties } from 'react';
import { useSeenOnce } from './useSeenOnce';
import './findingRoom.css';

interface NightDialProps {
  hours: readonly number[];
  /** Hours before this one belong to the night. */
  nightEnds?: number;
  label: string;
  /** The figure in the middle of the clock. */
  value: string;
  caption: string;
}

const INNER = 46;
const REACH = 46;

/** A 24-hour clock: every bar is the real number of plays of that hour. */
export default function NightDial({ hours, nightEnds = 6, label, value, caption }: NightDialProps) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(ref);
  const max = Math.max(1, ...hours);

  return (
    <div ref={ref} className="finding-dial" data-seen={seen}>
      <svg viewBox="-110 -110 220 220" role="img" aria-label={label}>
        <circle className="finding-dial__rim" r={INNER + REACH + 4} />
        {hours.map((plays, hour) => (
          // Half past the hour: a bar stands in the middle of its own hour.
          <g key={hour} transform={`rotate(${(hour + 0.5) * 15})`}>
            <rect
              className="finding-dial__hour"
              data-night={hour < nightEnds}
              x={-4}
              y={-(INNER + (plays / max) * REACH)}
              width={8}
              height={Math.max(0.5, (plays / max) * REACH)}
              rx={1.5}
              style={{ transitionDelay: `${hour * 22}ms`, transformOrigin: `0 ${-INNER}px` } as CSSProperties}
            />
          </g>
        ))}
        {[0, 6, 12, 18].map(hour => {
          const angle = (hour / 24) * Math.PI * 2;
          return (
            <text key={hour} x={Math.sin(angle) * 104} y={-Math.cos(angle) * 104 + 3.4} className="finding-dial__label">
              {String(hour).padStart(2, '0')}
            </text>
          );
        })}
      </svg>
      <p className="finding-dial__value" aria-hidden="true">
        <span className="lst-number">{value}</span>
        <span className="lst-small">{caption}</span>
      </p>
    </div>
  );
}
