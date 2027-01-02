/**
 * The song as a valley at night, drawn with WebGL2 and nothing else.
 *
 * Every ridge is one moment of the track: the left slope is the left channel,
 * the right slope the right channel, bass at the outer edges and treble by the
 * water. What lies ahead is what will sound. The light stands on the horizon
 * and grows with the music; the lines across the water are the beats the
 * engine found, and there are none when it found none.
 */
import type { TrackPicture } from '../../engines/audio';

export type Rgb = [number, number, number];

export interface LandscapeColors {
  ground: Rgb;
  left: Rgb;
  right: Rgb;
  light: Rgb;
}

export interface BeatLine {
  firstSeconds: number;
  periodSeconds: number;
}

export interface LandscapeMoment {
  /** Position in the track. */
  seconds: number;
  /** Time of the picture itself, for water and haze. */
  clock: number;
  /** 0 flat … 1 full height: the land rises when a reading arrives. */
  rise: number;
  /** -1 … 1: where the visitor leans. */
  lean: number;
}

export interface LandscapeRenderer {
  setTrack(picture: TrackPicture | null, beats: BeatLine | null): void;
  setColors(colors: LandscapeColors): void;
  resize(width: number, height: number, ratio: number): void;
  draw(moment: LandscapeMoment): void;
  dispose(): void;
}

const ROWS_AHEAD = 250;
const COLUMNS = 50;
/** Distance between two rows, in world units. */
const SPACING = 0.085;

