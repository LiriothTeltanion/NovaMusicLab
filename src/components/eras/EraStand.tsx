import React, { useRef, useState } from 'react';
import EraCover, { type EraCoverProps } from './EraCover';
import type { EraIssue } from './issues';

interface EraStandProps {
  issues: readonly EraIssue[];
  /** Which of them is in hand. */
  index: number;
  isPublicMuseum: boolean;
  isRtl: boolean;
  /** What a screen reader hears instead of the picture. */
  label: string;
  /** Secondary cover lines of each year. */
  lines: ReadonlyMap<number, EraCoverProps['lines']>;
  onTurn: (year: number) => void;
}

/** A turn counts once the finger has gone this far, in pixels or in share of the cover. */
const TURN_PIXELS = 52;
const TURN_SHARE = 0.24;

type Place = 'turned' | 'front' | 'under';

const placeOf = (year: number, current: number): Place => (year < current ? 'turned' : year > current ? 'under' : 'front');

/**
 * The issue in hand, with its neighbours where a pile of magazines has them:
 * earlier covers already turned around the spine, later ones underneath. Going
 * to another year only moves covers between those places, so a turn can start
 * under the finger and end on its own.
 */
export default function EraStand({ issues, index, isPublicMuseum, isRtl, label, lines, onTurn }: EraStandProps) {
  const { year } = issues[index];
  const previous = issues[index - 1]?.year;
  const next = issues[index + 1]?.year;
  const stand = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; x: number; y: number; width: number; turning: boolean } | null>(null);
  const [inHand, setInHand] = useState(year);
  const [putDown, setPutDown] = useState<{ year: number; arrives: boolean } | null>(null);

  // The cover that was in hand stays in the pile until the next change, or a jump of several years would cut instead of turn.
  if (inHand !== year) {
    const wasInPile = next === inHand || putDown?.year === year;
    setPutDown({ year: inHand, arrives: year < inHand && !wasInPile });
    setInHand(year);
  }
  const pile = issues.filter(item => [year, previous, next, putDown?.year].includes(item.year));

  const release = () => {
    press.current = null;
    stand.current?.removeAttribute('data-drag');
    stand.current?.style.removeProperty('--era-drag');
  };

  const handleDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, width: event.currentTarget.clientWidth || 1, turning: false };
  };

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const from = press.current;
    if (!from || from.id !== event.pointerId) return;
    const across = (event.clientX - from.x) * (isRtl ? -1 : 1);
    const down = event.clientY - from.y;
    if (!from.turning) {
      if (Math.max(Math.abs(across), Math.abs(down)) < 8) return;
      if (Math.abs(down) > Math.abs(across)) { press.current = null; return; }
      from.turning = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const forward = across < 0;
    const share = Math.abs(across) / from.width;
    // At either end of the archive the cover gives a little and comes back.
    const turned = (forward ? next : previous) !== undefined ? Math.min(1, share * 1.15) : Math.min(0.08, share * 0.2);
    event.currentTarget.dataset.drag = forward ? 'next' : 'previous';
    event.currentTarget.style.setProperty('--era-drag', turned.toFixed(3));
  };

  const handleUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const from = press.current;
    if (!from || from.id !== event.pointerId) return;
    const across = (event.clientX - from.x) * (isRtl ? -1 : 1);
    const target = across < 0 ? next : previous;
    const far = Math.abs(across) >= TURN_PIXELS || Math.abs(across) / from.width >= TURN_SHARE;
    const turning = from.turning;
    release();
    if (turning && far && target !== undefined) onTurn(target);
  };

  return (
    <div
      ref={stand}
      className="era-stand"
      data-testid="era-stand"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={release}
    >
      {pile.map(item => {
        const place = placeOf(item.year, year);
        const front = place === 'front';
        return (
          <div
            key={item.year}
            className="era-stand__sheet"
            data-place={place}
            data-near={item.year === previous || item.year === next || undefined}
            data-arrives={(front && putDown?.arrives) || undefined}
            {...(front ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
          >
            <EraCover issue={item} isPublicMuseum={isPublicMuseum} lines={lines.get(item.year)} size="large" bleed urgent={front} />
          </div>
        );
      })}
    </div>
  );
}
