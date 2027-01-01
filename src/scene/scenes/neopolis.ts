/**
 * Neópolis Nova in real time: a wet avenue between towers whose roofs are real
 * play counts, a horizon made of months, and a dawn that never arrives.
 * Positions, heights and lit-window shares come from the plan; rain, traffic,
 * clouds and façades are scenery and carry no data.
 */
import { CITY, cityMatrix, DISTRICT_TINTS, mixView, viewDistance, type CityPlan, type CityView, type TintSource } from '../../components/inner/neopolisPlan';
import type { CityModel } from '../../components/inner/neopolisModel';
import { compileProgram, uniformsOf, type Rgb, type SceneDefinition, type SceneFrame, type ScenePalette, type SceneProgram } from '../glStage';
import { FULLSCREEN_VERTEX, NOISE, PRECISION } from '../glsl/common';
import type { Mat4 } from '../math';

export interface NeopolisState {
  view: CityView;
  /** How far the light climbs up every tower, 0..1. */
  lit: number;
  tower: number | null;
  hover: number | null;
  /** Position of the focused quarter in the plan. */
  district: number | null;
  /** First and last horizon month to light up. */
  months: readonly [number, number] | null;
  /** How far the rest of the city steps back behind a chosen tower, 0..1. */
  quiet: number;
}

export interface NeopolisScene extends SceneDefinition {
  set(state: Partial<NeopolisState>): void;
  /** Skips every easing; used while motion is off. */
  setInstant(instant: boolean): void;
}

const SHARED = /* glsl */ `
uniform mat4 uMatrix;uniform vec3 uEye,uCyan,uPink,uViolet,uBlue,uGround;
uniform float uTime,uReveal,uLight,uMirror,uLit;
/* The glow sits behind the end of the avenue and nowhere else: one light, one source. */
float dawnAt(vec3 d){float a=atan(d.x,-d.z);return exp(-a*a*1.9);}
vec3 skyBase(vec3 d){
 float h=max(d.y,0.),g=dawnAt(d);
 vec3 zenith=mix(vec3(.0011,.0019,.0072)+uBlue*.0022,mix(uGround,uBlue,.16),uLight);
 vec3 mid=mix(uViolet*(.020+.030*g)+uBlue*.010,mix(uGround,uViolet,.15+.10*g),uLight);
 vec3 low=mix(uPink*(.050+.44*g)+uViolet*(.085+.10*g),mix(vec3(1.),uPink,.16+.20*g),uLight);
 vec3 c=mix(low,mid,smoothstep(0.,.20,h));c=mix(c,zenith,smoothstep(.12,.62,h));
 float core=exp(-h*11.)*exp(-pow(atan(d.x,-d.z),2.)*11.);
 return c+mix(uPink*.62+vec3(.30,.07,.06),uPink*.16,uLight)*core;}
vec3 hazeAt(vec3 d){return skyBase(normalize(vec3(d.x,max(d.y,0.)*.35+.035,d.z)))*mix(.66,1.,uLight);}
float fogAt(float dist,float y){float f=1.-exp(-pow(dist*.0092,1.45));return clamp(f+(1.-f)*.20*exp(-y*.16)*smoothstep(14.,70.,dist),0.,1.);}
`;

/** Octagonal prism with a collapsible chamfer: every volume of the city is one of these. */
const TOWER_VERTEX = /* glsl */ `${PRECISION}
layout(location=0) in vec4 aCorner;
layout(location=1) in vec4 aPlace;layout(location=2) in vec4 aShape;layout(location=3) in vec4 aMeta;
${SHARED}
out vec3 vWorld;out vec2 vFace;out vec2 vPlan;flat out vec3 vNormal;flat out float vLen,vSide;flat out vec2 vSpan;flat out vec4 vMeta;
vec2 corner(int i,vec2 s,float c){
 int k=i&7;
 if(k==0)return vec2(s.x-c,s.y);if(k==1)return vec2(s.x,s.y-c);if(k==2)return vec2(s.x,-s.y+c);if(k==3)return vec2(s.x-c,-s.y);
 if(k==4)return vec2(-s.x+c,-s.y);if(k==5)return vec2(-s.x,-s.y+c);if(k==6)return vec2(-s.x,s.y-c);return vec2(-s.x+c,s.y);}
void main(){
 float c=aShape.z;int face=int(aCorner.z);float top=aCorner.y;
 vec2 s=aPlace.zw*mix(1.,aShape.w,top);float cut=c*mix(1.,aShape.w,top);
 vec2 p=corner(int(aCorner.x),s,cut);
 vec2 a=corner(face+7,aPlace.zw,c),b=corner(face,aPlace.zw,c);
 vec2 along=b-a;vLen=length(along);
 vec2 out_=vec2(-along.y,along.x);out_*=sign(dot(out_,a+b)+1e-6);
 vNormal=face>7?vec3(0.,1.,0.):normalize(vec3(out_.x,0.,out_.y));
 vSide=float(face);vFace=vec2(aCorner.w,0.);
 vec3 w=vec3(aPlace.x+p.x,mix(aShape.x,aShape.y,top),aPlace.y+p.y);
 vPlan=p/max(s,vec2(1e-3));
 vWorld=w;vSpan=aShape.xy;vMeta=aMeta;
 gl_Position=uMatrix*vec4(w.x,w.y*uMirror,w.z,1.);}
`;

