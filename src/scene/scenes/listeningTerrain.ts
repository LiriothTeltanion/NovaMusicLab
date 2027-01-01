/**
 * The landing landscape: one mountain range per year, its skyline drawn by the
 * plays of each month, receding over a wet plain towards a low sun. Heights
 * follow the plays on a gently compressed scale, and every range is enlarged
 * with distance so the years stay comparable on screen, as in a ridgeline plot.
 * Rock texture, haze and light are decoration.
 */
import type { HeroRange } from '../../components/hero/heroHorizonSeries';
import { compileProgram, uniformsOf, type SceneDefinition, type SceneFrame, type SceneProgram } from '../glStage';
import { FULLSCREEN_VERTEX, NOISE, PRECISION } from '../glsl/common';
import { lookAt, multiply, perspective, project, type Mat4 } from '../math';

export interface TerrainFocus { range: number; slot: number }

export interface TerrainLayout {
  /** Centre of the sun on screen, -1..1 on both axes with y upwards: the page puts it behind the portrait. */
  sunX: number;
  sunY: number;
  /** Radius of the sun as a fraction of half the canvas height. */
  sunRadius: number;
  /** Screen height of the horizon, -1 (bottom) .. 1 (top). */
  horizonY: number;
}

export interface TerrainMarker { range: number; slot: number; x: number; y: number }

export interface ListeningTerrainScene extends SceneDefinition {
  setFocus(focus: TerrainFocus | null): void;
  setLayout(layout: TerrainLayout): void;
  /** Crest positions of the last frame, in 0..1 page coordinates, for hit-testing and labels. */
  markers(): readonly TerrainMarker[];
}

const CAMERA_Z = 1.6;
const EYE_HEIGHT = 2.9;
const NEAREST = 14;
const FIRST_RANGE_Z = CAMERA_Z - NEAREST;
const RANGE_GAP = 2.7;
const PEAK_HEIGHT = 2.05;
/** Half the width of a range per unit of distance: a whole year fills the frame at any depth. */
const SPREAD = 0.66;
const DISTANCE_GAIN = 0.85;
const COLUMNS = 384;
const ROWS_PER_RANGE = 14;
const FOV = 0.72;

const distanceAt = (z: number) => CAMERA_Z - z;
const gainAt = (range: number) => ((NEAREST + range * RANGE_GAP) / NEAREST) ** DISTANCE_GAIN;

const COMMON_UNIFORMS = /* glsl */ `
uniform mat4 uMatrix;uniform vec3 uEye,uSunDir,uCyan,uPink,uViolet,uBlue,uGround;
uniform float uTime,uReveal,uLight,uMirror,uDepthSpan,uSpread;uniform vec4 uFocus;
`;

const ATMOSPHERE = /* glsl */ `
vec3 hazeColor(float d){vec3 night=mix(uViolet*.16+uBlue*.05,uPink*.62+uViolet*.2,smoothstep(.25,1.,d));return mix(night,mix(uGround,mix(uPink,vec3(1.),.72),.5+.4*d),uLight);}
`;

const TERRAIN_VERTEX = /* glsl */ `${PRECISION}
#define GAP_RATIO ${(RANGE_GAP / NEAREST).toFixed(5)}
#define GAIN ${DISTANCE_GAIN.toFixed(3)}
layout(location=0) in vec4 aPosition;layout(location=1) in vec4 aNormal;layout(location=2) in vec3 aGrid;
${COMMON_UNIFORMS}
out vec3 vWorld,vNormal,vGrid;out float vAcross,vTall;
void main(){
 vec3 p=aPosition.xyz;
 float order=aGrid.z/max(uDepthSpan,1.);
 float rise=smoothstep(0.,1.,clamp(uReveal*2.1-order*.75-abs(p.x)*.012,0.,1.));
 p.y*=rise;p.x*=uSpread;
 vTall=p.y/pow(1.+aGrid.z*GAP_RATIO,GAIN);
 vWorld=p;vNormal=aNormal.xyz;vGrid=aGrid;vAcross=aPosition.w;
 p.y*=uMirror;
 gl_Position=uMatrix*vec4(p,1.);}
`;

