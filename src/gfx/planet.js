import * as THREE from 'three';
import { NOISE, HEAT, SHADE } from './glsl.js';

const V = /* glsl */`varying vec3 vD,vW;void main(){vD=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const F = NOISE + HEAT + SHADE + /* glsl */`
varying vec3 vD,vW;
uniform samplerCube uMap;uniform mat3 uRot;uniform vec3 uSun,uSunCol,uC0,uC1,uC2,uSea,uVegC,uGPos,uGCol,uAtmC,uRingN;
uniform float uTime,uGas,uWater,uLava,uIce,uVeg,uCloud,uCity,uAtm,uCrack,uGlow,uRelief,uRing,uCloudTint,uSel,uAmb,uAur,uRed;uniform vec4 uTide;
vec3 rotY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
void main(){
 vec3 d=normalize(vD),N=normalize(uRot*d),L=normalize(uSun-vW),Vv=normalize(cameraPosition-vW);
 vec4 m=textureCube(uMap,d);vec3 T=normalize(cross(abs(d.y)>.99?vec3(1,0,0):vec3(0,1,0),d)),B=cross(d,T);
 vec3 col,em=vec3(0.);float spec=0.,ndl0=dot(N,L);vec3 n=N;
 float eS=ecl(vW,uSun),eL=last(vW,uSun),night=max(smoothstep(.12,-.18,ndl0),1.-eS*eL);
 vec3 SC=uSunCol*eL*mix(vec3(.34,.06,.014)*uRed,vec3(1.),eS);
 if(uGas<.5){
  float e=.0035,hx=textureCube(uMap,d+T*e).r-m.r,hy=textureCube(uMap,d+B*e).r-m.r;
  float tq=dot(N,uTide.xyz),sea=mix(-.08,.66,uWater)+uTide.w*(1.5*tq*tq-.5),land=smoothstep(sea-.002,sea+.006,m.r),k=clamp((m.r-sea)/max(1.-sea,.2),0.,1.);
  n=normalize(uRot*normalize(d-(T*hx+B*hy)/e*uRelief*mix(.0,1.,land)));
  float fine=vn(d*170.)*.5+vn(d*360.)*.5;
  col=mix(uC0,uC1,smoothstep(.15,.75,m.g+(k-.3)*.35));col=mix(col,uC2,smoothstep(.45,.85,k));col*=.8+.4*fine;
  float veg=uVeg*smoothstep(.36,.6,m.g+.12-k*.35-abs(d.y)*.12);
  col=mix(col,uVegC*(.55+.9*fine),veg*.93);
  float sh=smoothstep(sea-.17,sea,m.r);vec3 sc=mix(uSea,uSea*2.4+vec3(.0,.035,.04),sh*sh);
  col=mix(sc,col,land);spec=(1.-land);
  float ic=abs(d.y)+(m.g-.5)*.32+k*.16*land;float ice=smoothstep(1.03-uIce*1.12,1.08-uIce*1.12,ic);
  vec3 icc=vec3(.8,.88,.95)*(.85+.2*fine);
  // 온통 얼어붙은 바다에는 푸른 금이 간다
  if(uIce>.6){float w=smoothstep(.6,1.,uIce),q=vn(d*5.+3.),c1=abs(vn(d*8.+q*2.2)-.5),c2=abs(vn(d*21.+q*3.)-.5);float cr=clamp((1.-smoothstep(.0,.028,c1))+(1.-smoothstep(.0,.04,c2))*.55,0.,1.)*(1.-land*.75);icc=mix(icc*mix(1.,.6+.24*m.b+.12*q,w),vec3(.07,.3,.46),cr*w*.8);}
  col=mix(col,icc,ice);spec*=1.-ice*.85;
  float lv=m.a+(1.-m.r)*.35;float lm=smoothstep(1.12-uLava*.74,1.85-uLava*.72,lv);
  float pulse=.75+.25*sin(uTime*.6+m.g*20.);
  col=mix(col,vec3(.018,.013,.012),uLava*.92);em+=heat(clamp(lm*pulse,0.,1.))*uLava*.6;
  if(uCity>0.){vec3 q=d*150.;float cl=smoothstep(.52,.74,vn(d*13.)*.55+m.g*.5)*land*(1.-ice);
   float pt=smoothstep(.7,.98,vn(q))*.9+smoothstep(.55,.95,vn(d*46.))*.25;em+=vec3(1.,.62,.26)*pt*cl*night*uCity*2.6;}
  if(uGlow>0.){float g=smoothstep(.62,.9,vn(d*60.+uTime*.05))*smoothstep(.45,.65,m.g);em+=vec3(.08,.9,.75)*g*night*uGlow*.7;}
 }else{
  float la=d.y,sway=.045*sin(uTime*.05+la*16.);vec4 g=textureCube(uMap,rotY(d,sway));
  float t=clamp(g.r+(g.a-.5)*.28,0.,1.);
  col=mix(uC0,uC1,smoothstep(.12,.5,t));col=mix(col,uC2,smoothstep(.5,.95,t));
  col=mix(col,uSea,g.g*.86);col*=.82+.36*g.b;
  col=mix(col,col*vec3(.75,.82,.95),smoothstep(.6,1.,abs(la))*.6);
  em+=heat(clamp(uLava*g.a*1.5,0.,1.))*uLava*.5;
  if(uGlow>0.){float q=smoothstep(.72,.95,vn(d*70.+uTime*.12))*smoothstep(.45,.7,g.b);em+=vec3(.1,.8,1.)*q*(.25+night)*uGlow*1.5;}
  if(uIce>.6)col=mix(col,vec3(.7,.82,.9),(uIce-.6)*.8);
 }
 // 균열: 파괴 직전 행성이 갈라진다
 if(uCrack>0.){float c=textureCube(uMap,d).a+vn(d*9.)*.25;float g=smoothstep(1.15-uCrack*1.1,1.35-uCrack*.9,c);em+=heat(g)*uCrack*3.;}
 // 오로라: 태양풍이 자기장을 따라 극 둘레로 쏟아진다
 if(uAur>.001){float an=atan(d.z,d.x),la=abs(d.y),w=.9+.022*sin(an*3.+uTime*.2),b=exp(-pow((la-w)/.034,2.)),k=vn(vec3(cos(an)*9.,sin(an)*9.,uTime*.45)),r=vn(vec3(cos(an)*44.,sin(an)*44.,uTime*1.1));em+=mix(vec3(.06,1.3,.5),vec3(.75,.16,1.2),smoothstep(w-.02,w+.05,la))*b*(.15+2.6*k*k*(.4+r))*(.16+night)*uAur*1.3;}
 float ndl=max(dot(n,L),0.)*smoothstep(-.05,.1,ndl0);
 vec3 H=normalize(L+Vv);float nh=max(dot(N,H),0.),fr=pow(1.-max(dot(N,Vv),0.),5.);
 float a2=.012,D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));
 float shade=1.;
 if(uRing>0.){vec3 c=(modelMatrixInv(vW));float q=dot(L,uRingN);float tt=-dot(vW-uCen(),uRingN)/(abs(q)<.02?.02:q);
  if(tt>0.){float r=length(vW-uCen()+L*tt)/uRad();if(r>1.3&&r<2.3)shade=1.-.62*smoothstep(1.3,1.4,r)*smoothstep(2.3,2.2,r)*(.6+.4*sin(r*40.));}}
 vec3 lit=col*SC*ndl*shade;
 lit+=SC*spec*min(D,60.)*(.02+.98*pow(1.-max(dot(Vv,H),0.),5.))*max(ndl0,0.)*.32;
 if(uCloud>0.&&uGas<.5){vec3 cd=rotY(d,uTime*.006);float th=1.-uCloud*.78;
  float c=smoothstep(th,th+.26,textureCube(uMap,cd).b);
  vec3 Ld=normalize(transpose(uRot)*L);float cs=smoothstep(th,th+.26,textureCube(uMap,normalize(cd+rotY(Ld,uTime*.006)*.022)).b);
  lit*=1.-.55*cs;float den=smoothstep(0.,1.,c);
  vec3 cc=mix(vec3(1.),uAtmC*1.3+.25,uCloudTint);
  float cl=smoothstep(-.12,.65,ndl0)*(1.-.42*cs*(1.-c*.4));
  vec3 sunset=mix(vec3(1.,.42,.2),vec3(1.),smoothstep(-.05,.4,ndl0));
  lit=mix(lit,cc*SC*cl*sunset*.86,den*.93);em*=1.-den*.8*(1.-uLava);}
 lit+=col*uAmb*(.35+.65*max(dot(N,Vv),0.));
 vec3 Lg=normalize(uGPos-vW);lit+=(col*max(dot(n,Lg)*.8+.2,0.)+pow(max(dot(N,normalize(Lg+Vv)),0.),60.)*spec*.5)*uGCol;
 float rim=pow(1.-max(dot(N,Vv),0.),2.6);
 lit+=uAtmC*rim*uAtm*(smoothstep(-.25,.55,ndl0)*1.1+.015)*(SC*.75+uSunCol*eL*.25)*.42;
 lit=mix(lit,lit+vec3(1.,.82,.5)*rim*1.2,uSel);
 gl_FragColor=vec4(lit+em,1.);}`;
// 고리 그림자 계산에 필요한 중심과 반지름은 유니폼으로 받는다
const FRAG = F.replace('vec3 c=(modelMatrixInv(vW));', '').replaceAll('uCen()', 'uCenter').replaceAll('uRad()', 'uRadius').replace('uRingN;', 'uRingN,uCenter;').replace('uAmb,uAur', 'uAmb,uRadius,uAur');

const AV = V;
const AF = NOISE + /* glsl */`varying vec3 vD,vW;uniform vec3 uCenter,uSun,uAtmC,uSunCol,uRingN;uniform float uRadius,uAtm,uAur,uTime,uFront;
void main(){vec3 rd=normalize(vW-cameraPosition),oc=cameraPosition-uCenter;float b=dot(oc,rd);
 vec3 p=oc-rd*b;float h=length(p)/uRadius;if(h<.985)discard;
 vec3 n=normalize(p),L=normalize(uSun-uCenter);float s=dot(n,L);
 float x=max(h-1.,0.)/.16,den=exp(-x*7.)*smoothstep(1.,.55,x)*smoothstep(.985,1.004,h);
 float day=smoothstep(-.42,.5,s);vec3 c=mix(vec3(1.,.36,.12),uAtmC,smoothstep(-.18,.32,s));
 float fw=pow(max(dot(rd,L),0.),6.)*1.6;
 c*=uSunCol*smoothstep(uFront-1.2,uFront+1.2,length(uSun-uCenter))*den*(day*.8+fw*smoothstep(-.6,.2,s)*.5)*uAtm;
 if(uAur>.001){float la=abs(dot(n,uRingN)),k=vn(vec3(n.xz*15.,uTime*.4)),r=vn(vec3(n.xz*60.,uTime*1.3));c+=mix(vec3(.05,1.15,.45),vec3(.8,.12,.9),smoothstep(.05,.5,x))*exp(-pow((la-.87)/.085,2.))*smoothstep(0.,.06,x)*exp(-x*3.4)*k*(.35+r)*(1.15-day*.7)*uAur*2.1;}
 gl_FragColor=vec4(c,1.);}`;

const RF = NOISE + SHADE + /* glsl */`varying vec3 vD,vW;uniform vec3 uCenter,uSun,uSunCol,uRC;uniform float uRadius,uAlpha,uIn,uOut,uTime,uDense,uGap;
void main(){float r=length(vD.xz),x=(r-uIn)/(uOut-uIn);if(x<0.||x>1.)discard;
 float b=vn(vec3(r*16.,1.,2.))*.5+vn(vec3(r*61.,4.,2.))*.32+vn(vec3(r*190.,9.,2.))*.18;
 float gap=1.-.94*smoothstep(.02,.008,abs(x-.62)/max(uGap,.01))-.6*smoothstep(.008,.003,abs(x-.86));
 float a=smoothstep(0.,.06,x)*smoothstep(1.,.97,x)*mix(.12,1.,smoothstep(.12,.3,x))*(.28+1.05*b)*gap;
 vec3 L=normalize(uSun-vW),oc=vW-uCenter;float q=dot(oc,L);float cl=length(oc-L*q)/uRadius;
 float sh=q<0.?smoothstep(.95,1.04,cl):1.;
 vec3 Vv=normalize(cameraPosition-vW);float back=pow(max(dot(-Vv,L),0.),4.);
 float gr=vn(vec3(vD.xz*140.,1.));
 vec3 c=uRC*(.62+.6*b)*(.8+.4*gr)*uSunCol*ecl(vW,uSun)*last(vW,uSun)*(sh*(.62+back*1.1)+.012);
 gl_FragColor=vec4(c,clamp(a*uDense,0.,1.)*uAlpha);}`;

const col = v => new THREE.Color(v);
const geo = [new THREE.SphereGeometry(1, 96, 64), new THREE.SphereGeometry(1.16, 64, 48)];
// r: 그림자를 만드는 별의 크기(보이는 것보다 작게 잡아 그림자가 또렷하다), front: 마지막 빛이 지나가는 거리
export const SUN = { pos: new THREE.Vector3(), col: new THREE.Color(1, .95, .86), r: { value: .9 }, front: { value: -99 } };
export const GLIGHT = { pos: new THREE.Vector3(0, 40, -50), col: new THREE.Color(.05, .055, .07) }; // 거인이 내는 빛
const T = { value: 0 };
export const planetTime = T;

export function planetMaterial(o) {
  const u = {
    uMap: { value: o.map }, uRot: { value: new THREE.Matrix3() }, uSun: { value: SUN.pos }, uSunCol: { value: SUN.col }, uTime: T,
    uC0: { value: col(o.c[0]) }, uC1: { value: col(o.c[1]) }, uC2: { value: col(o.c[2]) }, uSea: { value: col(o.sea ?? '#03172e') }, uVegC: { value: col(o.veg ?? '#1d3d14') },
    uAtmC: { value: col(o.atm ?? '#5c9dff') }, uRingN: { value: new THREE.Vector3(0, 1, 0) }, uCenter: { value: new THREE.Vector3() }, uRadius: { value: 1 }, uGPos: { value: GLIGHT.pos }, uGCol: { value: GLIGHT.col },
    uOcc: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uSunR: SUN.r, uFront: SUN.front, uTide: { value: new THREE.Vector4(1, 0, 0, 0) },
  };
  const num = { uGas: 0, uWater: 0, uLava: 0, uIce: 0, uVeg: 0, uCloud: 0, uCity: 0, uAtm: 0, uCrack: 0, uGlow: 0, uRelief: .1, uRing: 0, uCloudTint: 0, uSel: 0, uAmb: .012, uAur: 0, uRed: 0 };
  for (const k in num) u[k] = { value: o[k] ?? num[k] };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: FRAG });
}
export function makeAir(u) {
  const air = new THREE.Mesh(geo[1], new THREE.ShaderMaterial({ vertexShader: AV, fragmentShader: AF, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uCenter: u.uCenter, uSun: u.uSun, uSunCol: u.uSunCol, uAtmC: u.uAtmC, uRadius: u.uRadius, uAtm: u.uAtm, uRingN: u.uRingN, uAur: u.uAur, uTime: T, uFront: SUN.front } })); air.renderOrder = 9; return air;
}
export function makePlanet(o) {
  const g = new THREE.Group(), mat = o.mat ?? planetMaterial(o), ball = new THREE.Mesh(o.geo ?? geo[0], mat), u = mat.uniforms, air = makeAir(u);
  g.add(ball, air); g.userData = { ball, air, u, mat };
  return g;
}
export function makeRing(u, { color = '#d8c4a0', inner = 1.3, outer = 2.3, alpha = 1, dense = 1 } = {}) {
  const q = new THREE.RingGeometry(inner, outer, 160, 1); q.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: RF, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uCenter: u.uCenter, uRadius: u.uRadius, uSun: u.uSun, uSunCol: u.uSunCol, uOcc: u.uOcc, uSunR: SUN.r, uFront: SUN.front, uRC: { value: col(color) }, uAlpha: { value: alpha }, uIn: { value: inner }, uOut: { value: outer }, uTime: T, uDense: { value: dense }, uGap: { value: 1 } } }));
  m.renderOrder = 10; return m;
}