const TOWER_FRAGMENT = /* glsl */ `${PRECISION}${NOISE}
in vec3 vWorld;in vec2 vFace;in vec2 vPlan;flat in vec3 vNormal;flat in float vLen,vSide;flat in vec2 vSpan;flat in vec4 vMeta;out vec4 outColor;
${SHARED}
uniform vec3 uTint[9];uniform vec4 uCell[9];uniform vec4 uChosen;uniform vec2 uQuarter;uniform float uQuiet;
void main(){
 int style=int(vMeta.y+.5);vec3 tint=uTint[style];float seed=vMeta.z;
 vec3 toEye=uEye-vec3(vWorld.x,vWorld.y*uMirror,vWorld.z);float dist=length(toEye);vec3 view=toEye/dist;
 bool roof=vSide>7.5;
 float chosen=(abs(vMeta.x-uChosen.x)<.5?uChosen.y:0.);float hovered=(abs(vMeta.x-uChosen.z)<.5?uChosen.w:0.);
 float mine=max(chosen,hovered*.8);
 float stepBack=max(uChosen.y*uQuiet*(1.-step(abs(vMeta.x-uChosen.x),.5)),uQuarter.y*.72*(1.-step(abs(vMeta.y-uQuarter.x),.5)));
 float power=(1.-stepBack)*(1.+mine*.9);
 float cool=step(.5,1.-uLight);
 vec3 body=mix(vec3(.0042,.0056,.0125)+tint*.0035,mix(mix(uGround*.80,vec3(.86),.12),tint,.13),uLight);
 vec3 c=body;
 /* Wet glass mirrors the sky; walls seen at a slant catch the dawn. */
 vec3 mirrored=reflect(-view,vNormal);mirrored.y=abs(mirrored.y)+.01;
 float fresnel=.035+.965*pow(1.-clamp(dot(vNormal,view),0.,1.),roof?4.2:3.6);
 c+=skyBase(normalize(mirrored))*fresnel*mix(roof?.72:1.05,.34,uLight);
 float px=max(fwidth(vWorld.y),1e-4);
 if(!roof){
  vec4 cell=uCell[style];
  float n=max(1.,floor(vLen/cell.x+.5));vec2 grid=vec2(vFace.x*n,vWorld.y/cell.y);
  vec2 id=floor(grid),f=fract(grid),fw=max(fwidth(grid),vec2(1e-4));
  vec2 edge=(1.-cell.zw)*.5;
  vec2 inside=smoothstep(edge-fw*.6,edge+fw*.6,f)*(1.-smoothstep(1.-edge-fw*.6,1.-edge+fw*.6,f));
  float pane=inside.x*inside.y;
  float soft=clamp(max(fw.x,fw.y)*1.3-.42,0.,1.);
  float r=hash21(vec2(id.x+vSide*13.+seed*3.1,id.y+seed*1.7)),k=hash21(vec2(id.y*1.3+seed*.7,id.x*2.1+vSide*5.));
  /* The light climbs like an equaliser: nearly every window up to the level of the hour, a few night owls above it. */
  float level=uLit*smoothstep(.04,1.,uReveal)*vMeta.w,row=(id.y+.5)*cell.y;
  float under=1.-smoothstep(-.9,.9,row-level+(k-.5)*cell.y*3.);
  float share=mix(.045,.74,under)+mine*.16;
  float on=step(r,share);
  vec3 lamp=mix(mix(vec3(.62,.80,1.),tint,.46),vec3(1.,.62,.36),step(.76,fract(k*7.31)));
  lamp=mix(lamp,tint*1.25,step(.90,k));
  float strength=.26+.34*k+1.9*k*k*k*k;
  vec3 windows=lamp*strength*on*pane;
  vec3 mean=mix(vec3(.66,.74,.86),tint,.5)*.62*share*cell.z*cell.w;
  windows=mix(windows,mean,soft)*power;
  /* Unlit panes stay a shade darker than the wall, so façades read even where nobody is home. */
  c*=1.-.42*pane*(1.-soft)*(1.-on)*mix(1.,.7,uLight);
  float band=0.;
  if(style==2){float q=abs(fract(vWorld.y/3.4)-.5)*3.4;band=(1.-smoothstep(.07,.07+px*1.5,abs(q-1.6)));}
  if(style==4||style==1){float fin=min(vFace.x,1.-vFace.x)*vLen;band=(1.-smoothstep(.03,.03+fwidth(vFace.x)*vLen*1.6,fin))*.32;}
  vec3 neon=tint*band*.9*power;
  /* Street level: shop light, the part that the wet ground picks up. */
  float shop=1.-smoothstep(.85,1.0,vWorld.y);
  float front=hash21(vec2(floor(vFace.x*vLen/.9)+vSide*7.,seed));
  vec3 sign=mix(tint,mix(uCyan,uPink,step(.5,fract(front*5.))),step(.62,front));
  vec3 street=sign*(.25+1.7*front*front)*smoothstep(.12,.3,vWorld.y)*power;
  windows=mix(windows,street,shop);
  float skirt=exp(-vWorld.y*.55);
  c=mix(c+windows+neon+tint*skirt*.035*power,
        mix(c,mix(tint*.52,vec3(1.,.55,.42),.22),clamp(on*pane*(1.-soft)*.62+soft*share*.24+band*.55+shop*.34,0.,1.)*(1.-stepBack*.6)),uLight);
 }
 /* The roof line is the reading: a neon edge exactly at the height of the plays. */
 if(vMeta.w-vSpan.y<.01){
  float line=roof?smoothstep(.90,.96,max(abs(vPlan.x),abs(vPlan.y))):1.-smoothstep(max(.10,px*1.1),max(.10,px*1.1)+px,vSpan.y-vWorld.y);
  float loud=.55+.9*smoothstep(3.,40.,vSpan.y)+mine*2.6;
  c=mix(c+tint*line*loud*power,mix(c,mix(tint,uGround*.2,.12),line*(.8+.2*mine)*(1.-stepBack*.5)),uLight);
  c+=mix(tint,vec3(1.),.35)*mine*exp(-(vSpan.y-vWorld.y)*.22)*.10*(1.-uLight);
 }
 vec3 dir=-view;float fog=fogAt(dist,vWorld.y)*(1.-mine*.55);
 c=mix(c,hazeAt(dir),fog*mix(.94,.90,uLight));
 outColor=vec4(c,1.);}
`;