const TERRAIN_FRAGMENT = /* glsl */ `${PRECISION}${NOISE}
in vec3 vWorld,vNormal,vGrid;in float vAcross,vTall;out vec4 outColor;
${COMMON_UNIFORMS}${ATMOSPHERE}
void main(){
 /* Silent months are the plain itself: the year's line simply goes quiet there. */
 if(vTall<.012)discard;
 vec3 view=normalize(uEye-vec3(vWorld.x,vWorld.y*uMirror,vWorld.z));
 float grain=fbm(vWorld.xz*vec2(2.1,3.4)+vWorld.y*1.7);
 vec3 n=normalize(vNormal+vec3(grain-.5,0.,fbm(vWorld.zx*3.1)-.5)*.55);
 float depth=clamp(vGrid.z/max(uDepthSpan-1.,1.),0.,1.);
 vec3 neon=mix(mix(uCyan,uViolet,smoothstep(.05,.55,depth)),uPink,smoothstep(.45,1.,depth));
 vec3 rock=mix(vec3(.0045,.006,.014)+uBlue*.006,mix(uGround*.86,neon,.34),uLight);
 float back=pow(clamp(dot(n,normalize(uSunDir+vec3(0.,.28,0.))),0.,1.),1.6);
 float rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
 vec3 c=rock*(.6+.8*grain);
 c+=mix(uPink*.9+uViolet*.35,neon*.3,uLight)*(back*.16+rim*.10)*(.35+.65*grain)*(.35+.65*depth);
 c+=uCyan*.018*clamp(n.y,0.,1.)*(1.-depth)*(1.-uLight);
 /* Crest: a neon line that keeps its width on screen, hotter where the year was louder. */
 float across=abs(vAcross);float px=max(fwidth(vAcross),1e-4);
 float crest=1.-smoothstep(px*.7,px*2.4,across);
 float halo=exp(-across*16.);
 float loud=smoothstep(.06,1.75,vTall);
 float breathe=.86+.14*sin(uTime*.7+vGrid.z*1.9+vWorld.x*.35);
 float energy=(.30+.95*loud)*breathe*mix(1.,.62,depth)*smoothstep(.012,.09,vTall);
 c=mix(c+neon*(crest*2.7+halo*.17)*energy,mix(c,neon*.72,clamp(crest*.95+halo*.16,0.,1.)),uLight);
 /* One thin contour per month, so the slope can be read as a calendar. */
 float month=abs(fract(vGrid.x+.5)-.5)/max(fwidth(vGrid.x),1e-4);
 float ray=(1.-smoothstep(.4,1.3,month))*smoothstep(.05,.5,vTall)*exp(-across*3.);
 c+=neon*ray*mix(.11,.05,uLight)*(1.-depth*.6);
 /* Focused month: light climbs the slope. */
 float near=exp(-pow((vGrid.x-uFocus.x)*2.4,2.))*step(abs(vGrid.z-uFocus.y),.5)*uFocus.z;
 c+=mix(vec3(1.),uCyan,.35)*near*(crest*4.+halo*.9+ray*1.6)*mix(1.,.25,uLight);
 float fog=1.-exp(-depth*1.55);fog=max(fog,(1.-smoothstep(0.,.62,vTall))*(.34+.5*depth));
 c=mix(c,hazeColor(depth)*mix(.62,1.,uLight),fog*mix(.72,.62,uLight));
 outColor=vec4(c,1.);}
`;

