// 작은 세계. 물방울에서 시공간의 거품까지, 단계마다 스스로 움직이고 서로 반응하는 장면을 겹쳐 놓고 끝없이 확대한다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';
import { quantum } from './quantum.js';
const { sin, cos, PI, max, min, abs, hypot, random, exp, floor } = Math;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), rnd = (a = 1) => (random() * 2 - 1) * a;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const Z1 = V(0, 0, 1), O = V(), t1 = V(), t2 = V(), t3 = V(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), one = V(1, 1, 1);
const VS = 42; // 한 단계 내려갈 때 화면이 커지는 배율

// 몸통이 되는 재질. 반투명한 속살, 가장자리 빛, 꿈틀거림을 한 벌로 쓴다
const BODY_V = NOISE + /* glsl */`uniform float uT;uniform vec3 uW;varying vec3 vN,vV,vP;varying float vI;
#ifdef USE_INSTANCING_COLOR
varying vec3 vK;
#endif
//DEF
void main(){vec3 p=position,n=normal;float ph=0.;
#ifdef USE_INSTANCING
ph=float(gl_InstanceID)*1.73;
#endif
#ifdef USE_INSTANCING_COLOR
vK=instanceColor;
#endif
vI=ph;
//MOVE
if(uW.x>0.){float e=.07;vec3 q=p*uW.y+ph+uT*uW.z;float k=vn(q);vec3 g=vec3(vn(q+vec3(e,0,0)),vn(q+vec3(0,e,0)),vn(q+vec3(0,0,e)))-k;p+=n*(k-.5)*uW.x;n=normalize(n-(g-n*dot(g,n))/e*uW.x*uW.y);}
vP=p;mat4 m=modelMatrix;
#ifdef USE_INSTANCING
m=modelMatrix*instanceMatrix;
#endif
vec4 v=viewMatrix*m*vec4(p,1.);vV=-v.xyz;vN=mat3(viewMatrix)*mat3(m)*n;gl_Position=projectionMatrix*v;}`;
const BODY_F = NOISE + /* glsl */`uniform vec3 uC0,uC1,uRim,uGl,uFog;uniform float uT,uA,uAl,uPat,uSp,uFp,uFd;varying vec3 vN,vV,vP;varying float vI;
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
varying vec3 vK;
#endif
//DEF
void main(){vec3 N=normalize(vN),V=normalize(vV);if(!gl_FrontFacing)N=-N;float nv=clamp(dot(N,V),0.,1.),f=pow(1.-nv,uFp),z=length(vV),al=uAl;vec3 L=normalize(vec3(.3,.8,.5));
float d=.5+.5*dot(N,L),n=uPat>0.?fbm(vP*uPat+vI,3):.5;vec3 b=mix(uC0,uC1,smoothstep(.3,.7,n)),gl=uGl;
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
b*=vK;gl*=vK;
#endif
float sp=pow(max(dot(N,normalize(L+V)),0.),80.)*uSp;
//PAT
vec3 c=b*(.2+.95*d*d)+uRim*f+gl*(.3+n*.9)+sp;c=mix(c,uFog,1.-exp(-z*z*uFd*uFd));
gl_FragColor=vec4(c,mix(al,1.,min(f*1.1+sp,1.))*uA*smoothstep(.6,3.,z));}`;

export function makeMicro(renderer, { low } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .1, 300), T = { value: 0 }, PX = { value: 800 };
  const M = { scene, cam, T, PX, q: 1, to: 1, from: 1, yaw: .4, pitch: .12, active: false, low, auto: false, kind: 'C' };

  // --- 도구 ---
  const K = M.kit = {
    T, PX, low,
    mat(st, o = {}) {
      const { c0 = '#335', c1 = '#aac', rim = '#000', gl = '#000', al = 1, pat = 2, sp = .5, fp = 2.6, wob, side = 0, add, dw, pattern = '', def = '', move = '', vdef = '', u = {} } = o;
      return new THREE.ShaderMaterial({ transparent: true, depthWrite: dw ?? al >= .95, side, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: BODY_V.replace('//DEF', vdef).replace('//MOVE', move), fragmentShader: BODY_F.replace('//DEF', def).replace('//PAT', pattern),
        uniforms: { uT: T, uA: st.uA, uFog: st.fog, uFd: { value: o.fd ?? .034 }, uC0: { value: C(c0) }, uC1: { value: C(c1) }, uRim: { value: C(rim) }, uGl: { value: C(gl) }, uAl: { value: al }, uPat: { value: pat }, uSp: { value: sp }, uFp: { value: fp }, uW: { value: V(...(wob ?? [0, 1, 1])) }, ...u } });
    },
    mesh(st, geo, mat, x = 0, y = 0, z = 0, p) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (p ?? st.g).add(m); return m; },
    inst(st, geo, mat, n, col, p) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; if (col) for (let i = 0; i < n; i++) m.setColorAt(i, C(typeof col === 'function' ? col(i) : col[i % col.length])); (p ?? st.g).add(m); return m; },
    put(im, i, p, s = 1, q = null) { m4.compose(p, q ?? q4.identity(), t3.setScalar(s)); im.setMatrixAt(i, m4); },
    aim(q, d) { return q.setFromUnitVectors(Z1, t3.copy(d).normalize()); },
    // 여러 점을 잇는 매끄러운 관
    tube(pts, r, seg = 60, rad = 7) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rad); },
    merge(list) { const P = [], N = [], I = []; for (const g of list) { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal, ix = g.index; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); } if (ix) for (let i = 0; i < ix.count; i++) I.push(ix.getX(i) + b); else for (let i = 0; i < p.count; i++) I.push(i + b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; },
    // 스스로 떠다니는 점들. vert 에서 p(위치), s(크기), c(색), a(밝기)를 정한다
    dots(st, n, vert, { u = {}, def = '', soft = 3, p, add = true } = {}) {
      const g = new THREE.BufferGeometry(), h = new Float32Array(n * 4); for (let i = 0; i < h.length; i++) h[i] = random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('h', new THREE.BufferAttribute(h, 4));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: T, uPx: PX, uA: st.uA, ...u }, vertexShader: NOISE + `attribute vec4 h;uniform float uT,uPx,uA;varying vec4 vC;${def}
void main(){vec3 p=vec3(0.),c=vec3(1.);float s=.05,a=1.;{${vert}}vec4 v=modelViewMatrix*vec4(p,1.);float zv=-v.z,ks=length(modelMatrix[0].xyz);gl_PointSize=clamp(s*ks*uPx/max(zv,.1),1.,uPx*.2);vC=vec4(c,a*uA*smoothstep(.5,2.6,zv));gl_Position=vC.a<.002?vec4(9.,9.,9.,1.):projectionMatrix*v;}`,
        fragmentShader: `varying vec4 vC;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float e=exp(-r*r*${soft.toFixed(1)})*(1.-r*r);gl_FragColor=${add ? 'vec4(vC.rgb*e*vC.a,1.)' : 'vec4(vC.rgb,e*vC.a)'};}` })); m.frustumCulled = false; m.renderOrder = 4; (p ?? st.g).add(m); return m;
    },
    // 한 번 쏘면 스스로 날아가 사라지는 불씨
    sparks(st, n) {
      const g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, P = at('position', 3), Q = at('vel', 3), B = at('col', 3), L = at('life', 3); let h = 0, dirty = false;
      const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uPx: PX, uA: st.uA }, vertexShader: 'attribute vec3 vel,col,life;varying vec3 vC;uniform float uT,uPx,uA;void main(){float t=(uT-life.x)/max(life.y,.01);if(t<0.||t>=1.||life.y<=0.){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}vec4 v=modelViewMatrix*vec4(position+vel*t,1.);vC=col*uA*sin(3.1416*pow(t,.6))*smoothstep(.5,2.5,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp(life.z*length(modelMatrix[0].xyz)*uPx/-v.z,1.,uPx*.2);}', fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*(exp(-r*r*4.)+exp(-r*r*26.))*step(r,1.),1.);}' }));
      m.frustumCulled = false; m.renderOrder = 5; st.g.add(m);
      const emit = (p, v, c, life, size) => { const i = h; h = (h + 1) % n; P.setXYZ(i, p.x, p.y, p.z); Q.setXYZ(i, v.x, v.y, v.z); B.setXYZ(i, c[0], c[1], c[2]); L.setXYZ(i, T.value, life, size); dirty = true; };
      return { emit, pop(p, k, c, r = 1, life = 1, size = .12) { for (let i = 0; i < k; i++) emit(p, t1.randomDirection().multiplyScalar(r * (.3 + .7 * random())), c, life * (.5 + .5 * random()), size * (.4 + .8 * random())); }, flush() { if (dirty) { for (const a of [P, Q, B, L]) a.needsUpdate = true; dirty = false; } } };
    },
    // 구 안을 걸어가며 빛을 모으는 부피 그림. frag 에서 p(자리)를 보고 e(빛)와 a(가림)를 정한다
    vol(st, r, { frag, pre = '', def = '', steps = 28, u = {}, p }) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: T, uA: st.uA, uR: { value: r * .99 }, ...u },
        vertexShader: 'varying vec3 vO,vD;void main(){vO=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vD=position-vO;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: NOISE + `varying vec3 vO,vD;uniform float uT,uA,uR;${def}
