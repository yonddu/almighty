// 은하. 원반의 별빛과 먼지를 한 장에 구워 두고, 얇은 원반 속을 시선 따라 걸으며 그린다. 그래서 옆에서 보면 먼지 띠가 드러난다.
import * as THREE from 'three';
import { NOISE } from './glsl.js';

// 나선팔. a 는 팔을 가로지르는 각, l 은 팔을 따라가는 길이. 원반 별의 셰이더도 같은 식을 쓴다
export const SPIRAL = /* glsl */`
vec2 spiral(vec2 p,float cot){float r=length(p);return vec2(atan(p.y,p.x)-1.578-log(max(r,.02)*5.)*cot,log(max(r,.02)*5.));}
float arms(float a,float m,float k,float minor){float c=.5+.5*cos(a*m);return pow(c,k)+minor*pow(1.-c,k*1.6);}`;

// uA: 팔 수, 감긴 정도(1/tan), 막대 길이, 팔의 또렷함 / uB: 잔팔, 헝클어짐, 먼지, 젊은 별 / uD: 씨앗, 분홍 성운, 고리, 불규칙
const MAP = NOISE + SPIRAL + /* glsl */`varying vec2 vUv;uniform vec4 uA,uB,uD;
float knots(vec2 p,float k,float s,float z){p*=k;vec2 i=floor(p),f=p-i;float c=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y);vec3 o=h33(vec3(i+g,s));vec2 d=g+o.xy-f;c+=pow(o.z,4.)*exp(-dot(d,d)*z/(.15+o.z*o.z));}return c;}
void main(){vec2 p=(vUv*2.-1.)*1.05;float s=uD.x*13.7;vec2 w=vec2(fbm(vec3(p*2.6,s),6),fbm(vec3(p*2.6,s+9.),6))-.5;vec2 q=p+w*(.09+.12*uB.y+.5*uD.w);float r=length(q),R=length(p);
 vec2 k=spiral(q,uA.y);float a=k.x,l=k.y,bar=uA.z;vec3 n=vec3(cos(a)*3.,sin(a)*3.,l*11.+s);vec2 k2=spiral(q,uA.y*.42);vec3 n2=vec3(cos(k2.x)*5.,sin(k2.x)*5.,k2.y*6.+s);
 float cloud=smoothstep(.25,.75,fbm(n*1.7,8)*.55+fbm(vec3(p*8.,s),8)*.45),fil=ridge(n*2.3+3.,8),fea=ridge(n2*1.6+w.x*3.,8),grain=fbm(vec3(p*60.,s),4);
 float on=smoothstep(bar*.7,bar*1.2,r),P=arms(a+(cloud-.5)*.9*uB.y+w.x*1.2,uA.x,uA.w*1.5,uB.x)*on;P=mix(P,smoothstep(.35,.85,fbm(n2*.8,6)),uB.y*.6);
 if(uD.z<0.){float da=abs(mod(a-.923+3.1416,6.2832)-3.1416);P=max(P,.8*exp(-da*da*22.)*smoothstep(.2,.02,abs(r-.56)));}
 if(uD.z>0.)P=P*.3+1.5*exp(-pow((r-.62)*9.,2.))*(.4+cloud);
 float edge=smoothstep(1.,.45,R+(.5-cloud)*.34-P*.1)*smoothstep(1.03,.9,R),old=exp(-R*5.4)*1.15*(.55+.9*P)*(.8+.4*grain)+exp(-R*2.6)*.16*(.3+1.4*P)*edge;
 vec2 b=q;b.y*=2.9;float br=length(b)/max(bar,.01);if(bar>.02)old+=.6*exp(-pow(br,2.4)*1.2);
 float c2=cloud*cloud,yng=pow(P,1.4)*edge*on*(exp(-R*1.9)*1.1+.1)*(.12+1.5*c2)*(.55+.9*grain),kn=knots(q,30.,s,34.)+.7*knots(q,62.,s+3.,30.);yng+=pow(P,1.5)*edge*on*kn*(.3+c2)*(.7+exp(-R*1.5))*1.1;yng*=uB.w;
 float hii=smoothstep(.3,.95,P)*edge*on*(knots(q,21.,s+7.,26.)*1.3+knots(q,44.,s+11.,22.))*(.2+cloud)*uD.y;
 // 먼지는 팔의 안쪽 가장자리를 따라 흐르고, 가는 곁가지를 뻗는다
 float D=arms(a+.5/uA.x+(cloud-.5)*.35+w.y*.6,uA.x,uA.w*3.2,uB.x*.9)*on,lane=bar>.02?exp(-pow((q.y+sign(q.x)*(bar*.05+abs(q.x)*.12)+w.x*.05)*60.,2.))*smoothstep(bar*1.1,bar*.7,abs(q.x))*smoothstep(.015,.06,R):0.;
 float dust=(D*(.25+1.9*fil*fil)+1.3*pow(fea,6.)*smoothstep(.05,.6,P+.25*D)+.35*pow(fil,7.)+lane*1.5*fil)*smoothstep(1.,.5,R)*smoothstep(.02,.1,R)*uB.z*(.3+1.1*exp(-R*1.9));
 gl_FragColor=sqrt(clamp(vec4(old,yng*.62,dust*.7,hii*.5),0.,1.));}`;