/** Sky, sun and the wet plain share one full-screen pass: everything here is a function of the view ray. */
const SKY_FRAGMENT = /* glsl */ `${PRECISION}${NOISE}
in vec2 vUv;out vec4 outColor;
${COMMON_UNIFORMS}${ATMOSPHERE}
uniform mat4 uInverse;uniform sampler2D uReflection;uniform vec4 uSun;uniform vec2 uResolution;
vec3 skyAt(vec3 d){
 float h=max(d.y,0.);
 vec3 zenith=mix(vec3(.0016,.0026,.0085)+uBlue*.004,mix(uGround,uCyan,.10),uLight);
 vec3 mid=mix(uViolet*.026+uBlue*.014,mix(uGround,uViolet,.14),uLight);
 vec3 low=mix(uPink*.15+uViolet*.09,mix(vec3(1.),uPink,.26),uLight);
 vec3 c=mix(low,mid,smoothstep(0.,.15,h));c=mix(c,zenith,smoothstep(.09,.40,h));
 float side=dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSunDir.x,0.,uSunDir.z)));
 c*=mix(.34+.66*smoothstep(.80,1.,side),1.,uLight);
 /* Slow veils of light, the quiet part of the night. */
 float veil=fbm(vec2(atan(d.x,-d.z)*3.2+uTime*.008,h*5.-uTime*.005));
 float curtain=smoothstep(.47,.86,veil)*smoothstep(.05,.24,h)*(1.-smoothstep(.34,.72,h));
 c+=mix(uCyan,uViolet,smoothstep(.1,.45,h))*curtain*mix(.085,.05,uLight);
 /* Long clouds near the horizon, lit from behind. */
 float cloud=fbm(vec2(atan(d.x,-d.z)*7.+uTime*.006,h*46.));
 float bank=smoothstep(.50,.78,cloud)*smoothstep(.004,.04,h)*(1.-smoothstep(.09,.24,h));
 c=mix(c,mix(vec3(.010,.008,.024),uPink*1.05+uViolet*.1,smoothstep(.86,1.,side)*.5),bank*.62*(1.-uLight*.75));
 if(uLight<.5){
  vec2 cell=vec2(atan(d.x,-d.z)*190.,d.y*190.);vec2 id=floor(cell);float s=hash21(id);
  vec2 o=fract(cell)-.5-(vec2(hash21(id+3.1),hash21(id+8.7))-.5)*.6;
  float star=smoothstep(.987,1.,s)*exp(-dot(o,o)*46.)*smoothstep(.10,.34,h);
  c+=mix(vec3(.75,.86,1.),uPink,hash21(id+1.7)*.4)*star*(1.1+.7*sin(uTime*(.8+2.*hash21(id+5.))+s*90.));
 }
 return c;}
vec3 sunAt(vec3 d,vec2 ndc){
 vec2 q=(ndc-uSun.xy)*vec2(uResolution.x/uResolution.y,1.)/uSun.z;q.y*=uSun.w;
 float r=length(q);float front=step(0.,dot(d,uSunDir));
 float aa=max(fwidth(r),.002);float disc=1.-smoothstep(1.-aa,1.+aa,r);
 /* The lower half dissolves into bands of haze instead of hard retro stripes. */
 float band=smoothstep(-.1,.9,-q.y)*(.5+.5*sin((q.y*q.y*9.-q.y*13.)*3.14159));
 disc*=1.-smoothstep(.42,.9,band)*.86;
 vec3 hot=mix(mix(uPink,vec3(1.,.16,.10),.30),vec3(1.,.40,.10),smoothstep(-.7,1.,q.y));hot=mix(hot,mix(uPink,vec3(1.,.55,.22),smoothstep(-.9,.7,q.y)),uLight);
 vec3 glow=(uPink*.95+vec3(.34,.10,.03))*(exp(-r*1.3)*.24+exp(-r*.42)*.062);
 return (hot*disc*mix(.94,.72,uLight)+glow*mix(1.,.22,uLight))*front*smoothstep(.05,.6,uReveal);}
void main(){
 vec2 ndc=vUv*2.-1.;vec4 far=uInverse*vec4(ndc,1.,1.);vec3 d=normalize(far.xyz/far.w-uEye);
 vec3 c;
 if(d.y>=0.){c=skyAt(d)+sunAt(d,ndc);}
 else{
  float t=-uEye.y/d.y;vec3 p=uEye+d*t;float dist=length(p.xz-uEye.xz);
  float calm=exp(-dist*.030);
  vec2 w=p.xz*vec2(.62,1.55);
  float a=fbm(w*1.3+vec2(uTime*.10,uTime*.16)),b=fbm(w*2.9-vec2(uTime*.13,uTime*.07));
  float puddle=smoothstep(.30,.62,fbm(p.xz*vec2(.16,.30)+4.));
  vec3 n=normalize(vec3((a-.5)*.10*calm,1.,(b-.5)*.20*calm));
  vec2 uv=gl_FragCoord.xy/uResolution+vec2(n.x*1.5,-n.z*.62+.0)*mix(.25,1.,calm);
  vec3 mirrored=texture(uReflection,clamp(uv,vec2(.002),vec2(.998))).rgb;
  float fresnel=.06+.94*pow(1.-clamp(-d.y,0.,1.),4.2);
  vec3 asphalt=mix(vec3(.0030,.0042,.0100)+uBlue*.003,uGround*.93,uLight);
  c=asphalt*(.7+.6*a)+mirrored*fresnel*mix(.50,.96,puddle)*mix(1.,.55,uLight);
  /* Perspective grid, drawn by light in the wet ground rather than over it. */
  vec2 g=p.xz/vec2(1.25,1.35);vec2 f=abs(fract(g-.5)-.5)/max(fwidth(g),vec2(1e-4));
  float line=(1.-smoothstep(.35,1.35,min(f.x,f.y)))*exp(-dist*.085)*smoothstep(.15,.85,uReveal);
  c+=mix(uCyan,uPink,smoothstep(3.,24.,dist))*line*mix(.05,.07,uLight)*(.45+.55*puddle);
  float haze=1.-exp(-max(dist-5.,0.)*.026);c=mix(c,hazeColor(.72)*mix(.5,1.,uLight),haze*.62);
 }
 outColor=vec4(c,1.);}
`;

