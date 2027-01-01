import { useState, type CSSProperties, type ComponentType } from 'react';
import { roomEmblemFor } from './roomArt';
import './CrystalIcon.css';

type IconProps = { className?: string; style?: CSSProperties };

export function crystalIcon(room: string, Original: ComponentType<IconProps>) {
  const emblem = roomEmblemFor(room);
  if (!emblem) return Original;
  return function CrystalIcon(props: IconProps) {
    const [stage, setStage] = useState(-1);
    if (stage >= 2) return <Original {...props} />;
    return (
      <span aria-hidden="true" className={`nova-gem ${props.className ?? ''}`} style={props.style}>
        <picture key={stage}>
          {stage < 0 && <source type="image/svg+xml" srcSet={emblem.studio} />}
          {stage <= 0 && <source type="image/avif" srcSet={emblem.avif} />}
          <img alt="" src={emblem.webp} width={224} height={224} decoding="async"
            onError={e => setStage(stage < 0 && e.currentTarget.currentSrc.endsWith('.svg') ? 0 : stage <= 0 && e.currentTarget.currentSrc.endsWith('.avif') ? 1 : 2)} />
        </picture>
      </span>
    );
  };
}