// 우리은하. 고리 값이 음수이면 태양이 놓인 오리온팔을 덧그린다
export const HERO = { a: [2, 4.35, .3, 3.2], b: [.5, .3, 1.1, 1], d: [3.1, 1, -1, 0] };
// 멀리 흩어진 은하의 본 열여섯 가지
export const KINDS = [
  HERO, { a: [2, 5.4, .12, 3], b: [.3, .22, 1.15, .75], d: [7.7, .55, 0, 0] }, { a: [3, 2.7, .04, 2.2], b: [.2, .75, .7, 1.2], d: [4.4, 1.3, 0, 0] }, { a: [2, 2.6, .34, 4], b: [0, .15, .9, .95], d: [9.2, .9, 0, 0] },
  { a: [2, 2.2, .05, 3.4], b: [0, .2, 1, 1.15], d: [12.3, 1.2, 0, 0] }, { a: [4, 3, .1, 2.4], b: [0, .4, .8, 1.1], d: [15.9, 1, 0, 0] }, { a: [5, 3.4, .02, 1.7], b: [0, .9, .6, 1.1], d: [18.2, 1, 0, 0] }, { a: [2, 6.5, .2, 4.5], b: [.2, .1, 1.2, .55], d: [21.4, .3, 0, 0] },
  { a: [2, 4, .32, 3], b: [0, .3, .5, .7], d: [24.8, .5, 1, 0] }, { a: [2, 3, .02, 2], b: [0, .3, .3, 1], d: [27.1, 1, 1, 0] }, { a: [2, 7, .25, 1.4], b: [0, .4, .2, .15], d: [30.5, 0, 0, 0] }, { a: [2, 6, .01, 1.2], b: [0, .3, .9, .1], d: [33.6, 0, 0, 0] },
  { a: [1, 1.4, .25, 1.6], b: [0, 1, .5, 1.1], d: [36.9, 1.6, 0, 1] }, { a: [1, 1, .3, 1.2], b: [0, 1, .6, 1.2], d: [39.2, 1.8, 0, 1.6] }, { a: [2, 2, .02, 1.5], b: [0, 1, .3, .9], d: [42.7, 1.2, 0, .8] }, { a: [3, 3.6, .22, 2.8], b: [.3, .5, 1, 1], d: [45.3, 1, 0, 0] },
];
const FULL = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// 은하 그림을 굽는다. 여러 장이면 바둑판으로 늘어놓는다
export function bakeGalaxies(renderer, list, size, cols = 1) {
  const rt = new THREE.WebGLRenderTarget(size * cols, size * Math.ceil(list.length / cols), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), u = { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uD: { value: new THREE.Vector4() } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: FULL, fragmentShader: MAP, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), c = new THREE.Camera(), old = renderer.getRenderTarget(), ac = renderer.autoClear; q.frustumCulled = false; renderer.autoClear = false; rt.texture.generateMipmaps = false;
  list.forEach((k, i) => { u.uA.value.set(...k.a); u.uB.value.set(...k.b); u.uD.value.set(...k.d); rt.viewport.set(i % cols * size, Math.floor(i / cols) * size, size, size); rt.scissor.copy(rt.viewport); rt.scissorTest = true; if (i === list.length - 1) rt.texture.generateMipmaps = true; renderer.setRenderTarget(rt); renderer.render(q, c); });
  rt.viewport.set(0, 0, rt.width, rt.height); rt.scissorTest = false; renderer.setRenderTarget(old); renderer.autoClear = ac; m.dispose(); q.geometry.dispose(); return rt;
}