/** A vertical beam with a soft foot, drawn only for the focused month. */
const BEAM_VERTEX = /* glsl */ `${PRECISION}
${COMMON_UNIFORMS}uniform vec3 uFoot;uniform vec2 uBeam;out vec2 vBeam;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vBeam=vec2(c.x,c.y*.5+.5);
 vec3 side=normalize(cross(vec3(0.,1.,0.),uEye-uFoot));
 gl_Position=uMatrix*vec4(uFoot+side*c.x*uBeam.x+vec3(0.,vBeam.y*uBeam.y,0.),1.);}
`;
const BEAM_FRAGMENT = /* glsl */ `${PRECISION}
in vec2 vBeam;out vec4 outColor;${COMMON_UNIFORMS}
void main(){float core=exp(-vBeam.x*vBeam.x*70.),soft=exp(-vBeam.x*vBeam.x*9.);float fade=pow(clamp(1.-vBeam.y,0.,1.),1.7);
 float foot=exp(-dot(vec2(vBeam.x*1.2,vBeam.y*9.),vec2(vBeam.x*1.2,vBeam.y*9.))*5.);
 vec3 c=mix(uCyan,vec3(1.),.5)*core*fade*1.5+uCyan*soft*fade*.28+vec3(1.)*foot*1.3;
 outColor=vec4(c*uFocus.z*mix(1.,.45,uLight),1.);}
`;

/** Catmull-Rom through the real monthly values, clamped so the curve never dips below zero. */
function sampleRange(values: readonly number[], x: number): number {
  const last = values.length - 1;
  if (last <= 0) return values[0] ?? 0;
  const t = Math.min(last, Math.max(0, x));
  const i = Math.min(last - 1, Math.floor(t));
  const f = t - i;
  const [a, b, c, d] = [values[Math.max(0, i - 1)], values[i], values[i + 1], values[Math.min(last, i + 2)]];
  return Math.max(0, 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f));
}

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const top = hash(ix, iy) * (1 - ux) + hash(ix + 1, iy) * ux;
  const bottom = hash(ix, iy + 1) * (1 - ux) + hash(ix + 1, iy + 1) * ux;
  return top * (1 - uy) + bottom * uy;
}
const rock = (x: number, z: number) =>
  (smoothNoise(x * 1.1, z * 1.1) - 0.5) * 0.55 + (smoothNoise(x * 2.7 + 9, z * 2.7) - 0.5) * 0.28 + (smoothNoise(x * 6.1, z * 6.1 + 5) - 0.5) * 0.12;

interface TerrainGeometry { vertices: Float32Array; indices: Uint32Array; crests: { range: number; slot: number; x: number; y: number; z: number }[]; depth: number }

