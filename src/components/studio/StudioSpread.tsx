import { useId, type ReactNode } from 'react';
import './studio.css';

interface StudioSpreadProps {
  /** One sentence computed from the data, never a category name. */
  headline: string;
  /** Text, numbers and controls that explain the headline. */
  children?: ReactNode;
  /** Photo, records or chart. Without it the spread is a single column. */
  media?: ReactNode;
  /** Side of the picture on wide rooms. Alternate it between spreads. */
  mediaSide?: 'start' | 'end';
  /** Puts the whole spread behind blue glass. Keep it under half of a room. */
  panel?: boolean;
  headingLevel?: 2 | 3;
  className?: string;
}

/** One idea of a room: a headline and its text beside a picture. */
export default function StudioSpread({
  headline,
  children,
  media,
  mediaSide = 'end',
  panel = false,
  headingLevel = 2,
  className = '',
}: StudioSpreadProps) {
  const headingId = useId();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const classes = [
    'studio-spread',
    media ? 'studio-spread--split' : '',
    media && mediaSide === 'start' ? 'studio-spread--media-start' : '',
    panel ? 'studio-panel' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <section className={classes} aria-labelledby={headingId}>
      <div className="studio-spread__copy">
        <Heading id={headingId} className="studio-headline">{headline}</Heading>
        {children}
      </div>
      {media ? <div className="studio-spread__media">{media}</div> : null}
    </section>
  );
}