/** One silhouette per month, far out on the water. */
const MONTH_VERTEX = /* glsl */ `${PRECISION}
layout(location=0) in vec4 aMonth;
${SHARED}
out vec2 vAt;out vec3 vWorld;flat out float vIndex,vTall;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vAt=q;vIndex=aMonth.w;vTall=aMonth.z;
 vec3 w=vec3(aMonth.x+(q.x*2.-1.)*aMonth.y,q.y*aMonth.z,-${CITY.horizonDepth.toFixed(1)});vWorld=w;
 gl_Position=uMatrix*vec4(w.x,w.y*uMirror,w.z,1.);}
`;
const MONTH_FRAGMENT = /* glsl */ `${PRECISION}${NOISE}
in vec2 vAt;in vec3 vWorld;flat in float vIndex,vTall;out vec4 outColor;
${SHARED}uniform vec3 uYear;
void main(){
 vec3 dir=normalize(vec3(vWorld.x,vWorld.y*uMirror,vWorld.z)-uEye);
 float mine=step(uYear.x-.5,vIndex)*step(vIndex,uYear.y+.5)*uYear.z;
 vec3 haze=hazeAt(dir);
 vec3 c=mix(vec3(.006,.006,.016)+uViolet*.012,mix(uGround*.72,uViolet,.16),uLight);
 c=mix(c,haze,mix(.50,.66,uLight)+.26*exp(-vWorld.y*.16));
 float px=fwidth(vWorld.y);float edge=1.-smoothstep(px*.8,px*2.,vTall-vWorld.y);
 vec2 g=vec2(vAt.x*3.,vWorld.y/1.1);float on=step(hash21(floor(g)+vIndex*3.1),uLit*.55);
 vec2 f=fract(g);float pane=step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.7);
 c+=mix(uCyan,vec3(1.),.4)*on*pane*.10*(1.-uLight);
 c=mix(c,mix(mix(uCyan,vec3(1.),.25)*(.55+.9*vAt.y),uCyan*.6,uLight),mine*.82);
 c+=mix(uViolet,uPink,.4)*edge*.16*(1.-uLight)+mix(uCyan,vec3(1.),.5)*edge*mine*1.6*(1.-uLight);
 outColor=vec4(c,1.);}
`;

