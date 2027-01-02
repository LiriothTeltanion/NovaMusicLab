import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import FlagArt from '../FlagArt';
import { stationAt, type Station } from './dialStations';
import { useSeenOnce } from './useSeenOnce';
import './dialRoom.css';

interface RadioDialProps {
  stations: readonly Station[];
  index: number;
  onTune: (index: number) => void;
  nameOf: (country: string) => string;
  valueText: string;
  labels: { tuner: string; previous: string; next: string };
  rtl: boolean;
}

/**
 * A radio band where every country is as wide as its plays. The needle can be
 * dragged; the same value is a native slider for keyboards and screen readers,
 * and two steel buttons reach the countries too narrow for a finger.
 */
export default function RadioDial({ stations, index, onTune, nameOf, valueText, labels, rtl }: RadioDialProps) {
  const dialRef = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(dialRef);
  const tuned = stations[index];
  const needle = tuned.start + tuned.share / 2;

  const tuneTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    const fromLeft = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const next = stationAt(stations, rtl ? 1 - fromLeft : fromLeft);
    if (next !== index) onTune(next);
  };

  return (
    <div ref={dialRef} className="studio-panel dial-set" data-seen={seen}>
      <button type="button" className="dial-step studio-steel" aria-label={labels.previous} disabled={index === 0} onClick={() => onTune(index - 1)}>
        <ChevronLeft className="nova-mirror-rtl h-5 w-5" aria-hidden="true" />
      </button>
      <div className="dial-glass">
        <input
          type="range"
          className="dial-input"
          min={0}
          max={stations.length - 1}
          step={1}
          value={index}
          onChange={event => onTune(Number(event.target.value))}
          aria-label={labels.tuner}
          aria-valuetext={valueText}
        />
        <div
          className="dial-band"
          aria-hidden="true"
          onPointerDown={event => {
            event.currentTarget.setPointerCapture?.(event.pointerId);
            tuneTo(event);
          }}
          onPointerMove={event => {
            if (event.currentTarget.hasPointerCapture?.(event.pointerId)) tuneTo(event);
          }}
        >
          {stations.map((station, position) => (
            <span
              key={station.country}
              className="dial-station"
              data-tuned={position === index}
              style={{ insetInlineStart: `${station.start * 100}%`, width: `${station.share * 100}%` }}
            >
              <span className="dial-station__flag"><FlagArt country={station.country} size={20} title={nameOf(station.country)} /></span>
              <span className="dial-station__name">{nameOf(station.country)}</span>
            </span>
          ))}
          <span className="dial-travel" style={{ '--dial-at': needle } as CSSProperties}><span className="dial-needle" /></span>
        </div>
      </div>
      <button type="button" className="dial-step studio-steel" aria-label={labels.next} disabled={index === stations.length - 1} onClick={() => onTune(index + 1)}>
        <ChevronRight className="nova-mirror-rtl h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
