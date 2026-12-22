// 블랙홀과 화이트홀. 화면 한 칸마다 빛의 경로를 적분해 강착원반과 중력렌즈를 그린다.
import * as THREE from 'three';
import { NOISE } from './glsl.js';
const geo = new THREE.SphereGeometry(1, 32, 24);
export function makeHole(skyCube, white, steps = 56) {
  const u = { uSky: { value: skyCube }, uC: { value: new THREE.Vector3() }, uRs: { value: 1 }, uTime: { value: 0 }, uAct: { value: 1 }, uA: { value: 1 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.BackSide, defines: { STEPS: steps, WHITE: white ? 1 : 0 },
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + /* glsl */`varying vec3 vW;uniform samplerCube uSky;uniform vec3 uC;uniform float uRs,uTime,uAct,uA;
vec4 disk(vec3 p,vec3 rd){float r=length(p.xz);float x=(r-2.5)/6.5;if(x<0.||x>1.)return vec4(0.);
 float a=atan(p.z,p.x),w=uTime*(WHITE==1?-.5:2.6)/pow(r,1.5)*2.6;
 #if WHITE==1
 float n=fbm(vec3(cos(a)*3.+r*.4,sin(a)*3.,r*1.1-uTime*1.6),5);
 vec3 c=mix(vec3(.75,.95,1.4),vec3(.12,.36,1.),x);float d=pow(1.-x,1.4)*smoothstep(.3,.8,n)*1.5;return vec4(c*d*.95,d*.6);
 #else
 float c1=cos(a+w),s1=sin(a+w);
 float n=fbm(vec3(c1*r*.55,s1*r*.55,r*2.6),5)*.65+vn(vec3(r*9.,c1*2.,s1*2.))*.45;
 float d=smoothstep(0.,.08,x)*pow(1.-x,1.8)*(.25+1.5*n*n);
 vec3 v=normalize(vec3(-p.z,0.,p.x));float dop=1./(1.+dot(v,rd)*.52);dop=dop*dop*dop;
 vec3 c=mix(vec3(1.5,1.15,.8),vec3(1.1,.34,.07),smoothstep(0.,.55,x));return vec4(c*d*dop*1.05,clamp(d*1.5,0.,1.));
 #endif
}
void main(){
 vec3 ro=(cameraPosition-uC)/uRs,rd=normalize(vW-cameraPosition);float R=14.;
 float b=dot(ro,rd),c=dot(ro,ro)-R*R,h=b*b-c;if(h<0.)discard;float t=max(-b-sqrt(h),0.);
 vec3 p=ro+rd*t,v=rd,L=cross(p,v);float h2=dot(L,L),imp=sqrt(h2);
 vec3 acc=vec3(0.);float tr=1.;bool in_=false;vec3 glow=vec3(0.);
 for(int i=0;i<STEPS;i++){float r2=dot(p,p),r=sqrt(r2);float dt=clamp(r*.16,.05,1.3);
  vec3 a=-1.5*h2*p/(r2*r2*r);
  #if WHITE==1
  a=-a*.55;glow+=vec3(.55,.8,1.3)*dt*.045/(r2*.8+.25);
  #endif
  vec3 q=p+v*dt;v+=a*dt;
  if(p.y*q.y<0.){vec3 k=mix(p,q,p.y/(p.y-q.y));vec4 d=disk(k,normalize(v));acc+=tr*d.rgb*uAct;tr*=1.-d.a*uAct;}
  p=q;
  #if WHITE==1
  if(dot(p,p)<.9){acc+=tr*vec3(2.2,2.7,3.6);tr=0.;in_=true;break;}
  #else
  if(dot(p,p)<1.){in_=true;break;}
  #endif
  if(r>R+.5&&dot(p,v)>0.)break;}
 vec3 dir=normalize(v);vec3 sky=in_?vec3(0.):textureCube(uSky,dir).rgb;
 if(!in_){vec3 g=dir*95.,id=floor(g);float s=h31(id);vec3 f=fract(g)-.5;sky+=step(.985,s)*exp(-dot(f,f)*26.)*vec3(.9,.95,1.)*1.2;}
 float edge=smoothstep(7.4,3.6,imp);
 #if WHITE==0
 glow=vec3(1.,.6,.28)*exp(-pow((imp-2.62)*5.5,2.))*.3;
 #endif
 vec3 col=acc+tr*sky+glow*uAct;float al=in_?1.:max(edge,clamp(1.-tr,0.,1.));
 gl_FragColor=vec4(col,al*uA);}` }));
  m.renderOrder = 9; m.userData.u = u; return m;
}