/** Sky and wet ground in one full-screen pass: both are functions of the view ray. */
const WORLD_FRAGMENT = /* glsl */ `${PRECISION}${NOISE}
in vec2 vUv;out vec4 outColor;
${SHARED}
uniform vec4 uLens;uniform vec2 uTurn,uResolution;uniform sampler2D uReflection;uniform float uEnd;uniform vec2 uCross[6];
vec3 rayAt(vec2 ndc){float a=(ndc.x-uLens.z)*uLens.x,u=(ndc.y-uLens.w)*uLens.y;return normalize(vec3(a*uTurn.y+uTurn.x,u,a*uTurn.x-uTurn.y));}
vec3 skyAt(vec3 d){
 vec3 c=skyBase(d);float h=max(d.y,0.),a=atan(d.x,-d.z),g=dawnAt(d);
 /* A low ceiling of rain cloud, lit from under by the city and the dawn. */
 vec2 q=vec2(a*2.1,1./(h+.16)*.62);float drift=uTime*.006;
 float cloud=fbm(q*vec2(1.5,1.)+vec2(drift,drift*.6));float detail=fbm(q*vec2(4.2,2.7)-vec2(drift*1.4,0.)+9.);
 float bank=smoothstep(.34,.78,cloud*.72+detail*.36)*smoothstep(.02,.12,h)*(1.-smoothstep(.52,1.,h)*.5);
 vec3 under=mix(uPink*(.05+.34*g)+uViolet*.06,uViolet*.055+uCyan*.016,smoothstep(.04,.34,h));
 c=mix(c,mix(under,mix(uGround,uViolet,.20),uLight),bank*mix(.62,.34,uLight));
 /* Long torn strips right above the dawn. */
 float strip=fbm(vec2(a*6.+drift*2.,h*52.));float torn=smoothstep(.50,.74,strip)*smoothstep(.006,.03,h)*(1.-smoothstep(.07,.19,h));
 c=mix(c,mix(vec3(.012,.008,.026)+uPink*.10*g,mix(uGround,uPink,.35),uLight),torn*.55);
 return c;}
vec2 ripples(vec2 p){
 vec2 sum=vec2(0.);
 for(int k=0;k<2;k++){vec2 q=p*(1.5+float(k)*1.2)+float(k)*7.3;vec2 id=floor(q),f=fract(q)-.5;float s=hash21(id+float(k)*13.);
  float age=fract(s*9.+uTime*(.55+s*.5));vec2 d=f-(vec2(hash21(id+3.),hash21(id+9.))-.5)*.5;float r=length(d);
  sum+=d/max(r,1e-3)*sin((r-age*.46)*44.)*exp(-abs(r-age*.46)*24.)*(1.-age);}
 return sum;}
vec3 mirrorAt(vec2 uv,float rough,float grain){
 vec3 sum=vec3(0.);float total=0.;float low=(uLens.w*.5+.5)-.004;
 for(int i=-5;i<=5;i++){float k=(float(i)+grain-.5)/5.;float w=exp(-k*k*2.3);
  vec2 at=vec2(uv.x+(hash21(vec2(float(i),grain*91.))-.5)*rough*.010,min(uv.y+k*rough*.120,low));
  sum+=textureLod(uReflection,clamp(at,vec2(.002),vec2(.998)),rough*2.6).rgb*w;total+=w;}
 return sum/total;}
void main(){
 vec2 ndc=vUv*2.-1.;vec3 d=rayAt(ndc);
 if(uMirror<0.){outColor=vec4(d.y<0.?skyAt(vec3(d.x,-d.y,d.z)):vec3(0.),1.);return;}
 if(d.y>=0.){outColor=vec4(skyAt(d),1.);return;}
 float t=-uEye.y/d.y;vec3 p=uEye+d*t;float dist=length(p.xz-uEye.xz);float depth=-p.z;
 float near=exp(-dist*.018);
 vec2 fw=max(fwidth(p.xz),vec2(1e-4));
 float grit=vnoise(p.xz*5.3)*(1.-smoothstep(.1,.5,max(fw.x,fw.y)));
 float avenue=1.-smoothstep(5.9,6.1,abs(p.x));
 float crossing=0.;for(int i=0;i<6;i++)crossing=max(crossing,step(uCross[i].x,depth)*step(depth,uCross[i].y));
 float road=max(avenue,crossing);
 float puddle=smoothstep(.40,.60,fbm(p.xz*vec2(.23,.16)+2.7)*.9+road*.07);
 puddle=max(puddle,smoothstep(.55,.0,abs(abs(p.x)-5.6))*.8*avenue);
 vec2 n=vec2(fbm(p.xz*vec2(.9,.5)+uTime*.05),fbm(p.xz*vec2(.8,.6)-uTime*.04+5.))-.5;
 n=n*.020*(1.-puddle*.6)+ripples(p.xz)*.010*near*puddle*(1.-smoothstep(.10,.45,max(fw.x,fw.y)));
 float rough=mix(.74,.09,puddle);
 vec2 uv=gl_FragCoord.xy/uResolution;
 vec3 mirrored=mirrorAt(uv+vec2(n.x,n.y*1.5),rough,hash21(gl_FragCoord.xy*.37+fract(uTime)*17.));
 float fresnel=.10+.90*pow(1.-clamp(-d.y,0.,1.),3.4);
 vec3 stone=mix(vec3(.0030,.0040,.0095)+uBlue*.0022,uGround*.90,uLight)*(.72+.5*grit)*mix(1.28,1.,road);
 vec3 c=stone+mirrored*fresnel*mix(.46,1.02,puddle)*mix(1.,.62,uLight);
 /* Paint: lane dashes and crossings, worn and wet. */
 float dash=(1.-smoothstep(.05,.05+fw.x*1.4,abs(p.x)))*step(fract(depth/4.),.52);
 float lanes=(1.-smoothstep(.05,.05+fw.x*1.4,abs(abs(p.x)-3.)))*step(fract(depth/4.+.3),.30);
 float kerb=(1.-smoothstep(.05,.05+fw.x*1.4,abs(abs(p.x)-6.)));
 float zebra=0.;for(int i=0;i<6;i++){float e=min(abs(depth-uCross[i].x-.9),abs(depth-uCross[i].y+.9));zebra=max(zebra,step(e,.62)*avenue*smoothstep(.0,fw.x+.02,abs(fract(p.x/1.1)-.5)-.22));}
 float paint=(dash*.9+lanes*.5+zebra*.34)*avenue*(.5+.5*grit)*exp(-dist*.018)*step(depth,uEnd+4.);
 c=mix(c+mix(vec3(.75,.85,1.),uCyan,.35)*paint*.060+uCyan*kerb*.050*exp(-dist*.02)*step(depth,uEnd),c*(1.-paint*.20-kerb*.16),uLight);
 c=mix(c,hazeAt(d),fogAt(dist,0.)*mix(.86,.92,uLight));
 outColor=vec4(c,1.);}
`;

