import React, { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { coverFileFor, coverUrl, type CoverFile } from './coverFiles';
import { COVER_HEIGHT, COVER_WIDTH, RIDGE_BASE, fitName, type FittedName } from './geometry';
import type { EraIssue } from './issues';
import { COVER_PIXELS, coversVersion, paintedCover, requestCover, subscribeCovers } from './posterStore';
import './cover.css';

/** The masthead is drawn, not typed, so every issue carries the same letters on every device. */
const MASTHEAD = [
  'M0 200V0h64l80 112V0h62v200h-62L62 88v112z',
  'M328 -4h26a100 100 0 0 1 100 100v8a100 100 0 0 1-100 100h-26a100 100 0 0 1-100-100v-8a100 100 0 0 1 100-100zm6 58a46 46 0 0 0-46 46a46 46 0 0 0 46 46h14a46 46 0 0 0 46-46a46 46 0 0 0-46-46z',
  'M460 0h68l44 130L616 0h66l-74 200h-74z',
  'M748 0h74l74 200h-68l-14-40h-58l-14 40h-68zM785 60l-18 54h36z',
].join('');

let ruler: CanvasRenderingContext2D | null | undefined;

/** Width of a capital line in ems, measured with the real face when the browser can. */
function widthIn(family: string, text: string): number {
  if (ruler === undefined) ruler = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  const capitals = text.toLocaleUpperCase('en');
  if (!ruler) return capitals.length * 0.68;
  ruler.font = `800 100px ${family}`;
  return ruler.measureText(capitals).width / 100;
}

const familyOf = () => {
  if (typeof document === 'undefined') return 'sans-serif';
  const style = getComputedStyle(document.documentElement);
  return (style.getPropertyValue('--font-feature') || style.getPropertyValue('--font-display') || 'sans-serif').trim();
};

/** Set once the page's faces have arrived; names are fitted again then. */
function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded');
  useEffect(() => {
    if (ready) return undefined;
    let live = true;
    void document.fonts.ready.then(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [ready]);
  return ready;
}

function useFittedName(name: string): FittedName {
  const ready = useFontsReady();
  return useMemo(() => {
    const family = familyOf();
    return fitName(name, text => widthIn(family, text) * (ready ? 1 : 1.04), { width: 870, height: 290, leading: 0.86, largest: 205 });
  }, [name, ready]);
}

export interface EraCoverProps {
  issue: EraIssue;
  isPublicMuseum: boolean;
  /** Left out when the page beside the cover already says it. */
  headline?: string;
  /** Secondary cover lines: an artist and the fact that brings them here. */
  lines?: ReadonlyArray<{ name: string; fact: string }>;
  /** `large` shows everything; `small` the name alone. */
  size: 'large' | 'small';
  /** Fills the box it is given instead of keeping its own 2:3. */
  bleed?: boolean;
  /** Painted before the rest of the shelf. */
  urgent?: boolean;
  className?: string;
}

/** The painted ground: a file of the public museum, or a drawing made here from the archive. */
function CoverGround({ issue, file, urgent, onBroken }: { issue: EraIssue; file: CoverFile | null; urgent?: boolean; onBroken: () => void }) {
  useSyncExternalStore(subscribeCovers, coversVersion, coversVersion);
  useEffect(() => { if (!file) requestCover(issue, urgent); }, [file, issue, urgent]);
  if (file) {
    return (
      <picture>
        {file.avif && <source type="image/avif" srcSet={coverUrl(issue.year, 'avif')} />}
        <img
          src={coverUrl(issue.year, 'webp')}
          width={file.width}
          height={file.height}
          alt=""
          loading={urgent ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onError={onBroken}
        />
      </picture>
    );
  }
  const url = paintedCover(issue.fingerprint);
  return url ? <img src={url} width={COVER_PIXELS.width} height={COVER_PIXELS.height} alt="" decoding="async" draggable={false} /> : null;
}

/** Months as a ridge, its loudest month as the source of light, and one bar per week. */
function CoverEvidence({ issue, size, plate }: { issue: EraIssue; size: EraCoverProps['size']; plate: boolean }) {
  const id = useId();
  const { ridge, palette, weeks, numbers } = issue;
  const loudestWeek = Math.max(0, ...weeks);
  return (
    <svg className="era-cover__evidence" viewBox={`0 0 ${COVER_WIDTH} ${COVER_HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        {/* An illustrated plate has a foreground of its own, so the mountain lets it show through. */}
        <linearGradient id={`${id}ground`} x1="0" y1="860" x2="0" y2="1290" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.dark} stopOpacity={plate ? 0.5 : 0.9} />
          <stop offset="0.5" stopColor={palette.deep} stopOpacity={plate ? 0.74 : 0.94} />
          <stop offset="1" stopColor={palette.deep} stopOpacity={plate ? 0.92 : 0.98} />
        </linearGradient>
        <linearGradient id={`${id}beam`} x1="0" y1="260" x2="0" y2={ridge.peak?.y ?? RIDGE_BASE} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.light} stopOpacity="0" />
          <stop offset="1" stopColor={palette.light} stopOpacity={0.24 + numbers.power * 0.42} />
        </linearGradient>
        <radialGradient id={`${id}lamp`}>
          <stop offset="0" stopColor={palette.light} stopOpacity="0.95" />
          <stop offset="0.25" stopColor={palette.hot} stopOpacity="0.6" />
          <stop offset="1" stopColor={palette.hot} stopOpacity="0" />
        </radialGradient>
      </defs>
      {ridge.crest ? (
        <>
          {ridge.peak && (
            <g className="era-cover__light">
              <path d={`M${ridge.peak.x - 2} ${ridge.peak.y}L${ridge.peak.x - 46} 260H${ridge.peak.x + 46}L${ridge.peak.x + 2} ${ridge.peak.y}Z`} fill={`url(#${id}beam)`} />
              <ellipse cx={ridge.peak.x} cy={ridge.peak.y} rx={150} ry={92} fill={`url(#${id}lamp)`} />
            </g>
          )}
          <path d={ridge.body} fill={`url(#${id}ground)`} />
          {ridge.missing.map(([from, to]) => (
            <g key={from}>
              <rect x={from} y={RIDGE_BASE} width={to - from} height={COVER_HEIGHT - RIDGE_BASE} fill={`url(#${id}ground)`} />
              <path d={`M${from + 8} ${RIDGE_BASE}H${to - 8}`} stroke={palette.light} strokeOpacity="0.55" strokeWidth="4" strokeDasharray="3 17" strokeLinecap="round" />
            </g>
          ))}
          {size !== 'small' && ridge.echoes.map((d, index) => (
            <path key={index} d={d} fill="none" stroke={index % 2 ? palette.accent : palette.hot} strokeOpacity={0.44 - index * 0.066} strokeWidth="2.4" />
          ))}
          <path d={ridge.crest} fill="none" stroke={palette.hot} strokeOpacity="0.5" strokeWidth={size === 'small' ? 20 : 13} strokeLinejoin="round" />
          <path d={ridge.crest} fill="none" stroke={palette.light} strokeWidth={size === 'small' ? 8 : 4.4} strokeLinejoin="round" />
        </>
      ) : (
        <rect x="0" y="1030" width={COVER_WIDTH} height={COVER_HEIGHT - 1030} fill={`url(#${id}ground)`} fillOpacity="0.7" />
      )}
      {size === 'large' && loudestWeek > 0 && (
        <g className="era-cover__barcode">
          <rect x="-14" y="-12" width="278" height="110" rx="5" fill={palette.light} />
          {weeks.map((plays, index) => (plays > 0
            ? <rect key={index} x={index * 4.72} y="0" width={0.7 + (plays / loudestWeek) * 3.7} height="86" fill={palette.deep} />
            : null))}
        </g>
      )}
    </svg>
  );
}

/**
 * One issue: painted ground, the year's evidence and real text on top. The same
 * component serves the stand, the opening page and the shelf.
 */
function EraCover({ issue, isPublicMuseum, headline, lines = [], size, bleed = false, urgent, className = '' }: EraCoverProps) {
  const name = useFittedName(issue.artist || String(issue.year));
  const [broken, setBroken] = useState(false);
  const file = broken ? null : coverFileFor(issue.year, issue.fingerprint, isPublicMuseum);
  const { palette } = issue;
  const inks = {
    '--cover-deep': palette.deep,
    '--cover-dark': palette.dark,
    '--cover-mid': palette.mid,
    '--cover-hot': palette.hot,
    '--cover-light': palette.light,
    '--cover-accent': palette.accent,
    '--cover-name': name.size / 10,
  } as React.CSSProperties;
  return (
    <div className={`era-cover era-cover--${size} ${bleed ? 'era-cover--bleed' : ''} nova-on-dark ${className}`} style={inks}>
      <div className="era-cover__ground"><CoverGround issue={issue} file={file} urgent={urgent} onBroken={() => setBroken(true)} /></div>
      <CoverEvidence issue={issue} size={size} plate={file?.kind === 'plate'} />
      <svg className="era-cover__masthead" viewBox="0 -4 896 208" aria-hidden="true" focusable="false"><path d={MASTHEAD} fillRule="evenodd" /></svg>
      <p className="era-cover__year">{issue.year}</p>
      <div className="era-cover__foot">
        <p className="era-cover__name" dir="ltr">{name.lines.map((line, index) => <span key={index}>{line}</span>)}</p>
        {size !== 'small' && headline && <p className="era-cover__headline" dir="auto">{headline}</p>}
        {size === 'large' && lines.length > 0 && (
          <ul className="era-cover__lines">
            {lines.map(line => <li key={line.name}><bdi>{line.name}</bdi><span>{line.fact}</span></li>)}
          </ul>
        )}
      </div>
    </div>
  );
}

export default React.memo(EraCover);
