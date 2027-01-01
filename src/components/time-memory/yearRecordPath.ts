const CENTRE = 100;
const INNER = 37;
const OUTER = 77;
/** Degrees left empty on each side of a month, so twelve cuts read as twelve. */
const GAP = 1.6;

const point = (radius: number, degrees: number): string => {
  const radians = ((degrees - 90) * Math.PI) / 180;
  const x = CENTRE + radius * Math.cos(radians);
  const y = CENTRE + radius * Math.sin(radians);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
};

/**
 * Shape of one month on the record: a slice that starts at the label and
 * reaches further out the more it was played. January begins at twelve o'clock.
 */
export function monthGroovePath(month: number, share: number): string {
  const from = month * 30 + GAP;
  const to = (month + 1) * 30 - GAP;
  const reach = INNER + 4 + Math.min(1, Math.max(0, share)) * (OUTER - INNER - 4);
  return [
    `M${point(INNER, from)}`,
    `L${point(reach, from)}`,
    `A${reach.toFixed(2)} ${reach.toFixed(2)} 0 0 1 ${point(reach, to)}`,
    `L${point(INNER, to)}`,
    `A${INNER} ${INNER} 0 0 0 ${point(INNER, from)}`,
    'Z',
  ].join(' ');
}

/** Centre of a month's name on the rim, in percent of the record's side. */
export function monthLabelPosition(month: number): { x: number; y: number } {
  const radians = ((month * 30 + 15 - 90) * Math.PI) / 180;
  return { x: 50 + 43.6 * Math.cos(radians), y: 50 + 43.6 * Math.sin(radians) };
}