const LAND_VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location = 0) in vec3 aGrid;
uniform sampler2D uLevels;
uniform vec2 uSize;
uniform mat4 uView;
uniform float uRow, uMirror, uRise, uClock;
out float vRow; out float vBand; out float vLevel; out float vSide; out float vDepth; out float vAhead;
float level(float band, float row) {
  if (row < 0.0 || row >= uSize.y) return 0.0;
  float bands = uSize.x * 0.5;
  float column = (aGrid.x < 0.0 ? 0.0 : bands) + clamp(bands - 1.0 - band, 0.0, bands - 1.0);
  return texelFetch(uLevels, ivec2(int(column), int(row)), 0).r;
}
void main() {
  float row = floor(uRow) + aGrid.z;
  float band = clamp(aGrid.y - 1.0, 0.0, 47.0);
  float raw = 0.4 * level(band, row) + 0.18 * (level(band - 1.0, row) + level(band + 1.0, row)) + 0.12 * (level(band, row - 1.0) + level(band, row + 1.0));
  float across = band / 47.0;
  float ahead = aGrid.z / ${ROWS_AHEAD.toFixed(1)};
  float shore = aGrid.y < 0.5 ? 0.0 : 1.0;
  float height = pow(raw, 2.1) * mix(0.62, 2.1, smoothstep(0.0, 1.0, across)) * shore * uRise;
  height *= smoothstep(1.0, 0.86, ahead);
  float x = aGrid.x * (aGrid.y < 0.5 ? 0.5 : aGrid.y > 48.5 ? 9.0 : 0.56 + 4.3 * pow(across, 1.25));
  float z = -(row - uRow) * ${SPACING.toFixed(4)};
  float y = height;
  if (uMirror > 0.5) {
    y = -y * 0.92;
    x += (0.014 + 0.02 * ahead) * sin(z * 17.0 + uClock * 1.7) + 0.012 * sin(z * 41.0 - uClock * 2.3);
  }
  vRow = row; vBand = aGrid.y; vLevel = raw; vSide = aGrid.x; vAhead = ahead;
  gl_Position = uView * vec4(x, y, z, 1.0);
  vDepth = gl_Position.w;
}`;

const LAND_FRAGMENT = `#version 300 es
precision highp float;
in float vRow; in float vBand; in float vLevel; in float vSide; in float vDepth; in float vAhead;
uniform vec3 uGround, uLeft, uRight, uLight;
uniform float uMirror, uRise;
out vec4 color;
float line(float value, float width) {
  float slope = max(fwidth(value), 1e-5);
  float gap = abs(fract(value + 0.5) - 0.5) / slope;
  float crowd = clamp(slope * 1.6, 0.0, 1.0);
  return mix(1.0 - smoothstep(width * 0.5, width * 0.5 + 1.1, gap), 0.34, crowd);
}
void main() {
  vec3 side = vSide < 0.0 ? uLeft : uRight;
  float peak = smoothstep(0.28, 0.95, vLevel);
  float ridge = line(vRow * 0.5, 1.15 + 1.1 * peak);
  float along = line(vBand / 6.0, 0.6) * 0.22;
  vec3 tint = mix(side, mix(side, vec3(1.0), 0.72), pow(peak, 2.2));
  float glow = (0.09 + 1.5 * pow(vLevel, 1.9)) * uRise + 0.05;
  vec3 body = uGround * 0.55 + side * 0.035 * vLevel + uLight * 0.05 * smoothstep(0.35, 1.0, vAhead) * vLevel;
  vec3 lit = body + tint * (ridge + along) * glow;
  float haze = 1.0 - exp(-pow(vDepth * 0.072, 2.0));
  vec3 mist = mix(uGround, uLight, 0.34) * 0.62;
  lit = mix(lit, mist, haze * 0.86);
  color = vec4(lit * (uMirror > 0.5 ? 0.62 : 1.0), 1.0);
}`;

const SCREEN_VERTEX = `#version 300 es
precision highp float;
out vec2 vPlace;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vPlace = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Sky and water in one pass: each pixel's ray either rises to the sky or meets the floor. */
const WORLD_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vPlace;
uniform mat4 uInverse;
uniform vec3 uEye, uGround, uLeft, uRight, uLight;
uniform float uClock, uSun, uWater, uRow, uFirstBeat, uBeatRows, uRise;
out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 far = uInverse * vec4(vPlace * 2.0 - 1.0, 1.0, 1.0);
  vec3 ray = normalize(far.xyz / far.w - uEye);
  float up = ray.y;
  float across = ray.x / max(-ray.z, 0.001);
  if (uWater < 0.5) {
    float band = exp(-abs(up) * 9.0);
    float wide = exp(-across * across * 0.55);
    vec3 sky = mix(uGround * 0.42, uGround * 0.95, exp(-max(up, 0.0) * 3.2));
    sky += uLight * band * (0.16 + 0.30 * wide) * (0.65 + 0.5 * uSun);
    float disc = length(vec2(across * 0.95, up - 0.055));
    float edge = smoothstep(0.108, 0.1, disc);
    vec3 core = mix(uLight, vec3(1.0), 0.66);
    sky += core * edge * (0.45 + 0.75 * uSun);
    sky += uLight * exp(-disc * 7.5) * (0.24 + 0.55 * uSun);
    vec2 cell = vec2(across, up) * 62.0;
    float star = step(0.9965, hash(floor(cell))) * smoothstep(0.5, 0.1, length(fract(cell) - 0.5));
    sky += vec3(0.75, 0.85, 1.0) * star * smoothstep(0.1, 0.4, up) * 0.55;
    color = vec4(sky, 1.0);
    return;
  }
  if (up > -0.0005) discard;
  float reach = uEye.y / -up;
  vec3 spot = uEye + ray * reach;
  float away = -spot.z;
  float ripple = sin(away * 23.0 + uClock * 1.5) * 0.5 + sin(away * 61.0 - uClock * 2.2 + spot.x * 5.0) * 0.3;
  float path = exp(-pow((spot.x + 0.03 * ripple * away * 0.3) / (0.16 + 0.055 * away), 2.0));
  vec3 water = uGround * 0.36;
  water += uLight * path * (0.20 + 0.5 * uSun) * (0.55 + 0.45 * ripple) * smoothstep(0.0, 5.0, away);
  if (uBeatRows > 0.0) {
    float beat = (uRow + away / ${SPACING.toFixed(4)} - uFirstBeat) / uBeatRows;
    float nearest = abs(fract(beat + 0.5) - 0.5) * uBeatRows * ${SPACING.toFixed(4)};
    float width = 0.006 + 0.0035 * away;
    float shore = smoothstep(0.66, 0.44, abs(spot.x));
    float inside = step(0.0, beat);
    water += mix(uLeft, uRight, smoothstep(-0.5, 0.5, spot.x)) * exp(-pow(nearest / width, 2.0)) * shore * inside * 0.95 * uRise * exp(-away * 0.11);
  }
  float haze = 1.0 - exp(-pow(reach * 0.075, 2.0));
  water = mix(water, mix(uGround, uLight, 0.34) * 0.62, haze * 0.8);
  float mirror = 0.34 + 0.3 * exp(-away * 0.25);
  color = vec4(water, mirror);
}`;

const BLUR_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vPlace;
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uCut;
out vec4 color;
vec3 bright(vec2 place) {
  vec3 value = texture(uImage, place).rgb;
  float top = max(value.r, max(value.g, value.b));
  return value * smoothstep(uCut, uCut + 0.35, top + 1e-4);
}
void main() {
  vec3 sum = bright(vPlace) * 0.227;
  sum += (bright(vPlace + uStep * 1.385) + bright(vPlace - uStep * 1.385)) * 0.316;
  sum += (bright(vPlace + uStep * 3.231) + bright(vPlace - uStep * 3.231)) * 0.07;
  color = vec4(sum, 1.0);
}`;

