// 블랙홀과 화이트홀. 화면 한 칸마다 빛의 경로를 거꾸로 적분해 강착원반과 중력렌즈를 그린다.
// 길이는 슈바르츠실트 반지름이 1 이다. 함께 떨어지는 눈으로 보면 지평선을 넘어서도 식이 끊기지 않는다.
import * as THREE from 'three';
import { NOISE } from './glsl.js';
const geo = new THREE.SphereGeometry(1, 32, 24);
export function makeHole(skyCube, white, steps = 56) {
  const u = { uSky: { value: skyCube }, uC: { value: new THREE.Vector3() }, uRs: { value: 1 }, uJet: { value: 0 }, uTime: { value: 0 }, uAct: { value: 1 }, uA: { value: 1 },
    // uFall: 떨어지는 눈(1), 멈춰 선 눈(0), 뿜어져 나오는 눈(-1) / uDive: 화면을 통째로 맡는 정도 / uMem: 지평선 막의 밝기 / uSun: 별이 있는 쪽 / uEdge: 어둠의 가장자리가 놓인 각
    uFall: { value: 0 }, uDive: { value: 0 }, uMem: { value: 0 }, uSun: { value: new THREE.Vector4(0, 1, 0, 0) }, uEdge: { value: 1.6 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.BackSide, defines: { STEPS: steps, WHITE: white ? 1 : 0 },
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + /* glsl */`varying vec3 vW;uniform samplerCube uSky;uniform vec3 uC;uniform vec4 uSun;uniform float uRs,uJet,uTime,uAct,uA,uFall,uDive,uMem,uEdge;
// 빛의 진동수가 D 배가 될 때의 빛깔과 밝기
vec3 shift(vec3 c,float D){float k=clamp(log2(max(D,1e-3)),-3.5,3.);return c*vec3(exp(-k*.6),1.,exp(k*.62))*clamp(pow(max(D,0.),1.7),0.,9.);}
float vein(vec3 p,float k){return pow(1.-abs(vn(p)*2.-1.),k);}
vec4 disk(vec3 p,vec3 rd){float r=length(p.xz),x=(r-2.5)/6.5;if(r<1.02||x>1.)return vec4(0.);
 float a=atan(p.z,p.x);
 #if WHITE==1
 // 거꾸로 도는 원반. 안에서 솟은 빛이 바깥으로 풀려 나가며 푸른빛에서 금빛, 붉은빛으로 식는다
 float y=(r-1.05)/7.6;if(y>1.)return vec4(0.);float w=-uTime*1.5/pow(r,1.5),q=log(r)*3.4-uTime*.55;vec3 s=vec3(cos(a+w+q*.5)*1.5,sin(a+w+q*.5)*1.5,q);
 float n=fbm(s*1.7,5),f=vein(vec3(s.xy*2.6+n,q*1.5),5.),k=vein(vec3(s.xy*6.+n*2.,q*4.),12.);
 vec3 c=mix(vec3(.8,1.05,1.7),vec3(1.5,.95,.45),smoothstep(.05,.4,y));c=mix(c,vec3(1.1,.28,.1),smoothstep(.35,.95,y));
 float d=pow(1.-y,2.)*smoothstep(0.,.05,y)*(.12+1.5*n*n*n+.9*f*n);return vec4(c*(d*.8+k*pow(1.-y,2.)*.9*n),clamp(d*.5,0.,.8));
 #else
 if(x<0.){if(uDive<.01)return vec4(0.);
  // 안정된 궤도의 끝. 가스가 가는 줄기로 나뉘어 떨어지며 붉게 저문다
  float q=2.5-r,s=a*2.+uTime*3.2+5.5*pow(q,1.25),n=vn(vec3(cos(s)*2.,sin(s)*2.,r*3.-uTime*1.4)),f=pow(.5+.5*sin(s*2.+n*4.),5.)*(.3+n),g=sqrt(max(1.-1./r,0.));
  return vec4(vec3(1.5,.62*g+.12,.32*g*g)*f*g*g*1.7*uDive,f*g*.6*uDive);}
 float w=uTime*6.76/pow(r,1.5),c1=cos(a+w),s1=sin(a+w);
 float n=fbm(vec3(c1*r*.55,s1*r*.55,r*2.6),5)*.65+vn(vec3(r*9.,c1*2.,s1*2.))*.45;
 float d=smoothstep(0.,.08,x)*pow(1.-x,1.8)*(.25+1.5*n*n);if(uDive>.01)d*=mix(1.,.45+1.15*vein(vec3(r*26.,c1*1.4,s1*1.4),4.),uDive*.8);
 vec3 v=normalize(vec3(-p.z,0.,p.x));float dop=1./(1.+dot(v,rd)*.52);dop=dop*dop*dop;
 vec3 c=mix(vec3(1.5,1.15,.8),vec3(1.1,.34,.07),smoothstep(0.,.55,x));return vec4(c*d*dop*1.05,clamp(d*1.5,0.,1.));
 #endif
}
// 지평선의 막. 가까이 갈수록 더 잔 결이 드러나, 끝없이 다가가는 느낌을 준다
float hair(vec3 p,float k){return pow(1.-min(abs(vn(p)-vn(RM*p+19.7))*1.9,1.),k);}
float silk(vec3 n,float k){float a=exp2(k);vec3 w=(vec3(vn(n*4.+uTime*.05),vn(n*4.+9.),vn(n*4.+17.-uTime*.04))-.5)*.6/a;return hair((n+w)*a*3.4+k*7.,17.)+.45*hair((n-w)*a*7.6+k*5.+3.,28.);}
float web(vec3 n,float d){float s=log2(1.5/(min(d,.5)+.006)),k=floor(s);return mix(silk(n,k),silk(n,k+1.),smoothstep(0.,1.,s-k));}
void main(){
 vec3 ro=(cameraPosition-uC)/uRs,rd=normalize(vW-cameraPosition);float R=14.,r0=length(ro);vec3 e=ro/r0;float b=dot(ro,rd),c=r0*r0-R*R,h=b*b-c;if(h<0.)discard;float t=max(-b-sqrt(h),0.);
 // 공간이 강물처럼 안으로 흐르는 빠르기. 지평선에서 빛의 빠르기가 되고 그 안에서는 더 빠르다
 float be=uFall/sqrt(r0),ca=dot(rd,e),E=1.+be*ca,D=1./max(E,.02);bool lost=r0<1.&&E<=.02;
 vec3 p=ro+rd*t,v=normalize(rd+e*be),L=cross(p,v);float h2=dot(L,L),imp=sqrt(h2);
 // 안에서 본 빛은 충돌 매개변수가 2.598 보다 작을 때만 바깥 하늘에서 온 것이다
 bool esc=r0<1.5&&E>.02&&ca+be>0.&&r0*sqrt(max(1.-ca*ca,0.))<2.598*E;
 vec3 acc=vec3(0.);float tr=1.;bool in_=lost;vec3 glow=vec3(0.),hit=e;
 float r2=dot(p,p),r=sqrt(r2);vec3 a=-1.5*h2*p/(r2*r2*r);
 if(!lost)for(int i=0;i<STEPS;i++){float dt=clamp(r*.16,mix(.05,.004,uDive),1.3);if(uDive>.01){if(r>1.2&&r<2.4)dt=min(dt,.16);dt=min(dt,max(.25*r2*r2/h2,r*.03));}
  vec3 vh=v+a*dt*.5,q=p+vh*dt;float q2=dot(q,q),qr=sqrt(q2);a=-1.5*h2*q/(q2*q2*qr);v=vh+a*dt*.5;
  #if WHITE==1
  // 위아래로 뿜는 빛
  float y=abs(q.y),j=dot(q.xz,q.xz);glow+=(vec3(.4,.7,1.5)*exp(-j/(.05+.06*y*y))*exp(-y*.36)*(.55+.75*vn(vec3(q.xz*1.5,y*2.2-uTime*4.)))*.42+vec3(.35,.55,1.)*.011/(q2*.7+.3))*dt;
  #else
  // 삼키는 동안 극에서 뿜는 제트. 원반이 삼키지 못한 가스가 자기장에 감겨 빛에 가까운 빠르기로 나간다
  if(uJet>.01&&r>1.3){float y=abs(q.y),j=dot(q.xz,q.xz);glow+=uJet*(vec3(.5,.78,1.7)*exp(-j/(.03+.026*y*y))*(.5+1.1*vn(vec3(q.xz*1.8,y*1.7-uTime*7.)))+vec3(.35,.4,1.1)*exp(-j/(.2+.09*y*y))*.22)*exp(-y*.16)*smoothstep(.9,2.2,y)*dt*.95;}
  #endif
  if(p.y*q.y<0.){vec3 k=mix(p,q,p.y/(p.y-q.y));vec4 d=disk(k,normalize(v));acc+=tr*d.rgb*uAct*(1.-.45*uDive);tr*=1.-d.a*uAct;}
  // 안에서 바깥을 돌아볼 때, 방금 지나온 막이 하늘 앞에 어린다
  if(uMem>.01&&r<1.&&qr>=1.){vec3 k=normalize(mix(p,q,(1.-r)/(qr-r)));float g=web(k,length(k-ro));acc+=tr*mix(vec3(1.5,.5,.16),vec3(.5,.9,1.9),g*.6)*g*uMem*.55*exp(-(1.-r0)*4.5)*smoothstep(.02,.4,E);}
  if(q2<1.&&dot(q,v)<0.){hit=normalize(r>1.?mix(p,q,(r-1.)/max(r-qr,1e-4)):q);in_=!esc;p=q;break;}
  p=q;r2=q2;r=qr;if(r>R+.5&&dot(p,v)>0.)break;}
 #if WHITE==1
 if(in_){vec3 w=vec3(0.);if(r0>1.){
   // 화이트홀의 지평선. 들끓는 빛이 결마다 솟는다
   vec3 n=hit;float g=fbm(n*3.+vec3(0.,uTime*.12,0.),4),s=vein(n*8.+g*5.-uTime*.35,5.),k=vein(n*19.+g*9.+uTime*.5,9.);float lm=pow(clamp(1.-imp/2.6,0.,1.),.5);w=mix(vec3(.1,.3,.95),vec3(.5,.85,1.5),smoothstep(.3,.7,g))*(.16+.5*g*g)+vec3(.8,1.05,1.5)*(s*g*.75+k*g*.8)+vec3(1.5,1.15,.7)*pow(g,6.)*4.+vec3(.5,.75,1.3)*(1.-lm)*.5;}
  if(uDive>.01&&r0<1.12){
   // 안쪽. 모든 길이 바깥으로 나 있어, 앞의 한 점에서 갈라진 빛줄기가 뒤로 흐른다
   float al=acos(clamp(ca,-1.,1.)),z=log(tan(al*.5)+.02);vec3 x1=normalize(cross(e,vec3(.01,1.,0.))),y1=cross(x1,e);float az=atan(dot(rd,y1),dot(rd,x1))+z*.25;vec3 q=vec3(cos(az)*3.2,sin(az)*3.2,z*1.6-uTime*1.9);
   float n=fbm(q,5),s=vein(vec3(q.xy*2.6,q.z*.55)+n*2.4,7.),k=vein(vec3(q.xy*5.4,q.z*.7)+n*3.,14.);vec3 ins=mix(vec3(.05,.12,.5),vec3(.8,.42,.2),smoothstep(.45,.75,n))*(.06+.7*n*n)+vec3(.45,.8,1.7)*s*.55+vec3(1.9,1.5,.95)*k*.95+vec3(.5,.75,1.4)*exp(-al*al*2.2)*.3;
   w=mix(w,ins,smoothstep(1.12,.98,r0)*uDive);}
  acc+=tr*w;tr=0.;}
 #else
 if(in_&&!lost&&uMem>.01&&r0>1.){
  // 지평선에 얼어붙은 빛. 먼저 떨어진 것들의 마지막 모습이 붉게 남아 있다
  float g=web(hit,length(hit-ro)),cl=smoothstep(2.6,1.,r0),pa=smoothstep(.35,.75,fbm(hit*2.2+3.,3));vec3 m=mix(vec3(.55,.05,.015),vec3(1.8,.7,.26),cl*(.2+.8*g))*g*(.1+1.05*pa*pa)*(.3+.95*cl);
  vec3 q=hit*34.,id=floor(q),f=fract(q)-.5;float s=h31(id),tw=fract(s*37.+uTime*(.25+s*.5));m+=step(.965,s)*exp(-dot(f,f)*34.)*vec3(.6,.9,1.9)*sin(tw*3.1416)*3.*cl;acc+=tr*m*uMem;}
 #endif
 vec3 dir=normalize(v),sky=in_?vec3(0.):textureCube(uSky,dir).rgb;
 if(!in_){vec3 g=dir*95.,id=floor(g);float s=h31(id);vec3 f=fract(g)-.5;sky+=step(.985,s)*exp(-dot(f,f)*26.)*vec3(.9,.95,1.)*1.2;
  if(uSun.w>0.){float k=max(dot(dir,uSun.xyz),0.);sky+=uSun.w*vec3(1.5,1.1,.65)*(pow(k,3000.)*14.+pow(k,240.)*.5+pow(k,24.)*.05);}}
 float edge=smoothstep(7.4,3.6,imp);
 #if WHITE==0
 glow+=vec3(1.,.6,.28)*exp(-pow((imp-2.62)*5.5,2.))*.3*(1.-uDive*.6);
 #endif
 if(uFall>0.){sky=shift(sky*1.25,mix(1.,D,uFall));if(!in_||WHITE==1)acc=mix(acc,shift(acc,D),.55*uFall);
  // 하늘 전체가 허리 높이의 한 줄로 눌린다. 중심 쪽은 푸르게, 바깥쪽은 붉게 번진다
  if(r0<.7){float x=acos(clamp(ca,-1.,1.))-uEdge,k=smoothstep(.7,.06,r0);sky+=(vec3(.75,.95,1.7)*(exp(-abs(x)*140.)*3.4+exp(-abs(x)*26.)*.5)+(x<0.?vec3(.95,.3,.16)*exp(x*5.5)*.2:vec3(.16,.34,1.1)*exp(-x*11.)*.3))*k*k;}}
 else if(uFall<0.){float k=mix(1.,D,-uFall);sky=shift(sky*1.1,pow(k,.5));if(!in_)acc=mix(acc,shift(acc,pow(D,.4)),-uFall);}
 vec3 col=acc+(in_&&uFall>0.?1.:tr)*sky+glow*uAct*(r0<1.?0.:1.);float al=in_?1.:max(max(edge,clamp(1.-tr,0.,1.)),clamp(max(glow.r,glow.b)*.8,0.,1.));
 gl_FragColor=vec4(col,mix(al,1.,uDive)*uA);}` }));
  m.renderOrder = 9; m.userData.u = u; return m;
}