void main(){vec3 rd=normalize(vD);float b=dot(vO,rd),q=b*b-dot(vO,vO)+uR*uR;if(q<0.)discard;q=sqrt(q);float t0=max(-b-q,0.),t1=-b+q,dt=(t1-t0)/${steps.toFixed(1)},t=t0+dt*h21(gl_FragCoord.xy+fract(uT*7.)*50.);vec4 o=vec4(0.);${pre}
for(int i=0;i<${steps};i++){vec3 p=vO+rd*t,e=vec3(0.);float a=0.;${frag}o.rgb+=(1.-o.a)*e*dt;o.a+=(1.-o.a)*(1.-exp(-a*dt));t+=dt;}gl_FragColor=o*uA;}` }));
      m.frustumCulled = false; m.renderOrder = 3; (p ?? st.g).add(m); return m;
    },
    // 부피 속의 같은 값 면을 얇은 유리막으로 그린다. D(p) 는 세 갈래 밀도, tint 는 막의 빛깔, glow 는 막 사이를 채우는 빛
    film(st, r, steps, u, def, pre, glow) {
      const m = K.vol(st, r, { steps, u, def });
      m.material.fragmentShader = NOISE + `varying vec3 vO,vD;uniform float uT,uA,uR;float glass=.32,gain=.8,haze=0.;${def}
