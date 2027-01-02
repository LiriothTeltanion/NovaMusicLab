import type { HTMLAttributes } from 'react';
import './studio.css';

/**
 * Root of a room in the analog studio look. It publishes the materials as CSS
 * variables and sets the distance between spreads; every other studio piece
 * has to live inside it.
 */
export default function StudioRoom({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`studio ${className}`.trim()} {...props} />;
}