/** Builds the height field once. Ranges arrive oldest first; the newest year stands closest to the visitor. */
export function buildTerrain(ranges: readonly HeroRange[]): TerrainGeometry {
  const ordered = [...ranges].reverse();
  const count = Math.max(1, ordered.length);
  const peak = Math.max(1, ...ordered.flatMap(range => range.plays.map(plays => plays ?? 0)));
  const scale = (plays: number) => PEAK_HEIGHT * (plays / peak) ** 0.82;
  const slots = ordered[0]?.plays.length ?? 1;
  const heights = ordered.map(range => range.plays.map(plays => scale(plays ?? 0)));
  const rows = count * ROWS_PER_RANGE + 1;
  const cols = COLUMNS + 1;
  const slotAt = (u: number) => (slots > 1 ? u * (slots - 1) : 0);
  const xAt = (u: number, z: number) => (u - 0.5) * 2 * SPREAD * distanceAt(z);
  const heightAt = (x: number, z: number, u: number): { h: number; across: number; range: number } => {
    const position = (FIRST_RANGE_Z - z) / RANGE_GAP;
    const range = Math.min(count - 1, Math.max(0, Math.round(position)));
    const across = position - range;
    const values = heights[range] ?? [0];
    const slot = slotAt(u);
    const gain = gainAt(range);
    const smooth = slots > 1 ? sampleRange(values, slot) : values[0] * Math.exp(-(((u - 0.5) * 3.4) ** 2));
    // Rock breaks the line between months but vanishes on each month, where the height is the data.
    const between = Math.sin(slot * Math.PI) ** 2;
    const jag = (0.5 - Math.abs(smoothNoise(slot * 3.7 + range * 17, range * 5.3) - 0.5)) * 0.34 + (smoothNoise(slot * 11 + range * 29, 2.5) - 0.5) * 0.16;
    const crest = Math.max(0, smooth * (1 + (jag - 0.1) * between)) * gain;
    const slope = Math.exp(-((across * (across > 0 ? 3.3 : 2.5)) ** 2));
    const texture = rock(x / gain, z) * gain * Math.min(1, crest * 0.6) * (1 - Math.exp(-Math.abs(across) * 9));
    return { h: Math.max(0, crest * slope + texture * 1.15 * slope), across, range };
  };
  const zAt = (row: number) => FIRST_RANGE_Z + RANGE_GAP * 0.5 - (row / ROWS_PER_RANGE) * RANGE_GAP;
  const vertices = new Float32Array(rows * cols * 11);
  const step = 0.06;
  let v = 0;
  for (let row = 0; row < rows; row += 1) {
    const z = zAt(row);
    for (let col = 0; col < cols; col += 1) {
      const u = col / COLUMNS;
      const x = xAt(u, z);
      const { h, across, range } = heightAt(x, z, u);
      const du = step / (2 * SPREAD * distanceAt(z));
      const hx = heightAt(x + step, z, Math.min(1, u + du)).h;
      const hz = heightAt(x, z - step, u).h;
      const nx = (h - hx) / step;
      const nz = (hz - h) / step;
      const length = Math.hypot(nx, 1, nz);
      vertices.set([x, h, z, across, nx / length, 1 / length, nz / length, 0, slotAt(u), u, range], v);
      v += 11;
    }
  }
  const indices = new Uint32Array((rows - 1) * (cols - 1) * 6);
  let i = 0;
  for (let row = 0; row < rows - 1; row += 1) {
    for (let col = 0; col < cols - 1; col += 1) {
      const a = row * cols + col;
      indices.set([a, a + 1, a + cols, a + 1, a + cols + 1, a + cols], i);
      i += 6;
    }
  }
  const crests = ordered.flatMap((range, index) => range.plays.flatMap((plays, slot) => {
    if (plays === null) return [];
    const u = slots > 1 ? slot / (slots - 1) : 0.5;
    const z = FIRST_RANGE_Z - index * RANGE_GAP;
    const x = xAt(u, z);
    return [{ range: ranges.length - 1 - index, slot, x, y: heightAt(x, z, u).h, z }];
  }));
  return { vertices, indices, crests, depth: count };
}

