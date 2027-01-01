import { FULLSCREEN_VERTEX, NOISE, PRECISION } from '../glsl/common';
import { compileProgram, uniformsOf, type Rgb, type SceneDefinition } from '../glStage';
import type { MuseumRoomFamily } from '../../components/museumVisualIdentity';

/** The air of one room: three lights far away in the haze and the kind of light its family carries. */
export interface RoomLook {
  /** Linear-light colours of the room, strongest first. */
  colors: readonly [Rgb, Rgb, Rgb];
  family: MuseumRoomFamily;
  /** 0..1, how much is going on in this room. */
  density: number;
  /** Degrees, the slant the room has always had. */
  angle: number;
}

export interface RoomAtmosphereScene extends SceneDefinition {
  setLook(look: RoomLook): void;
  /** Static mode: new rooms and new scroll positions appear at once instead of easing. */
  setStill(still: boolean): void;
}

/** shafts of light, ripples, out-of-focus lamps, stars, slow veils. */
type Mix = readonly [shafts: number, ripples: number, lamps: number, stars: number, veils: number];

const FAMILY_MIX: Record<MuseumRoomFamily, Mix> = {
  portal: [0.25, 0.4, 0.7, 0.1, 0.6],
  archive: [1, 0, 0.25, 0, 0.3],
  identity: [0.1, 0, 0.55, 0.25, 1],
  observatory: [0, 0.3, 0.15, 1, 0.45],
  signal: [0, 1, 0.3, 0.2, 0.35],
  finale: [0.55, 0, 1, 0, 0.4],
};

const FRAGMENT = /* glsl */ `${PRECISION}${NOISE}
in vec2 vUv;out vec4 outColor;
uniform vec3 uA,uB,uC,uGround;uniform vec4 uMix;uniform float uVeils,uTime,uScroll,uLight,uReveal,uAspect,uSlant,uDensity;uniform vec2 uPointer;
float lamps(vec2 p,float scale,float size,out float hue){
 vec2 g=p*scale;vec2 i=floor(g),f=fract(g)-.5;float h=hash21(i+scale);hue=hash21(i+7.7+scale);
 vec2 o=(vec2(hash21(i+1.3),hash21(i+4.1))-.5)*.5;
 float d=length(f-o);float r=size*(.5+.5*hash21(i+2.9));
 float on=step(.62,h);float breathe=.72+.28*sin(uTime*(.2+.3*h)+h*40.);
 return on*breathe*(smoothstep(r,r*.82,d)*.62+smoothstep(r*.24,0.,abs(d-r*.9))*.3);
}
void main(){
 vec2 p=(vUv-.5)*vec2(uAspect,1.);
 float t=uTime;
 vec2 drift=uPointer*vec2(.03,-.02);
 vec2 far=p+drift*.5+vec2(0.,uScroll*.05),mid=p+drift+vec2(0.,uScroll*.14),near=p+drift*2.2+vec2(0.,uScroll*.3);
 float warp=fbm(mid*1.1+vec2(t*.010,-t*.006));
 float haze=fbm(mid*vec2(1.5,2.1)+warp*1.7+vec2(-t*.014,t*.004));

 // Three lights behind the haze. They stay at the edges, where no one reads.
 float e=uAspect*.5;
 float la=exp(-length((far-vec2(e*.86,.30))*vec2(.62,1.))*2.5);
 float lb=exp(-length((far-vec2(-e*.96,-.06))*vec2(.62,1.))*2.9);
 float lc=exp(-length((far-vec2(e*.16,-.72))*vec2(.42,1.))*2.7);
 float body=.25+1.35*haze*haze*1.9;
 vec3 light=uA*la*body*.52+uB*lb*body*.44+uC*lc*body*.46;

 // Veils: wide folds of light, as thin as breath on glass.
 float fold=sin(mid.x*2.3+warp*5.2+t*.05)*.5+.5;
 float veil=pow(fold,5.)*smoothstep(-.5,.45,p.y)*haze;
 light+=mix(uB,uA,fold)*veil*uVeils*.16;

 // Shafts from high windows.
 vec2 s=far;s.x+=s.y*(uSlant+.42);
 float shaft=pow(vnoise(vec2(s.x*3.1+3.,4.)),3.)*(.6+.4*vnoise(vec2(s.x*11.,t*.05)));
 light+=mix(uA,uC,vnoise(vec2(s.x*1.3,9.)))*shaft*smoothstep(-.55,.55,p.y)*(.35+haze)*uMix.x*.42;

 // Ripples leaving a point below the page.
 vec2 origin=vec2(e*.55,-.62);float d=length((far-origin)*vec2(.8,1.));
 float ring=pow(.5+.5*cos(d*21.-t*.42),26.)*exp(-d*1.35);
 light+=mix(uA,uB,clamp(d*.8,0.,1.))*ring*uMix.y*.34;

 // City lamps out of focus, in two depths.
 float h1,h2;float l1=lamps(mat2(.96,.28,-.28,.96)*near,2.1,.34,h1),l2=lamps(mid+4.3,4.6,.24,h2);
 float edge=smoothstep(.12,.95,abs(p.x)/e)*.85+.15;
 light+=(mix(uA,mix(uB,uC,step(.66,h1)),step(.33,h1))*l1*.085+mix(uC,uA,step(.5,h2))*l2*.06)*edge*uMix.z*(.5+uDensity);

 // Stars.
 vec2 g=far*46.;vec2 i=floor(g);float h=hash21(i);vec2 o=vec2(hash21(i+2.),hash21(i+5.))*.7+.15;
 float star=step(.965,h)*smoothstep(.09,0.,length(fract(g)-o))*(.45+.55*sin(t*(.4+h)+h*90.));
 light+=mix(vec3(1.),uA,.4)*star*uMix.w*.7*smoothstep(-.35,.3,p.y);

 // The middle column carries the words, so the air clears there.
 float reading=1.-.5*exp(-pow(p.x/(e*.62),4.));
 light*=reading*uReveal;
 vec3 night=uGround+light;
 vec3 day=uGround*(1.-clamp(light*(1.25-normalize(uA+uB+uC+.2)),0.,.5)*.42);
 outColor=vec4(mix(night,day,uLight),1.);
}
`;