const FINISH_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vPlace;
uniform sampler2D uScene, uNear, uWide;
uniform vec2 uPixels;
out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 value = texture(uScene, vPlace).rgb + 0.85 * texture(uNear, vPlace).rgb + 1.0 * texture(uWide, vPlace).rgb;
  value = 1.0 - exp(-value * 1.25);
  vec2 off = vPlace - vec2(0.5, 0.46);
  value *= 1.0 - 0.55 * dot(off, off) * 1.6;
  value += (hash(vPlace * uPixels) - 0.5) / 190.0;
  color = vec4(value, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('shader not created');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = (gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader)).join(' ');
    throw new Error(`landscape shader: ${gl.getProgramInfoLog(program)} ${log}`);
  }
  return program;
}

interface Target {
  frame: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

/** Column-major perspective times a camera that looks along -z, slightly tilted and panned. */
function cameraMatrix(aspect: number, eye: Rgb, pitch: number, yaw: number): Float32Array {
  // A wide frame needs less vertical view to keep both slopes in sight.
  const focal = 1 / Math.tan((aspect > 1.2 ? 0.66 : 0.86) / 2);
  const near = 0.05;
  const far = 60;
  const [cp, sp, cy, sy] = [Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)];
  const right = [cy, 0, -sy];
  const up = [sy * sp, cp, cy * sp];
  const back = [sy * cp, -sp, cy * cp];
  const dot = (axis: number[]) => -(axis[0] * eye[0] + axis[1] * eye[1] + axis[2] * eye[2]);
  const fx = focal / aspect;
  const a = (far + near) / (near - far);
  const b = (2 * far * near) / (near - far);
  return new Float32Array([
    fx * right[0], focal * up[0], a * back[0], -back[0],
    fx * right[1], focal * up[1], a * back[1], -back[1],
    fx * right[2], focal * up[2], a * back[2], -back[2],
    fx * dot(right), focal * dot(up), a * dot(back) + b, -dot(back),
  ]);
}

function invert(m: Float32Array): Float32Array {
  const out = new Float32Array(16);
  const rows = Array.from({ length: 4 }, (_r, row) => Array.from({ length: 8 }, (_c, column) => (column < 4 ? m[column * 4 + row] : column - 4 === row ? 1 : 0)));
  for (let pivot = 0; pivot < 4; pivot += 1) {
    let best = pivot;
    for (let row = pivot + 1; row < 4; row += 1) if (Math.abs(rows[row][pivot]) > Math.abs(rows[best][pivot])) best = row;
    [rows[pivot], rows[best]] = [rows[best], rows[pivot]];
    const scale = rows[pivot][pivot] || 1e-9;
    for (let column = 0; column < 8; column += 1) rows[pivot][column] /= scale;
    for (let row = 0; row < 4; row += 1) {
      if (row === pivot) continue;
      const factor = rows[row][pivot];
      for (let column = 0; column < 8; column += 1) rows[row][column] -= factor * rows[pivot][column];
    }
  }
  for (let row = 0; row < 4; row += 1) for (let column = 0; column < 4; column += 1) out[column * 4 + row] = rows[row][column + 4];
  return out;
}

