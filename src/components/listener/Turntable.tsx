import type { CSSProperties, ReactNode } from 'react';
import './linerRoom.css';

interface TurntableProps {
  /** Chapter being read, and how many there are. */
  chapter: number;
  chapters: number;
  /** What the record's label shows. */
  children: ReactNode;
}

/**
 * The record that plays while the essay is read: the arm moves one groove in
 * for every chapter. Decorative, so screen readers get the chapter list only.
 */
export default function Turntable({ chapter, chapters, children }: TurntableProps) {
  const progress = chapters > 1 ? chapter / (chapters - 1) : 0;
  return (
    <div className="liner-deck" aria-hidden="true" style={{ '--liner-progress': progress } as CSSProperties}>
      <span className="liner-deck__record"><span className="liner-deck__label">{children}</span></span>
      <svg className="liner-deck__arm" viewBox="0 0 100 100">
        <defs>
          <linearGradient id="liner-steel" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#e3ebf5" />
            <stop offset="0.5" stopColor="#93a4ba" />
            <stop offset="1" stopColor="#4a5b72" />
          </linearGradient>
        </defs>
        <circle cx="92" cy="10" r="7" fill="url(#liner-steel)" />
        <g className="liner-deck__swing">
          <path d="M92 2 V58 L84 72" fill="none" stroke="url(#liner-steel)" strokeWidth="1.9" strokeLinejoin="round" />
          <rect x="88.6" y="-1" width="6.8" height="6" rx="1" fill="url(#liner-steel)" />
          <path d="M85.8 69.5 L81.4 77.4 L84.4 79 L88.8 71.2 Z" fill="url(#liner-steel)" />
        </g>
        <circle cx="92" cy="10" r="2.6" fill="#0a0e17" />
      </svg>
    </div>
  );
}
