import React, { useState } from 'react';
import { roomArtFor, roomEmblemFor } from './roomArt';
import './RoomDecor.css';

export function RoomCrystal({ room, fallback }: { room: string; fallback: string }) {
  const [stage, setStage] = useState(-1);
  const icon = roomEmblemFor(room);
  if (!icon || stage > 1) return <span className="museum-chapter__emoji" aria-hidden="true">{fallback}</span>;
  return (
    <picture key={stage} aria-hidden="true" className="room-crystal">
      {stage < 0 && <source type="image/svg+xml" srcSet={icon.studio} />}
          {stage <= 0 && <source type="image/avif" srcSet={icon.avif} />}
      <img width="48" height="48" alt="" decoding="async" src={icon.webp}
        onError={event => setStage(stage < 0 && event.currentTarget.currentSrc.endsWith('.svg') ? 0 : stage <= 0 && event.currentTarget.currentSrc.endsWith('.avif') ? 1 : 2)} />
    </picture>
  );
}

export function RoomPanorama({ room }: { room: string }) {
  const [stage, setStage] = useState(0);
  const art = roomArtFor(room);
  if (!art || stage > 1) return null;
  return (
    <picture key={stage} aria-hidden="true" className="room-panorama">
      {stage === 0 && <source type="image/avif" srcSet={art.avif} sizes={art.sizes} />}
      <img src={art.src} srcSet={art.webp} sizes={art.sizes} alt="" width={art.width} height={art.height}
        style={{ objectPosition: art.focus.x + '% ' + art.focus.y + '%' }}
        decoding="async" onError={event => setStage(stage === 0 && event.currentTarget.currentSrc.endsWith('.avif') ? 1 : 2)} />
    </picture>
  );
}
