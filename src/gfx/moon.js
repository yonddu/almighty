// 위성의 겉모습. 빛깔과 높이는 위성마다 큐브맵에 한 번만 굽고, 볕과 그늘, 달아오름, 녹음, 연무, 솟는 기둥은 그때그때 그린다.
// 큰 위성은 행성에 늘 같은 얼굴을 보인다. 구운 그림에서 -x 가 행성을 보는 쪽, +z 가 나아가는 쪽, +y 가 북쪽이다.
import * as THREE from 'three';
import { NOISE, HEAT, SHADE } from './glsl.js';
import { bakeCube } from './bake.js';
import { planetMaterial, planetTime, SUN } from './planet.js';

export const FACES = ['luna', 'io', 'europa', 'ganymede', 'callisto', 'titan', 'enceladus', 'triton', 'rubble', 'miranda', 'titania', 'mimas', 'iapetus', 'rock', 'ice'];
const near = (la, lo) => { la *= Math.PI / 180; lo *= Math.PI / 180; return new THREE.Vector3(-Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)); }; // 행성에서 올려다본 위도와 경도
const at = (la, lo, w) => { const v = near(la, lo); return new THREE.Vector4(v.x, v.y, v.z, w); };
// 솟는 자리: 방향과 크기. 굽는 그림과 기둥이 같은 자리를 쓴다
const NONE = new THREE.Vector4(0, 0, 0, 0), six = a => [...a, ...Array(6).fill(NONE)].slice(0, 6);
export const VENTS = {
  io: six([at(-19, 105, .088), at(12, 52, .075), at(-2, -154, .052), at(60, -122, .064), at(-14, -34, .05), at(27, 172, .058)]),
  europa: six([at(-62, 70, .03), at(-16, -84, .03)]),
  enceladus: six([at(-86, 20, .05), at(-82, 120, .05), at(-80, -140, .05), at(-84, -40, .05), at(-78, 40, .05), at(-79, -90, .05)]),
  triton: six([at(-50, 18, .03), at(-57, -48, .03), at(-38, 70, .03)]),
};
const OFF = six([]);

