/**
 * The moving sky: one full-stage fragment shader that paints the night, the
 * nebula of every constellation, the city lights and their reflection on the
 * wet ground. It knows nothing about React or about artists.
 */
import { buildNoise, type Rgb } from './planetariumLight';
import { cityBox, paintCityChannels } from './planetariumCity';
import type { SkylineDistrict, StageFrame } from './planetariumView';

export const MAX_CLOUDS = 8;

export interface SkyCloud {
  /** Centre and reach in stage pixels, already seen by the camera. */
  x: number;
  y: number;
  reachX: number;
  reachY: number;
  tint: Rgb;
  /** 0..1, follows the plays of the constellation. */
  strength: number;
}

export interface SkyMoment {
  /** Seconds. Stays at the same value in a still picture. */
  time: number;
  /** 1 with the house lights on, 0 at night. */
  house: number;
  camera: { x: number; y: number; zoom: number };
  clouds: readonly SkyCloud[];
  comet: { x: number; y: number; light: number };
  year: { x: number; half: number; light: number; tint: Rgb };
  beam: { fromX: number; fromY: number; toX: number; toY: number; light: number };
}

const VERTEX = `#version 300 es
in vec2 aPlace;
void main() { gl_Position = vec4(aPlace, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColour;
uniform vec2 uSize;
uniform float uScale;
uniform float uTime;
uniform float uHouse;
uniform float uHorizon;
uniform vec3 uCamera;
uniform vec4 uText;
uniform sampler2D uNoise;
uniform sampler2D uCity;
uniform vec4 uCityBox;
uniform int uCloudCount;
uniform vec4 uCloud[${MAX_CLOUDS}];
uniform vec4 uCloudTint[${MAX_CLOUDS}];
uniform vec3 uComet;
uniform vec3 uYear;
uniform vec3 uYearTint;
uniform vec4 uBeam;
uniform float uBeamLight;
uniform vec3 uAccentA;
uniform vec3 uAccentB;

const vec3 ICE = vec3(0.72, 0.90, 1.0);

vec3 hash32(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

// Background stars. They are atmosphere: no artist, no data.
float dust(vec2 p, float cell, float seed, float rare) {
  vec2 g = floor(p / cell);
  vec2 f = p - g * cell;
  vec3 h = hash32(g + seed);
  float d = length(f - cell * (0.12 + 0.76 * h.xy));
  float m = pow(h.z, rare);
  float r = 0.42 + m * 0.85;
  float twinkle = 0.84 + 0.16 * sin(uTime * (0.5 + h.x * 1.5) + h.y * 40.0);
  return smoothstep(r + 0.6, r * 0.2, d) * (0.05 + 0.95 * m) * twinkle;
}

vec3 sky(vec2 s) {
  float up = clamp((uHorizon - s.y) / uHorizon, 0.0, 1.0);
  vec3 colour = mix(vec3(0.020, 0.034, 0.098), vec3(0.0035, 0.0055, 0.0185), pow(up, 0.6));

  // Three depths of haze; the closer one travels further with the camera.
  vec2 c = s - uSize * 0.5;
  vec2 far = c / pow(uCamera.z, 0.22) + uCamera.xy * 0.10;
  vec2 near = c / pow(uCamera.z, 0.62) + uCamera.xy * 0.42;
  vec4 a = texture(uNoise, far * 0.00105 + vec2(uTime * 0.0009, 0.0));
  vec2 warp = (a.rg - 0.5) * 0.30;
  vec4 b = texture(uNoise, near * 0.00185 + warp + vec2(-uTime * 0.0013, uTime * 0.0006));
  vec4 d = texture(uNoise, near * 0.0058 + warp * 1.8 + (b.gb - 0.5) * 0.16);
  float body = smoothstep(0.34, 0.82, a.b * 0.50 + b.r * 0.58);
  float density = body * (0.45 + 1.05 * d.g);
  float thread = pow(clamp(1.0 - abs(b.g * 2.0 - 1.0) * 1.7, 0.0, 1.0), 2.6) * smoothstep(0.25, 0.8, d.r);
  float lane = smoothstep(0.46, 0.74, b.b * 0.66 + d.b * 0.38);

  // A river of faint light across the dome.
  float across = dot(far, normalize(vec2(0.42, 1.0))) + (a.a - 0.5) * 120.0;
  float river = exp(-pow(across / (uSize.y * 0.27), 2.0));
  colour += river * (0.018 + 0.125 * density) * mix(vec3(0.26, 0.44, 1.0), vec3(0.66, 0.34, 0.95), smoothstep(0.35, 0.65, a.g));

  // The nebula of each constellation, in the colour of its family.
  vec3 tint = vec3(0.0);
  float mass = 0.0;
  for (int i = 0; i < ${MAX_CLOUDS}; i++) {
    if (i >= uCloudCount) break;
    vec2 q = (s - uCloud[i].xy) / uCloud[i].zw + (b.ra - 0.5) * 0.7;
    float g = exp(-dot(q, q) * 1.5) * uCloudTint[i].a;
    tint += uCloudTint[i].rgb * g;
    mass += g;
  }
  colour += tint * (0.030 + 0.62 * density * density + 0.34 * thread * body);
  colour += vec3(1.0) * tint * pow(density, 5.0) * 0.20;
  colour *= 1.0 - 0.62 * lane * smoothstep(0.02, 0.5, mass + river * 0.5);

  // Dust stars at three distances, thinner in the haze over the city.
  float clear = smoothstep(0.02, 0.34, up) * (1.0 - uHouse);
  float grains = dust(far * 1.0, 9.0, 3.0, 9.0) * 0.50
    + dust(far * 1.25 + 31.0, 21.0, 11.0, 7.0) * 0.85
    + dust(near * 0.9 + 77.0, 54.0, 23.0, 5.0) * 1.1;
  colour += mix(ICE, vec3(1.0, 0.86, 0.96), a.a) * grains * clear * (0.50 + 0.8 * river) * (1.0 - 0.6 * lane);

  // The comet lights the haze it crosses.
  float away = length(s - uComet.xy);
  colour += mix(ICE, uAccentA, 0.45) * uComet.z * (exp(-away / 34.0) * 0.16 + exp(-away / 120.0) * 0.20 * (0.15 + 1.5 * density));

  // Light of the city on the lower sky, stronger over the chosen year.
  float high = max(0.0, uHorizon - s.y);
  float along = texture(uNoise, vec2(s.x * 0.00075 + 0.11, 0.37)).r;
  vec3 glow = mix(uAccentA, uAccentB, smoothstep(0.34, 0.66, along));
  colour += glow * (exp(-high / 20.0) * 0.20 + exp(-high / 84.0) * 0.105) * (0.55 + 0.7 * along);
  float side = (s.x - uYear.x) / uYear.y;
  colour += uYearTint * uYear.z * exp(-side * side * 0.8) * (exp(-high / 30.0) * 0.34 + exp(-high / 110.0) * 0.10);

  // The projector: a thin cone from the roof of the year to the star that led it.
  vec2 axis = uBeam.zw - uBeam.xy;
  float reach = max(1.0, length(axis));
  vec2 dir = axis / reach;
  vec2 from = s - uBeam.xy;
  float t = dot(from, dir) / reach;
  float off = abs(dot(from, vec2(-dir.y, dir.x)));
  float wide = mix(1.2, 15.0, clamp(t, 0.0, 1.0));
  float cone = smoothstep(wide, wide * 0.12, off) * step(0.0, t) * smoothstep(1.03, 0.9, t);
  colour += mix(uYearTint, ICE, 0.45) * cone * uBeamLight * (0.055 + 0.16 * density) * (1.0 - 0.45 * t);

  // House lights, before the show starts.
  vec3 dusk = mix(vec3(0.34, 0.17, 0.46), vec3(0.06, 0.08, 0.25), pow(up, 0.55)) * (0.75 + 0.5 * a.r);
  return mix(colour, dusk, uHouse * 0.88);
}

vec3 city(vec3 colour, vec2 s) {
  vec2 q = (s - uCityBox.xy) / uCityBox.zw;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return colour;
  vec4 t = texture(uCity, q);
  vec3 wall = mix(vec3(0.0045, 0.0065, 0.017), vec3(0.028, 0.045, 0.125), t.g);
  colour = mix(colour, wall + colour * 0.16 * t.g, t.a);
  float side = abs((s.x - uYear.x) / uYear.y);
  float lit = 0.22 + 1.25 * uYear.z * exp(-pow(side, 4.0) * 0.85);
  vec3 lamp = t.b < 0.62 ? ICE : t.b < 0.84 ? uAccentA : uAccentB;
  return colour + lamp * t.r * t.a * lit * (1.0 - 0.55 * t.g);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
  float wet = p.y - uHorizon;
  vec2 s = p;
  float ripple = 0.0;
  if (wet > 0.0) {
    vec4 r1 = texture(uNoise, vec2(p.x * 0.0036, wet * 0.026 - uTime * 0.008));
    vec4 r2 = texture(uNoise, vec2(p.x * 0.0105 + 0.3, wet * 0.082 + uTime * 0.013));
    ripple = (r1.r - 0.5) * 1.5 + (r2.g - 0.5);
    float sway = 1.2 + wet * 0.20;
    s = vec2(p.x + ripple * sway * 3.0, uHorizon - wet * 1.06 - (r2.r - 0.5) * sway * 2.4);
  }
  vec3 colour = city(sky(s), s);
  if (wet > 0.0) {
    float depth = clamp(wet / (uSize.y - uHorizon), 0.0, 1.0);
    colour = colour * mix(0.66, 0.24, depth) + vec3(0.003, 0.005, 0.014);
    float streak = exp(-abs(p.x - uComet.x + ripple * 9.0) / (7.0 + wet * 0.30));
    colour += mix(ICE, uAccentA, 0.4) * uComet.z * streak * 0.085 * exp(-wet / 62.0);
    colour += mix(uAccentA, uAccentB, 0.5) * 0.10 * exp(-wet / 1.6);
  }

  // Quiet ground under the words.
  vec2 inside = max(uText.xy - p, p - uText.zw);
  float gap = length(max(inside, vec2(0.0)));
  colour *= mix(0.34, 1.0, smoothstep(0.0, 120.0, gap));
  vec2 corner = (p / uSize - 0.5) * vec2(1.0, 0.8);
  colour *= 1.0 - dot(corner, corner) * 0.62;

  colour = 1.0 - exp(-colour * 1.42);
  colour += (hash32(gl_FragCoord.xy).x - 0.5) * (1.6 / 255.0);
  outColour = vec4(colour, 1.0);
}`;