/** Additive light with no body: year beams, traffic and rain. */
const LIGHT_VERTEX = /* glsl */ `${PRECISION}
layout(location=0) in vec4 aLight;layout(location=1) in vec4 aKind;
${SHARED}
uniform vec3 uTint[9];uniform vec4 uChosen;uniform float uQuiet,uEnd,uPixel,uRain;
out vec2 vAt;out vec3 vColor;flat out float vShape;
void main(){
 vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vAt=q;vShape=aKind.x;vec3 w;float shown=1.;
 if(aKind.x<.5){ /* beam: x, roof, z, tower */
  vec3 foot=aLight.xyz;vec3 side=normalize(cross(vec3(0.,1.,0.),uEye-foot));float up=q.y*.5+.5;
  float mine=abs(aLight.w-uChosen.x)<.5?uChosen.y:0.;float far=length(uEye-foot);
  float half_=max(.34+mine*.55,uPixel*far*1.6);
  w=foot+side*q.x*half_+vec3(0.,up*(30.+mine*26.),0.);
  vColor=mix(uTint[int(aKind.y)],vec3(1.),.35)*(.17*(1.-uChosen.y*uQuiet)+mine*1.25)*smoothstep(.35,1.,uReveal)*mix(1.,.62,fogAt(far,20.));
 }else if(aKind.x<1.5){ /* traffic: lane, phase, speed, direction */
  float run=uEnd+34.;float z=fract(aLight.y+aLight.w*uTime*aLight.z)*run;
  w=vec3(aLight.x,.24,-z+2.);float far=length(uEye-w);
  vec3 side=normalize(vec3(uEye.z-w.z,0.,-(uEye.x-w.x)));float size=max(.10,uPixel*far*1.15);
  w+=side*(q.x*size+aKind.z)+vec3(0.,q.y*size,0.);
  shown=step(aKind.w,uLit*1.5);
  vColor=(aLight.w>0.?mix(uPink,vec3(1.,.10,.06),.45)*1.5:mix(uCyan,vec3(1.),.72)*1.9)*shown*(1.-fogAt(far,0.)*.72)*smoothstep(.1,.7,uReveal);
 }else{ /* rain: a box of drops that follows the visitor */
  vec3 box=vec3(30.,20.,34.);vec3 at=fract(aLight.xyz+vec3(0.,-uTime*aLight.w,0.)-vec3(uEye.x,0.,uEye.z)/box)*box;
  w=vec3(uEye.x-box.x*.5+at.x,at.y,uEye.z-2.5-at.z);float far=length(uEye-w);
  vec3 side=normalize(vec3(uEye.z-w.z,0.,-(uEye.x-w.x)));
  w+=side*q.x*max(.006,uPixel*far*.62)+vec3(q.y*.02,q.y*.44,0.);
  vColor=mix(vec3(.62,.76,1.),uPink,.35*dawnAt(w-uEye))*uRain*(.35+.65*aKind.y)*smoothstep(1.5,7.,far)*(1.-smoothstep(22.,36.,far));
 }
 gl_Position=uMatrix*vec4(w.x,w.y*uMirror,w.z,1.);}
`;
const LIGHT_FRAGMENT = /* glsl */ `${PRECISION}
in vec2 vAt;in vec3 vColor;flat in float vShape;out vec4 outColor;uniform float uLight;
void main(){float a;
 if(vShape<.5){float up=vAt.y*.5+.5;a=(exp(-vAt.x*vAt.x*26.)+.24*exp(-vAt.x*vAt.x*4.))*pow(1.-up,1.6)*smoothstep(0.,.02,up);}
 else if(vShape<1.5){float r=dot(vAt,vAt);a=exp(-r*3.2)*(1.-smoothstep(.7,1.,r));}
 else a=(1.-abs(vAt.y))*(1.-vAt.x*vAt.x);
 outColor=vec4(vColor*a*mix(1.,.5,uLight),1.);}
`;