/** Returns `null` without WebGL2; the caller then draws the flat version. */
export function createLandscape(canvas: HTMLCanvasElement): LandscapeRenderer | null {
  const context = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!context) return null;
  const gl = context;
  const floats = gl.getExtension('EXT_color_buffer_float') !== null;
  const land = compile(gl, LAND_VERTEX, LAND_FRAGMENT);
  const world = compile(gl, SCREEN_VERTEX, WORLD_FRAGMENT);
  const blur = compile(gl, SCREEN_VERTEX, BLUR_FRAGMENT);
  const finish = compile(gl, SCREEN_VERTEX, FINISH_FRAGMENT);
  const places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const at = (program: WebGLProgram, name: string) => {
    let known = places.get(program);
    if (!known) places.set(program, (known = new Map()));
    if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
    return known.get(name) ?? null;
  };

  const grid = new Float32Array(2 * COLUMNS * ROWS_AHEAD * 3);
  const faces = new Uint16Array(2 * (COLUMNS - 1) * (ROWS_AHEAD - 1) * 6);
  let cursor = 0;
  let face = 0;
  for (let side = 0; side < 2; side += 1) {
    for (let row = 0; row < ROWS_AHEAD; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        grid.set([side === 0 ? -1 : 1, column, row], cursor);
        cursor += 3;
        if (row + 1 === ROWS_AHEAD || column + 1 === COLUMNS) continue;
        const corner = (side * ROWS_AHEAD + row) * COLUMNS + column;
        faces.set([corner, corner + 1, corner + COLUMNS, corner + 1, corner + COLUMNS + 1, corner + COLUMNS], face);
        face += 6;
      }
    }
  }
  const mesh = gl.createVertexArray();
  const empty = gl.createVertexArray();
  const points = gl.createBuffer();
  const order = gl.createBuffer();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const levels = gl.createTexture();
  let track: TrackPicture | null = null;
  let beats: BeatLine | null = null;
  let energy = new Float32Array(1);
  let colors: LandscapeColors = { ground: [0.02, 0.04, 0.08], left: [0, 0.95, 1], right: [0.97, 0.15, 0.52], light: [0.66, 0.33, 0.97] };
  let width = 0;
  let height = 0;
  let samples: { frame: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  let scene: Target | null = null;
  let glow: Target[] = [];

  const target = (w: number, h: number): Target => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, floats ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { frame, texture, width: w, height: h };
  };
  const release = () => {
    for (const entry of [scene, ...glow]) {
      if (!entry) continue;
      gl.deleteFramebuffer(entry.frame);
      gl.deleteTexture(entry.texture);
    }
    if (samples) {
      gl.deleteFramebuffer(samples.frame);
      gl.deleteRenderbuffer(samples.color);
      gl.deleteRenderbuffer(samples.depth);
    }
    scene = null;
    glow = [];
    samples = null;
  };

  const setTrack = (picture: TrackPicture | null, line: BeatLine | null) => {
    track = picture;
    beats = line;
    const columns = picture ? 2 * picture.bands : 96;
    const rows = picture ? picture.rows : 1;
    const data = picture ? picture.levels : new Uint8Array(96);
    gl.bindTexture(gl.TEXTURE_2D, levels);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, columns, rows, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // How much sounds at each row, for the light on the horizon.
    energy = new Float32Array(rows);
    let most = 1;
    for (let row = 0; row < rows; row += 1) {
      let sum = 0;
      for (let column = 0; column < columns; column += 1) sum += data[row * columns + column];
      energy[row] = sum;
      most = Math.max(most, sum);
    }
    for (let row = 0; row < rows; row += 1) energy[row] /= most;
  };
  setTrack(null, null);

  return {
    setTrack,
    setColors(next) {
      colors = next;
    },
    resize(cssWidth, cssHeight, ratio) {
      const w = Math.max(2, Math.round(cssWidth * ratio));
      const h = Math.max(2, Math.round(cssHeight * ratio));
      if (w === width && h === height && scene) return;
      width = w;
      height = h;
      canvas.width = w;
      canvas.height = h;
      release();
      scene = target(w, h);
      const quarter = [Math.max(1, w >> 2), Math.max(1, h >> 2)];
      const wide = [Math.max(1, w >> 4), Math.max(1, h >> 4)];
      glow = [target(quarter[0], quarter[1]), target(quarter[0], quarter[1]), target(wide[0], wide[1]), target(wide[0], wide[1])];
      const color = gl.createRenderbuffer();
      const depth = gl.createRenderbuffer();
      const frame = gl.createFramebuffer();
      const count = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.bindRenderbuffer(gl.RENDERBUFFER, color);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, floats ? gl.RGBA16F : gl.RGBA8, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      samples = { frame, color, depth };
    },
    draw({ seconds, clock, rise, lean }) {
      if (!scene || !samples) return;
      const rowSeconds = track?.rowSeconds ?? 0.0464;
      const row = seconds / rowSeconds;
      const sun = track ? (energy[Math.max(0, Math.min(energy.length - 1, Math.round(row)))] ?? 0) * rise : 0;
      const aspect = width / height;
      const eye: Rgb = [0.3 * lean, 0.56 + 0.012 * Math.sin(clock * 0.5), 0.55];
      const view = cameraMatrix(aspect, eye, aspect > 1.2 ? 0.03 : 0.0, 0.045 * lean);
      const inverse = invert(view);

      gl.bindFramebuffer(gl.FRAMEBUFFER, samples.frame);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const paintWorld = (water: number) => {
        gl.useProgram(world);
        gl.bindVertexArray(empty);
        gl.uniformMatrix4fv(at(world, 'uInverse'), false, inverse);
        gl.uniform3fv(at(world, 'uEye'), eye);
        gl.uniform3fv(at(world, 'uGround'), colors.ground);
        gl.uniform3fv(at(world, 'uLeft'), colors.left);
        gl.uniform3fv(at(world, 'uRight'), colors.right);
        gl.uniform3fv(at(world, 'uLight'), colors.light);
        gl.uniform1f(at(world, 'uClock'), clock);
        gl.uniform1f(at(world, 'uSun'), sun);
        gl.uniform1f(at(world, 'uWater'), water);
        gl.uniform1f(at(world, 'uRow'), row);
        gl.uniform1f(at(world, 'uRise'), rise);
        gl.uniform1f(at(world, 'uFirstBeat'), beats ? beats.firstSeconds / rowSeconds : 0);
        gl.uniform1f(at(world, 'uBeatRows'), beats ? beats.periodSeconds / rowSeconds : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const paintLand = (mirror: number) => {
        gl.useProgram(land);
        gl.bindVertexArray(mesh);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, levels);
        gl.uniform1i(at(land, 'uLevels'), 0);
        gl.uniform2f(at(land, 'uSize'), track ? 2 * track.bands : 96, track ? track.rows : 1);
        gl.uniformMatrix4fv(at(land, 'uView'), false, view);
        gl.uniform1f(at(land, 'uRow'), row);
        gl.uniform1f(at(land, 'uMirror'), mirror);
        gl.uniform1f(at(land, 'uRise'), track ? rise : 0);
        gl.uniform1f(at(land, 'uClock'), clock);
        gl.uniform3fv(at(land, 'uGround'), colors.ground);
        gl.uniform3fv(at(land, 'uLeft'), colors.left);
        gl.uniform3fv(at(land, 'uRight'), colors.right);
        gl.uniform3fv(at(land, 'uLight'), colors.light);
        gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      };

      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      paintWorld(0);
      if (track) {
        gl.enable(gl.DEPTH_TEST);
        paintLand(1);
        gl.disable(gl.DEPTH_TEST);
      }
      // The water covers the reflection and lets part of it through.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
      paintWorld(1);
      gl.disable(gl.BLEND);
      if (track) {
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        paintLand(0);
        gl.disable(gl.DEPTH_TEST);
      }

      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, samples.frame);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.frame);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

      gl.bindVertexArray(empty);
      gl.useProgram(blur);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(at(blur, 'uImage'), 0);
      const pass = (from: Target, to: Target, x: number, y: number, cut: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
        gl.viewport(0, 0, to.width, to.height);
        gl.bindTexture(gl.TEXTURE_2D, from.texture);
        gl.uniform2f(at(blur, 'uStep'), x / to.width, y / to.height);
        gl.uniform1f(at(blur, 'uCut'), cut);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      pass(scene, glow[0], 1, 0, 0.34);
      pass(glow[0], glow[1], 0, 1, -1);
      pass(glow[1], glow[2], 1, 0, -1);
      pass(glow[2], glow[3], 0, 1, -1);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(finish);
      [scene, glow[1], glow[3]].forEach((entry, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, entry.texture);
      });
      gl.uniform1i(at(finish, 'uScene'), 0);
      gl.uniform1i(at(finish, 'uNear'), 1);
      gl.uniform1i(at(finish, 'uWide'), 2);
      gl.uniform2f(at(finish, 'uPixels'), width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
    },
    dispose() {
      release();
      gl.deleteTexture(levels);
      gl.deleteBuffer(points);
      gl.deleteBuffer(order);
      gl.deleteVertexArray(mesh);
      gl.deleteVertexArray(empty);
      for (const program of [land, world, blur, finish]) gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
