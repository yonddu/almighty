// 행성 표면과 하늘을 큐브맵에 한 번만 굽는다. 매 프레임 비싼 노이즈를 다시 계산하지 않기 위한 것.
import * as THREE from 'three';
import { NOISE } from './glsl.js';
import earthUrl from '../assets/earth.png?inline';

const FACE = /* glsl */`
uniform int uFace;varying vec2 vUv;
vec3 faceDir(){vec2 p=vUv*2.-1.;vec3 d;
 if(uFace==0)d=vec3(1.,-p.y,-p.x);else if(uFace==1)d=vec3(-1.,-p.y,p.x);
 else if(uFace==2)d=vec3(p.x,1.,p.y);else if(uFace==3)d=vec3(p.x,-1.,-p.y);
 else if(uFace==4)d=vec3(p.x,-p.y,1.);else d=vec3(-p.x,-p.y,-1.);return normalize(d);}`;
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

const PLANET = /* glsl */`
uniform int uKind;uniform float uSeed,uModern;uniform sampler2D uEarth;
vec2 crater(vec3 p){ // x 높이, y 가장자리 광조
 vec3 i=floor(p),f=fract(p);float h=0.,r=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),o=h33(i+g);
  float R=.18+.3*o.x*o.y,d=length(g+o-f)/R;
  if(d<1.6){h+=(d<1.?(d*d-1.)*.9:0.)+.45*exp(-pow((d-1.)*5.,2.));r+=exp(-pow((d-1.)*4.,2.));}}
 return vec2(h,r);}
void main(){
 vec3 d=faceDir(),s=d+uSeed*13.7;vec4 o=vec4(0.);
 vec3 w=vec3(fbm(s*1.7+3.,4),fbm(s*1.7+9.,4),fbm(s*1.7+17.,4))-.5;
 if(uKind<=3||uKind==8){
  float base=fbm(s*1.35+w*1.3,9),mt=ridge(s*3.1+w*1.6,7);
  float h=smoothstep(.22,.78,base)*.72+mt*mt*.3*smoothstep(.42,.6,base);
  if(uKind==0||uKind==8){vec2 c=crater(s*2.3)*.5+crater(s*5.+4.)*.34+crater(s*11.+8.)*.2+crater(s*24.+1.)*.1;
   h=h*.55+.25+c.x*.26;o.g=fbm(s*2.+w,6)*.7+c.y*.3;}
  if(uKind==3){vec2 c=crater(s*3.)*.3+crater(s*9.)*.18;h+=c.x*.12;}
  if(uKind==2){
   vec2 uv=vec2(atan(d.z,-d.x)/6.2831853,asin(clamp(d.y,-1.,1.))/3.14159265+.5);
   uv+=(vec2(fbm(d*24.,4),fbm(d*24.+5.,4))-.5)*.006;
   float e=texture2D(uEarth,fract(uv)).r*2.-1.;e+=(fbm(d*20.,6)-.5)*.1;
   float land=.5+e*.24+max(e,0.)*(mt*mt*.42-.06)+(fbm(d*7.,7)-.5)*.1*smoothstep(0.,.15,abs(e));
   if(e<0.)land=.5+e*.34+(fbm(d*9.,6)-.5)*.1*smoothstep(0.,.2,-e);
   h=mix(h,land,uModern);}
  o.r=h;
  if(uKind!=0&&uKind!=8){float la=abs(d.y);
   o.g=fbm(s*2.6+w*1.2,7)*.75+.25*(uKind==2?(.5+.5*cos(la*11.5))*(1.-.4*la):.5);}
  float cr=ridge(s*4.6+w*2.2,6);o.a=pow(cr,5.)*2.2;
  // 구름: 위도대로 늘어지고 소용돌이치게 뒤튼 노이즈
  vec3 q=d;float sw=(fbm(d*2.2+uSeed,4)-.5)*1.5;q.xz=mat2(cos(sw),sin(sw),-sin(sw),cos(sw))*q.xz;
  vec3 cw=vec3(fbm(q*3.+2.,5),fbm(q*3.+6.,5),fbm(q*3.+11.,5))-.5;
  o.b=fbm(q*vec3(2.4,4.6,2.4)+cw*1.25+uSeed,9);
  if(uKind==1)o.b=fbm(q*vec3(1.2,5.,1.2)+cw*3.,8);
 }else{
  float la=d.y,turb=uKind==4?.17:uKind==5?.05:.05,bands=uKind==4?9.5:uKind==5?13.:uKind==6?3.:5.;
  vec3 a=s*vec3(1.5,7.,1.5);
  vec3 f=vec3(fbm(a+w*2.,5),fbm(a+5.,5),fbm(a+11.,5))-.5;
  vec3 g=vec3(fbm(a*2.1+f*5.,6),fbm(a*2.1+f*5.+4.,6),0.)-.5;
  float y=la+g.x*turb*.55+f.y*turb*.6;
  float storm=0.;
  vec3 sc=normalize(uKind==4?vec3(.62,-.36,.7):vec3(-.5,-.28,.82));
  vec3 e=d-sc;e.y*=uKind==4?2.:2.3;float sd=length(e);
  if(uKind==4||uKind==7){float R=uKind==4?.25:.17;storm=smoothstep(R,R*.55,sd);
   y+=.09*exp(-pow((sd-R)*9.,2.))*sign(d.y-sc.y);
   float ang=atan(e.y,length(e.xz)*sign(dot(e,vec3(sc.z,0.,-sc.x))))+sd*34.;storm*=.72+.28*sin(ang*2.+g.x*6.);}
  o.r=.5+.32*sin(y*bands*3.14159)+.2*sin(y*bands*7.3+1.)+g.y*(uKind==4?.7:.16)+(fbm(vec3(y*42.,uSeed,1.),4)-.5)*.35;
  o.g=storm;o.b=fbm(s*vec3(3.,16.,3.)+f*6.,8);o.a=fbm(s*vec3(5.,22.,5.)+g*9.,8);
 }
 gl_FragColor=o;}`;

