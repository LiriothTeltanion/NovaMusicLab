/**
 * Builds the 25 crystal room emblems in public/visuals/emblems.
 *
 *   node scripts/emblems/build_emblems.mjs [--only top,cultural] [--samples 900] [--out folder] [--work folder]
 *
 * Needs Blender 5 (set BLENDER to its path when `blender` is not on PATH) and ffmpeg 6 or newer. Three steps:
 *   1. model  - model_emblems.py turns the chapter drawings into solids, with each room's own palette;
 *   2. light  - Cycles renders them in scene-linear light with a transparent background;
 *   3. develop - this file adds the bloom of the neon, tones the light down to what a screen can show and writes
 *      straight-alpha AVIF and WebP. Glow becomes coloured transparency, so the same file sits on black and on paper.
 *
 * Room palettes come from museumVisualIdentity.ts and the land of the globe from worldMapData.ts: no colour or
 * coastline is typed twice. Nothing is downloaded.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MUSEUM_VISUAL_IDENTITY } from '../../src/components/museumVisualIdentity.ts';
import { ROOM_EMBLEM_PIXELS as EMBLEM_SIZE } from '../../src/components/roomArt.ts';
import { WORLD_MAP_DATA } from '../../src/data/worldMapData.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const option = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] : fallback;
};

const OVERSAMPLE = Number(option('oversample', 3));
const FRAME = EMBLEM_SIZE * OVERSAMPLE;
const samples = Number(option('samples', 900));
const only = option('only', '')?.split(',').filter(Boolean);
const out = path.resolve(option('out', path.join(root, 'public/visuals/emblems')));
const work = path.resolve(option('work', path.join(os.tmpdir(), 'nova-emblems')));

/** Three rooms borrow another room's drawing; as objects they get a body of their own. */
const OWN_MODEL = { upload: 'crate', share: 'beacon', audio: 'waveform' };
const rooms = Object.entries(MUSEUM_VISUAL_IDENTITY)
  .filter(([id]) => id !== 'hero' && (!only.length || only.includes(id)))
  .map(([id, identity]) => ({ id, model: OWN_MODEL[id] ?? identity.chapterMotif, palette: identity.palette, target: path.join(work, `${id}.exr`) }));

/** Evenly spread points on the sphere that fall on land. */
function landLights(count) {
  const shapes = WORLD_MAP_DATA.flatMap(country => country.polygons).map(points => ({
    points,
    west: Math.min(...points.map(p => p.lon)), east: Math.max(...points.map(p => p.lon)),
    south: Math.min(...points.map(p => p.lat)), north: Math.max(...points.map(p => p.lat)),
  }));
  const inside = (lat, lon) => shapes.some(({ points, west, east, south, north }) => {
    if (lon < west || lon > east || lat < south || lat > north) return false;
    let hit = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if ((a.lat > lat) !== (b.lat > lat) && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) hit = !hit;
    }
    return hit;
  });
  const lights = [];
  for (let k = 0; k < count; k++) {
    const lat = (Math.asin(1 - (2 * (k + 0.5)) / count) * 180) / Math.PI;
    const lon = ((k * 222.49223595) % 360) - 180;
    if (lat > -58 && inside(lat, lon)) lights.push([lat, lon]);
  }
  return lights;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { maxBuffer: 1 << 28, ...options });
  if (result.error) throw result.error;
  if (result.status) throw new Error(`${command} ended with ${result.status}\n${result.stderr?.toString().slice(-1200)}`);
  return result.stdout;
}

/** Separable Gaussian on an interleaved RGB float image. */
function blur(image, width, height, sigma) {
  const reach = Math.ceil(sigma * 2.6);
  const kernel = Array.from({ length: reach * 2 + 1 }, (_, k) => Math.exp(-((k - reach) ** 2) / (2 * sigma * sigma)));
  const total = kernel.reduce((sum, value) => sum + value, 0);
  const pass = (source, stepIn, lines, stepOut, length) => {
    const result = new Float32Array(source.length);
    for (let line = 0; line < lines; line++) {
      for (let at = 0; at < length; at++) {
        const target = (line * stepOut + at * stepIn) * 3;
        for (let k = -reach; k <= reach; k++) {
          const from = at + k;
          if (from < 0 || from >= length) continue;
          const weight = kernel[k + reach] / total;
          const origin = (line * stepOut + from * stepIn) * 3;
          result[target] += source[origin] * weight;
          result[target + 1] += source[origin + 1] * weight;
          result[target + 2] += source[origin + 2] * weight;
        }
      }
    }
    return result;
  };
  return pass(pass(image, 1, height, width, width), width, width, 1, height);
}