// a(알파)에는 높이를, rgb 에는 빛깔을 담는다
const BAKE = /* glsl */`
uniform int uKind;uniform float uSeed;uniform vec4 uVent[6];
#define S(r,g,b) pow(vec3(r,g,b)/255.,vec3(2.2))
#define NB for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++)
vec3 pits(vec3 p,float lo){vec3 i=floor(p),f=fract(p),r=vec3(0.);NB{vec3 g=vec3(x,y,z),o=h33(i+g);float R=lo+.34*o.x*o.y*o.y,D=length(g+o-f)/R;if(D>3.4)continue;
 r.x+=(D<1.?max((D*D-1.)*.95,-.6):0.)+.42*exp(-pow((D-1.)*5.2,2.));r.y+=exp(-pow((D-1.)*4.,2.));r.z+=step(.84,o.z)*(exp(-D*1.2)+.6*exp(-D*D*3.));}return r;}
vec3 seat(float la,float lo){la=radians(la);lo=radians(lo);return vec3(-cos(la)*cos(lo),sin(la),cos(la)*sin(lo));}
float ang(vec3 a,vec3 b){return acos(clamp(dot(a,b),-1.,1.));}
// 튄 자국의 빛살
float rays(vec3 d,vec3 c,float R,float k){vec3 u=normalize(cross(c,vec3(.13,1.,.07))),v=cross(c,u);float q=ang(d,c)/R,g=atan(dot(d,u),dot(d,v)),r=pow(vn(vec3(cos(g)*k,sin(g)*k,c.x*9.)),3.)*2.4+pow(vn(vec3(cos(g)*k*2.7,sin(g)*k*2.7,c.y*9.)),4.)*1.6;return clamp(r*exp(-q*.34)*smoothstep(.9,1.5,q)+exp(-q*q*.5),0.,1.);}
void main(){
 vec3 d=faceDir(),s=d+uSeed*13.7,w=vec3(fbm(s*1.7+3.,4),fbm(s*1.7+9.,4),fbm(s*1.7+17.,4))-.5;
 float a=fbm(s*2.1+w*1.5,7),b=fbm(s*5.3+w*1.2,6),c=fbm(s*15.,5),h=.5+(a-.5)*.22+(b-.5)*.1,old=1.;vec3 k=vec3(.2),p=d+w*.1+(vec3(vn(d*9.),vn(d*9.+4.),vn(d*9.+8.))-.5)*.022;
 // 바탕의 빛깔
 if(uKind==0){k=mix(S(146,142,136),S(192,188,181),smoothstep(.3,.7,a));float m=0.;
  const vec4 Q[14]=vec4[14](vec4(33,-16,21,0),vec4(28,18,13,0),vec4(9,31,15,0),vec4(17,59,8.5,0),vec4(-7,51,12,0),vec4(-15,35,7,0),vec4(-24,-39,8,0),vec4(-20,-16,12,0),vec4(20,-55,21,0),vec4(-5,-46,15,0),vec4(-8,-28,11,0),vec4(56,-14,8,0),vec4(57,10,8,0),vec4(15,2,8,0));
  float mf=0.;vec3 pd=normalize(d+w*.1+(vec3(b,fbm(s*5.3+8.,5),fbm(s*5.3+15.,5))-.5)*.16);for(int i=0;i<14;i++)mf+=exp(-pow(ang(pd,seat(Q[i].x,Q[i].y))/radians(Q[i].z),4.)*1.1);m=smoothstep(.26,.5,mf+(c-.5)*.16);
  m=max(m,smoothstep(.16,.09,ang(d,seat(20.,147.))));k=mix(k,mix(S(82,81,85),S(118,112,106),clamp(a*.7+c*.6-.2,0.,1.)),m*.9);h=mix(h,.44+(c-.5)*.03,m*.85);old=1.-.8*m;
  k=mix(k,S(226,222,214),clamp(rays(d,seat(-43.,-11.),.052,3.6)*.95+rays(d,seat(10.,-20.),.036,2.8)*.75+rays(d,seat(8.,-38.),.02,2.6)*.75+rays(d,seat(-10.,64.),.022,2.4)*.6,0.,.85));}
 else if(uKind==1){float po=smoothstep(.45,.95,abs(d.y)+(a-.5)*.8);k=mix(S(208,166,72),S(240,220,132),smoothstep(.36,.62,a));k=mix(k,S(246,242,224),smoothstep(.5,.62,b*.55+a*.47)*(1.-po)*.9);k=mix(k,S(188,190,92),smoothstep(.54,.68,fbm(s*3.7+20.,5))*.55);k=mix(k,S(168,92,44),po*(.5+.55*b));
  h=.46+(b-.5)*.05+pow(ridge(s*2.3+w,4),7.)*.55*smoothstep(.5,.62,vn(d*3.+8.));
  for(int o=0;o<3;o++){vec3 q=s*(o==0?3.1:o==1?6.7:11.)+float(o)*9.,i=floor(q),f=fract(q);NB{vec3 g=vec3(x,y,z),e=h33(i+g+3.);if(e.y<.35)continue;float D=length(g+e-f)/(.05+.085*e.x)+(c-.5)*1.1;if(D>6.)continue;
   k=mix(k,e.z>.55?S(216,112,52):S(250,244,214),.6*exp(-pow((D-2.6)/1.1,2.)));k=mix(k,S(44,28,20),smoothstep(1.3,.8,D)*.92);h-=.05*smoothstep(1.35,.8,D);}}
  for(int i=0;i<6;i++){float D=distance(d,uVent[i].xyz)/uVent[i].w+(b-.5)*1.5+(c-.5)*.8;bool red=i==0||i==3;k=mix(k,red?S(202,58,28):S(250,246,228),(red?.86:.7)*exp(-pow((D-(red?3.6:2.9))/(red?1.1:1.),2.)));k=mix(k,S(34,21,17),smoothstep(1.2,.8,D));h=mix(h,.42,smoothstep(1.3,.85,D));}
  old=0.;}
 else if(uKind==2){k=mix(S(200,190,174),S(240,238,232),smoothstep(.32,.62,a));k=mix(k,S(172,132,98),smoothstep(.52,.68,b*.62+a*.4)*.6);float l=0.,hh=0.;
  for(int i=0;i<26;i++){float n=float(i);vec3 e=normalize(h33(vec3(n*3.1+uSeed,1.7,5.3))-.5);float W=.005+.013*h31(vec3(n,9.,1.)),q=abs(dot(p,e)-(h31(vec3(n,2.,7.))-.5)*.8),on=smoothstep(.36,.52,vn(d*1.7+n*5.)),t=smoothstep(W,W*.4,q),m=smoothstep(W*.34,W*.1,q);l=max(l,(t-m*.6)*on);hh+=(t*.5-m*.9)*on*.13;}
  float q1=abs(vn(p*8.+b*1.8)-.5),q2=abs(vn(p*19.+b*2.2)-.5);l=max(l,smoothstep(.022,.004,q1)*.62);l=max(l,smoothstep(.034,.006,q2)*.36);k=mix(k,S(132,66,36),l*.86);h=.5+hh+(b-.5)*.08-.03*smoothstep(.02,.0,q1);old=.1;}
 else if(uKind==3){vec3 q=d*1.75+uSeed*3.+w*1.3+(vec3(b,fbm(s*5.3+8.,5),fbm(s*5.3+15.,5))-.5)*.62,i=floor(q),f=fract(q),id=vec3(0.);float A=9.,B=9.;NB{vec3 g=vec3(x,y,z),o=h33(i+g);float D=length(g+o-f);if(D<A){B=A;A=D;id=o;}else if(D<B)B=D;}
  float dk=step(id.x,.5)*smoothstep(.02,.1+.3*vn(d*4.),B-A+(c-.5)*.1),gr=(sin(dot(d,normalize(id-.5))*96.+b*7.)*.6+sin(dot(d,normalize(id.yzx-.5))*41.+a*6.)*.4)*(1.-dk)*smoothstep(.3,.6,vn(d*5.+2.));k=mix(mix(S(160,148,132),S(194,184,168),a),mix(S(98,86,73),S(128,114,99),b),dk*.92);k*=1.+.15*gr;h+=.022*gr-.035*dk;old=.55+.45*dk;
  k=mix(k,S(214,218,222),smoothstep(.7,.96,abs(d.y)+(a-.5)*.3)*.6);}
 else if(uKind==4){k=mix(S(58,48,40),S(100,86,72),smoothstep(.3,.7,a));vec3 V=normalize(vec3(-.25,.27,.86));float q=ang(d,V),r=(.5+.5*cos(q*64.+vn(d*11.)*2.4))*smoothstep(.78,.16,q)*smoothstep(.1,.2,q);k*=1.+r*.7;h+=r*.05;k=mix(k,S(196,186,170),smoothstep(.17,.07,q+(b-.5)*.1)*.8);old=1.25;}
 else if(uKind==5){float du=smoothstep(.45,.58,a+(.5-abs(d.y))*.16);k=mix(mix(S(214,170,104),S(180,130,72),b),S(70,42,22),du);float lk=smoothstep(.6,.64,b+(d.y-.8)*1.1);k=mix(k,S(16,15,20),lk);h=.5+(b-.5)*.25-.1*du-.12*lk;old=.12;}
 else if(uKind==6){float y=smoothstep(-.25,.35,d.y+(a-.5)*1.3);k=mix(S(186,202,212),S(222,228,232),smoothstep(.34,.6,a));float q1=abs(vn(p*5.+w*2.)-.5),q2=abs(vn(p*13.+w*3.)-.5),l=smoothstep(.03,.004,q1)*.7+smoothstep(.045,.006,q2)*.4*(1.-y);k=mix(k,S(150,196,214),min(l,1.)*.6);h=.5-.07*l+(b-.5)*.1*(1.-y);old=y*.75;
  if(d.y<-.55){float C=.86,Z=.51;vec2 t=mat2(C,Z,-Z,C)*d.xz;float X=t.x+.022*sin(t.y*13.)+(b-.5)*.05;for(int i=0;i<4;i++){float q=abs(X-(float(i)-1.5)*.17),on=smoothstep(.46,.34,abs(t.y+.04*float(i)-.06));k=mix(k,S(70,150,176),smoothstep(.026,.006,q)*on*.95);h-=.2*smoothstep(.02,.0,q)*on;h+=.09*exp(-pow((q-.034)/.014,2.))*on;}h+=.03*sin(length(d.xz)*70.+b*6.)*smoothstep(.45,.55,length(d.xz));}}
 else if(uKind==7){float cap=smoothstep(.1,-.1,d.y+.16+(a-.5)*.8);vec3 q=d*8.5+w*1.3,i=floor(q),f=fract(q);float A=9.;NB{vec3 g=vec3(x,y,z);A=min(A,length(g+h33(i+g)-f));}k=mix(S(150,162,158),S(202,202,188),b*.7+.5*smoothstep(.3,.75,A));h=.5+.17*smoothstep(.15,.7,A)+(c-.5)*.08;
  k=mix(k,mix(S(244,214,198),S(228,184,168),smoothstep(.35,.65,b)),cap*.94);h=mix(h,.52+(b-.5)*.12,cap);vec3 T=normalize(vec3(.6,.24,.76));float dk=0.;q=d*3.6+4.;i=floor(q);f=fract(q);NB{vec3 g=vec3(x,y,z),o=h33(i+g+7.),e=f-g-o;if(o.z<.35)continue;float l=dot(e,T),r=length(e-T*l);dk=max(dk,smoothstep(0.,.04,l)*exp(-l*2.4)*exp(-pow(r/(.035+.13*l),2.)));}
  k=mix(k,S(66,54,50),dk*cap*.8*(.6+.6*c));old=.06;}
 else if(uKind==8){k=mix(S(84,75,67),S(126,113,101),smoothstep(.3,.7,a));float g=smoothstep(.62,.98,sin(dot(d,normalize(vec3(.25,.93,.27)))*58.+b*5.))*smoothstep(.35,.6,vn(d*2.6+3.))*(1.-smoothstep(0.,.4,uSeed-8.5));h-=.045*g;k*=1.-.16*g;k=mix(k,S(150,142,136),smoothstep(.5,.75,b)*.3);old=1.5;}
 else if(uKind==9){k=mix(S(138,141,145),S(186,188,188),smoothstep(.3,.7,a));for(int i=0;i<3;i++){vec3 C=i==0?normalize(vec3(-.35,-.86,.3)):i==1?normalize(vec3(.62,-.3,.72)):normalize(vec3(-.55,.1,-.83)),u=normalize(cross(C,vec3(.2,1.,.4))),v=cross(C,u);if(dot(d,C)<0.)continue;vec2 q=vec2(dot(d,u),dot(d,v));
   q+=(vec2(a,b)-.5)*.13;float R=i==0?.3:.42,D=i==0?max(abs(q.x)*1.05+q.y*.16,abs(q.y)*1.15-q.x*.2):pow(pow(abs(q.x),3.)+pow(abs(q.y)*1.25,3.),1./3.),E=i==0?max(q.x*.95-q.y*.12,q.y*1.05+q.x*.2):D,in1=smoothstep(R,R-.025,D+(b-.5)*.09+(c-.5)*.03),g=sin(E*(i==0?118.:96.)+vn(p*7.)*3.6+b*3.);
   g*=(.4+.9*c)*(i==0?1.:smoothstep(.3,.7,D/R)*1.1+.15);vec3 u1=mix(S(134,136,141),S(204,206,206),.5+.5*g);if(i==0)u1=mix(u1,S(226,228,228),smoothstep(.05,.0,abs(E-.06))*.55);k=mix(k,u1,in1*.7);h=mix(h,.5+.028*g-.045,in1);old*=1.-.75*in1;}
  h+=.16*smoothstep(-.012,.012,dot(p,normalize(vec3(-.6,.5,.35)))-.28)*smoothstep(.45,.2,ang(d,normalize(vec3(-.8,.2,.55))));}
 else if(uKind==10){k=mix(S(140,130,124),S(188,178,169),smoothstep(.3,.7,a));vec3 e=d+w*.42+(vec3(b,c,a)-.5)*.05;float q=abs(dot(e,normalize(vec3(.35,.72,.6)))-.12),q2=abs(dot(e,normalize(vec3(-.8,.45,-.4)))+.2),r=max(smoothstep(.075,.05,q)*smoothstep(-.4,.2,d.z),smoothstep(.05,.032,q2)*smoothstep(-.2,.3,-d.z));h-=.13*r;k*=1.+.2*r+.35*(exp(-pow((q-.07)/.012,2.))+exp(-pow((q2-.046)/.01,2.)))*smoothstep(-.3,.3,d.z*sign(d.z));}
 else if(uKind==11){k=mix(S(170,170,168),S(212,212,210),smoothstep(.3,.7,a));old=1.2;}
 else if(uKind==12){float f=smoothstep(-.1,.14,d.z-pow(abs(d.y),4.)*.9+(a-.5)*.7+(c-.5)*.25);k=mix(mix(S(196,186,166),S(236,230,216),a),mix(S(34,24,18),S(62,46,34),b),f);h+=.34*exp(-pow(d.y/.03,2.))*smoothstep(-.55,.1,d.z)*(.5+b);old=1.1;}
 else if(uKind==13){float m=smoothstep(.52,.62,a);k=mix(mix(S(138,132,125),S(186,180,172),b),S(86,82,80),m*.8);h=mix(h,.45,m*.7);old=1.-.75*m;}
 else{k=mix(S(172,186,196),S(212,219,224),smoothstep(.32,.62,a));float q=abs(vn(p*4.+w*3.)-.5),q2=abs(vn(p*11.+w*3.)-.5),l=smoothstep(.03,.004,q)*.8+smoothstep(.045,.006,q2)*.4;k=mix(k,S(120,150,166),min(l,1.)*.55);h-=.08*l;old=.5;}
 // 구덩이 네 겹
 vec3 v=vec3(0.);float R=uKind==8?2.1:2.7,A=uKind==8?.42:.3;for(int o=0;o<4;o++){vec3 q=pits(s*R+float(o)*4.,o==0?.09:.12);v+=vec3(q.x*A,q.y*A,q.z*A*(o<2?1.3:.7));R*=2.18;A*=.6;}
 h+=v.x*.5*old;float sp=uKind==4?1.7:uKind==3?1.5:.5;k*=1.+(v.y*.42-.05)*old*sp*.6;k=mix(k,uKind==4?S(218,212,200):uKind==12?k*1.3:S(232,231,226),clamp(v.z*(uKind==4?1.35:uKind==3?1.5:.45)*min(old,1.)*(.35+c),0.,.8));if(uKind==4)k=mix(k,S(188,178,162),clamp(v.y*v.y*2.4*smoothstep(.42,.62,c),0.,.75));
 if(uKind==8&&uSeed<8.5){float q=ang(d,normalize(vec3(-.32,.05,.95)))/.42;k=mix(k,S(134,136,140),exp(-pow((q-.95)*4.,2.))*.6);}
 if(uKind==11){float q=ang(d,normalize(vec3(-.12,.02,.99)))/.34;h=mix(h,.5+(b-.5)*.08,smoothstep(1.25,1.,q)*.8)+(q<1.?(q*q-1.)*.3:0.)+.2*exp(-pow((q-1.)*7.,2.))+.3*exp(-q*q*44.);k*=1.+.18*exp(-pow((q-1.)*6.,2.))-.1*smoothstep(1.,.7,q);}
 k*=.82+.36*fbm(s*34.,4);gl_FragColor=vec4(k,h);}`;