/** Window grid per quarter: cell width, cell height, lit part of each. */
const CELLS = new Float32Array([
  0.42, 0.58, 0.46, 0.68,
  0.66, 0.54, 0.84, 0.66,
  1.30, 0.62, 0.93, 0.38,
  0.48, 0.64, 0.38, 0.44,
  0.46, 0.54, 0.60, 0.58,
  0.58, 0.64, 0.66, 0.52,
  0.50, 0.58, 0.54, 0.56,
  0.48, 0.60, 0.62, 0.60,
  0.62, 0.74, 0.42, 0.42,
]);

const WHITE: Rgb = [1, 1, 1];
function tintsOf(palette: ScenePalette): Float32Array {
  const source: Record<TintSource, Rgb> = { cyan: palette.cyan, pink: palette.pink, violet: palette.violet, blue: palette.blue, white: WHITE };
  return new Float32Array(DISTRICT_TINTS.flatMap(([from, to, amount]) =>
    [0, 1, 2].map(channel => source[from][channel] * (1 - amount) + source[to][channel] * amount)));
}

function prismGeometry(): { vertices: Float32Array; count: number } {
  const out: number[] = [];
  for (let face = 0; face < 8; face += 1) {
    const a = (face + 7) % 8;
    const quad = [[a, 0, 0], [face, 0, 1], [face, 1, 1], [a, 0, 0], [face, 1, 1], [a, 1, 0]];
    for (const [corner, top, along] of quad) out.push(corner, top, face, along);
  }
  for (let i = 1; i < 7; i += 1) for (const corner of [0, i, i + 1]) out.push(corner, 1, 8, 0);
  return { vertices: new Float32Array(out), count: out.length / 4 };
}

interface Batch { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }

