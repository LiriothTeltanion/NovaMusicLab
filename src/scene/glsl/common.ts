/** Shared GLSL. Every chunk is plain ES 3.00 without the version line, which `compileProgram` adds. */

export const PRECISION = /* glsl */ `precision highp float;precision highp int;`;

/** Value noise and two fractal sums: cheap, seamless enough for haze, water and rock. */
export const NOISE = /* glsl */ `
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
`;

/** One triangle that covers the screen; `vUv` runs 0..1. */
export const FULLSCREEN_VERTEX = /* glsl */ `
out vec2 vUv;
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}
`;

/** 13-tap downsample. The first level also applies a soft threshold and tames single hot pixels. */
export const DOWNSAMPLE_FRAGMENT = /* glsl */ `${PRECISION}
in vec2 vUv;out vec4 outColor;uniform sampler2D uSource;uniform vec2 uTexel;uniform float uThreshold;
vec3 tap(vec2 o){return min(texture(uSource,vUv+o*uTexel).rgb,vec3(24.));}
void main(){
 vec3 c=tap(vec2(0))*.125;
 c+=(tap(vec2(-1,-1))+tap(vec2(1,-1))+tap(vec2(-1,1))+tap(vec2(1,1)))*.125;
 c+=(tap(vec2(-2,-2))+tap(vec2(2,-2))+tap(vec2(-2,2))+tap(vec2(2,2)))*.03125;
 c+=(tap(vec2(-2,0))+tap(vec2(2,0))+tap(vec2(0,-2))+tap(vec2(0,2)))*.0625;
 if(uThreshold>0.){float l=max(c.r,max(c.g,c.b));float k=max(l-uThreshold,0.);k=k*k/(k+.35);c*=k/max(l,1e-4);}
 outColor=vec4(c,1.);}
`;

/** 9-tap tent, added level by level, so the glow widens smoothly instead of in rings. */
export const UPSAMPLE_FRAGMENT = /* glsl */ `${PRECISION}
in vec2 vUv;out vec4 outColor;uniform sampler2D uSource;uniform vec2 uTexel;
vec3 tap(vec2 o){return texture(uSource,vUv+o*uTexel).rgb;}
void main(){
 vec3 c=tap(vec2(0))*4.;
 c+=(tap(vec2(-1,0))+tap(vec2(1,0))+tap(vec2(0,-1))+tap(vec2(0,1)))*2.;
 c+=tap(vec2(-1,-1))+tap(vec2(1,-1))+tap(vec2(-1,1))+tap(vec2(1,1));
 outColor=vec4(c/16.*.82,1.);}
`;

/** Glow, filmic curve, a little lens fringe at the corners, vignette and grain; light themes skip the night grade. */
export const COMPOSITE_FRAGMENT = /* glsl */ `${PRECISION}${NOISE}
in vec2 vUv;out vec4 outColor;uniform sampler2D uScene,uBloom;uniform vec2 uResolution;uniform vec4 uGrade;uniform float uTime,uLight;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec2 q=vUv-.5;float r2=dot(q,q);vec2 fringe=q*r2*.006*(1.-uLight);
 vec3 c=vec3(texture(uScene,vUv+fringe).r,texture(uScene,vUv).g,texture(uScene,vUv-fringe).b);
 c+=texture(uBloom,vUv).rgb*uGrade.x;
 c*=uGrade.w;
 vec3 night=aces(c*.92);
 c=mix(night,clamp(c,0.,1.),uLight);
 c=pow(c,vec3(1./2.2));
 c*=1.-uGrade.z*smoothstep(.18,.72,r2*1.6);
 float n=hash21(vUv*uResolution+fract(uTime*7.)*61.)-.5;
 c+=n*uGrade.y*(1.-uLight*.6);
 outColor=vec4(c,1.);}
`;