export const bakeMoon = (r, target, face, seed = FACES.indexOf(face)) => bakeCube(r, target, BAKE, { uKind: FACES.indexOf(face), uSeed: seed, uVent: VENTS[face] ?? OFF }, 'moon');

const V = /* glsl */`varying vec3 vD,vW,vO;void main(){vD=position;vO=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const F = NOISE + HEAT + SHADE + /* glsl */`
varying vec3 vD,vW,vO;uniform samplerCube uMap;uniform mat3 uRot;uniform vec3 uSun,uSunCol,uGPos,uGCol,uAtmC,uHostP,uHostC;uniform vec4 uVent[6];
uniform float uTime,uRelief,uHeat,uMelt,uDry,uHaze,uSel,uAmb,uRed,uHostR,uCrack,uLava,uFade;
void main(){
 vec3 d=normalize(vD),N=normalize(uRot*normalize(vO)),L=normalize(uSun-vW),Vv=normalize(cameraPosition-vW);vec4 m=textureCube(uMap,d);
 vec3 T=normalize(cross(abs(d.y)>.99?vec3(1,0,0):vec3(0,1,0),d)),B=cross(d,T);float e=.0045,hx=textureCube(uMap,d+T*e).a-m.a,hy=textureCube(uMap,d+B*e).a-m.a;
 // 얼음이 녹으면 낮은 곳부터 바다가 열리고, 더 달아오르면 바다마저 말라 속의 바위가 드러난다
 float wet=uMelt*(1.-uDry),lv=mix(.02,1.02,wet),fl=wet>.01?fbm(d*2.7+3.,5):0.,ht=m.a*.5+fl*.36+vn(d*27.)*.16,land=wet>.01?smoothstep(lv-.02,lv+.02,ht):1.;
 vec3 n=normalize(N-uRot*(T*hx+B*hy)/e*uRelief*mix(.05,1.,land)),col=m.rgb,em=vec3(0.);
 col=mix(col,vec3(.16,.105,.07)*(.6+.8*dot(m.rgb,vec3(.33))),uDry);col=mix(mix(vec3(.003,.018,.042),vec3(.012,.062,.092),smoothstep(lv-.12,lv,ht)),col*mix(1.,1.25,smoothstep(lv+.07,lv,ht)),land);
 float ndl0=dot(N,L),ndl=max(dot(n,L),0.)*smoothstep(-.04,.08,ndl0),ndv=max(dot(N,Vv),0.);
 // 먼지 덮인 땅은 가장자리까지 고르게 밝다(롬멜-젤리거). 그래서 보름달은 납작해 보인다
 float br=mix(ndl,ndl/(ndl+ndv*.8+.2)*1.25,.55*land*(1.-uHaze)),eS=ecl(vW,uSun),eL=last(vW,uSun);
 vec3 SC=uSunCol*eL*mix(vec3(.34,.06,.014)*uRed,vec3(1.),eS),lit=col*SC*br;
 vec3 H=normalize(L+Vv);lit+=SC*(1.-land)*min(pow(max(dot(N,H),0.),420.)*9.,6.)*max(ndl0,0.)*.4;
 // 녹은 바다 위로 구름이 돌고, 바다가 끓으면 온통 김에 덮인다
 if(uMelt>.05){float st=uMelt*uDry*(1.-uDry)*4.,cl=max(smoothstep(.5,.74,fbm(d*vec3(2.1,3.6,2.1)+vec3(uTime*.012,0.,fl*.7),5))*smoothstep(.2,.75,wet)*.9,min(st*1.2,1.)*(.82+.18*fl));lit=mix(lit,vec3(.8,.83,.86)*SC*max(ndl0*1.02+.02,0.)*(.8+.4*fl),cl);lit+=vec3(.16,.34,.72)*SC*pow(1.-ndv,3.)*smoothstep(-.25,.5,ndl0)*max(wet,st)*.8;}
 // 행성이 되비춘 빛이 위성의 밤을 밝힌다
 vec3 hp=uHostP-vW;float hd=length(hp)+1e-3;vec3 Lh=hp/hd;float ph=.5-.5*dot(normalize(uSun-uHostP),Lh);lit+=col*uHostC*uSunCol*eL*ph*ph*min(uHostR*uHostR/(hd*hd),.5)*(max(dot(n,Lh),0.)*.9+.1)*.62;
 // 달아오른 속: 분화구마다 용암이 고이고, 더 뜨거워지면 땅이 갈라져 온 표면이 빛난다
 if(uHeat>.01){float hot=0.,lum=dot(m.rgb,vec3(.3,.5,.2));for(int i=0;i<6;i++){vec4 v=uVent[i];if(v.w<=0.)continue;float q=distance(d,v.xyz)/v.w,g=vn(d*70.+float(i)*7.+uTime*.05),r=min(uHeat,1.6);hot=max(hot,(smoothstep(.95,.62,q+(g-.5)*.5)*.38+smoothstep(.72*r,.3*r,q+(g-.5)*.8)*.5*g)*min(uHeat*1.3,1.)*(.8+.2*sin(uTime*(.7+.2*float(i))+float(i)*2.)));}
  hot=max(hot,smoothstep(.028,.012,lum)*min(uHeat,1.)*.2*step(.2,uVent[2].w*20.));float k=clamp((uHeat-1.2)*.16,0.,1.);if(k>0.){float g=vn(d*4.+vn(d*9.)*.9),c1=abs(g-.5),c2=abs(vn(d*12.+g*2.)-.5),c=max(smoothstep(.03+.16*k,0.,c1),smoothstep(.02+.12*k,0.,c2)*.7);hot=max(hot,c*(.35+.65*k)*smoothstep(0.,.1,k)*(.82+.18*sin(uTime*.6+g*30.)));lit*=1.-.75*k;}
  em+=heat(clamp(hot,0.,.92))*min(.35+hot,1.)*.85;}
 if(uCrack>0.){float g=smoothstep(1.15-uCrack*1.1,1.35-uCrack*.9,(1.-abs(vn(d*5.+m.a*3.)*2.-1.))+vn(d*9.)*.25);em+=heat(g)*uCrack*3.;}
 lit+=col*uAmb*(.35+.65*ndv);
 // 두꺼운 연무는 표면을 덮고, 빛은 낮과 밤의 경계를 넘어 번진다
 if(uHaze>.01){float w=smoothstep(-.42,.95,ndl0),t=uHaze*mix(.99,.86,ndv*ndv),y=(uRot*vec3(0.,1.,0.)).y;vec3 hz=uAtmC*(.94+.1*sin(d.y*9.+1.)+.05*vn(d*vec3(3.,16.,3.)))*mix(vec3(1.),vec3(.86,.62,.5),smoothstep(.55,.95,d.y)*.7);lit=mix(lit,hz*SC*w*mix(.36,.74,ndv)+hz*uHostC*ph*ph*.02,t);em*=1.-t*.8;}
 vec3 Lg=normalize(uGPos-vW);lit+=col*max(dot(n,Lg)*.8+.2,0.)*uGCol;
 float rim=pow(1.-ndv,2.6);lit+=vec3(1.,.82,.5)*rim*1.2*uSel;
 gl_FragColor=vec4(lit+em,1.);}`;
export function moonMaterial({ map, face, relief = .2, atm = '#d98a3a', haze = 0 }) {
  const m = planetMaterial({ c: ['#4a4642', '#8a857e', '#cfc9c0'], map, uRelief: relief, atm }), u = m.uniforms; m.vertexShader = V; m.fragmentShader = F;
  Object.assign(u, { uVent: { value: VENTS[face] ?? OFF }, uHeat: { value: 0 }, uMelt: { value: 0 }, uDry: { value: 0 }, uHaze: { value: haze }, uHostP: { value: new THREE.Vector3(0, 1e4, 0) }, uHostC: { value: new THREE.Color(0, 0, 0) }, uHostR: { value: 1 } }); u.uAmb.value = .02; return m;
}

export const TINT = { luna: '#cfc9c0', io: '#e8c050', europa: '#dccbb6', ganymede: '#a89a88', callisto: '#8f7d6a', titan: '#e09a40', enceladus: '#e4f0f6', triton: '#e8c4b4', rubble: '#94826f', miranda: '#b0b4b8', titania: '#bcb0a8', mimas: '#c4c4c0', iapetus: '#cabfa8', rock: '#a8a098', ice: '#c8d8e0' };

// --- 모양 ---
export const BALL = [new THREE.SphereGeometry(1, 28, 20), new THREE.SphereGeometry(1, 96, 64)];
// 작은 위성은 제 무게로 둥글어지지 못해 감자처럼 생겼다. dent 는 큰 구덩이의 자리와 깊이
const lumps = new Map();
export function lump(key, [x, y, z], dent, n = 48) {
  if (lumps.has(key + n)) return lumps.get(key + n); const g = new THREE.SphereGeometry(1, n, Math.round(n * .7)), P = g.attributes.position, N = g.attributes.normal, d = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), s = key.length * 1.7;
  const f = (v, o) => { const k = 1 / Math.sqrt((v.x / x) ** 2 + (v.y / y) ** 2 + (v.z / z) ** 2); let q = 1 + .05 * Math.sin(v.x * 3.1 + s) * Math.cos(v.y * 3.7 + s * 2) + .045 * Math.sin(v.z * 4.3 + v.x * 2.1 + s) + .025 * Math.sin(v.y * 7.7 + v.z * 5.1) + .015 * Math.sin(v.x * 11 + v.z * 9);
    for (const [c, R, h] of dent) { const a = v.angleTo(c) / R; q += a < 1 ? h * (a * a - 1) : 0; q += h * .28 * Math.exp(-(((a - 1) * 4) ** 2)); } return o.copy(v).multiplyScalar(k * q); };
  for (let i = 0; i < P.count; i++) { d.fromBufferAttribute(P, i).normalize(); t.set(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(); b.crossVectors(d, t); f(d, p0); f(p1.copy(d).addScaledVector(t, .01).normalize(), p1); f(p2.copy(d).addScaledVector(b, .01).normalize(), p2); p1.sub(p0); p2.sub(p0); p1.cross(p2).normalize(); P.setXYZ(i, p0.x, p0.y, p0.z); N.setXYZ(i, p1.x, p1.y, p1.z); }
  lumps.set(key + n, g); return g;
}

// --- 솟는 기둥 ---
// 우산: 공기가 없어 쏘아 올린 것이 모두 제 포물선을 그리므로 지붕이 둥글게 닫힌다. 실: 가느다란 얼음 분수. 연기: 바람에 꺾이는 검은 기둥
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -.5, 0, 1, -.5, 0, 1, 1.08, 0, -1, 1.08, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const PV = SHADE + /* glsl */`attribute vec3 aD;attribute vec4 aP;uniform mat3 uRot;uniform vec3 uCenter,uSun;uniform float uRadius,uA;varying vec2 vP;varying vec3 vW;varying float vK,vS,vE,vT;
void main(){vP=position.xy;vK=aP.w;vS=aP.z;float h=aP.x*(vK>1.5?1.:.55+.45*min(uA,2.));vec3 ax=normalize(uRot*aD),c=uCenter+ax*uRadius*.99,v=normalize(cameraPosition-c),rt=cross(ax,v);float l=length(rt);vT=smoothstep(.12,.5,l);rt=l>.001?rt/l:vec3(1.,0.,0.);
 vW=c+(ax*position.y*h+rt*position.x*h*aP.y)*uRadius;vE=ecl(uCenter+ax*uRadius*1.05,uSun)*last(uCenter,uSun);gl_Position=uA>.01?projectionMatrix*viewMatrix*vec4(vW,1.):vec4(9.,9.,9.,1.);}`;
const PF = NOISE + /* glsl */`varying vec2 vP;varying vec3 vW;varying float vK,vS,vE,vT;uniform vec3 uCenter,uSun,uSunCol,uTint;uniform float uRadius,uTime,uA;
void main(){vec3 L=normalize(uSun-uCenter),q=vW-uCenter;float t=dot(q,L),up=t>0.?1.:smoothstep(uRadius*.95,uRadius*1.03,length(q-L*t)),x=abs(vP.x),y=vP.y,a=0.,k=min(uA,2.);
 if(vK<.5){x*=2.;float env=1.-x*x*.25,r=length(vec2(x*.55,y)),g=atan(vP.x*2.,y+.06),f=.66+.55*vn(vec3(g*7.,r*4.-uTime*.55,vS))*vn(vec3(g*17.,r*9.-uTime*.8,vS+4.))*1.7;a=(exp(-pow((env-y)/(.09+.09*x),2.))*.55+.24*smoothstep(-.02,.35,env-y)*(1.-.4*y)+exp(-pow(x/(.06+.2*y),2.))*clamp(1.-.6*y,0.,1.)*.8)*f*smoothstep(-.16,.0,env-y)*(1.-smoothstep(1.1,1.75,x))*smoothstep(1.04,.94,y);}
 else if(vK<1.5){if(y<0.||y>1.)discard;float w=.05+.95*y;a=exp(-pow(x/w*2.2,2.))*pow(1.-y,2.)*(.35+1.3*vn(vec3(vS,y*7.-uTime*1.6,x*3.)))*.4/(.3+y*1.6)*smoothstep(0.,.03,y);}
 else{if(y<0.||y>1.)discard;float X=vP.x*2.-y*y*1.2;a=exp(-pow(X/(.05+.16*y),2.))*(1.-y)*(.5+vn(vec3(X*5.,y*6.-uTime*1.2,vS)));}
 // 빛을 등지고 볼수록 작은 알갱이가 환하게 흩뿌린다
 float ph=.42+2.4*pow(max(dot(normalize(vW-cameraPosition),L),0.),5.);a*=vT*k;vec3 c=uTint*uSunCol*ph*vE*up*.5;
 if(vK<.5)c+=vec3(1.3,.32,.06)*exp(-y*9.-x*x*30.)*.5+vec3(.05,.11,.26)*(1.-up*vE);
 gl_FragColor=vec4(c*a,vK>1.5?clamp(a*.8,0.,.8):0.);}`;
export function makePlume(u, face, list) {
  const g = quad(), n = list.length; g.instanceCount = n; g.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => [o.d.x, o.d.y, o.d.z])), 3)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((o, i) => [o.h, o.w, i * 3.7, o.k])), 4));
  const U = { uRot: u.uRot, uCenter: u.uCenter, uRadius: u.uRadius, uSun: u.uSun, uSunCol: u.uSunCol, uOcc: u.uOcc, uSunR: SUN.r, uFront: SUN.front, uTime: planetTime, uA: { value: 0 }, uTint: { value: new THREE.Color(...({ io: [.62, .72, 1.05], triton: [.5, .42, .4] }[face] ?? [.8, .95, 1.15])) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = 8; m.userData.a = U.uA; return m;
}
export const PLUMES = {
  io: VENTS.io.map((v, i) => ({ d: new THREE.Vector3(v.x, v.y, v.z), h: [.36, .2, .17, .33, .13, .2][i], w: 2, k: 0 })),
  europa: VENTS.europa.slice(0, 2).map((v, i) => ({ d: new THREE.Vector3(v.x, v.y, v.z), h: [.3, .2][i], w: 1.5, k: 0 })),
  enceladus: Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, r = .05 + .2 * ((i * .618) % 1), s = i < 10 ? 1 : 0; return { d: new THREE.Vector3(Math.cos(a) * r, -1, Math.sin(a) * r).normalize(), h: s ? .8 + .9 * ((i * .37) % 1) : 1.9, w: s ? .075 + .035 * (i % 3) : .5, k: 1 }; }),
  triton: VENTS.triton.slice(0, 3).map(v => ({ d: new THREE.Vector3(v.x, v.y, v.z), h: .16, w: 1.6, k: 2 })),
};

// --- 위성이 궤도에 흘린 것(엔셀라두스의 E고리, 이오의 플라스마)과 위성이 지나는 길 ---
export function makeMist(u, color, inner, outer) {
  const g = new THREE.RingGeometry(inner, outer, 96, 1); g.rotateX(-Math.PI / 2);
  const U = { uCenter: u.uCenter, uRadius: u.uRadius, uSun: u.uSun, uSunCol: u.uSunCol, uRingN: u.uRingN, uOcc: u.uOcc, uSunR: SUN.r, uFront: SUN.front, uTime: planetTime, uC: { value: new THREE.Color(...color) }, uA: { value: 0 }, uAt: { value: 1 }, uW: { value: .2 }, uPh: { value: 0 }, uIn: { value: inner }, uOut: { value: outer } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vD,vW;void main(){vD=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + SHADE + /* glsl */`varying vec3 vD,vW;uniform vec3 uCenter,uSun,uSunCol,uC,uRingN;uniform float uRadius,uTime,uA,uAt,uW,uPh,uIn,uOut;void main(){float r=length(vD.xz),x=(r-uAt)/uW,g=exp(-x*x)*smoothstep(uIn,uIn+.12,r)*smoothstep(uOut,uOut-.2,r);if(g*uA<.002)discard;float a=atan(vD.z,vD.x),f=fract((uPh-a)/6.283185),z=vn(vec3(vD.xz*9.,uTime*.05))*.5+vn(vec3(r*34.,a*2.,uTime*.03))*.5;
 vec3 V=normalize(cameraPosition-vW),L=normalize(uSun-vW);float s=min(1./(abs(dot(V,uRingN))+.12),6.),b=.35+1.9*pow(max(dot(-V,L),0.),4.);gl_FragColor=vec4(uC*uSunCol*g*(.55+.8*z)*(.75+.9*exp(-f*7.)*exp(-x*x*3.))*s*b*ecl(vW,uSun)*last(vW,uSun)*uA*.03*smoothstep(0.,uRadius*2.2,distance(cameraPosition,vW)),1.);}` }));
  m.renderOrder = 9; m.frustumCulled = false; m.userData.u = U; return m;
}
const PN = 160, PG = new THREE.BufferGeometry(); { const p = new Float32Array(PN * 3 + 3); for (let i = 0; i <= PN; i++) { const a = i / PN * Math.PI * 2; p[i * 3] = Math.cos(a); p[i * 3 + 2] = Math.sin(a); } PG.setAttribute('position', new THREE.BufferAttribute(p, 3)); }
export function makePath(color) {
  const U = { uC: { value: new THREE.Color(color) }, uA: { value: 0 }, uPh: { value: 0 }, uDir: { value: 1 } }, l = new THREE.Line(PG, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vP;uniform vec3 uC;uniform float uA,uPh,uDir;void main(){float f=fract((uPh-atan(vP.y,vP.x))*uDir/6.283185);gl_FragColor=vec4(uC*(.14+.86*exp(-f*4.5))*uA,1.);}' })); l.renderOrder = 7; l.frustumCulled = false; l.visible = false; l.userData.u = U; return l;
}