const SETTLE_SECONDS = 1.1;

export function createRoomAtmosphere(initial: RoomLook): RoomAtmosphereScene {
  const flatten = (look: RoomLook) => [
    ...look.colors.flat(), ...FAMILY_MIX[look.family], look.density, Math.tan((look.angle * Math.PI) / 180),
  ];
  let target = flatten(initial);
  let current = [...target];
  let scroll: number | null = null;
  let still = false;
  let lastFrame = 0;
  let settling = false;

  return {
    grade: { bloom: 0.55, grain: 0.022, vignette: 0.2, exposure: 1 },
    revealSeconds: 1.2,
    setLook(look) {
      target = flatten(look);
      settling = true;
    },
    setStill(next) {
      still = next;
    },
    create(gl) {
      const program = compileProgram(gl, FULLSCREEN_VERTEX, FRAGMENT);
      const uniform = uniformsOf(gl, program);
      const empty = gl.createVertexArray();
      return {
        render({ width, height, time, pointerX, pointerY, reveal, palette }) {
          // The stage sleeps between events, so a long gap counts as a single frame.
          const now = performance.now();
          const delta = now - lastFrame > 250 ? 1 / 30 : (now - lastFrame) / 1000;
          lastFrame = now;
          const ease = still ? 1 : 1 - Math.exp(-delta * (4 / SETTLE_SECONDS));
          current = current.map((value, index) => value + (target[index] - value) * ease);
          const page = Math.min(12, window.scrollY / Math.max(1, window.innerHeight));
          scroll = scroll === null ? page : scroll + (page - scroll) * ease;
          settling = Math.abs(page - scroll) > 0.002 || current.some((value, index) => Math.abs(target[index] - value) > 0.004);

          const [ar, ag, ab, br, bg, bb, cr, cg, cb, shafts, ripples, lamps, stars, veils, density, slant] = current;
          gl.disable(gl.DEPTH_TEST);
          gl.useProgram(program);
          gl.bindVertexArray(empty);
          gl.uniform3f(uniform('uA'), ar, ag, ab);
          gl.uniform3f(uniform('uB'), br, bg, bb);
          gl.uniform3f(uniform('uC'), cr, cg, cb);
          gl.uniform3f(uniform('uGround'), ...palette.background);
          gl.uniform4f(uniform('uMix'), shafts, ripples, lamps, stars);
          gl.uniform1f(uniform('uVeils'), veils);
          gl.uniform1f(uniform('uTime'), time + 20);
          gl.uniform1f(uniform('uScroll'), scroll);
          gl.uniform1f(uniform('uLight'), palette.light ? 1 : 0);
          gl.uniform1f(uniform('uReveal'), reveal * reveal * (3 - 2 * reveal));
          gl.uniform1f(uniform('uAspect'), width / height);
          gl.uniform1f(uniform('uSlant'), slant);
          gl.uniform1f(uniform('uDensity'), density);
          gl.uniform2f(uniform('uPointer'), pointerX, pointerY);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindVertexArray(null);
        },
        isBusy: () => settling,
        dispose() {
          gl.deleteProgram(program);
          gl.deleteVertexArray(empty);
        },
      };
    },
  };
}