export function createNeopolis(
  model: CityModel,
  plan: CityPlan,
  initial: NeopolisState,
  /** Called after every drawn frame with the camera that drew it, so labels and hit tests stay exact. */
  onFrame?: (view: CityView, aspect: number) => void,
): NeopolisScene {
  let goal = initial;
  let instant = false;

  return {
    grade: { bloom: 0.78, grain: 0.032, vignette: 0.24, exposure: 1.05 },
    revealSeconds: 3.4,
    set(state) { goal = { ...goal, ...state }; },
    setInstant(next) { instant = next; },
    create(gl): SceneProgram {
      const tower = compileProgram(gl, TOWER_VERTEX, TOWER_FRAGMENT);
      const month = compileProgram(gl, MONTH_VERTEX, MONTH_FRAGMENT);
      const world = compileProgram(gl, FULLSCREEN_VERTEX, WORLD_FRAGMENT);
      const light = compileProgram(gl, LIGHT_VERTEX, LIGHT_FRAGMENT);
      const uTower = uniformsOf(gl, tower);
      const uMonth = uniformsOf(gl, month);
      const uWorld = uniformsOf(gl, world);
      const uLightOf = uniformsOf(gl, light);
      const hdr = Boolean(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));

      const batch = (stride: number, attributes: readonly (readonly [number, number])[], data: Float32Array, shape?: Float32Array): Batch => {
        const vao = gl.createVertexArray();
        const buffers: WebGLBuffer[] = [];
        gl.bindVertexArray(vao);
        if (shape) {
          const buffer = gl.createBuffer();
          buffers.push(buffer);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
        }
        const buffer = gl.createBuffer();
        buffers.push(buffer);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        for (const [location, offset] of attributes) {
          gl.enableVertexAttribArray(location);
          gl.vertexAttribPointer(location, 4, gl.FLOAT, false, stride, offset);
          gl.vertexAttribDivisor(location, 1);
        }
        gl.bindVertexArray(null);
        return { vao, buffers, count: data.length / (stride / 4) };
      };

      const prism = prismGeometry();
      const towers = batch(48, [[1, 0], [2, 16], [3, 32]], new Float32Array(plan.parts.flatMap(part => [
        part.x, -part.depth, part.halfW, part.halfD,
        part.y0, part.y1, part.chamfer, part.taper,
        part.tower, part.style, part.seed, plan.towers[part.tower].height,
      ])), prism.vertices);
      const months = batch(16, [[0, 0]], new Float32Array(plan.months.flatMap(item => [item.x, item.halfW, item.height, item.index])));

      const noise = (index: number, salt: number) => {
        const s = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      const beams = plan.towers.flatMap(item => {
        const led = model.towers[item.index].yearsLed;
        const style = plan.districts[item.district].style;
        return led.flatMap((_, i) => [item.x + (i - (led.length - 1) / 2) * 1.1, item.height, -item.depth, item.index, 0, style, 0, 0]);
      });
      const lanes = [-4.6, -3, -1.5, 1.5, 3, 4.6];
      const traffic = Array.from({ length: 96 }, (_, i) => {
        const lane = lanes[i % lanes.length];
        const away = lane > 0 ? 1 : -1;
        const pace = 0.010 + noise(i, 3) * 0.008;
        const phase = noise(i, 1);
        return [-0.24, 0.24].flatMap(offset => [lane, phase, pace, away, 1, 0, offset, noise(i, 7)]);
      }).flat();
      const rain = Array.from({ length: 620 }, (_, i) => [noise(i, 11), noise(i, 12), noise(i, 13), 0.62 + noise(i, 14) * 0.3, 2, noise(i, 15), 0, 0]).flat();
      const beamLights = batch(32, [[0, 0], [1, 16]], new Float32Array(beams));
      const streetLights = batch(32, [[0, 0], [1, 16]], new Float32Array(plan.towers.length ? traffic : []));
      const rainLights = batch(32, [[0, 0], [1, 16]], new Float32Array(rain));
      const empty = gl.createVertexArray();

      const crossings = new Float32Array(12).fill(-9);
      [...new Set(plan.districts.map(district => district.back))].sort((a, b) => a - b).slice(0, 6).forEach((back, i) => {
        crossings[i * 2] = back;
        crossings[i * 2 + 1] = back + CITY.crossStreet;
      });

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
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 4, hdr ? gl.RGBA16F : gl.RGBA8, width, height);
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) {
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

      let base = initial.view;
      let lit = initial.lit;
      let chosen = { index: -9, glow: 0 };
      let hovered = { index: -9, glow: 0 };
      let quarter = { index: -9, glow: 0 };
      let year = { first: -9, last: -9, glow: 0 };
      let quiet = initial.quiet;
      let lastTime = 0;
      let view = base;
      let matrix: Mat4 = new Float32Array(16);
      let tints: { palette: ScenePalette; values: Float32Array } | null = null;

      /** A light that fades out before it moves to the next building. */
      const follow = (state: { index: number; glow: number }, target: number | null, ease: number) => {
        if (target !== null && target !== state.index) return { index: target, glow: state.glow * 0.25 + (1 - state.glow * 0.25) * ease };
        const glow = state.glow + ((target === null ? 0 : 1) - state.glow) * ease;
        return glow < 0.004 && target === null ? { index: -9, glow: 0 } : { index: state.index, glow };
      };
      const styleOf = (district: number | null) => (district === null ? null : plan.districts[district]?.style ?? null);

      const common = (uniform: (name: string) => WebGLUniformLocation | null, frame: SceneFrame, mirror: number) => {
        const { palette } = frame;
        gl.uniformMatrix4fv(uniform('uMatrix'), false, matrix);
        gl.uniform3f(uniform('uEye'), view.eye[0], view.eye[1], view.eye[2]);
        gl.uniform3fv(uniform('uCyan'), palette.cyan);
        gl.uniform3fv(uniform('uPink'), palette.pink);
        gl.uniform3fv(uniform('uViolet'), palette.violet);
        gl.uniform3fv(uniform('uBlue'), palette.blue);
        gl.uniform3fv(uniform('uGround'), palette.background);
        gl.uniform1f(uniform('uTime'), frame.time);
        gl.uniform1f(uniform('uReveal'), frame.reveal);
        gl.uniform1f(uniform('uLight'), palette.light ? 1 : 0);
        gl.uniform1f(uniform('uMirror'), mirror);
        gl.uniform1f(uniform('uLit'), lit);
      };
      const focus = (uniform: (name: string) => WebGLUniformLocation | null, frame: SceneFrame) => {
        if (tints?.palette !== frame.palette) tints = { palette: frame.palette, values: tintsOf(frame.palette) };
        gl.uniform3fv(uniform('uTint'), tints.values);
        gl.uniform4f(uniform('uChosen'), chosen.index, chosen.glow, hovered.index, hovered.glow);
        gl.uniform1f(uniform('uQuiet'), quiet);
      };
      const drawWorld = (frame: SceneFrame, mirror: number, texture: WebGLTexture | null, width: number, height: number) => {
        const aspect = frame.width / frame.height;
        gl.useProgram(world);
        common(uWorld, frame, mirror);
        gl.uniform4f(uWorld('uLens'), aspect / view.focal, 1 / view.focal, view.shiftX, view.shiftY);
        gl.uniform2f(uWorld('uTurn'), Math.sin(view.yaw), Math.cos(view.yaw));
        gl.uniform2f(uWorld('uResolution'), width, height);
        gl.uniform1f(uWorld('uEnd'), plan.end);
        gl.uniform2fv(uWorld('uCross'), crossings);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uWorld('uReflection'), 0);
        gl.bindVertexArray(empty);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST);
      };
      const drawCity = (frame: SceneFrame, mirror: number) => {
        if (months.count) {
          gl.useProgram(month);
          common(uMonth, frame, mirror);
          gl.uniform3f(uMonth('uYear'), year.first, year.last, year.glow);
          gl.bindVertexArray(months.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, months.count);
        }
        if (towers.count) {
          gl.useProgram(tower);
          common(uTower, frame, mirror);
          focus(uTower, frame);
          gl.uniform4fv(uTower('uCell'), CELLS);
          gl.uniform2f(uTower('uQuarter'), quarter.index, quarter.glow);
          gl.bindVertexArray(towers.vao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, prism.count, towers.count);
        }
      };
      const drawLights = (frame: SceneFrame, mirror: number, batches: readonly Batch[]) => {
        gl.useProgram(light);
        common(uLightOf, frame, mirror);
        focus(uLightOf, frame);
        gl.uniform1f(uLightOf('uEnd'), plan.end);
        gl.uniform1f(uLightOf('uPixel'), 2 / (view.focal * frame.height));
        gl.uniform1f(uLightOf('uRain'), frame.palette.light ? 0.05 : 0.115);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        for (const item of batches) {
          if (!item.count) continue;
          gl.bindVertexArray(item.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, item.count);
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      return {
        prepare(frame) {
          const delta = Math.max(0, Math.min(0.1, frame.time - lastTime));
          lastTime = frame.time;
          const ease = (speed: number) => (instant ? 1 : 1 - Math.exp(-delta * speed));
          base = mixView(base, goal.view, ease(2.5));
          lit += (goal.lit - lit) * ease(4.2);
          quiet += (goal.quiet - quiet) * ease(5);
          chosen = follow(chosen, goal.tower, ease(5.5));
          hovered = follow(hovered, goal.hover, ease(11));
          quarter = follow(quarter, styleOf(goal.district), ease(3.4));
          year = {
            first: goal.months?.[0] ?? year.first,
            last: goal.months?.[1] ?? year.last,
            glow: year.glow + ((goal.months ? 1 : 0) - year.glow) * ease(4.2),
          };

          const aspect = frame.width / frame.height;
          const settle = (1 - frame.reveal) ** 3;
          const sway = Math.sin(frame.time * 0.085);
          view = {
            ...base,
            eye: [
              base.eye[0] + frame.pointerX * 0.95 + sway * 0.42,
              base.eye[1] - frame.pointerY * 0.5 + settle * 2.6 + Math.sin(frame.time * 0.061 + 1) * 0.16,
              base.eye[2] + settle * 5,
            ],
            yaw: base.yaw + frame.pointerX * 0.028 + Math.sin(frame.time * 0.053) * 0.008,
          };
          matrix = cityMatrix(view, aspect);

          const target = reflectionTarget(Math.max(8, frame.width >> 1), Math.max(8, frame.height >> 1));
          gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
          gl.viewport(0, 0, target.width, target.height);
          gl.disable(gl.BLEND);
          gl.enable(gl.DEPTH_TEST);
          gl.depthMask(true);
          gl.clearColor(0, 0, 0, 1);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          drawWorld(frame, -1, null, target.width, target.height);
          drawCity(frame, -1);
          drawLights(frame, -1, [beamLights, streetLights]);
          gl.bindVertexArray(null);
          gl.bindTexture(gl.TEXTURE_2D, target.texture);
          gl.generateMipmap(gl.TEXTURE_2D);
          onFrame?.(view, aspect);
        },
        render(frame) {
          drawWorld(frame, 1, reflection?.texture ?? null, frame.width, frame.height);
          gl.bindTexture(gl.TEXTURE_2D, null);
          drawCity(frame, 1);
          drawLights(frame, 1, [beamLights, streetLights, rainLights]);
          gl.bindVertexArray(null);
        },
        isBusy: () => !instant && (
          viewDistance(base, goal.view) > 0.0015
          || Math.abs(lit - goal.lit) > 0.002
          || Math.abs(quiet - goal.quiet) > 0.01
          || Math.abs(chosen.glow - (goal.tower === null ? 0 : 1)) > 0.01
          || Math.abs(hovered.glow - (goal.hover === null ? 0 : 1)) > 0.01
          || Math.abs(quarter.glow - (goal.district === null ? 0 : 1)) > 0.01
          || Math.abs(year.glow - (goal.months ? 1 : 0)) > 0.01
        ),
        dispose() {
          releaseReflection();
          for (const program of [tower, month, world, light]) gl.deleteProgram(program);
          for (const item of [towers, months, beamLights, streetLights, rainLights]) {
            for (const buffer of item.buffers) gl.deleteBuffer(buffer);
            gl.deleteVertexArray(item.vao);
          }
          gl.deleteVertexArray(empty);
        },
      };
    },
  };
}
