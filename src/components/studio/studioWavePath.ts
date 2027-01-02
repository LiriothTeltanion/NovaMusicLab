const WIDTH = 100;
const HEIGHT = 32;
const INSET = 1;

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Smooth line through real values, in a 100 by 32 box that starts at zero.
 *
 * Control points stay at the height of their own value, so the curve never
 * rises above a maximum or drops below a minimum that is not in the data.
 */
export function studioWavePath(values: readonly number[]): { line: string; field: string } | null {
  if (values.length < 2 || values.some(value => !Number.isFinite(value) || value < 0)) return null;

  const top = Math.max(...values);
  const step = WIDTH / (values.length - 1);
  const points = values.map((value, index) => ({
    x: round(index * step),
    y: round(top === 0 ? HEIGHT - INSET : HEIGHT - INSET - (value / top) * (HEIGHT - INSET * 2)),
  }));

  const line = points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const middle = round((previous.x + point.x) / 2);
    return `${path} C${middle} ${previous.y} ${middle} ${point.y} ${point.x} ${point.y}`;
  }, `M${points[0].x} ${points[0].y}`);

  return { line, field: `${line} L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z` };
}