const SOFTWARE = /swiftshader|llvmpipe|basic render|software/i;

/** True when this browser has a real graphics card for the moving sky. */
export function canPaintMovingSky(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !SOFTWARE.test(name);
  } catch {
    return false;
  }
}

export interface MovingSky {
  resize: (frame: StageFrame, districts: readonly SkylineDistrict[], scale: number) => void;
  paint: (moment: SkyMoment) => void;
  dispose: () => void;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
  }
  return shader;
}

/** Null when the browser refuses; the caller then paints the still picture. */
export function createMovingSky(canvas: HTMLCanvasElement, accents: readonly [Rgb, Rgb]): MovingSky | null {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false,
    });
    if (!gl) return null;
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const place = gl.getAttribLocation(program, 'aPlace');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);

    const context = gl;
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, context.getUniformLocation(program, name));
      return places.get(name) ?? null;
    };

    const noise = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildNoise(256));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

    const city = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, city);
    for (const [key, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

    gl.uniform1i(at('uNoise'), 0);
    gl.uniform1i(at('uCity'), 1);
    gl.uniform3f(at('uAccentA'), ...accents[0]);
    gl.uniform3f(at('uAccentB'), ...accents[1]);

    return {
      resize(frame, districts, scale) {
        canvas.width = Math.max(1, Math.round(frame.width * scale));
        canvas.height = Math.max(1, Math.round(frame.height * scale));
        context.viewport(0, 0, canvas.width, canvas.height);
        context.uniform2f(at('uSize'), frame.width, frame.height);
        context.uniform1f(at('uScale'), scale);
        context.uniform1f(at('uHorizon'), frame.horizon);
        const { text } = frame;
        context.uniform4f(at('uText'), text.left, text.top, text.left + text.width, text.top + text.height);
        const box = cityBox(frame);
        context.uniform4f(at('uCityBox'), box.left, box.top, box.width, box.height);
        const painted = paintCityChannels(districts, frame, Math.max(1, scale));
        if (painted) {
          context.activeTexture(context.TEXTURE1);
          context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, painted);
        }
      },
      paint(moment) {
        const clouds = moment.clouds.slice(0, MAX_CLOUDS);
        const places4 = new Float32Array(MAX_CLOUDS * 4);
        const tints4 = new Float32Array(MAX_CLOUDS * 4);
        clouds.forEach((cloud, index) => {
          places4.set([cloud.x, cloud.y, Math.max(1, cloud.reachX), Math.max(1, cloud.reachY)], index * 4);
          tints4.set([...cloud.tint, cloud.strength], index * 4);
        });
        context.uniform1i(at('uCloudCount'), clouds.length);
        context.uniform4fv(at('uCloud[0]'), places4);
        context.uniform4fv(at('uCloudTint[0]'), tints4);
        context.uniform1f(at('uTime'), moment.time);
        context.uniform1f(at('uHouse'), moment.house);
        context.uniform3f(at('uCamera'), moment.camera.x, moment.camera.y, moment.camera.zoom);
        context.uniform3f(at('uComet'), moment.comet.x, moment.comet.y, moment.comet.light);
        context.uniform3f(at('uYear'), moment.year.x, Math.max(1, moment.year.half), moment.year.light);
        context.uniform3f(at('uYearTint'), ...moment.year.tint);
        context.uniform4f(at('uBeam'), moment.beam.fromX, moment.beam.fromY, moment.beam.toX, moment.beam.toY);
        context.uniform1f(at('uBeamLight'), moment.beam.light);
        context.drawArrays(context.TRIANGLES, 0, 3);
      },
      dispose() {
        context.deleteTexture(noise);
        context.deleteTexture(city);
        context.deleteBuffer(buffer);
        context.deleteProgram(program);
      },
    };
  } catch (error) {
    if (import.meta.env.DEV) console.warn('The moving sky could not start; the still one takes its place.', error);
    return null;
  }
}
