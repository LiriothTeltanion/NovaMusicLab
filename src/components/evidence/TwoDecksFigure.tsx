import React from 'react';
import type { TopAlbum } from '../../types';
import type { TwoDecks } from './twoDecks';
import { CoverTile } from './kit';
import { useArrival } from './useArrival';
import './twoDecks.css';

interface TwoDecksFigureProps {
  model: TwoDecks;
  /** The record whose cover becomes the one label both decks share. */
  record: TopAlbum | undefined;
  label: string;
}

/** Outline of the area two discs share, in the coordinates of the drawing. */
function lensPath(leftX: number, leftR: number, rightX: number, rightR: number, y: number): string {
  const distance = rightX - leftX;
  const chord = (distance ** 2 + leftR ** 2 - rightR ** 2) / (2 * distance);
  const half = Math.sqrt(Math.max(0, leftR ** 2 - chord ** 2));
  const x = leftX + chord;
  return [
    `M ${x} ${y - half}`,
    `A ${leftR} ${leftR} 0 ${chord < 0 ? 1 : 0} 1 ${x} ${y + half}`,
    `A ${rightR} ${rightR} 0 ${distance - chord < 0 ? 1 : 0} 1 ${x} ${y - half}`,
    'Z',
  ].join(' ');
}

/** Steel arm, drawn pointing straight down so its rotation is its only motion. */
function Tonearm({ x, y, length, side }: { x: number; y: number; length: number; side: 'left' | 'right' }) {
  const unit = length / 100;
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={9 * unit} fill="url(#ev-deck-steel)" stroke="var(--ev-steel-lo)" strokeWidth={unit} />
      <g className={`ev-decks__arm ev-decks__arm--${side}`}>
        <rect x={-1.5 * unit} y={-16 * unit} width={3 * unit} height={104 * unit} rx={1.5 * unit} fill="url(#ev-deck-steel)" />
        <rect x={-5 * unit} y={-22 * unit} width={10 * unit} height={11 * unit} rx={2 * unit} fill="var(--ev-steel-lo)" />
        <rect x={-4 * unit} y={84 * unit} width={8 * unit} height={16 * unit} rx={1.5 * unit} fill="var(--ev-steel-hi)" />
        <circle cy={100 * unit} r={1.8 * unit} fill="var(--ev-lead)" />
      </g>
      <circle r={3.4 * unit} fill="var(--ev-steel-lo)" />
    </g>
  );
}

/**
 * Two records whose areas are play counts, sliding over each other until the
 * area they share equals the plays both services reported. With one service
 * there is one record and nothing to overlap.
 */
export default function TwoDecksFigure({ model, record, label }: TwoDecksFigureProps) {
  const [ref, arrived] = useArrival<HTMLDivElement>(0.35);
  const [left, right] = model.decks;
  if (!left) return null;

  const big = Math.max(left.radius, right?.radius ?? 0);
  const margin = big * 0.3;
  const top = big * 0.12;
  const y = top + big;
  const leftX = margin + left.radius;
  const rightX = right ? leftX + model.distance : leftX;
  const width = (right ? rightX + right.radius : leftX + left.radius) + margin;
  const height = top + big * 2 + big * 0.06;
  const contained = right ? model.distance <= Math.abs(left.radius - right.radius) + 1e-6 : false;
  const smaller = right && right.radius < left.radius ? right : left;

  const sharedLeft = right ? Math.max(leftX - left.radius, rightX - right.radius) : leftX - left.radius;
  const sharedRight = right ? Math.min(leftX + left.radius, rightX + right.radius) : leftX + left.radius;
  const labelX = right && model.shared > 0 ? (sharedLeft + sharedRight) / 2 : leftX;
  const labelRadius = Math.min(big * 0.4, Math.max(big * 0.24, (sharedRight - sharedLeft) * 0.24));
  const armLength = big * 0.92;

  const pct = (value: number, whole: number) => `${(value / whole) * 100}%`;
  const disc = (x: number, radius: number): React.CSSProperties => ({
    left: pct(x - radius, width),
    top: pct(y - radius, height),
    width: pct(radius * 2, width),
  });
  const circleLabel = (x: number): React.CSSProperties => ({
    left: pct(x - labelRadius, width),
    top: pct(y - labelRadius, height),
    width: pct(labelRadius * 2, width),
  });
  // Small records sit in the free corner under the right deck, at the same scale.
  const corner = model.singles.filter(single => single.radius <= big * 0.22).slice(0, 1);

  return (
    <div
      ref={ref}
      data-arrived={arrived}
      data-decks={model.decks.length}
      className="ev-decks nova-data-ltr"
      role="img"
      aria-label={label}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <span className="ev-disc ev-decks__disc ev-decks__disc--left" style={disc(leftX, left.radius)} />
      {right ? <span className="ev-disc ev-decks__disc ev-decks__disc--right" style={disc(rightX, right.radius)} /> : null}
      {corner.map(single => (
        <span key={single.id} className="ev-disc ev-decks__single" style={disc(width - margin * 0.5 - single.radius, single.radius)} data-corner="" />
      ))}

      <svg className="ev-decks__glass" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <defs>
          <linearGradient id="ev-deck-steel" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="var(--ev-steel-hi)" />
            <stop offset="0.55" stopColor="var(--ev-steel)" />
            <stop offset="1" stopColor="var(--ev-steel-lo)" />
          </linearGradient>
        </defs>
        {right && model.shared > 0 ? (
          contained
            ? <circle className="ev-decks__lens" cx={smaller === left ? leftX : rightX} cy={y} r={smaller.radius} />
            : <path className="ev-decks__lens" d={lensPath(leftX, left.radius, rightX, right.radius, y)} />
        ) : null}
      </svg>

      {record ? (
        <>
          <span className="ev-decks__label ev-decks__label--left" style={circleLabel(labelX)}>
            <CoverTile artist={record.artist} title={record.title} size={240} decorative />
          </span>
          {right ? (
            <span className="ev-decks__label ev-decks__label--right" style={circleLabel(model.shared > 0 ? labelX : rightX)}>
              <CoverTile artist={record.artist} title={record.title} size={240} decorative />
            </span>
          ) : null}
        </>
      ) : null}

      <svg className="ev-decks__arms" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <Tonearm x={margin * 0.42} y={top + big * 0.16} length={armLength} side="left" />
        {right ? <Tonearm x={width - margin * 0.42} y={top + big * 0.16} length={armLength} side="right" /> : null}
      </svg>
    </div>
  );
}