void main(){vec3 rd=normalize(vD);float b=dot(vO,rd),q=b*b-dot(vO,vO)+uR*uR;if(q<0.)discard;q=sqrt(q);${pre}float t0=max(-b-q,.02),t1=-b+q,dt=(t1-t0)/${steps.toFixed(1)},t=t0+dt*h21(gl_FragCoord.xy+fract(uT*7.)*50.);vec4 o=vec4(0.);vec3 a=D(vO+rd*t0)-ISO,L=normalize(vec3(.35,.8,.5));int hits=0;float pt=t0;
for(int i=0;i<${steps};i++){vec3 p=vO+rd*t,v=D(p),c=v-ISO,e=vec3(0.);${glow}o.rgb+=(1.-o.a)*e*dt;
for(int k=0;k<3;k++)if(a[k]*c[k]<0.&&hits<7){hits++;float s=a[k]/(a[k]-c[k]);vec3 x=vO+rd*mix(pt,t,s);vec2 h=vec2(.03,0.);float g=D(x)[k];vec3 n=normalize(vec3(D(x+h.xyy)[k],D(x+h.yxy)[k],D(x+h.yyx)[k])-g+1e-7);if(dot(n,rd)>0.)n=-n;float nv=clamp(-dot(n,rd),0.,1.),f=pow(1.-nv,2.2),sp=pow(max(dot(reflect(rd,n),L),0.),40.);float al=glass*(.22+.95*f);o.rgb+=(1.-o.a)*(tint(k,x,nv)*(.05+.85*f*f+.18*f+.07*max(dot(n,L),0.))+sp*.7)*gain*exp(-max(0.,mix(pt,t,s)-t0)*haze);o.a+=(1.-o.a)*al;}
a=c;pt=t;t+=dt;if(o.a>.97)break;}gl_FragColor=o*uA;}`; return m;
    },
    // 굵기가 있는 듯 빛나는 선분 묶음. 끝점은 매 프레임 바꿀 수 있다
    lines(st, n, col, w = .03, { frag = '', u = {}, p, seg = 1 } = {}) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), D = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4); for (const a of [A, B, D]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', A); g.setAttribute('b', B); g.setAttribute('d', D); g.instanceCount = n;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { uT: T, uA: st.uA, uC: { value: C(col) }, uW: { value: w }, ...u }, vertexShader: `attribute vec3 a,b;attribute vec4 d;varying vec2 vU;varying vec4 vD;varying float vL,vN,vG;uniform float uW;void main(){vG=(float(gl_InstanceID%${seg})+position.x)/${seg}.;vec4 p=modelViewMatrix*vec4(a,1.),q=modelViewMatrix*vec4(b,1.);vec3 e=q.xyz-p.xyz;vL=length(b-a);vec4 v=mix(p,q,position.x);vec3 s=normalize(cross(e,v.xyz)+1e-5);v.xyz+=s*position.y*uW*d.w*length(modelMatrix[0].xyz);vU=vec2(position.x,position.y);vD=d;vN=smoothstep(.5,2.6,-v.z);gl_Position=projectionMatrix*v;}`,
        fragmentShader: NOISE + `varying vec2 vU;varying vec4 vD;varying float vL,vN,vG;uniform float uT,uA;uniform vec3 uC;void main(){float y=vU.y,g=exp(-y*y*5.)*(1.-y*y);vec3 c=uC*vD.rgb;${frag}gl_FragColor=vec4(c*g*uA*vN,1.);}` })); m.frustumCulled = false; m.renderOrder = 4; (p ?? st.g).add(m);
      return { m, set(i, p, q, r = 1, gg = 1, b = 1, w = 1) { A.setXYZ(i, p.x, p.y, p.z); B.setXYZ(i, q.x, q.y, q.z); D.setXYZW(i, r, gg, b, w); }, flush() { A.needsUpdate = B.needsUpdate = D.needsUpdate = true; } };
    },
  };

  // --- 배경 ---
  const bg = { a: { value: C('#000') }, b: { value: C('#000') }, c: { value: C('#000') }, r: { value: 0 }, uT: T, uK: { value: C('#fff') }, uQ: { value: 0 }, uPx: PX };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: bg, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.);}',
    fragmentShader: NOISE + `varying vec3 vD;uniform vec3 a,b,c;uniform float r,uT;void main(){vec3 d=normalize(vD);float g=max(dot(d,normalize(-cameraPosition)),0.),n=fbm(d*2.4+vec3(0.,uT*.02,uT*.015),4);vec3 k=mix(c,b,smoothstep(-.9,.9,d.y))*(.45+1.1*n)+a*pow(g,5.)*(.5+n);
 if(r>0.){float s=atan(d.x,d.z);float w=pow(vn(vec3(s*7.,uT*.1,1.)),3.)+.6*pow(vn(vec3(s*17.,uT*.17,5.)),3.);k+=b*w*smoothstep(-.5,.9,d.y)*r*2.2;}gl_FragColor=vec4(k,1.);}` })); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  // 초점이 맞지 않은 알갱이들. 확대하면 카메라 곁을 스쳐 지나간다
  const wrap = { uA: { value: 1 }, g: scene };
  const bok = K.dots(wrap, low ? 130 : 220, 'float k=fract(h.x+uQ*.9);vec3 d=normalize(h.yzw*2.-1.+1e-3);p=d*exp(mix(-.6,3.2,k))+.4*sin(uT*.2+h.yzw*30.);vec4 w=viewMatrix*vec4(p,1.);float o=abs(-w.z-11.)*.035;s=.03+o;c=uK;a=smoothstep(0.,.2,k)*smoothstep(1.,.8,k)*.0011/(.0016+o*o)*(.3+.7*h.y);', { u: { uQ: bg.uQ, uK: bg.uK }, def: 'uniform float uQ;uniform vec3 uK;', soft: 1.2 });

  // --- 물방울 속 ---
  const ball = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b);
  function slipper() {
    const g = new THREE.CylinderGeometry(1, 1, 1, 40, 36, true).rotateX(PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) * 2, a = Math.atan2(p.getY(i), p.getX(i)), r = .58 * Math.pow(max(0, 1 - Math.pow(abs(z), 2.3)), .5) * (1 + .2 * z), k = exp(-Math.pow((z - .15) * 2.1, 2)) * max(0, cos(a)); p.setXYZ(i, cos(a) * r - k * .2, sin(a) * r, z * 1.75); } g.computeVertexNormals(); return g;
  }
  function plankton(st) {
    const { mat, mesh, inst, put, aim, dots } = K, g = st.g, fx = st.fx = K.sparks(st, 700), sg = slipper();
    const skin = mat(st, { c0: '#123c4a', c1: '#5ab0a4', rim: '#9fe8ff', al: .16, pat: 3.4, sp: 1.4, fp: 2.2, wob: [.09, 2, .5], dw: false, pattern: 'b+=vec3(.5,.8,.7)*pow(vn(vP*26.),6.)*1.5;' });
    const cil = (() => { const n = low ? 700 : 1300, P = [], N = [], S = [], p = sg.attributes.position, m = sg.attributes.normal; for (let i = 0; i < n; i++) { const j = floor(random() * p.count); for (let k = 0; k < 3; k++) for (const s of [k / 3, (k + 1) / 3]) { P.push(p.getX(j), p.getY(j), p.getZ(j)); N.push(m.getX(j), m.getY(j), m.getZ(j)); S.push(s); } } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); c.setAttribute('s', new THREE.Float32BufferAttribute(S, 1)); return c; })();
    const cilM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uA: st.uA }, vertexShader: 'attribute float s;uniform float uT;varying float vS;void main(){float w=sin(uT*13.-position.z*7.+position.x*3.);vec3 p=position+normal*.2*s+vec3(0.,0.,-1.)*(.35+.65*w)*.17*s*s;vec4 v=modelViewMatrix*vec4(p,1.);vS=(1.-s*.7)*smoothstep(.6,3.,-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float vS;uniform float uA;void main(){gl_FragColor=vec4(vec3(.34,.62,.66)*vS*uA*.75,1.);}' });
    const nucM = mat(st, { c0: '#3a1c5e', c1: '#b57ae0', rim: '#e0b0ff', gl: '#2a0c48', pat: 5, wob: [.08, 4, .3] }), foodM = mat(st, { c0: '#3a4a10', c1: '#a8c83a', rim: '#e8ff90', gl: '#1c2a04', al: .8, pat: 8 }), vacM = mat(st, { c0: '#0c3a50', c1: '#3a90b0', rim: '#c8f4ff', al: .14, pat: 0, sp: 1.6, dw: false });
    const cell = full => { const b = new THREE.Group(); b.add(new THREE.Mesh(sg, skin), new THREE.LineSegments(cil, cilM)); b.children[0].renderOrder = 2; const nuc = mesh(st, ball(1), nucM, 0, 0, 0, b); nuc.scale.set(.2, .19, .36); const small = mesh(st, ball(.06), nucM, .2, .1, .2, b), food = [], vac = [1, -1].map(s => mesh(st, ball(1), vacM, -.12, .1, s * .95, b)); for (let i = 0; i < (full ? 8 : 4); i++) food.push(mesh(st, ball(.075 + random() * .05, 14, 10), foodM, 0, 0, 0, b)); g.add(b); return { b, food, vac, ph: random() * 9, spin: random() * 6, p: V(), h: V(0, 0, 1), full: 0, s: 1 }; };
    const hero = cell(true), pals = [cell(), cell(), cell()]; hero.h.set(.5, .8, .33).normalize(); pals.forEach((c, i) => { c.s = .62 + i * .1; c.p.set([-3, 3.2, -1][i], [2.6, -1.6, -4.4][i], [-3, -2, 1][i]); c.b.scale.setScalar(c.s); c.h.randomDirection(); });
    // 초록 조류
    const nA = low ? 26 : 38, algM = mat(st, { c0: '#0c3a0c', c1: '#5cc83a', rim: '#c8ff80', gl: '#0a2a04', pat: 3, sp: 1.2, pattern: 'float cup=smoothstep(-.3,.6,vP.z);b=mix(b,vec3(.75,.95,.5),cup*.5);b=mix(b,vec3(1.,.25,.05),smoothstep(.1,.06,length(vP-vec3(.7,.35,.4))/3.));' }), alg = inst(st, ball(1, 18, 14), algM, nA), tail = K.merge([1, -1].map(s => K.tube([V(s * .3, 0, .9), V(s * .9, 0, 1.6), V(s * 1.5, 0, 1.4), V(s * 2, 0, .7)], .05, 14, 4))), flg = inst(st, tail, mat(st, { c0: '#80c070', c1: '#c8f0a0', al: .7, pat: 0, move: 'float k=length(p.xy);p.z+=sin(k*3.-uT*16.+ph)*.35*k;p.x*=1.-.12*sin(uT*16.+ph);' }), nA);
    const A = Array.from({ length: nA }, () => ({ p: V().randomDirection().multiplyScalar(1.6 + random() * 4.4), v: V().randomDirection().multiplyScalar(.3), r: .1 + random() * .08, k: 1, in: null })), renew = a => { a.p.randomDirection().multiplyScalar(6.4); a.k = .01; a.in = null; };
    // 볼복스: 수백 개의 세포가 한 몸처럼 구른다
    const vol = [[-2.5, 3.1, -4.2, 1.25], [3.5, -3.3, -6, 1.5]].map(([x, y, z, r]) => { const b = new THREE.Group(), n = 260, s = inst(st, ball(.05, 8, 6), algM, n, null, b); for (let i = 0; i < n; i++) { const c = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - c * c); put(s, i, t1.set(cos(a) * q, c, sin(a) * q).multiplyScalar(r), 1); } const film = mesh(st, ball(r, 32, 24), mat(st, { c0: '#0c2c14', c1: '#2a7a3a', rim: '#8ae07a', al: .08, pat: 0, sp: .8, fp: 3, dw: false }), 0, 0, 0, b); film.renderOrder = 3; for (let i = 0; i < 5; i++) { t1.randomDirection().multiplyScalar(r * .5); mesh(st, ball(r * (.16 + random() * .1), 18, 14), mat(st, { c0: '#0a3010', c1: '#3aa03a', rim: '#b0ff80', gl: '#062006', pat: 9 }), t1.x, t1.y, t1.z, b); } b.position.set(x, y, z); g.add(b); return { b, o: b.position.clone(), a: V().randomDirection() }; });
    // 규조류: 유리 껍데기를 두른 조류
    const glass = mat(st, { c0: '#5a3a0c', c1: '#d8a848', rim: '#fff0c0', gl: '#1a0e02', al: .55, pat: 2, sp: 2.4, pattern: 'float st=.5+.5*sin(vP.z*46.);b*=.65+.6*st*step(.02,abs(vP.x));', dw: true }), boat = new THREE.SphereGeometry(1, 18, 24).scale(.17, .11, 1), nB = 9, boats = inst(st, boat, glass, nB), B = Array.from({ length: nB }, () => ({ p: V(rnd(4), rnd(6), rnd(4) - 1.5), h: V().randomDirection(), s: .28 + random() * .3 }));
    const star = K.merge(Array.from({ length: 8 }, (_, i) => new THREE.CapsuleGeometry(.035, 1, 3, 8).translate(0, .6, 0).rotateZ(i * PI / 4))), stars = [[2.5, 2.8, -2.4], [-3.2, -2.4, -3]].map(([x, y, z]) => mesh(st, star, glass, x, y, z));
    // 아메바: 헛발을 뻗어 먹이를 감싼다
    const lob = { value: Array.from({ length: 6 }, () => new THREE.Vector4(...V().randomDirection().toArray(), .2)) }, amo = mesh(st, ball(1, 64, 44), mat(st, { c0: '#4a3a50', c1: '#c8a8b0', rim: '#ffe0e8', al: .34, pat: 4, sp: 1, fp: 2, dw: false, u: { uL: lob }, vdef: 'uniform vec4 uL[6];vec3 bod(vec3 d){float k=.62+.1*vn(d*2.6+uT*.35);for(int i=0;i<6;i++)k+=uL[i].w*exp(7.*(dot(d,uL[i].xyz)-1.));return d*k*vec3(1.,.6,1.);}', move: 'vec3 d=normalize(p),x=normalize(cross(d,vec3(.3,1.,.2))),y=cross(d,x);p=bod(d);n=normalize(cross(bod(normalize(d+x*.05))-p,bod(normalize(d+y*.05))-p));if(dot(n,d)<0.)n=-n;', pattern: 'b=mix(b,vec3(.55,.4,.2),pow(vn(vP*13.+vec3(0.,0.,uT*.3)),5.)*2.);' }), 1.1, -3.1, .3), amoN = mesh(st, ball(.2), nucM, 1.1, -3.1, .3); amo.renderOrder = 2; let prey = null;
    dots(st, low ? 260 : 480, 'p=(h.xyz*2.-1.)*vec3(6.,8.,6.);p+=vec3(sin(uT*(.6+h.w)+h.x*40.),sin(uT*(.5+h.y)+h.z*30.),cos(uT*(.7+h.x)+h.y*50.))*.35;s=.045+.05*h.w;c=vec3(.75,.9,.6);a=.35;', { soft: 2 });
    let light = 0; st.act = () => { light = 5; };
    const seek = (c, tgt, dt, sp, turn) => { t1.copy(tgt).sub(c.p).normalize(); c.h.lerp(t1, 1 - exp(-dt * turn)).normalize(); c.p.addScaledVector(c.h, sp * dt); };
    const nearA = p => { let b = null, d = 9; for (const a of A) { if (a.in || a.k < .8) continue; const e = a.p.distanceTo(p); if (e < d) { d = e; b = a; } } return [b, d]; };
    const poseCell = (c, dt, t) => { c.spin += dt * 1.1; c.b.position.copy(c.p); aim(c.b.quaternion, c.h); c.b.rotateZ(c.spin); c.vac.forEach((v, i) => { const k = (t * .23 + i * .5 + c.ph) % 1; v.scale.setScalar(.03 + .15 * (k < .88 ? k / .88 : 1 - (k - .88) / .12)); }); c.food.forEach((f, i) => { const a = t * .35 + i / c.food.length * 6.28 + c.ph; f.position.set(cos(a) * .26, sin(a * 2) * .14, sin(a) * 1.1); }); c.full *= exp(-dt); c.b.scale.setScalar(c.s * (1 + c.full * .06)); };
    return (dt, t) => {
      light = max(0, light - dt); const lamp = t2.set(sin(t * .3) * 1.4, 3.2, 1);
      for (let i = 0; i < nA; i++) { const a = A[i]; a.k = min(1, a.k + dt * .5); if (a.in) { a.in.t += dt; a.p.lerp(a.in.c === 'amo' ? amo.position : a.in.c.p, 1 - exp(-dt * 2.4)); a.k = max(.01, 1 - a.in.t / 1.8); if (a.in.t > 1.7) { if (prey === a) prey = null; renew(a); } }
        else { a.v.x += rnd(dt * 2.2); a.v.y += rnd(dt * 2.2); a.v.z += rnd(dt * 2.2); if (light > 0) a.v.addScaledVector(t1.copy(lamp).sub(a.p), dt * .5); if (a.p.length() > 6) a.v.addScaledVector(a.p, -dt * .16);
          for (const c of [hero, ...pals]) { const d = a.p.distanceTo(c.p); if (d < 1.5 * c.s + .3) a.v.addScaledVector(t1.copy(a.p).sub(c.p).normalize(), dt * 1.5); if (d < .62 * c.s + a.r && !a.in) { a.in = { c, t: 0 }; c.full = 1; fx.pop(a.p, 16, [.3, .9, .2], .5, .9, .1); } } for (const o of A) if (o !== a) { const d = a.p.distanceTo(o.p); if (d < .5) a.v.addScaledVector(t1.copy(a.p).sub(o.p), dt * 1.6); }
          const l = a.v.length(), cap = light > 0 ? 1.1 : .55; if (l > cap) a.v.multiplyScalar(cap / l); a.p.addScaledVector(a.v, dt); }
        put(alg, i, a.p, a.r * a.k, aim(q4, a.v)); put(flg, i, a.p, a.in ? 0 : a.r * a.k, q4); } alg.instanceMatrix.needsUpdate = flg.instanceMatrix.needsUpdate = true;
      hero.p.set(sin(t * .31) * .16, sin(t * .23) * .14, 0); hero.h.set(.5 + sin(t * .4) * .1, .8, .33 + cos(t * .33) * .12).normalize(); poseCell(hero, dt, t);
      pals.forEach(c => { const [a] = nearA(c.p); seek(c, a ? a.p : O, dt, a ? .75 : .4, 1.4); if (c.p.length() < 2.1) c.p.addScaledVector(t1.copy(c.p).normalize(), dt * 1.2); for (const o of pals) if (o !== c && c.p.distanceTo(o.p) < 1.6) c.p.addScaledVector(t1.copy(c.p).sub(o.p), dt * .5); poseCell(c, dt, t); });
      if (!prey) { const [a, d] = nearA(amo.position); if (d < 2.6) prey = a; } lob.value.forEach((l, i) => { if (i === 0 && prey) { t1.copy(prey.p).sub(amo.position); const d = t1.length(); t1.y /= .6; t1.normalize(); const k = 1 - exp(-dt * 2); l.x += (t1.x - l.x) * k; l.y += (t1.y - l.y) * k; l.z += (t1.z - l.z) * k; l.w += (min(1.7, d - .5) - l.w) * k; if (!prey.in && d < .75 + l.w * .75) { prey.in = { c: 'amo', t: 0 }; fx.pop(prey.p, 20, [.9, .5, .6], .5, 1, .1); } if (d > 3.4) prey = null; } else { const w = .5 + .5 * sin(t * .5 + i * 2.1); l.w += (w * w * .75 - l.w) * dt; if (l.w < .06) { t1.randomDirection(); l.x = t1.x; l.y = t1.y; l.z = t1.z; } } });
      amo.position.x = 1.1 + sin(t * .07) * .5; amoN.position.copy(amo.position); vol.forEach(v => { v.b.rotateOnAxis(v.a, dt * .28); v.b.position.y = v.o.y + sin(t * .2 + v.o.x) * .3; }); stars.forEach((s, i) => { s.rotation.z = t * .1 + i; s.rotation.x = .5 + sin(t * .2 + i) * .3; s.position.y += sin(t * .3 + i) * dt * .05; });
      B.forEach((b, i) => { b.p.addScaledVector(b.h, dt * .22 * (sin(t * .4 + i * 2) > -.2 ? 1 : -1)); if (b.p.length() > 7) b.h.copy(b.p).negate().normalize(); put(boats, i, b.p, b.s, aim(q4, b.h)); }); boats.instanceMatrix.needsUpdate = true; if (light > 0 && random() < .6) fx.emit(t1.copy(lamp).add(t3.randomDirection()), V(0, -.6, 0), [.9, .8, .4], 1.4, .16);
    };
  }

  // --- 세포 속 ---
  function cell(st) {
    const { mat, mesh, inst, put, aim, dots } = K, g = st.g, fx = st.fx = K.sparks(st, 900);
    // 핵: 구멍 뚫린 두 겹 막, 그 안에 뭉친 염색질과 핵소체
    const pore = 'vec3 pq=normalize(vP)*6.5,pi=floor(pq);float pd=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z);pd=min(pd,length(normalize(pi+o+h33(pi+o))*6.5-pq));}';
    const env = mesh(st, ball(1.25, 64, 44), mat(st, { c0: '#2a1c6a', c1: '#6a5ae0', rim: '#b8b0ff', gl: '#0c0630', al: .5, pat: 3, sp: .9, wob: [.07, 2, .3], dw: false, pattern: pore + 'b=mix(b,vec3(.02,.01,.08),smoothstep(.2,.13,pd));gl+=vec3(.35,.3,.9)*smoothstep(.07,0.,abs(pd-.23))*.9;al=mix(al,.86,smoothstep(.3,.2,pd));' })); env.renderOrder = 3;
    const chrM = mat(st, { c0: '#5a2a9a', c1: '#e08ad8', rim: '#ffc0ff', gl: '#2a0a3a', pat: 6 }), walk = (r, n, s) => { const p = [], c = V().randomDirection().multiplyScalar(r * .6), d = V().randomDirection(); for (let i = 0; i < n; i++) { p.push(c.clone()); d.add(t1.randomDirection().multiplyScalar(.9)).normalize(); c.addScaledVector(d, s); if (c.length() > r) { c.multiplyScalar(r / c.length()); d.addScaledVector(c, -1.4 / r).normalize(); } } return p; };
    const chr = [0, 1, 2, 3].map(() => mesh(st, K.tube(walk(1.02, 46, .24), .032, 420, 6), chrM)); mesh(st, ball(.3), mat(st, { c0: '#8a1c5a', c1: '#ff9ac0', rim: '#ffd0e8', gl: '#4a0c2a', pat: 7, wob: [.16, 5, .5] }), .52, .34, .3);
    // 소포체: 핵을 겹겹이 두른 막. 리보솜이 점점이 박혀 있다
    for (let i = 0; i < 4; i++) { const m = mesh(st, ball(1.47 + i * .17, 64, 44), mat(st, { c0: '#0a4a5a', c1: '#2ab0b8', rim: '#8af0f0', gl: '#021a20', al: .72, pat: 0, side: 2, fp: 2.2, wob: [.2, 2.4, .25], dw: true, u: { uS: { value: i * 7.3 } }, def: 'uniform float uS;', pattern: 'float w=fbm(vP*1.5+uS,4)+.18*vP.x*.4;if(w<.53)discard;b=mix(uC0,uC1,smoothstep(.5,.8,w));gl+=vec3(.2,.8,.8)*smoothstep(.56,.53,w);b=mix(b,vec3(.9,.85,.5),smoothstep(.72,.8,vn(vP*34.)));' })); m.rotation.y = i * .25; }
    // 미토콘드리아: 주름진 안쪽 막에서 ATP 를 만든다
    const nM = 13, mitG = new THREE.CapsuleGeometry(.19, .62, 10, 22).rotateX(PI / 2), mitM = mat(st, { c0: '#7a2408', c1: '#ff9a3a', rim: '#ffd08a', gl: '#3a0e02', al: .8, pat: 4, sp: 1, dw: true, move: 'p.x+=sin(p.z*3.4+uT*1.3+ph)*.07;p.xy*=1.+.08*sin(uT*2.+ph);', pattern: 'float cr=sin(vP.z*44.+sin(vP.x*16.+vI)*1.8);b=mix(vec3(.3,.05,.02),b,smoothstep(-.5,.5,cr));gl+=vec3(1.,.4,.08)*smoothstep(.3,1.,cr)*.55*(.7+.3*sin(uT*3.+vP.z*9.+vI));' }), mito = inst(st, mitG, mitM, nM);
    const Mi = Array.from({ length: nM }, (_, i) => { const a = i / nM * 6.28, r = 2.5 + random() * 1.7; return { p: V(cos(a) * r, rnd(3.4), sin(a) * r), h: V().randomDirection(), s: .75 + random() * .6 }; });
    // 미세소관과 그 위를 걷는 운동단백질
    const cen = V(1.75, .95, .9), nT = 17, tubes = Array.from({ length: nT }, () => { const d = t1.randomDirection().clone(); if (d.dot(cen) < -.2) d.addScaledVector(cen, .8); d.normalize(); const e = cen.clone().addScaledVector(d, 6 + random() * 2), m = cen.clone().lerp(e, .5).add(V().randomDirection().multiplyScalar(.9)); if (m.length() < 2.2) m.setLength(2.4); return new THREE.QuadraticBezierCurve3(cen.clone(), m, e); });
    const tm = mat(st, { c0: '#3a5a8a', c1: '#a8c8f0', rim: '#e0f0ff', gl: '#060e1c', pat: 0, sp: .6, pattern: 'float fd=smoothstep(7.6,5.4,length(vP));f*=fd;sp*=fd;al*=fd;' }); for (const c of tubes) mesh(st, new THREE.TubeGeometry(c, 40, .026, 8), tm); const cg = new THREE.CylinderGeometry(.09, .09, .34, 9), cm = mat(st, { c0: '#a07a2a', c1: '#ffe08a', rim: '#fff0c0', gl: '#2a1c04', pattern: 'b*=.6+.6*step(0.,sin(atan(vP.x,vP.z)*9.));' }); mesh(st, cg, cm, cen.x, cen.y, cen.z).rotation.set(.4, 0, .6); mesh(st, cg, cm, cen.x + .16, cen.y + .1, cen.z).rotation.set(1.5, .3, 0);
    const nV = low ? 15 : 22, ves = inst(st, ball(1, 20, 14), mat(st, { c0: '#1c5a4a', c1: '#7ae0b0', rim: '#d0ffe8', gl: '#04140e', al: .45, pat: 3, sp: 1.6, wob: [.12, 2, 1], dw: true }), nV, ['#ffffff', '#ffd0a0', '#c0b0ff', '#a0e8ff']), foot = inst(st, ball(.034, 10, 8), mat(st, { c0: '#c05a20', c1: '#ffc070', rim: '#ffe0b0', gl: '#3a1404', pat: 0 }), nV * 2), leg = K.lines(st, nV * 3, '#ffb060', .02);
    const mo = Array.from({ length: nV }, (_, i) => ({ c: i % nT, u: random(), d: i % 3 ? 1 : -1, s: .1 + random() * .1, v: .035 + random() * .035, ph: random() * 6, off: V().randomDirection() }));
    // 골지체와 리소좀
    const gol = new THREE.Group(), gm = mat(st, { c0: '#7a3a6a', c1: '#f0a0c0', rim: '#ffe0f0', gl: '#200818', al: .8, pat: 4, wob: [.08, 4, .6], dw: true }); for (let i = 0; i < 6; i++) { const s = mesh(st, new THREE.SphereGeometry(1, 32, 12, 0, 6.3, 0, 1.1).scale(.72 - abs(i - 2) * .06, .3, .5 - abs(i - 2) * .04), gm, 0, i * .115, 0, gol); s.material.side = 2; } gol.position.set(-1.9, -1.9, 1.3); gol.rotation.set(.5, .3, .9); g.add(gol);
    const nL = 6, lyM = mat(st, { c0: '#2a4a0c', c1: '#b0e040', rim: '#f0ffb0', gl: '#122004', al: .6, pat: 7, wob: [.1, 4, 1.4], dw: true }), lys = inst(st, ball(.17, 20, 14), lyM, nL), Ly = Array.from({ length: nL }, () => ({ p: V().randomDirection().multiplyScalar(3.4), t: null, k: 1 })), nD = 12, deb = inst(st, new THREE.IcosahedronGeometry(.07, 0), mat(st, { c0: '#4a3a30', c1: '#b09880', pat: 6 }), nD), De = Array.from({ length: nD }, () => ({ p: V().randomDirection().multiplyScalar(2.6 + random() * 2), k: 1 }));
    dots(st, low ? 1100 : 2200, 'vec3 d=normalize(h.xyz*2.-1.+1e-3);float R=1.5+5.*pow(h.w,.7);p=d*R+vec3(sin(uT*(1.+h.x*2.)+h.y*40.),sin(uT*(1.2+h.y*2.)+h.z*40.),cos(uT*(1.1+h.z*2.)+h.x*40.))*.1;s=.05+.04*h.x;c=mix(vec3(.5,.75,.9),vec3(.95,.7,.45),step(.7,h.y));a=.5;', { soft: 2.4 });
    let boost = 0; st.act = () => { boost = 6; for (const m of Mi) fx.pop(m.p, 26, [1.4, .9, .2], 1.4, 1.4, .13); }; const a = V(), b = V(), n = V();
    return (dt, t) => {
      boost = max(0, boost - dt); const hot = 1 + (boost > 0 ? 2.2 : 0); chr.forEach((c, i) => { c.rotation.y = t * .03 * (i % 2 ? 1 : -1) + i; c.rotation.x = sin(t * .1 + i) * .2; }); env.rotation.y = t * .02;
      Mi.forEach((m, i) => { m.h.add(t1.set(rnd(), rnd(), rnd()).multiplyScalar(dt * .8)).normalize(); m.p.addScaledVector(m.h, dt * .09 * hot); const l = m.p.length(); if (l < 2.35) m.p.setLength(2.35); if (l > 5.2) m.h.addScaledVector(m.p, -.02).normalize(); for (const o of Mi) if (o !== m) { const d = m.p.distanceTo(o.p); if (d < .8) m.p.addScaledVector(t1.copy(m.p).sub(o.p), dt * .5); } put(mito, i, m.p, m.s, aim(q4, m.h)); }); mito.instanceMatrix.needsUpdate = true;
      mo.forEach((m, i) => { m.u += m.d * m.v * hot * dt; const c = tubes[m.c]; if (m.u > 1 || m.u < .03) { c.getPoint(clamp(m.u), a); fx.pop(a, 14, [.4, 1.1, .8], .5, .8, .1); m.c = floor(random() * nT); m.d = random() < .66 ? 1 : -1; m.u = m.d > 0 ? .04 : .98; } c.getPoint(clamp(m.u), a); c.getTangent(clamp(m.u), t2); n.copy(m.off).addScaledVector(t2, -m.off.dot(t2)).normalize(); b.copy(a).addScaledVector(n, m.s + .17 + .012 * sin(t * 9 * hot + m.ph)); put(ves, i, b, m.s); const w = t * 5 * hot + m.ph;
        for (let k = 0; k < 2; k++) { const s = w + k * PI, f = clamp(m.u + sin(s) * .011); c.getPoint(f, t1); t1.addScaledVector(n, .03 + max(0, cos(s)) * .05); put(foot, i * 2 + k, t1); a.copy(b).addScaledVector(n, -m.s); leg.set(i * 3 + k, t1, a, 1, 1, 1, .8); } leg.set(i * 3 + 2, a, b, .8, .8, .8, 1.2); if (random() < dt * 1.3 * hot) { const s = Mi[floor(random() * nM)].p; if (s.distanceTo(b) < 3.4) fx.emit(s, t1.copy(b).sub(s), [1.5, 1, .25], 1.3, .11); } }); ves.instanceMatrix.needsUpdate = foot.instanceMatrix.needsUpdate = true; leg.flush();
      Ly.forEach((l, i) => { if (!l.t || l.t.k < 1) { let d = 9; l.t = null; for (const x of De) { const e = x.k >= 1 ? x.p.distanceTo(l.p) : 9; if (e < d) { d = e; l.t = x; } } } if (l.t) { t1.copy(l.t.p).sub(l.p); const d = t1.length(); l.p.addScaledVector(t1, dt * .45 * hot / max(d, .3)); if (d < .2) { l.t.k = 0; l.k = 1.35; fx.pop(l.p, 18, [.7, 1.1, .2], .5, .9, .1); l.t.p.randomDirection().multiplyScalar(2.6 + random() * 2); l.t = null; } } l.k += (1 - l.k) * dt * 2; if (l.p.length() < 2.3) l.p.setLength(2.3); put(lys, i, l.p, l.k); }); lys.instanceMatrix.needsUpdate = true;
      De.forEach((d, i) => { d.k = min(1, d.k + dt * .3); d.p.x += rnd(dt * .2); d.p.y += rnd(dt * .2); put(deb, i, d.p, d.k, q4.setFromAxisAngle(Z1, t + i)); }); deb.instanceMatrix.needsUpdate = true;
    };
  }

  // --- 유전자 ---
  function gene(st) {
    const { mat, mesh, inst, put, dots } = K, g = st.g, fx = st.fx = K.sparks(st, 600), uP = { value: -9 }, uO = { value: 1 }, axis = new THREE.Group(); axis.rotation.set(.2, .35, -.62); g.add(axis);
    // 이중나선. 뉴클레오타이드마다 번호와 가닥만 주고 자리는 셰이더가 정한다
    const BP = 168, STEP = .2, HX = /* glsl */`uniform float uP,uO;attribute vec4 k;varying float vT;
