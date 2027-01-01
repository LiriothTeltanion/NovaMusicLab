import type { ReactNode } from 'react';

interface SpreadHeadProps {
  /** One computed sentence about the archive. */
  headline: ReactNode;
  /** The chapter's lasting name, run into the first line of the standfirst. */
  title: string;
  titleId: string;
  note: string;
  className?: string;
}

/**
 * Opens a spread with its finding. The chapter keeps its heading, and with it
 * its landmark and its place in a screen reader's outline, as a run-in title.
 */
export default function SpreadHead({ headline, title, titleId, note, className = '' }: SpreadHeadProps) {
  return (
    <header className={`lst-spread__head ${className}`}>
      <p className="studio-headline lst-headline">{headline}</p>
      <div className="studio-body">
        <h2 id={titleId} className="lst-runin">{title}</h2>{' '}
        <p style={{ display: 'inline' }}>{note}</p>
      </div>
    </header>
  );
}
