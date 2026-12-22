// 작은 세계와 큰 우주가 함께 쓰는 틀. 단계마다 장면을 하나씩 두고, 확대하거나 축소하는 만큼 키우고 줄이며 겹쳐 넘긴다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';
const { sin, cos, PI, max, min, abs, exp, floor, random } = Math;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), rnd = (a = 1) => (random() * 2 - 1) * a;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const Z1 = V(0, 0, 1), O0 = V(), t1 = V(), t3 = V(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), QI = new THREE.Quaternion();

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

// ratio: 한 단계 지날 때 화면이 커지는 배율. out: 단계가 오를수록 작아지지 않고 커진다
export function makeStages({ low, ratio = 9, out = false } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .1, 300), T = { value: 0 }, PX = { value: 800 };
  const ONE = { value: 1 }, M = { scene, cam, T, PX, q: 1, to: 1, from: 1, yaw: .4, pitch: .12, active: false, low, out };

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
    // 안쪽 세계보다 나중에 그릴 겉면을 담는다
    over(st, p) { const g = new THREE.Group(); g.userData.over = 1; (p ?? st.g).add(g); return g; },
    merge(list) { const P = [], N = [], I = []; for (const g of list) { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal, ix = g.index; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); } if (ix) for (let i = 0; i < ix.count; i++) I.push(ix.getX(i) + b); else for (let i = 0; i < p.count; i++) I.push(i + b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; },
    // 스스로 떠다니는 점들. vert 에서 p(위치), s(크기), c(색), a(밝기)를 정한다
    dots(st, n, vert, { u = {}, def = '', soft = 3, p, add = true } = {}) {
      const g = new THREE.BufferGeometry(), h = new Float32Array(n * 4); for (let i = 0; i < h.length; i++) h[i] = random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('h', new THREE.BufferAttribute(h, 4));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: T, uPx: PX, uA: st.uA, uZk: st.uZ ?? ONE, ...u }, vertexShader: NOISE + `attribute vec4 h;uniform float uT,uPx,uA,uZk;varying vec4 vC;${def}
void main(){vec3 p=vec3(0.),c=vec3(1.);float s=.05,a=1.;{${vert}}vec4 v=modelViewMatrix*vec4(p,1.);float zv=-v.z,ks=length(modelMatrix[0].xyz);float px=s*uZk*ks*uPx/max(zv,.1);gl_PointSize=clamp(px,1.,uPx*.2);vC=vec4(c,a*uA*smoothstep(.5,2.6,zv)*min(1.,px*px));gl_Position=vC.a<.002?vec4(9.,9.,9.,1.):projectionMatrix*v;}`,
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
    lines(st, n, col, w = .03, { frag = '', def = '', u = {}, p, seg = 1, solid } = {}) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), D = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4); for (const a of [A, B, D]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', A); g.setAttribute('b', B); g.setAttribute('d', D); g.instanceCount = n;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: !!solid, side: 2, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { uT: T, uPx: PX, uA: st.uA, uZk: st.uZ ?? ONE, uC: { value: C(col) }, uW: { value: w }, ...u }, vertexShader: `attribute vec3 a,b;attribute vec4 d;varying vec2 vU;varying vec4 vD;varying float vL,vN,vG;uniform float uW,uPx,uZk;void main(){vG=(float(gl_InstanceID%${seg})+position.x)/${seg}.;vec4 p=modelViewMatrix*vec4(a,1.),q=modelViewMatrix*vec4(b,1.);vec3 e=q.xyz-p.xyz;vL=length(b-a);vec4 v=mix(p,q,position.x);vec3 s=normalize(cross(e,v.xyz)+1e-5);float hw=uW*d.w*uZk*length(modelMatrix[0].xyz),wk=max(1.,.8*max(-v.z,.1)/max(hw*uPx,1e-4));v.xyz+=s*position.y*hw*wk;vU=vec2(position.x,position.y);vD=d;vN=smoothstep(.5,2.6,-v.z)/wk;gl_Position=projectionMatrix*v;}`,
        fragmentShader: NOISE + `varying vec2 vU;varying vec4 vD;varying float vL,vN,vG;uniform float uT,uA;uniform vec3 uC;${def}void main(){float y=vU.y,g=exp(-y*y*5.)*(1.-y*y);vec3 c=uC*vD.rgb;${frag}${solid ? 'float z=sqrt(max(0.,1.-y*y));if(vD.w<=0.)discard;gl_FragColor=vec4(c*(.25+.75*z)+pow(z,24.)*.25,uA*vN*smoothstep(0.,.35,z));' : 'gl_FragColor=vec4(c*g*uA*vN,1.);'}}` })); m.frustumCulled = false; m.renderOrder = 4; (p ?? st.g).add(m);
      return { m, set(i, p, q, r = 1, gg = 1, b = 1, w = 1) { A.setXYZ(i, p.x, p.y, p.z); B.setXYZ(i, q.x, q.y, q.z); D.setXYZW(i, r, gg, b, w); }, flush() { A.needsUpdate = B.needsUpdate = D.needsUpdate = true; } };
    },
  };

  // --- 단계 넘기기 ---
  // 모든 단계는 서로의 안에 제 크기대로 들어 있다. 안쪽 세계는 바깥 세계의 한 자리(hot)에 처음부터 놓여 있고, 확대는 카메라가 그 자리로 다가가는 일이다
  let L = [], back = () => { }, held = 0; const live = new Map(), sign = Math.sign, ceil = Math.ceil, depth = z => out ? -z : z, inward = s => out ? s < 0 : s > 0;
  // e: 화면 높이의 상용로그(m), R: 앞 단계와의 배율, off: 쉬는 동안 화면 가운데에 둘 곳, rot: 이 단계가 쓰는 좌표축, gate: 바깥에서 이 단계를 가리키는 이름과 크기
  M.use = (levels, fn) => { L = M.levels = levels; M.last = L.length - 1; back = fn; return M; };
  function ensure(i) {
    if (i < 1 || i > M.last || live.has(i)) return live.get(i); const st = { i, g: new THREE.Group(), uA: { value: 0 }, uE: { value: 0 }, uZ: { value: 1 }, uC: { value: 0 }, uS: { value: 1 }, inn: 0, fog: { value: C(L[i].bg[1]).lerp(C(L[i].bg[2]), .4) }, act: null, hot: null, hotQ: null, d: 0, ok: true }; st.far = { g: st.g, uA: st.uE, uZ: st.uZ, fog: st.fog }; scene.add(st.g); live.set(i, st); st.tick = L[i].make(st); if (!out) st.g.traverse(m => { if (m.isGroup) m.renderOrder = 100 + i + (m.userData.over ? 1.5 : 0); }); // 안쪽 세계는 언제나 바깥 세계 다음에 그린다
    const p = M.built?.(st); if (p?.then) { st.ok = false; const done = () => { st.ok = true; }; p.then(done, done); setTimeout(done, 2500); } return st;
  }
  function drop(i) { const st = live.get(i); if (!st) return; scene.remove(st.g); st.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); }); st.free?.(); live.delete(i); }
  const step = (a, b) => L[max(a, b)]?.R ?? ratio;
  // 지금 화면의 높이(m)의 상용로그
  M.size = () => { const i = clamp(floor(M.q), 0, M.last - 1), f = M.q - i; return L[i].e + (L[i + 1].e - L[i].e) * f; };
  M.level = () => clamp(Math.round(M.q), M.from, M.last); M.live = i => live.get(i);
  M.act = () => { const s = live.get(M.level()); s?.act?.(); return !!s?.act; };
  M.enter = from => { M.active = true; M.from = from; M.q = M.to = from; [M.yaw, M.pitch] = L[max(1, from)].view; trip = null; vel = over = linger = M.run = shake = M.lens = 0; still = 9; at = null; M.ring = 9; if (from) ensure(from); };
  M.only = i => { for (const k of [...live.keys()]) if (k !== i) drop(k); };
  M.exit = (keep = 0) => { for (const i of [...live.keys()]) if (i > keep) drop(i); M.active = false; };
  M.look = (dx, dy) => { held = 2.5; M.yaw -= dx * .006; M.pitch = clamp(M.pitch + dy * .005, -1.3, 1.3); };

  // 여정. 갈 곳을 먼저 짚고, 그 자리를 화면 한가운데에 붙든 채 고른 빠르기로 다가가 천천히 멈춘다
  let trip = null, vel = 0, still = 9, way = 1, grip = 0, over = 0, linger = 0, shake = 0, at = null, was = 0;
  Object.assign(M, { ensure, inner: new THREE.Quaternion(), into: () => M.leap(out ? -1 : 1), run: 0, ring: 9, ringA: 0, busy: false, lens: 0, heading: 0, mark: { p: V(), r: 0, to: 0, on: 0, aim: 0 }, jolt(x) { shake = max(shake, x); M.wave(x); }, wave(x) { M.ring = 0; M.ringA = x; } });
  M.leap = (d, hurry = 1) => {
    if (M.hold) return false;
    const s = sign(d), same = trip && trip.s === s, base = same ? trip.to : s > 0 ? floor(M.q + .06) : ceil(M.q - .06), to = clamp(base + d, M.from, M.last); if (abs(to - M.q) < .01 || (same && to === trip.to)) { if (!same) M.edge?.(s); return false; }
    const rest = abs(M.q - Math.round(M.q)) < .06; trip = { to, s, t: 0, aim: same ? 0 : inward(s) && rest ? .95 : .12, hurry: same ? trip.hurry * 1.7 : hurry }; M.to = to; if (!same) M.on?.(inward(s) ? 'aim' : 'rise', abs(to - M.q)); return true;
  };
  M.goto = (i, hurry) => { i = clamp(i, M.from, M.last); if (abs(i - M.q) < .01) return false; if (trip) trip = null; const s = sign(i - M.q); return M.leap(i - (s > 0 ? floor(M.q + .06) : ceil(M.q - .06)), hurry); };
  // 손가락이나 바퀴. 지도를 다루듯 손이 움직인 만큼만 다가가고, 손을 떼면 가까운 단계에 가서 선다
  M.zoom = k => { if (M.hold) return; const i = floor(M.q), u = -Math.log(k) * 1.3 / Math.log(step(i, i + 1)) * (out ? -1 : 1); if (still > 8) grip = M.q; const q = clamp(grip + u, M.from, M.last); trip = null; M.run = still = 0; if (u) way = sign(u); if (q === grip) { over += u; if (abs(over) > .3) { over = 0; M.edge?.(sign(u)); } } else over = 0; grip = q; };
  M.lift = () => { if (still < 8) still = max(still, 1); };
  M.release = () => { if (!M.run) return; const s = M.run, to = clamp(s > 0 ? ceil(M.q - .08) : floor(M.q + .08), M.from, M.last); M.run = 0; trip = { to, s: sign(to - M.q) || s, t: 1, aim: 0, hurry: 1 }; M.to = to; };
  // 한 단계를 지나는 빠르기. 배율이 큰 구간일수록 오래 걸린다
  const pace = s => { const i = s > 0 ? floor(M.q + 1e-4) : ceil(M.q - 1e-4) - 1, l = L[clamp(i + 1, 1, M.last)]; return min((l.pace ?? .78) / Math.log(l.R ?? ratio), .6); };
  function move(dt) {
    still += dt; linger -= dt; let v = 0; if (M.hold) M.run = 0;
    if (M.run) { trip = null; v = M.run * pace(M.run) * 1.5; vel += (v - vel) * (1 - exp(-dt * 3)); M.q += vel * dt; if (M.q >= M.last || M.q <= M.from) { M.q = clamp(M.q, M.from, M.last); vel = 0; M.run = 0; trip = null; } }
    else if (trip) {
      const J = trip, e = J.to - M.q, d = abs(e); J.t += dt; if (J.t >= J.aim) v = J.s * min(pace(J.s) * J.hurry * min(3.4, 1 + .5 * max(0, d - 1)), d * 2.7 + .01); const next = depth(M.q) + (inward(J.s) ? 1 : 0), st = live.get(depth(floor(next + 1e-6))); if (st && !st.ok) v *= .12;
      vel += (v - vel) * (1 - exp(-dt * (abs(v) > abs(vel) ? 2.8 : 10))); M.q += vel * dt; if (d < .0015 || (J.to - M.q) * J.s <= 0) { M.q = M.to = J.to; vel = 0; trip = null; if (!inward(J.s)) linger = 2.2; M.on?.('reach', J.to); }
    } else if (still < 9) {
      const e = (grip - M.q) * (1 - exp(-dt * 15)); vel = e / max(dt, 1e-4); M.q += e;
      if (still > .45) { still = 9; const f = M.q - floor(M.q), to = clamp(way > 0 ? f > .14 ? ceil(M.q) : floor(M.q) : f < .86 ? floor(M.q) : ceil(M.q), M.from, M.last); if (abs(to - M.q) > .0015) { trip = { to, s: sign(to - M.q), t: 0, aim: 0, hurry: 1 }; M.to = to; } else { M.q = M.to = to; vel = 0; if (!inward(way)) linger = 2.2; } }
    }
    M.heading = M.run || (trip ? trip.s : still < .5 ? way : 0); if (M.heading && !inward(M.heading)) M.heading = -1; else if (M.heading) M.heading = 1; M.busy = !!M.heading; M.vel = vel;
    M.ring += dt * (1.9 - M.ring * .25); M.ringA *= exp(-dt * 2.6); shake *= exp(-dt * 6.5);
  }
  // 카메라가 붙드는 곳. 바깥 단계의 좌표로 적고, 단계가 바뀌면 새 좌표로 옮겨 적는다
  const foc = V(), fv = V(), goal = V(), spot = V(), hot0 = V(), hq0 = new THREE.Quaternion(), hot = V(), hq = new THREE.Quaternion(), tq = new THREE.Quaternion(), gq = new THREE.Quaternion(), iq = new THREE.Quaternion(), pB = V(); let R0 = 1;
  const rel = (o, i, q) => { const s = live.get(o); if (s?.hotQ) return q.copy(s.hotQ); q.copy(L[o]?.rot ?? QI); return q.multiply(q5.copy((L[i] ?? L[o])?.rot ?? QI).invert()); };
  M.update = dt => {
    const far = cam.aspect < 1 ? 11.5 : 9.5; T.value += dt; const t = T.value; move(dt); const z = depth(M.q), o = floor(z + 1e-6), g = clamp(z - o), A = depth(o), B = depth(o + 1), D = depth(o + 2), inn = M.heading > 0, has = i => i >= 1 && i <= M.last;
    ensure(A); ensure(B); if (g > (inn ? .3 : .62)) ensure(D); if (M.heading < 0 && g < .35) ensure(depth(o - 1)); for (const i of [...live.keys()]) if (abs(depth(i) - z) > (M.reach ?? 2.4)) drop(i);
    const a = live.get(A), b = live.get(B), c = live.get(D), R = step(A, B), sA = Math.pow(R, g), sB = sA / R, [r0, r1] = L[B]?.turn ?? [.06, .82]; hot.copy(a?.hot ?? O0); rel(A, B, hq); tq.slerpQuaternions(QI, q5.copy(hq).invert(), smooth(r0, r1, g));
    // 바깥 여행: 떠나온 세계의 가운데(spot)에서 이 단계의 가운데로, 화면에서 고르게 옮겨 간다. dolly 인 단계는 떠나온 곳을 화면 한가운데에 둔 채 곧장 뒤로 물러난다
    if (out) { spot.copy(L[B]?.off ?? O0).applyQuaternion(hq).divideScalar(R).add(hot); foc.copy(L[A]?.off ?? O0).sub(spot); if (L[A]?.dolly) { if (g > 0) { const d = foc.length(), c = cos(M.pitch), D = Math.log(d + far), len = exp(D + (Math.log(far / R) - D) * Math.pow(g, 1.6)) - far / sA; foc.lerp(t1.set(sin(M.yaw) * c, sin(M.pitch), cos(M.yaw) * c).applyQuaternion(q5.copy(tq).invert()).multiplyScalar(d), smooth(0, .4, g)).setLength(max(len, 1e-6)); } } else foc.multiplyScalar(Math.pow(1 - g, 1.6) / sA); foc.add(spot); }
    else if (at !== A) { if (at === null || abs(o - was) > 1) { foc.copy(L[A]?.off ?? O0); fv.set(0, 0, 0); } else if (o > was) { foc.sub(hot0).applyQuaternion(q5.copy(hq0).invert()).multiplyScalar(R0); fv.applyQuaternion(q5).multiplyScalar(R0); } else { foc.multiplyScalar(1 / R).applyQuaternion(hq).add(hot); fv.multiplyScalar(1 / R).applyQuaternion(hq); } at = A; was = o; }
    hot0.copy(hot); hq0.copy(hq); R0 = R; goal.copy(has(B) && (inn || g > .02 || linger > 0) ? hot : L[A]?.off ?? O0); const w = linger > 0 || M.heading || g > .02 ? 3.4 : 1.7, n = ceil(dt / .02) || 1, h = dt / n; if (!out) for (let k = 0; k < n; k++) { fv.addScaledVector(t1.copy(goal).sub(foc), w * w * h).multiplyScalar(1 / (1 + 2 * w * h)); foc.addScaledVector(fv, h); }
    // 들어가는 동안 안쪽 세계의 위아래가 바로 서도록 온 세상을 돌린다
    const l = L[has(B) || out && B >= 0 ? B : A], [f0, f1] = l.fade ?? [.52, .9], [e0, e1] = l.late ?? [.42, .86], pre = l.pre ?? 1, bye = 1 - smooth(f0, f1, g);
    const set = (s, i, sc, al, en, d) => { if (!s) return; const thin = al < .97; if (thin !== s.thin) { s.thin = thin; s.g.traverse(m => { const k = m.material; if (k && !k.userData.keep && (k.depthWrite || k.userData.dw)) { k.userData.dw = true; k.depthWrite = !thin; } }); } s.uA.value = s.ok ? al : 0; s.uE.value = s.ok ? en : 0; s.g.visible = s.ok && al > .003; s.g.scale.setScalar(sc); s.s = s.uS.value = sc; s.d = d; s.uZ.value = sc > 1 ? Math.pow(sc, -.62) : 1; };
    set(a, A, sA, bye, bye, g); if (a) { a.g.quaternion.copy(tq); a.g.position.copy(foc).applyQuaternion(tq).multiplyScalar(-sA); }
    iq.copy(tq).multiply(hq); M.inner.copy(iq); pB.copy(hot).sub(foc).applyQuaternion(tq).multiplyScalar(sA); set(b, B, sB, has(A) ? pre + (1 - pre) * smooth(0, .4, g) : 1, has(A) ? smooth(e0, e1, g) : 1, g - 1); if (b) { b.g.quaternion.copy(iq); b.g.position.copy(pB); }
    if (c) { const r2 = step(B, D), l2 = L[D], k = smooth(.62, 1, g); set(c, D, sB / r2, k * (l2?.pre ?? 1), 0, g - 2); c.g.position.copy(b?.hot ?? O0).applyQuaternion(iq).multiplyScalar(sB).add(pB); rel(B, D, gq); c.g.quaternion.copy(iq).multiply(gq); }
    if (a) { a.inn = b ? b.uA.value : 0; a.uC.value = a.uA.value * (1 - a.inn); } if (b) { b.inn = c ? c.uA.value : 0; b.uC.value = b.uA.value * (1 - b.inn); }
    for (const [i, s] of live) { if (s !== a && s !== b && s !== c) s.g.visible = false; if (s.g.visible || abs(s.d) < 1.01) { s.tick(dt, t, s.uA.value); s.fx?.flush(); } }
    // 들어갈 자리를 가리키는 고리가 쓸 값
    { const m = M.mark, gt = L[B]?.gate; if (out) m.p.copy(spot).sub(foc).applyQuaternion(tq).multiplyScalar(sA); else m.p.copy(pB); m.r = typeof gt?.r === 'function' ? gt.r(g) : (gt?.r ?? 4) * sB; m.to = B; m.on = gt && (has(B) || out) ? 1 : 0; m.g = g; m.aim = inn ? 1 : 0; m.back = M.heading < 0 || linger > 0 ? 1 : 0; }
    const lo = clamp(floor(M.q), 1, M.last), hi = clamp(floor(M.q) + 1, 1, M.last), f = M.q - floor(M.q), [b0, b1] = L[hi].veil ?? [.4, .85]; back(L[lo], L[hi], smooth(b0, b1, f), M.q);
    // 갈 곳이 가려져 있으면 그쪽이 보이는 데로 돌아간다
    if (held <= 0 && M.busy && dt) { const va = L[has(A) ? A : B]?.view, vb = L[has(B) || out && B >= 0 ? B : A]?.view, k = smooth(.12, .9, g), turnTo = (x, y) => { x -= y; return x - Math.round(x / 6.2832) * 6.2832; }; if (va && vb) { let y = va[0]; if (a?.hot && hot.x * hot.x + hot.z * hot.z > 1) y = Math.atan2(hot.x, hot.z) - .25; y += turnTo(vb[0], y) * k; const r = 1 - exp(-dt * 1.7); M.yaw += turnTo(y, M.yaw) * r; M.pitch += (va[1] + (vb[1] - va[1]) * k - M.pitch) * r; } }
    held -= dt; if (!M.busy) M.yaw += dt * .03; const cp = cos(M.pitch); cam.position.set(sin(M.yaw) * cp * far, sin(M.pitch) * far, cos(M.yaw) * cp * far); cam.lookAt(0, 0, 0);
    if (shake > .002) { cam.rotateZ(shake * .035 * sin(t * 47)); cam.rotateX(shake * .012 * sin(t * 61)); cam.rotateY(shake * .012 * sin(t * 53)); } const fov = 50 + M.lens; if (abs(fov - cam.fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  };
  M.px = h => { PX.value = h * .9; };
  return M;
}