// 시선을 따라 원반을 지나며 빛을 모으고 먼지로 가린다. 은하의 몸은 반지름 1, 원반은 xz 평면이다
export const DISC = /* glsl */`uniform sampler2D uMap;
#ifdef NEAR
precision highp sampler3D;uniform sampler3D uN;uniform float uMag;
#endif
vec4 disc(vec3 o,vec3 d,vec4 tile,vec4 bulge,vec3 tint,float jit,float thick,out float tau){
 const float N=float(STEPS);float H=.075*thick,cx=dot(o,d);vec3 col=vec3(0.);tau=0.;
 // 반지름 1 인 통 안에서 원반과 만나는 구간
 vec2 oh=o.xz,dh=d.xz;float A=dot(dh,dh)+1e-6,B=dot(oh,dh),Cc=dot(oh,oh)-1.,q=B*B-A*Cc;float dy=abs(d.y)<1e-4?1e-4:d.y;vec2 ty=vec2(-H-o.y,H-o.y)/dy;float t0=max(min(ty.x,ty.y),0.),t1=max(ty.x,ty.y);
 if(q>0.){q=sqrt(q);t0=max(t0,(-B-q)/A);t1=min(t1,(-B+q)/A);}else t1=t0-1.;
 // 가운데 부푼 곳과 타원은하: 시선에 쌓인 빛을 식 하나로 구한다
 vec3 e=vec3(1.,1./bulge.z,1.)/bulge.y,oe=o*e,de=d*e;float dd=dot(de,de),tb=-dot(oe,de)/dd,b2=dot(oe,oe)-tb*tb*dd;float bl=tb>0.?bulge.x*pow(b2+.02,-1.25)*smoothstep(12.,2.,b2)*.03:0.;vec3 bc=bl*mix(vec3(1.,.66,.36),vec3(1.,.86,.62),smoothstep(3.,0.,b2))*tint;
 bool done=false;if(t1>t0){float dt=(t1-t0)/N,t=t0+dt*jit;for(int i=0;i<STEPS;i++){vec3 p=o+d*t;float h=abs(p.y)/thick,z1=exp(-h*46.),z2=exp(-h*80.);if(!done&&t>tb){col+=bc*exp(-tau);done=true;}
  vec4 m=texture2D(uMap,tile.xy+(vec2(p.x,-p.z)/1.05*.5+.5)*tile.zw);m*=m;m*=step(dot(p.xz,p.xz),1.);
#ifdef NEAR
  // 가까이에서는 구름과 먼지의 잔결을 더한다
  if(uMag>1.4){vec4 n1=texture(uN,p*5.3),n2=texture(uN,p*19.+n1.xyz*.2);float k=smoothstep(1.4,5.,uMag),c1=(.3+1.4*n1.r)*(.5+n2.b);m*=mix(vec4(1.),vec4(.55+.5*c1,c1*c1,(.25+1.5*n2.g)*(.5+n1.g),c1*c1*1.4),k);}
#endif
  float k=exp(-tau)*dt/thick;col+=k*(m.r*z1*30.*vec3(1.,.74,.47)*tint+m.g*z2*62.*vec3(.42,.62,1.12)*tint+m.a*z2*95.*vec3(1.15,.2,.36));tau+=m.b*z2*dt/thick*105.;t+=dt;}}
 if(!done)col+=bc*exp(-tau);return vec4(col,1.);}`;

