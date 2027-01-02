import React from 'react';
import {
  BROWSER_BAR,
  CAST_PUCK,
  CONSOLE_DECK,
  monitorNeck,
  speakerCone,
  tvLegs,
  type PlatformBox,
  type PlatformObject,
  type PlatformScreen,
} from './platformsWall';

/**
 * The devices on the shelf, drawn in steel and dark glass. One unit is one
 * cover, so a drawing always fits the covers it has to hold. Only the body is
 * here: the covers lie on top of the glass as ordinary elements.
 */

const STEEL = 'url(#platforms-steel)';
const BODY = 'url(#platforms-body)';
const SHADE = 'url(#platforms-shade)';
const GLASS = 'var(--ev-vinyl)';

/** Paint shared by every drawing. Kept in a box without size, never hidden, so all browsers can use it. */
export function PlatformsPaint() {
  return (
    <svg className="platforms-paint" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="platforms-steel" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--ev-steel-hi)" />
          <stop offset="0.5" stopColor="var(--ev-steel)" />
          <stop offset="1" stopColor="var(--ev-steel-lo)" />
        </linearGradient>
        <linearGradient id="platforms-body" x1="0" x2="0.35" y1="0" y2="1">
          <stop offset="0" className="platforms-paint__lit" />
          <stop offset="1" className="platforms-paint__dark" />
        </linearGradient>
        <radialGradient id="platforms-shade">
          <stop offset="0" stopColor="rgb(2 6 23)" stopOpacity="0.6" />
          <stop offset="1" stopColor="rgb(2 6 23)" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

interface DrawingProps {
  screen: PlatformScreen;
  box: PlatformBox;
}

/** A case with a steel rim and a dark face. */
function Case({ x = 0, y = 0, width, height, radius }: {
  x?: number; y?: number; width: number; height: number; radius: number;
}) {
  const rim = 0.06;
  return (
    <>
      <rect x={x} y={y} width={width} height={height} rx={radius} fill={STEEL} />
      <rect
        x={x + rim}
        y={y + rim}
        width={width - rim * 2}
        height={height - rim * 2}
        rx={Math.max(0.02, radius - rim)}
        fill={BODY}
      />
    </>
  );
}

function Glass({ screen, box }: DrawingProps) {
  return <rect x={box.left} y={box.top} width={screen.width} height={screen.height} rx={0.05} fill={GLASS} />;
}

/** Soft contact shadow, so a device stands on the shelf instead of floating over it. */
function Contact({ x, width, y }: { x: number; width: number; y: number }) {
  return <ellipse cx={x} cy={y} rx={width * 0.56} ry={0.16} fill={SHADE} />;
}

function Screw({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={0.07} fill={STEEL} />
      <path d={`M ${x - 0.04} ${y + 0.03} L ${x + 0.04} ${y - 0.03}`} stroke="var(--ev-steel-lo)" strokeWidth={0.022} />
    </g>
  );
}

function Phone({ screen, box }: DrawingProps) {
  const { width, height, top } = box;
  const middle = width / 2;
  return (
    <>
      <Contact x={middle} width={width} y={height} />
      <rect x={width - 0.06} y={height * 0.2} width={0.13} height={height * 0.07} rx={0.05} fill={STEEL} />
      <rect x={width - 0.06} y={height * 0.3} width={0.13} height={height * 0.12} rx={0.05} fill={STEEL} />
      <Case width={width} height={height} radius={Math.min(0.8, width * 0.14)} />
      <Glass screen={screen} box={box} />
      <rect x={middle - width * 0.1} y={top * 0.44} width={width * 0.2} height={0.09} rx={0.045} fill={GLASS} stroke="var(--ev-steel-lo)" strokeWidth={0.02} />
      <circle cx={middle + width * 0.17} cy={top * 0.44 + 0.045} r={0.07} fill={GLASS} stroke="var(--ev-steel)" strokeWidth={0.025} />
      <circle cx={middle} cy={height - top / 2} r={top * 0.3} fill={GLASS} stroke={STEEL} strokeWidth={0.05} />
    </>
  );
}

function Tablet({ screen, box }: DrawingProps) {
  return (
    <>
      <Contact x={box.width / 2} width={box.width} y={box.height} />
      <Case width={box.width} height={box.height} radius={Math.min(0.34, box.width * 0.1)} />
      <Glass screen={screen} box={box} />
      <circle cx={box.width / 2} cy={box.top / 2} r={0.05} fill={GLASS} stroke="var(--ev-steel)" strokeWidth={0.02} />
    </>
  );
}

function Monitor({ screen, box }: DrawingProps) {
  const middle = box.width / 2;
  const panel = screen.height + box.top * 2 + 0.16;
  const post = Math.min(0.75, box.width * 0.11);
  const foot = Math.min(4.2, box.width * 0.52);
  const end = panel + monitorNeck(screen.height);
  return (
    <>
      <Contact x={middle} width={foot} y={box.height} />
      <path d={`M ${middle - post} ${panel - 0.05} H ${middle + post} L ${middle + post * 1.25} ${end + 0.05} H ${middle - post * 1.25} Z`} fill={STEEL} />
      <rect x={middle - foot / 2} y={end} width={foot} height={0.2} rx={0.1} fill={STEEL} />
      <Case width={box.width} height={panel} radius={0.2} />
      <Glass screen={screen} box={box} />
      <circle cx={box.width - box.left - 0.05} cy={panel - box.top / 2 - 0.05} r={0.05} fill="var(--ev-steel-hi)" />
    </>
  );
}

function Television({ screen, box }: DrawingProps) {
  const panel = screen.height + 0.24;
  const legs = tvLegs(screen.height);
  return (
    <>
      <Contact x={box.width / 2} width={box.width * 0.86} y={box.height} />
      <path
        d={`M ${box.width * 0.24} ${panel} L ${box.width * 0.16} ${panel + legs - 0.05} M ${box.width * 0.76} ${panel} L ${box.width * 0.84} ${panel + legs - 0.05}`}
        stroke={STEEL}
        strokeWidth={0.11}
        strokeLinecap="round"
      />
      <Case width={box.width} height={panel} radius={0.1} />
      <Glass screen={screen} box={box} />
    </>
  );
}

function CastScreen({ screen, box }: DrawingProps) {
  const wide = box.width - CAST_PUCK;
  const panel = screen.height + 0.24;
  const middle = wide / 2;
  const puck = { x: wide + CAST_PUCK * 0.56, y: box.height - 0.35, r: 0.33 };
  return (
    <>
      <Contact x={middle} width={wide * 0.5} y={box.height} />
      <Contact x={puck.x} width={puck.r * 2.2} y={box.height} />
      <rect x={middle - 0.14} y={panel - 0.05} width={0.28} height={box.height - panel} fill={STEEL} />
      <rect x={middle - wide * 0.19} y={box.height - 0.12} width={wide * 0.38} height={0.12} rx={0.06} fill={STEEL} />
      <Case width={wide} height={panel} radius={0.1} />
      <Glass screen={screen} box={box} />
      <path
        d={`M ${puck.x} ${puck.y - puck.r} C ${puck.x} ${puck.y - puck.r - 0.75} ${wide + 0.34} ${panel * 0.52} ${wide - 0.03} ${panel * 0.52}`}
        fill="none"
        stroke="var(--ev-steel)"
        strokeWidth={0.07}
        strokeLinecap="round"
      />
      <circle cx={puck.x} cy={puck.y} r={puck.r} fill={STEEL} />
      <circle cx={puck.x} cy={puck.y} r={puck.r - 0.05} fill={BODY} />
      <circle cx={puck.x} cy={puck.y} r={0.11} fill="none" stroke="var(--ev-steel-hi)" strokeWidth={0.045} />
    </>
  );
}

function Console({ screen, box }: DrawingProps) {
  const frame = { x: 0.25, width: screen.width + 0.24, height: screen.height + 0.24 };
  const deck = { width: screen.width + 0.74, y: box.height - CONSOLE_DECK };
  const pad = { x: box.width - 1.2, y: box.height - 0.8 };
  return (
    <>
      <Contact x={box.width / 2} width={box.width * 0.9} y={box.height} />
      <rect x={frame.x + frame.width / 2 - 0.3} y={frame.height - 0.04} width={0.6} height={0.24} fill={STEEL} />
      <Case x={frame.x} width={frame.width} height={frame.height} radius={0.1} />
      <Glass screen={screen} box={box} />
      <Case y={deck.y} width={deck.width} height={CONSOLE_DECK} radius={0.07} />
      <path d={`M 0.25 ${deck.y + 0.2} H ${deck.width * 0.58}`} stroke="var(--ev-vinyl)" strokeWidth={0.05} strokeLinecap="round" />
      <g transform={`translate(${pad.x} ${pad.y})`}>
        <path
          d="M 0.3 0.1 H 0.9 C 1.1 0.1 1.2 0.34 1.2 0.56 C 1.2 0.8 1.02 0.84 0.92 0.66 L 0.83 0.53 H 0.37 L 0.28 0.66 C 0.18 0.84 0 0.8 0 0.56 C 0 0.34 0.1 0.1 0.3 0.1 Z"
          fill={STEEL}
          stroke="var(--ev-steel-lo)"
          strokeWidth={0.025}
        />
        <path d="M 0.25 0.31 H 0.43 M 0.34 0.22 V 0.4" stroke="var(--ev-vinyl)" strokeWidth={0.06} strokeLinecap="round" />
        <path d="M 0.86 0.22 V 0.221 M 0.86 0.4 V 0.401 M 0.77 0.31 V 0.311 M 0.95 0.31 V 0.311" stroke="var(--ev-vinyl)" strokeWidth={0.075} strokeLinecap="round" />
      </g>
    </>
  );
}

function BrowserWindow({ screen, box }: DrawingProps) {
  const middle = BROWSER_BAR / 2;
  return (
    <>
      <Contact x={box.width / 2} width={box.width} y={box.height} />
      <Case width={box.width} height={box.height} radius={0.16} />
      <Glass screen={screen} box={box} />
      <circle cx={0.3} cy={middle} r={0.075} fill="var(--ev-steel-hi)" />
      <circle cx={0.53} cy={middle} r={0.075} fill="var(--ev-steel)" />
      <circle cx={0.76} cy={middle} r={0.075} fill="var(--ev-steel-lo)" />
      <rect x={1.02} y={middle - 0.14} width={Math.max(0.4, box.width - 1.26)} height={0.28} rx={0.14} fill={GLASS} />
    </>
  );
}

function Speaker({ screen, box }: DrawingProps) {
  const middle = box.width / 2;
  const cone = speakerCone(screen.width);
  const y = box.top + screen.height + 0.2 + cone;
  const edge = 0.15;
  return (
    <>
      <Contact x={middle} width={box.width} y={box.height} />
      <Case width={box.width} height={box.height} radius={0.12} />
      <Glass screen={screen} box={box} />
      <circle cx={middle} cy={y} r={cone} fill={STEEL} />
      <circle cx={middle} cy={y} r={cone * 0.9} fill={GLASS} />
      <circle cx={middle} cy={y} r={cone * 0.72} fill={BODY} />
      <circle cx={middle} cy={y} r={cone * 0.5} fill="none" stroke="var(--ev-steel-lo)" strokeWidth={0.03} />
      <circle cx={middle} cy={y} r={cone * 0.26} fill={STEEL} />
      <Screw x={edge} y={edge} />
      <Screw x={box.width - edge} y={edge} />
      <Screw x={edge} y={box.height - edge} />
      <Screw x={box.width - edge} y={box.height - edge} />
    </>
  );
}

const DRAWINGS: Record<PlatformObject, (props: DrawingProps) => React.JSX.Element> = {
  phone: Phone,
  tablet: Tablet,
  monitor: Monitor,
  television: Television,
  cast: CastScreen,
  console: Console,
  browser: BrowserWindow,
  speaker: Speaker,
};

/** One device without its covers. */
export function PlatformDrawing({ object, screen, box }: DrawingProps & { object: PlatformObject }) {
  const Drawing = DRAWINGS[object];
  return (
    <svg className="platforms-device__drawing" viewBox={`0 0 ${box.width} ${box.height}`} aria-hidden="true" focusable="false">
      <Drawing screen={screen} box={box} />
    </svg>
  );
}
