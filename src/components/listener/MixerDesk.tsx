import { useRef, type CSSProperties } from 'react';
import { SIGNAL_KEYS, type SignalKey } from './mixerEvidence';
import { useSeenOnce } from './useSeenOnce';
import './mixerRoom.css';

interface MixerDeskProps {
  label: string;
  names: Record<SignalKey, string>;
  scores: Record<SignalKey, number>;
  selected: SignalKey;
  onSelect: (key: SignalKey) => void;
}

/**
 * Seven channels on one scale of 0 to 100. The faders rise to their score the
 * first time the desk is seen; on a narrow room the same desk lies on its side.
 */
export default function MixerDesk({ label, names, scores, selected, onSelect }: MixerDeskProps) {
  const deskRef = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(deskRef);

  return (
    <div ref={deskRef} className="studio-panel mixer-desk" data-seen={seen} role="group" aria-label={label}>
      {SIGNAL_KEYS.map((key, index) => (
        <button
          key={key}
          type="button"
          className="mixer-channel"
          aria-pressed={key === selected}
          aria-label={`${names[key]} (${scores[key]})`}
          onClick={() => onSelect(key)}
          style={{ '--mixer-level': scores[key] / 100, '--mixer-delay': `${index * 60}ms` } as CSSProperties}
        >
          <span className="mixer-channel__name">{names[key]}</span>
          {/* Drawn by the stylesheet: the button is called by its name, and the score is its reading. */}
          <span className="mixer-channel__score" data-score={scores[key]} />
          <span className="mixer-channel__slot" aria-hidden="true">
            <span className="mixer-channel__light" />
            <span className="mixer-channel__travel"><span className="mixer-channel__cap studio-steel" /></span>
          </span>
        </button>
      ))}
    </div>
  );
}