/** Inverts a view-projection matrix; only the sky needs it. */
function invert(m: Mat4): Mat4 {
  const inv = new Float32Array(16);
  const s = [
    m[0] * m[5] - m[4] * m[1], m[0] * m[6] - m[4] * m[2], m[0] * m[7] - m[4] * m[3], m[1] * m[6] - m[5] * m[2], m[1] * m[7] - m[5] * m[3], m[2] * m[7] - m[6] * m[3],
  ];
  const c = [
    m[8] * m[13] - m[12] * m[9], m[8] * m[14] - m[12] * m[10], m[8] * m[15] - m[12] * m[11], m[9] * m[14] - m[13] * m[10], m[9] * m[15] - m[13] * m[11], m[10] * m[15] - m[14] * m[11],
  ];
  const det = s[0] * c[5] - s[1] * c[4] + s[2] * c[3] + s[3] * c[2] - s[4] * c[1] + s[5] * c[0];
  const k = det === 0 ? 0 : 1 / det;
  inv[0] = (m[5] * c[5] - m[6] * c[4] + m[7] * c[3]) * k;
  inv[1] = (-m[1] * c[5] + m[2] * c[4] - m[3] * c[3]) * k;
  inv[2] = (m[13] * s[5] - m[14] * s[4] + m[15] * s[3]) * k;
  inv[3] = (-m[9] * s[5] + m[10] * s[4] - m[11] * s[3]) * k;
  inv[4] = (-m[4] * c[5] + m[6] * c[2] - m[7] * c[1]) * k;
  inv[5] = (m[0] * c[5] - m[2] * c[2] + m[3] * c[1]) * k;
  inv[6] = (-m[12] * s[5] + m[14] * s[2] - m[15] * s[1]) * k;
  inv[7] = (m[8] * s[5] - m[10] * s[2] + m[11] * s[1]) * k;
  inv[8] = (m[4] * c[4] - m[5] * c[2] + m[7] * c[0]) * k;
  inv[9] = (-m[0] * c[4] + m[1] * c[2] - m[3] * c[0]) * k;
  inv[10] = (m[12] * s[4] - m[13] * s[2] + m[15] * s[0]) * k;
  inv[11] = (-m[8] * s[4] + m[9] * s[2] - m[11] * s[0]) * k;
  inv[12] = (-m[4] * c[3] + m[5] * c[1] - m[6] * c[0]) * k;
  inv[13] = (m[0] * c[3] - m[1] * c[1] + m[2] * c[0]) * k;
  inv[14] = (-m[12] * s[3] + m[13] * s[1] - m[14] * s[0]) * k;
  inv[15] = (m[8] * s[3] - m[9] * s[1] + m[10] * s[0]) * k;
  return inv;
}