const toScreen = value => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
const smooth = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Scene-linear frame to display-ready straight-alpha pixels at EMBLEM_SIZE. */
function develop(file) {
  const planes = run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'gbrapf32le', '-']);
  const size = FRAME * FRAME;
  const frame = new Float32Array(planes.buffer.slice(planes.byteOffset, planes.byteOffset + size * 16));
  const light = new Float32Array(size * 3);
  const hot = new Float32Array(size * 3);
  for (let i = 0; i < size; i++) {
    const pixel = [frame[2 * size + i], frame[i], frame[size + i]];
    const peak = Math.max(...pixel);
    const share = peak > 0 ? Math.max(0, peak - 0.45) / peak : 0;
    for (let c = 0; c < 3; c++) {
      light[i * 3 + c] = pixel[c];
      hot[i * 3 + c] = Math.min(6, pixel[c]) * share;
    }
  }
  for (const [reach, weight] of [[0.010, 0.26], [0.026, 0.24], [0.060, 0.13]]) {
    const halo = blur(hot, FRAME, FRAME, reach * FRAME);
    for (let i = 0; i < light.length; i++) light[i] += halo[i] * weight;
  }
  const pixels = new Uint8Array(EMBLEM_SIZE * EMBLEM_SIZE * 4);
  for (let y = 0; y < EMBLEM_SIZE; y++) {
    for (let x = 0; x < EMBLEM_SIZE; x++) {
      const sum = [0, 0, 0, 0];
      for (let sy = 0; sy < OVERSAMPLE; sy++) {
        for (let sx = 0; sx < OVERSAMPLE; sx++) {
          const px = x * OVERSAMPLE + sx, py = y * OVERSAMPLE + sy;
          const i = py * FRAME + px;
          // The halo has to end before the picture does.
          const edge = Math.min(px, py, FRAME - 1 - px, FRAME - 1 - py) / FRAME;
          const fade = smooth(0, 0.05, edge);
          const color = [light[i * 3], light[i * 3 + 1], light[i * 3 + 2]];
          const peak = Math.max(...color);
          const grey = color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
          const bleach = 0.35 * smooth(2.2, 8, peak);
          for (let c = 0; c < 3; c++) {
            const value = Math.max(0, color[c] + (Math.max(grey, peak * 0.55) - color[c]) * bleach) * 0.92;
            sum[c] += toScreen((value * (2.43 * value + 0.10)) / (value * (2.36 * value + 0.60) + 0.10)) * fade;
          }
          // Clear glass keeps some body, or it would vanish on a light page.
          sum[3] += Math.min(1, Math.max(0, frame[3 * size + i])) ** 0.45 * fade;
        }
      }
      const count = OVERSAMPLE * OVERSAMPLE;
      const shown = sum.map(value => Math.min(1, value / count));
      const alpha = Math.max(shown[3], shown[0], shown[1], shown[2]);
      const at = (y * EMBLEM_SIZE + x) * 4;
      for (let c = 0; c < 3; c++) pixels[at + c] = alpha > 0.002 ? Math.round(Math.min(1, shown[c] / alpha) * 255) : 0;
      pixels[at + 3] = Math.round(alpha * 255);
    }
  }
  return Buffer.from(pixels.buffer);
}

function encode(pixels, target) {
  const input = ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${EMBLEM_SIZE}x${EMBLEM_SIZE}`, '-i', '-'];
  // The alpha plane is a second still inside the AVIF; 4:4:4 keeps thin neon lines from bleeding.
  const tags = 'setparams=range=pc:colorspace=bt709:color_primaries=bt709:color_trc=iec61966-2-1';
  run('ffmpeg', [...input, '-filter_complex', `[0:v]format=rgba,split[c][a];[c]scale=out_color_matrix=bt709:out_range=pc,format=yuv444p,${tags}[color];[a]alphaextract,format=gray,${tags}[alpha]`,
    '-map', '[color]', '-map', '[alpha]', '-frames:v', '1', '-c:v', 'libaom-av1', '-still-picture', '1', '-cpu-used', '2', '-crf:v:0', '23', '-crf:v:1', '20', `${target}.avif`], { input: pixels });
  run('ffmpeg', [...input, '-frames:v', '1', '-c:v', 'libwebp', '-pix_fmt', 'yuva420p', '-quality', '86', '-compression_level', '6', `${target}.webp`], { input: pixels });
  run('ffmpeg', [...input, '-frames:v', '1', path.join(work, `${path.basename(target)}.png`)], { input: pixels });
}

fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const job = path.join(work, 'job.json');
const log = path.join(work, 'log.txt');
fs.writeFileSync(job, JSON.stringify({ rooms, samples, size: [FRAME, FRAME], log, land: rooms.some(room => room.model === 'globe') ? landLights(5200) : [] }));
if (!process.argv.includes('--develop-only')) {
  const started = Date.now();
  spawnSync(process.env.BLENDER ?? 'blender', ['-b', '--factory-startup', '-P', path.join(here, 'model_emblems.py'), '--', job], { stdio: 'ignore' });
  const report = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : 'Blender left no log';
  console.log(report.trim(), `\nlit in ${Math.round((Date.now() - started) / 1000)} s`);
  if (!report.startsWith('ok') || report.includes('failed')) process.exitCode = 1;
}
for (const room of rooms) {
  if (!fs.existsSync(room.target)) continue;
  encode(develop(room.target), path.join(out, room.id));
  const weight = name => (fs.statSync(path.join(out, name)).size / 1024).toFixed(1);
  console.log(`${room.id}: avif ${weight(`${room.id}.avif`)} KB, webp ${weight(`${room.id}.webp`)} KB`);
}
