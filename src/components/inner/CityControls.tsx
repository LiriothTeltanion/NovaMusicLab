import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { CityModel } from './neopolisModel';

interface HourDialProps {
  model: CityModel;
  hour: number;
  label: string;
  /** The sentence that explains the lit windows at this hour. */
  reading: string;
  onChange(hour: number): void;
}

const HOURS = 24;
const INNER = 27;
const OUTER = 47;

/** Wedge of one hour, midnight at the top, as long as its plays. */
function wedge(hour: number, share: number): string {
  const from = ((hour + 0.06) / HOURS) * Math.PI * 2;
  const to = ((hour + 0.94) / HOURS) * Math.PI * 2;
  const reach = INNER + 2 + (OUTER - INNER - 2) * share;
  const at = (radius: number, angle: number) => `${(50 + Math.sin(angle) * radius).toFixed(2)} ${(50 - Math.cos(angle) * radius).toFixed(2)}`;
  return `M${at(INNER, from)}L${at(reach, from)}A${reach} ${reach} 0 0 1 ${at(reach, to)}L${at(INNER, to)}A${INNER} ${INNER} 0 0 0 ${at(INNER, from)}Z`;
}

/** A 24-hour dial: turning it raises and lowers the light of the whole city. */
export function HourDial({ model, hour, label, reading, onChange }: HourDialProps) {
  const turning = useRef(false);
  const { hours } = model;
  if (!hours) return null;
  const loudest = Math.max(1, hours.plays[hours.peak]);

  const turnTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const angle = Math.atan2(event.clientX - box.left - box.width / 2, -(event.clientY - box.top - box.height / 2));
    const next = Math.floor(((angle / (Math.PI * 2)) * HOURS + HOURS) % HOURS);
    if (next !== hour) onChange(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[event.key];
    const next = step === undefined
      ? event.key === 'Home' ? 0 : event.key === 'End' ? HOURS - 1 : null
      : (hour + step + HOURS) % HOURS;
    if (next === null) return;
    event.preventDefault();
    onChange(next);
  };

  return (
    <div className="np-hour">
      <div
        className="np-dial"
        dir="ltr"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={HOURS - 1}
        aria-valuenow={hour}
        aria-valuetext={reading}
        onKeyDown={onKeyDown}
        onPointerDown={event => {
          turning.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          turnTo(event);
        }}
        onPointerMove={event => { if (turning.current) turnTo(event); }}
        onPointerUp={() => { turning.current = false; }}
        onPointerCancel={() => { turning.current = false; }}
      >
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          {hours.plays.map((plays, index) => (
            <path key={index} d={wedge(index, plays / loudest)} data-on={index === hour} />
          ))}
        </svg>
        <strong aria-hidden="true">{String(hour).padStart(2, '0')}</strong>
      </div>
      <p>{reading}</p>
    </div>
  );
}

interface YearKeysProps {
  model: CityModel;
  year: number | null;
  label: string;
  /** Accessible name of one key. */
  describe(year: number): string;
  onChange(year: number | null): void;
}

/** One key per year, as bright as its plays. The pressed one lights the artist that led it. */
export function YearKeys({ model, year, label, describe, onChange }: YearKeysProps) {
  if (model.years.length === 0) return null;
  const loudest = Math.max(1, ...model.years.map(item => item.plays));
  return (
    <div className="np-years" role="group" aria-label={label} dir="ltr">
      {model.years.map(item => (
        <button
          key={item.year}
          type="button"
          aria-pressed={item.year === year}
          aria-label={describe(item.year)}
          style={{ '--np-key': (item.plays / loudest).toFixed(3) } as CSSProperties}
          onClick={() => onChange(item.year === year ? null : item.year)}
        >
          <span>{item.year}</span>
        </button>
      ))}
    </div>
  );
}