vec3 helix(float z,float s,float r,out float open){open=exp(-pow((z-uP)/1.5,2.))*uO;float a=z*3.05*(1.-.0*open)+(s>0.?0.:2.35)-open*.0;float R=r*(1.+open*1.15);vec3 q=vec3(cos(a),sin(a),0.)*R;q=mix(q,vec3(s*R*1.1,q.y*.35,0.),open*.75);q.z=z;q.x+=sin(z*.33+uT*.45)*.32;q.y+=cos(z*.27+uT*.38)*.32;return q;}`;
    const strand = (geo, r, type, mt, n) => { const G = new THREE.InstancedBufferGeometry(); G.index = geo.index; G.attributes.position = geo.attributes.position; G.attributes.normal = geo.attributes.normal; const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([(floor(i / 2) - BP / 2) * STEP, i % 2 ? 1 : -1, r, bases[floor(i / 2)] ^ (i % 2 ? 1 : 0)], i * 4); G.setAttribute('k', new THREE.InstancedBufferAttribute(a, 4)); G.instanceCount = n; const m = new THREE.Mesh(G, mt); m.frustumCulled = false; axis.add(m); return m; };
    const bases = Array.from({ length: BP }, () => floor(random() * 4)), n2 = BP * 2;
    const back = extra => ({ vdef: HX, u: { uP, uO }, move: `float op;vec3 c0=helix(k.x+${(extra.dz ?? 0).toFixed(2)},k.y,k.z,op);vT=k.w;ph=k.x*3.;p+=c0;`, def: 'varying float vT;' });
    strand(ball(.17, 14, 10), .78, 0, mat(st, { c0: '#b0581c', c1: '#ffb45a', rim: '#ffe0b0', gl: '#200c02', pat: 0, sp: .9, ...back({}) }), n2);
    strand(ball(.135, 12, 9), .68, 1, mat(st, { c0: '#2a5a8a', c1: '#8ac8f0', rim: '#d8f0ff', gl: '#04101c', pat: 0, sp: .9, ...back({ dz: .1 }) }), n2);
    const rod = new THREE.CapsuleGeometry(.075, .42, 4, 10).rotateZ(PI / 2);
    strand(rod, .36, 2, mat(st, { c0: '#fff', c1: '#fff', rim: '#445', pat: 0, sp: 1.1, vdef: HX, u: { uP, uO }, move: 'float op;vec3 c0=helix(k.x+.05,k.y,k.z,op),c1=helix(k.x+.05,k.y,k.z+.1,op);vT=k.w;vec3 dx=normalize(c1-c0),dy=normalize(cross(vec3(0.,0.,1.),dx));mat3 R=mat3(dx,dy,vec3(0.,0.,1.));p=R*(p*vec3(1.,1.6,.8))+c0;n=R*n;', def: 'varying float vT;', pattern: 'vec3 kc=vT<.5?vec3(.95,.3,.26):vT<1.5?vec3(.98,.78,.24):vT<2.5?vec3(.28,.78,.5):vec3(.36,.5,1.);b=kc*.75;gl=kc*.16;' }), n2);
    // RNA 중합효소: 나선을 벌리고 지나가며 베낀다
    const pol = mesh(st, ball(1.75, 56, 40), mat(st, { c0: '#1c5a3a', c1: '#7ae08a', rim: '#d0ffc0', gl: '#04180a', al: .34, pat: 2.4, sp: .9, fp: 1.9, wob: [.95, 1.15, .5], dw: false }), 0, 0, 0, axis); pol.scale.set(1, .9, 1.15); pol.renderOrder = 3; const pol2 = mesh(st, ball(.85, 40, 28), mat(st, { c0: '#2a6a7a', c1: '#8ae0d8', rim: '#d0ffff', gl: '#041418', al: .5, pat: 3, wob: [.5, 2, .7], dw: false }), .9, 1.1, -.7, pol); pol2.renderOrder = 3;
    const nR = 52, rna = inst(st, ball(.13, 14, 10), mat(st, { c0: '#fff', c1: '#fff', rim: '#fff', gl: '#222', pat: 0, sp: 1, fp: 3 }), nR, () => ['#ff6a50', '#ffc84a', '#4ad88a', '#7a90ff'][floor(random() * 4)], axis), rl = K.lines(st, nR, '#ffb070', .09, { p: axis });
    // 떠다니는 재료 조각이 효소 속으로 빨려 든다
    const nN = low ? 46 : 80, ntp = inst(st, ball(.1, 10, 8), mat(st, { c0: '#fff', c1: '#fff', rim: '#667', gl: '#111', pat: 0, sp: 1 }), nN, ['#ff6a50', '#ffc84a', '#4ad88a', '#7a90ff'], axis), Nt = Array.from({ length: nN }, () => ({ p: V(rnd(5), rnd(5), rnd(9)), v: V(), k: 1 }));
    // 전사인자: 나선을 따라 미끄러지다 떨어져 나와 다른 곳에 다시 붙는다
    const tfM = ['#c04a9a', '#4a7ae0', '#e0903a'].map(c => mat(st, { c0: C(c).multiplyScalar(.35), c1: c, rim: '#ffffff', gl: C(c).multiplyScalar(.08), al: .8, pat: 3, sp: .9, wob: [.4, 2.6, .8], dw: true })), tf = Array.from({ length: 6 }, (_, i) => ({ m: mesh(st, ball(.42, 28, 20), tfM[i % 3], 0, 0, 0, axis), z: rnd(9), a: random() * 6, d: random() < .5 ? 1 : -1, on: 1, t: 2 + random() * 5, p: V() }));
    // 멀리 보이는 염색질: 히스톤에 감긴 실
    const path = [], cores = []; let c = V(-9, -7, -8); for (let i = 0; i < 15; i++) { const d = V(rnd(), rnd(), rnd(.5)).normalize(), u = t1.crossVectors(d, Z1).normalize().clone(), w = t2.crossVectors(d, u).normalize().clone(); cores.push(c.clone()); for (let k = 0; k <= 20; k++) { const a = k / 20 * 1.7 * 6.283; path.push(c.clone().addScaledVector(u, cos(a) * .62).addScaledVector(w, sin(a) * .62).addScaledVector(d, (k / 20 - .5) * .6)); } c = c.clone().add(V(1.35 + rnd(.7), 1 + rnd(2.2), rnd(1.4))); if (c.y > 8) c.y -= 13; }
    mesh(st, K.tube(path, .1, 900, 6), mat(st, { c0: '#7a4a1c', c1: '#e0a060', rim: '#ffd0a0', pat: 5, fd: .055 })); const cr = inst(st, new THREE.IcosahedronGeometry(.5, 3), mat(st, { c0: '#3a2a6a', c1: '#9a80e0', rim: '#d0c0ff', pat: 3, wob: [.24, 3, .4], fd: .055 }), cores.length); cores.forEach((p, i) => put(cr, i, p));
    const hx = (z, s, r, t, o) => { const a = z * 3.05 + (s > 0 ? 0 : 2.35); return o.set(cos(a) * r + sin(z * .33 + t * .45) * .32, sin(a) * r + cos(z * .27 + t * .38) * .32, z); };
    let sp = 1; st.act = () => { sp = 4; fx.pop(t1.set(0, 0, uP.value).applyEuler(axis.rotation), 60, [.5, 1.3, .5], 3, 1.6, .16); }; let run = 0;
    return (dt, t) => {
      sp += (1 - sp) * dt * .3; uP.value += dt * .62 * sp; run += dt * .62 * sp; if (uP.value > 13) { uP.value = -13; run = 0; } uO.value = smooth(-13, -10, uP.value) * (1 - smooth(10, 13, uP.value)); const z = uP.value; hx(z, 1, .1, t, pol.position); pol.position.z = z; pol.rotation.z = z * .35; pol.visible = pol2.visible = uO.value > .02; pol.scale.setScalar(max(uO.value, .01));
      // 갓 뽑혀 나온 RNA 가 말리며 풀려 나간다
      const m = min(nR, floor(run / .16)), dx = cos(.35 * z + 2.6), dy = sin(.35 * z + 2.6); for (let i = 0; i < nR; i++) { const w = min(1, i / 9), a = i * .42 - t * .9, r = .35 + i * .085, c = cos(a) * .5 * w; t1.set(pol.position.x + dx * r - dy * c, pol.position.y + dy * r + dx * c, z + sin(a) * .5 * w - i * .012 + sin(t * .7 + i * .12) * .25 * w); put(rna, i, t1, i < m ? uO.value : 0); if (i) rl.set(i, t1, t2.copy(st.last), 1, 1, 1, i < m ? 1 : 0); (st.last ??= V()).copy(t1); } rna.instanceMatrix.needsUpdate = true; rl.flush();
      Nt.forEach((n, i) => { n.v.x += rnd(dt * 3); n.v.y += rnd(dt * 3); n.v.z += rnd(dt * 3); n.v.multiplyScalar(1 - dt * .9); t1.copy(pol.position).sub(n.p); const d = t1.length(); if (d < 3.4 && i % 3 === 0 && uO.value > .5) n.v.addScaledVector(t1, dt * 2.6 / max(d, .4)); n.p.addScaledVector(n.v, dt); if (d < .5) { fx.pop(t2.copy(n.p).applyEuler(axis.rotation), 5, [1, .8, .4], .5, .6, .1); n.p.set(rnd(5), rnd(5), z + rnd(6)); n.k = 0; n.v.set(0, 0, 0); } if (abs(n.p.x) > 6 || abs(n.p.y) > 6) n.v.addScaledVector(n.p, -dt * .3); if (hypot(n.p.x, n.p.y) < 1.1 && d > 1.5) n.v.addScaledVector(t2.set(n.p.x, n.p.y, 0), dt * 3); n.k = min(1, n.k + dt); put(ntp, i, n.p, n.k); }); ntp.instanceMatrix.needsUpdate = true;
      tf.forEach(f => { f.t -= dt; if (f.on) { f.z += f.d * dt * .55; f.a = f.z * 3.05; hx(f.z, 1, .82, t, f.p); if (abs(f.z - z) < 2.4 && uO.value > .3) { f.d = Math.sign(f.z - z) || 1; f.z += f.d * dt * 1.2; } if (f.t < 0) { f.on = 0; f.t = 1.5 + random() * 2; f.z = clamp(f.z + rnd(5), -10, 10); } } else { hx(f.z, 1, 1.9 + sin(t + f.a) * .4, t, f.p); if (f.t < 0) { f.on = 1; f.t = 3 + random() * 6; fx.pop(t2.copy(f.m.position).applyEuler(axis.rotation), 10, [.8, .6, 1.3], .6, .8, .1); } } f.m.position.lerp(f.p, 1 - exp(-dt * 3)); });
    };
  }

  // --- 단계 ---
  // e: 화면 높이의 상용로그(m)
  const L = M.levels = [
    { ko: '생태계', e: 2, sub: '살아 있는 것들이 서로 부르고 쫓고 달아납니다. 이제 저 물 한 방울 속으로 들어갑니다', act: '' },
    { ko: '물방울 속', view: [.4, .12], e: -3.1, sub: '짚신벌레가 초록 조류를 쫓고, 아메바가 헛발을 뻗어 먹이를 감쌉니다', act: '빛 비추기', make: plankton, bg: ['#0e5a5c', '#0a4a58', '#021018'], ray: 1, bok: '#8ad8c0' },
    { ko: '세포 속', view: [.5, .14], e: -4.8, sub: '운동단백질이 짐을 끌고 걷고, 미토콘드리아가 그 품삯인 ATP를 만듭니다', act: 'ATP 주기', make: cell, bg: ['#3a2a5a', '#123048', '#0a0a20'], ray: .15, bok: '#90b0e0' },
    { ko: '유전자', view: [.3, .1], e: -7.7, sub: '효소가 이중나선을 벌려 읽으며 RNA를 뽑아냅니다', act: '서두르기', make: gene, bg: ['#4a2a4a', '#2a1c48', '#0a0618'], ray: 0, bok: '#c0a0e8' },
    ...quantum(K, M),
  ];
  M.last = L.length - 1; const live = new Map();
  function ensure(i) { if (i < 1 || i > M.last || live.has(i)) return live.get(i); const st = { i, g: new THREE.Group(), uA: { value: 0 }, fog: { value: C(L[i].bg[1]).lerp(C(L[i].bg[2]), .4) }, act: null }; scene.add(st.g); st.tick = L[i].make(st); live.set(i, st); return st; }
  function drop(i) { const st = live.get(i); if (!st) return; scene.remove(st.g); st.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); }); st.free?.(); live.delete(i); }
  // 지금 화면의 높이(m)의 상용로그
  M.size = () => { const i = min(floor(M.q), M.last - 1), f = M.q - i; return L[i].e + (L[i + 1].e - L[i].e) * f; };
  M.level = () => clamp(Math.round(M.q), M.from, M.last);
  M.act = () => { const s = live.get(M.level()); s?.act?.(); return !!s?.act; };
  M.enter = (from, kind) => { M.active = true; M.from = from; M.q = M.to = from; M.kind = kind; M.yaw = L[max(1, from)].view[0]; M.pitch = .12; M.auto = false; if (from) ensure(from); };
  M.exit = () => { for (const i of [...live.keys()]) drop(i); M.active = false; };
  let held = 0; M.look = (dx, dy) => { held = 2.5; M.yaw -= dx * .006; M.pitch = clamp(M.pitch + dy * .005, -1.3, 1.3); };
  M.zoom = k => { M.auto = false; M.to = clamp(M.to - Math.log(k) * .55, M.from - .2, M.last + .12); return M.to; };
  M.push = d => { M.auto = false; M.to = clamp(M.to + d, M.from, M.last); };
  const cb = C('#000');
  M.update = dt => {
    T.value += dt; const t = T.value; if (M.auto) { M.to = min(M.last, M.to + dt * .12); if (M.to >= M.last) M.auto = false; } const sp = clamp((M.to - M.q) * (1 - exp(-dt * 3.4)), -dt * 1.5, dt * 1.5); M.q += sp; const q = M.q, i0 = floor(q); ensure(i0); ensure(i0 + 1); for (const i of [...live.keys()]) if (abs(i - q) > 1.9) drop(i);
    const f = clamp(q - i0), A = L[clamp(i0, 1, M.last)], B = L[clamp(i0 + 1, 1, M.last)], mix = smooth(.35, .8, f); ['a', 'b', 'c'].forEach((n, k) => bg[n].value.set(A.bg[k]).lerp(cb.set(B.bg[k]), mix)); bg.r.value = (A.ray ?? 0) * (1 - mix) + (B.ray ?? 0) * mix; bg.uK.value.set(A.bok).lerp(cb.set(B.bok), mix).multiplyScalar(.5); bg.uQ.value = q;
    for (const [i, st] of live) { const d = q - i, a = smooth(-.72, -.34, d) * (1 - smooth(.42, .8, d)); st.uA.value = i === M.last && d > 0 ? 1 : a; st.g.visible = a > .004; const s = Math.pow(VS, d); st.g.scale.setScalar(s); st.s = s; if (st.g.visible || d > -1) { st.tick(dt, t, a); st.fx?.flush(); } }
    if (sp) { const u = [A.view, B.view]; u.forEach((v, k) => { if (!v || held > 0) return; const w = (k ? f : 1 - f) * (1 - exp(-abs(sp) * 5)); let e = v[0] - M.yaw; e -= Math.round(e / 6.2832) * 6.2832; M.yaw += e * w; M.pitch += (v[1] - M.pitch) * w; }); } held -= dt; M.yaw += dt * .035; const D = cam.aspect < 1 ? 11.5 : 9.5, cp = cos(M.pitch); cam.position.set(sin(M.yaw) * cp * D, sin(M.pitch) * D, cos(M.yaw) * cp * D); cam.lookAt(O);
  };
  M.px = h => { PX.value = h * .9; };
  return M;
}
