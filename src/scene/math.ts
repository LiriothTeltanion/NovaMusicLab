/** The few matrix helpers the scenes need, column-major like WebGL expects. */
export type Mat4 = Float32Array;
export type Vec3 = readonly [number, number, number];

export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  const range = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (near + far) * range, -1, 0, 0, 2 * near * far * range, 0]);
}

const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}

export function lookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const z = normalize(subtract(eye, target));
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row] * b[column * 4 + k];
      out[column * 4 + row] = sum;
    }
  }
  return out;
}

/** Projects a world point to normalised device coordinates; null when it is behind the camera. */
export function project(matrix: Mat4, [x, y, z]: Vec3): { x: number; y: number; depth: number } | null {
  const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
  if (w <= 0.0001) return null;
  return {
    x: (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w,
    y: (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w,
    depth: w,
  };
}

/** Reads a CSS colour such as `#22d3ee` or `rgb(1 2 3)` into linear light. */
export function linearColor(value: string, fallback: readonly [number, number, number] = [1, 1, 1]): [number, number, number] {
  const text = value.trim();
  let channels: number[] | null = null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map(digit => digit + digit).join('') : hex;
    channels = [0, 2, 4].map(index => Number.parseInt(full.slice(index, index + 2), 16) / 255);
  } else if (/^rgba?\(/i.test(text)) {
    const parts = text.match(/[\d.]+/g)?.slice(0, 3).map(Number);
    if (parts?.length === 3) channels = parts.map(part => part / 255);
  }
  if (!channels || channels.some(channel => !Number.isFinite(channel))) return [fallback[0], fallback[1], fallback[2]];
  return channels.map(channel => channel ** 2.2) as [number, number, number];
}