export function createListeningTerrain(
  ranges: readonly HeroRange[],
  initialLayout: TerrainLayout,
  /** Called after every drawn frame, so a label can follow its month. */
  onMarkers?: (markers: readonly TerrainMarker[]) => void,
): ListeningTerrainScene {
  let focus: TerrainFocus | null = null;
  let layout = initialLayout;
  let markers: TerrainMarker[] = [];

  return {
    grade: { bloom: 0.92, grain: 0.03, vignette: 0.3 },
    revealSeconds: 3.2,
    setFocus(next) { focus = next; },
    setLayout(next) { layout = next; },
    markers: () => markers,
    create(gl): SceneProgram {
      const geometry = buildTerrain(ranges);
      const terrain = compileProgram(gl, TERRAIN_VERTEX, TERRAIN_FRAGMENT);
      const sky = compileProgram(gl, FULLSCREEN_VERTEX, SKY_FRAGMENT);
      const beam = compileProgram(gl, BEAM_VERTEX, BEAM_FRAGMENT);
      const uTerrain = uniformsOf(gl, terrain);
      const uSky = uniformsOf(gl, sky);
      const uBeam = uniformsOf(gl, beam);
      const vao = gl.createVertexArray();
      const empty = gl.createVertexArray();
      const vertexBuffer = gl.createBuffer();
      const indexBuffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, geometry.vertices, gl.STATIC_DRAW);
      for (const [location, size, offset] of [[0, 4, 0], [1, 4, 16], [2, 3, 32]] as const) {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 44, offset);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);

      let reflection: { framebuffer: WebGLFramebuffer; texture: WebGLTexture; depth: WebGLRenderbuffer; width: number; height: number } | null = null;
      const releaseReflection = () => {
        if (!reflection) return;
        gl.deleteFramebuffer(reflection.framebuffer);
        gl.deleteTexture(reflection.texture);
        gl.deleteRenderbuffer(reflection.depth);
        reflection = null;
      };
      const reflectionTarget = (width: number, height: number) => {
        if (reflection && reflection.width === width && reflection.height === height) return reflection;
        releaseReflection();
        const hdr = Boolean(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, width, height);
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) {
          gl.texParameteri(gl.TEXTURE_2D, name, value);
        }
        const depth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        reflection = { framebuffer, texture, depth, width, height };
        return reflection;
      };

      let glow = 0;
      let shown: TerrainFocus | null = null;
      let lastTime = 0;
      let spread = 1;
      let matrix: Mat4 = new Float32Array(16);
      let eye: [number, number, number] = [0, 2, 4];
      let sun: [number, number, number] = [0, 0.1, -1];

      const aim = (frame: SceneFrame) => {
        const aspect = frame.width / frame.height;
        const drift = Math.sin(frame.time * 0.11) * 0.16;
        const settle = (1 - frame.reveal) ** 3;
        const fov = aspect < 1 ? FOV * 1.12 : FOV;
        const tangent = Math.tan(fov / 2);
        eye = [frame.pointerX * 1.15 + drift, EYE_HEIGHT - frame.pointerY * 0.42 + settle * 1.8, CAMERA_Z + settle * 3.4];
        // Pitch places the horizon where the page asked for it; yaw keeps the view centred on the range.
        const pitch = Math.atan(-layout.horizonY * tangent);
        const yaw = frame.pointerX * 0.03;
        spread = Math.min(1.3, Math.max(0.3, aspect / 1.6));
        const view = lookAt(eye, [eye[0] - Math.sin(yaw) * -1, eye[1] + Math.tan(pitch), eye[2] - Math.cos(yaw)]);
        matrix = multiply(perspective(fov, aspect, 0.1, 160), view);
        // The sun is a light at infinity placed exactly where the page drew the portrait.
        const inverse = invert(matrix);
        const far = [0, 1, 2, 3].map(row => inverse[row] * layout.sunX + inverse[row + 4] * layout.sunY + inverse[row + 8] + inverse[row + 12]);
        const ray = [0, 1, 2].map(axis => far[axis] / far[3] - eye[axis]);
        const length = Math.hypot(...ray) || 1;
        sun = [ray[0] / length, ray[1] / length, ray[2] / length];
      };

      const common = (uniform: (name: string) => WebGLUniformLocation | null, frame: SceneFrame, mirror: number) => {
        const { palette } = frame;
        gl.uniformMatrix4fv(uniform('uMatrix'), false, matrix);
        gl.uniform3fv(uniform('uEye'), eye);
        gl.uniform3fv(uniform('uSunDir'), sun);
        gl.uniform3fv(uniform('uCyan'), palette.cyan);
        gl.uniform3fv(uniform('uPink'), palette.pink);
        gl.uniform3fv(uniform('uViolet'), palette.violet);
        gl.uniform3fv(uniform('uBlue'), palette.blue);
        gl.uniform3fv(uniform('uGround'), palette.background);
        gl.uniform1f(uniform('uTime'), frame.time);
        gl.uniform1f(uniform('uReveal'), frame.reveal);
        gl.uniform1f(uniform('uLight'), palette.light ? 1 : 0);
        gl.uniform1f(uniform('uMirror'), mirror);
        gl.uniform1f(uniform('uDepthSpan'), geometry.depth);
        gl.uniform1f(uniform('uSpread'), spread);
        gl.uniform4f(uniform('uFocus'), shown?.slot ?? -9, shown ? ranges.length - 1 - shown.range : -9, glow, 0);
      };
      const drawTerrain = (frame: SceneFrame, mirror: number) => {
        gl.useProgram(terrain);
        common(uTerrain, frame, mirror);
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, geometry.indices.length, gl.UNSIGNED_INT, 0);
      };
      const sunOnScreen = (): [number, number] => {
        const [x, y, w] = [0, 1, 3].map(row => matrix[row] * sun[0] + matrix[row + 4] * sun[1] + matrix[row + 8] * sun[2]);
        return [x / w, y / w];
      };
      const drawSky = (frame: SceneFrame, texture: WebGLTexture | null, width: number, height: number) => {
        gl.useProgram(sky);
        common(uSky, frame, 1);
        gl.uniformMatrix4fv(uSky('uInverse'), false, invert(matrix));
        gl.uniform4f(uSky('uSun'), ...sunOnScreen(), layout.sunRadius, eye[1] < 0 ? -1 : 1);
        gl.uniform2f(uSky('uResolution'), width, height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uSky('uReflection'), 0);
        gl.bindVertexArray(empty);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST);
      };

      return {
        prepare(frame) {
          const delta = Math.max(0, Math.min(0.1, frame.time - lastTime));
          lastTime = frame.time;
          const changed = focus && (!shown || shown.range !== focus.range || shown.slot !== focus.slot);
          if (changed) {
            shown = focus;
            glow = Math.min(glow, 0.25);
          }
          const target = focus ? 1 : 0;
          glow = delta === 0 ? target : glow + (target - glow) * (1 - Math.exp(-delta * 9));
          if (glow < 0.004 && !focus) shown = null;
          aim(frame);

          // The plain mirrors the sky and the ranges. The world is flipped, so the picture is sampled at the same pixel.
          const target2 = reflectionTarget(Math.max(2, frame.width >> 1), Math.max(2, frame.height >> 1));
          gl.bindFramebuffer(gl.FRAMEBUFFER, target2.framebuffer);
          gl.viewport(0, 0, target2.width, target2.height);
          gl.disable(gl.BLEND);
          gl.enable(gl.DEPTH_TEST);
          gl.depthMask(true);
          gl.clearColor(0, 0, 0, 1);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          const upright = matrix;
          const flip = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
          const standing = eye;
          matrix = multiply(upright, flip);
          eye = [standing[0], -standing[1], standing[2]];
          drawSky(frame, null, target2.width, target2.height);
          matrix = upright;
          eye = standing;
          drawTerrain(frame, -1);

          const half = { x: 0.5, y: 0.5 };
          markers = geometry.crests.flatMap(crest => {
            const point = project(matrix, [crest.x * spread, crest.y, crest.z]);
            return point && Math.abs(point.x) < 1.02 && Math.abs(point.y) < 1.02
              ? [{ range: crest.range, slot: crest.slot, x: point.x * half.x + 0.5, y: 0.5 - point.y * half.y }]
              : [];
          });
          onMarkers?.(markers);
        },
        render(frame) {
          drawSky(frame, reflection?.texture ?? null, frame.width, frame.height);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, null);
          drawTerrain(frame, 1);
          const crest = shown && geometry.crests.find(item => item.range === shown?.range && item.slot === shown?.slot);
          if (crest && glow > 0.01) {
            gl.useProgram(beam);
            common(uBeam, frame, 1);
            gl.uniform3f(uBeam('uFoot'), crest.x * spread, crest.y, crest.z);
            const reach = 1 + (FIRST_RANGE_Z - crest.z) * 0.06;
            gl.uniform2f(uBeam('uBeam'), 0.34 * reach, 2.3 * reach);
            gl.bindVertexArray(empty);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE);
            gl.depthMask(false);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.depthMask(true);
            gl.disable(gl.BLEND);
          }
          gl.bindVertexArray(null);
        },
        isBusy: () => Math.abs(glow - (focus ? 1 : 0)) > 0.01,
        dispose() {
          releaseReflection();
          for (const program of [terrain, sky, beam]) gl.deleteProgram(program);
          gl.deleteBuffer(vertexBuffer);
          gl.deleteBuffer(indexBuffer);
          gl.deleteVertexArray(vao);
          gl.deleteVertexArray(empty);
        },
      };
    },
  };
}