// 여러 은하를 한 번에 그린다. 자리, 방향, 크기, 본, 회전을 은하마다 따로 준다
// near: 은하 속으로 들어갈 만큼 다가가는 몇 안 되는 은하. 안에 들어서면 판이 화면을 다 덮게 한다
export function makeGalaxies(st, K, n, map, { steps = 6, cols = 4, rows = 4, near } = {}) {
  const g = new THREE.InstancedBufferGeometry(), at = (k, s, d) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s).fill(d ?? 0), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
  const P = at('ip', 4), Q = at('iq', 4), S = at('is', 4), B = at('ib', 4), T = at('it', 4);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: near ? { STEPS: steps, NEAR: 1 } : { STEPS: steps }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: map.texture ?? map }, uA: st.uA, uT: K.T, uG: { value: new THREE.Vector2(cols, rows) }, ...(near ? { uN: K.noise, uMag: st.uS } : {}) },
    vertexShader: /* glsl */`attribute vec4 ip,iq,is,ib,it;varying vec3 vO,vD;varying vec4 vT,vB,vC;uniform vec2 uG;vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec4 v=modelViewMatrix*vec4(ip.xyz,1.);float s=length(modelMatrix[0].xyz),R=ip.w*s,z=max(length(v.xyz),1e-3),far=max(ib.y*3.2,1.02)*R;vec3 f=v.xyz/z,x=normalize(cross(f,vec3(0.,1.,.01))),y=cross(x,f);float k=far*z/sqrt(max(z*z-far*far,z*z*.02));v.xyz+=(x*position.x+y*position.y)*k;${near ? 'if(z<far*1.04)v=vec4(position.xy*1.02/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.,1.);' : ''}
vec3 w=mat3(modelMatrix)*vec3(0.);mat3 iv=transpose(mat3(viewMatrix)),im=transpose(mat3(modelMatrix))/s;vec3 c=(modelMatrix*vec4(ip.xyz,1.)).xyz,d=iv*v.xyz,o=cameraPosition-c;vec4 q=vec4(-iq.xyz,iq.w);vO=rot(q,im*o/s)/ip.w*s;vD=rot(q,im*d);vO=rot(q,im*o)/R;
float a=is.y,cs=cos(a),sn=sin(a);vO.xz=mat2(cs,sn,-sn,cs)*vO.xz;vD.xz=mat2(cs,sn,-sn,cs)*vD.xz;vT=vec4(mod(is.x,uG.x)/uG.x,floor(is.x/uG.x)/uG.y,1./uG);vB=ib;vC=vec4(it.rgb,is.z*smoothstep(.2,1.2,z));gl_Position=vC.a<.001?vec4(9.,9.,9.,1.):projectionMatrix*v;}`,
    fragmentShader: NOISE + DISC + /* glsl */`varying vec3 vO,vD;varying vec4 vT,vB,vC;uniform float uA,uT;void main(){float tau;vec4 c=disc(vO,normalize(vD),vT,vB,vC.rgb,h21(gl_FragCoord.xy+fract(uT)*31.),vB.w,tau);float a=uA*min(vC.a,1.);gl_FragColor=vec4(c.rgb*uA*vC.a,(1.-exp(-tau))*a);}` })); m.frustumCulled = false; m.renderOrder = 3; st.g.add(m);
  // b: [부푼 곳의 밝기, 크기, 납작함, 원반 두께]
  return { m, n, set(i, p, r, q, tile = 0, spin = 0, gain = 1, b = [1, .16, .8, 1], c = [1, 1, 1]) { P.setXYZW(i, p.x, p.y, p.z, r); Q.setXYZW(i, q.x, q.y, q.z, q.w); S.setXYZW(i, tile, spin, gain, 0); B.setXYZW(i, ...b); T.setXYZW(i, ...c, 1); }, pos: P, spin: S, flush() { P.needsUpdate = S.needsUpdate = true; }, all() { for (const a of [P, Q, S, B, T]) a.needsUpdate = true; } };
}