const SKY = /* glsl */`uniform float uS;uniform vec3 uTA,uTB;
void main(){vec3 d=faceDir(),D=d,o=uS*vec3(1.7,-.93,2.31);vec3 n=normalize(vec3(.35+sin(uS*2.)*.7,.86,-.36+sin(uS*3.1)*.6));float b=dot(d,n);
 vec3 w=vec3(fbm(d*2.2+o,6),fbm(d*2.2+5.+o,6),fbm(d*2.2+11.+o,6))-.5;
 float band=exp(-pow((b+w.x*.28)*3.1,2.)),core=exp(-pow(acos(clamp(dot(d,normalize(vec3(-.55,.0,-.83))),-1.,1.))*1.15,2.));
 float dust=smoothstep(.46,.72,fbm(d*5.2+w*2.6+o,8))*exp(-pow((b+w.y*.14)*7.,2.));
 float cl=pow(fbm(d*3.6+w*2.4+2.+o,8),2.2)*2.2;
 vec3 c=vec3(.0022,.003,.0062);
 c+=band*cl*mix(vec3(.035,.05,.1),vec3(.13,.1,.08),core)*(.55+1.3*core);
 c*=1.-.86*dust;
 float neb=smoothstep(uS>.5?.4:.52,.85,fbm(d*2.6+w*3.+21.+o,8));
 c+=neb*(uTA*smoothstep(.1,.8,d.x+w.y)+uTB*smoothstep(0.,.9,-d.x+w.z))*1.1;
 gl_FragColor=vec4(c,1.);}`;

let quad, cam, earthTex;
const mats = {};
function pass(renderer, target, frag, uniforms, key) {
  if (!quad) { quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; cam = new THREE.Camera(); }
  const m = mats[key] ??= new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: NOISE + FACE + frag, uniforms: { uFace: { value: 0 } }, depthTest: false, depthWrite: false });
  for (const k in uniforms) (m.uniforms[k] ??= {}).value = uniforms[k];
  quad.material = m;
  const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
  for (let f = 0; f < 6; f++) { m.uniforms.uFace.value = f; renderer.setRenderTarget(target, f); renderer.render(quad, cam); }
  renderer.autoClear = ac; renderer.setRenderTarget(old);
}
export const cubeTarget = size => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
export const loadBakeAssets = async () => { earthTex = await new THREE.TextureLoader().loadAsync(earthUrl); earthTex.wrapS = THREE.RepeatWrapping; earthTex.generateMipmaps = false; earthTex.minFilter = THREE.LinearFilter; };
export const bakeCube = pass;
export const bakePlanet = (r, target, { kind, seed = 1, modern = 0 }) => pass(r, target, PLANET, { uKind: kind, uSeed: seed, uModern: modern, uEarth: earthTex }, 'planet');
const tint = (h, k) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(k); };
export const bakeSky = (r, target, s = {}) => pass(r, target, SKY, { uS: s.seed ?? 0, uTA: s.seed ? tint(s.a, .2) : new THREE.Vector3(.075, .018, .035), uTB: s.seed ? tint(s.b, .17) : new THREE.Vector3(.008, .042, .055) }, 'sky');
