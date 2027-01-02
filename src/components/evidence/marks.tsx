import type { SVGProps } from 'react';

/**
 * Small marks that only the data rooms use. Drawn here instead of taken from
 * the icon package, whose shared chunk is part of the landing download.
 */
function Mark({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Nothing there. */
export const NoneMark = (props: SVGProps<SVGSVGElement>) => <Mark {...props}><path d="M6 12h12" /></Mark>;

/** About equal: two waves. */
export const AboutMark = (props: SVGProps<SVGSVGElement>) => (
  <Mark {...props}><path d="M5 10c3-4 6 3 14-1M5 16c3-4 6 3 14-1" /></Mark>
);

/** Follows from the line above. */
export const FollowsMark = (props: SVGProps<SVGSVGElement>) => <Mark {...props}><path d="M5 5v7a3 3 0 0 0 3 3h11M15 11l4 4-4 4" /></Mark>;

/** One sheet over another. */
export const CopyMark = (props: SVGProps<SVGSVGElement>) => (
  <Mark {...props}>
    <rect x="9" y="9" width="12" height="12" rx="2" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
  </Mark>
);

/** A spoken line. */
export const MessageMark = (props: SVGProps<SVGSVGElement>) => (
  <Mark {...props}><path d="M4 20l1.6-4.4A8 8 0 1 1 8.6 18.6L4 20" /></Mark>
);

/** Two lines that join into one. */
export const JoinMark = (props: SVGProps<SVGSVGElement>) => (
  <Mark {...props}>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M6 8.5V21M6 9a9 9 0 0 0 9.5 9" />
  </Mark>
);
