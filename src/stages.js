// 작은 세계와 큰 우주가 함께 쓰는 틀. 단계마다 장면을 하나씩 두고, 확대하거나 축소하는 만큼 키우고 줄이며 겹쳐 넘긴다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';
const { sin, cos, PI, max, min, abs, exp, floor, random } = Math;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), rnd = (a = 1) => (random() * 2 - 1) * a;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const Z1 = V(0, 0, 1), O = V(), t1 = V(), t3 = V(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), turn = new THREE.Quaternion(), QI = new THREE.Quaternion();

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
export function makeStages({ low, ratio = 42, out = false } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .1, 300), T = { value: 0 }, PX = { value: 800 };
  const M = { scene, cam, T, PX, q: 1, to: 1, from: 1, yaw: .4, pitch: .12, active: false, low };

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
    lines(st, n, col, w = .03, { frag = '', def = '', u = {}, p, seg = 1, solid } = {}) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), D = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4); for (const a of [A, B, D]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', A); g.setAttribute('b', B); g.setAttribute('d', D); g.instanceCount = n;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: !!solid, side: 2, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { uT: T, uA: st.uA, uC: { value: C(col) }, uW: { value: w }, ...u }, vertexShader: `attribute vec3 a,b;attribute vec4 d;varying vec2 vU;varying vec4 vD;varying float vL,vN,vG;uniform float uW;void main(){vG=(float(gl_InstanceID%${seg})+position.x)/${seg}.;vec4 p=modelViewMatrix*vec4(a,1.),q=modelViewMatrix*vec4(b,1.);vec3 e=q.xyz-p.xyz;vL=length(b-a);vec4 v=mix(p,q,position.x);vec3 s=normalize(cross(e,v.xyz)+1e-5);v.xyz+=s*position.y*uW*d.w*length(modelMatrix[0].xyz);vU=vec2(position.x,position.y);vD=d;vN=smoothstep(.5,2.6,-v.z);gl_Position=projectionMatrix*v;}`,
        fragmentShader: NOISE + `varying vec2 vU;varying vec4 vD;varying float vL,vN,vG;uniform float uT,uA;uniform vec3 uC;${def}void main(){float y=vU.y,g=exp(-y*y*5.)*(1.-y*y);vec3 c=uC*vD.rgb;${frag}${solid ? 'float z=sqrt(max(0.,1.-y*y));if(vD.w<=0.)discard;gl_FragColor=vec4(c*(.25+.75*z)+pow(z,24.)*.25,uA*vN*smoothstep(0.,.35,z));' : 'gl_FragColor=vec4(c*g*uA*vN,1.);'}}` })); m.frustumCulled = false; m.renderOrder = 4; (p ?? st.g).add(m);
      return { m, set(i, p, q, r = 1, gg = 1, b = 1, w = 1) { A.setXYZ(i, p.x, p.y, p.z); B.setXYZ(i, q.x, q.y, q.z); D.setXYZW(i, r, gg, b, w); }, flush() { A.needsUpdate = B.needsUpdate = D.needsUpdate = true; } };
    },
  };

  // --- 단계 넘기기 ---
  let L = [], back = () => { }, held = 0; const live = new Map();
  // e: 화면 높이의 상용로그(m), R: 앞 단계에서 넘어올 때의 배율, off: 화면 가운데에 둘 곳, rot: 이 단계가 쓰는 좌표축
  M.use = (levels, fn) => { L = M.levels = levels; M.last = L.length - 1; back = fn; return M; };
  function ensure(i) { if (i < 1 || i > M.last || live.has(i)) return live.get(i); const st = { i, g: new THREE.Group(), uA: { value: 0 }, fog: { value: C(L[i].bg[1]).lerp(C(L[i].bg[2]), .4) }, act: null, hot: null }; scene.add(st.g); live.set(i, st); st.tick = L[i].make(st); M.built?.(st); return st; }
  function drop(i) { const st = live.get(i); if (!st) return; scene.remove(st.g); st.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); }); st.free?.(); live.delete(i); }
  const grow = (i, q) => Math.pow(L[q < i ? i : i + 1]?.R ?? ratio, (q - i) * (out ? -1 : 1)), sign = Math.sign, sqrt = Math.sqrt;
  // 지금 화면의 높이(m)의 상용로그
  M.size = () => { const i = clamp(floor(M.q), 0, M.last - 1), f = M.q - i; return L[i].e + (L[i + 1].e - L[i].e) * f; };
  M.level = () => clamp(Math.round(M.q), M.from, M.last); M.live = i => live.get(i);
  M.act = () => { const s = live.get(M.level()); s?.act?.(); return !!s?.act; };
  M.enter = from => { M.active = true; M.from = from; M.q = M.to = from; [M.yaw, M.pitch] = L[max(1, from)].view; jump = null; vel = pull = queue = M.run = M.rush = shake = roll = M.lens = 0; M.ring = 9; if (from) ensure(from); };
  M.exit = () => { for (const i of [...live.keys()]) drop(i); M.active = false; };
  M.look = (dx, dy) => { held = 2.5; M.yaw -= dx * .006; M.pitch = clamp(M.pitch + dy * .005, -1.3, 1.3); };

  // 단계 사이의 움직임은 용수철이다. 들어갈 때는 움찔 물러섰다가 점점 빨라지며 빨려 들고, 나올 때는 눌렸다가 튕겨 나간다. 둘 다 지나쳤다가 되돌아온다
  let jump = null, vel = 0, pull = 0, pullT = 9, queue = 0, calm = 0, shake = 0, roll = 0; const inward = d => out ? d < 0 : d > 0;
  Object.assign(M, { run: 0, rush: 0, phase: 0, ring: 9, ringA: 0, busy: false, lens: 0, jolt(x) { shake = max(shake, x); M.ring = 0; M.ringA = x; } });
  M.leap = d => {
    const a = jump ? jump.to : Math.round(M.to), b = clamp(a + d, M.from, M.last), s = sign(d); if (b === a) { if (!jump) vel += s * 1.6; M.edge?.(s); return false; }
    const fresh = !jump || jump.d !== s, inn = inward(s); jump = { a: M.q, to: b, d: s, t: fresh ? 0 : 1, pre: fresh ? inn ? .15 : .12 : 0, near: 0, hit: 0, cut: abs(b - M.q) > 1.6 }; pull = queue = 0; if (fresh || jump.cut) M.on?.(inn ? 'suck' : 'spring', abs(b - M.q)); return true;
  };
  M.goto = i => { const a = jump ? jump.to : Math.round(M.to); return i === a ? false : M.leap(i - a); };
  // 손가락이나 바퀴. 조금 당기면 고무줄처럼 버티다가, 문턱을 넘으면 뛴다
  M.zoom = k => { const u = Math.log(k) * (out ? .55 : -.55); pullT = 0; if (jump) { if (jump.t > .45) { queue += u; if (abs(queue) > .3) M.leap(sign(queue)); } return; } pull += u; if (abs(pull) > .22) M.leap(sign(pull)); };
  M.release = () => { if (!M.run) return; const s = M.run, to = clamp(s > 0 ? Math.ceil(M.q - .12) : floor(M.q + .12), M.from, M.last); M.run = 0; jump = { a: M.q, to, d: s, t: 1, pre: 0, near: 0, hit: 0 }; };
  function move(dt) {
    const n = max(1, Math.ceil(dt / .008)), h = dt / n; pullT += dt; if (M.run) jump = null; if (pullT > .14) { pull *= exp(-dt * 16); if (pullT > .5) queue = 0; }
    for (let i = 0; i < n; i++) {
      let a = 0; if (M.run) { a = (M.run * 1.55 - vel) * 5; if ((M.q >= M.last && M.run > 0) || (M.q <= M.from + .02 && M.run < 0)) { M.release(); continue; } }
      else if (jump) {
        const J = jump, inn = inward(J.d); J.t += h; const tb = J.t - J.pre, e = J.to - M.q; if (tb < 0) a = 600 * (J.a - J.d * (inn ? .05 : .075) - M.q) - 49 * vel;
        else { if (e * J.d < (inn ? .13 : .16)) J.near = 1; const k = J.near ? inn ? 150 : 130 : inn ? 2 + 150 * smooth(0, .75, tb) : 150, z = J.near ? inn ? .31 : .27 : inn ? .55 : .62; a = k * clamp(e, -1, 1) - 2 * z * sqrt(k) * vel; if (!J.hit && e * J.d <= 0) { J.hit = 1; const s = min(1.2, abs(vel) / 3.2); shake = max(shake, s); M.ring = 0; M.ringA = s * (inn ? 1 : -1); M.on?.(inn ? 'land' : 'bounce', s); } }
        if (J.cut && (M.q - J.a) * J.d > .55) { M.q = J.to - J.d * .62; J.cut = false; J.skip = J.to - J.d; }
        if (J.near && abs(e) < .0015 && abs(vel) < .015) { M.q = M.to = J.to; vel = 0; jump = null; break; }
      } else a = 150 * (M.to + pull * .55 - M.q) - 9 * vel;
      vel += a * h; M.q += vel * h;
    }
    if (jump) M.to = jump.to; else if (M.run) M.to = clamp(Math.round(M.q), M.from, M.last); M.busy = !!jump || !!M.run || abs(pull) > .02; calm = M.busy || abs(vel) > .05 ? 0 : calm + dt;
    const r = clamp(vel * (out ? -1 : 1) / 3.4, -1.4, 1.4); M.rush += (r - M.rush) * min(1, dt * 14); M.phase += M.rush * dt * 2.6; M.ring += dt * (1.9 - M.ring * .25); M.ringA *= exp(-dt * 2.6); shake *= exp(-dt * 6.5); roll += (M.rush * .34 - roll) * min(1, dt * 6);
  }
  M.update = dt => {
    T.value += dt; const t = T.value, q0 = M.q; move(dt); const q = M.q, dq = q - q0, i0 = floor(q), f = clamp(q - i0); if (i0 !== jump?.skip) ensure(i0); if (i0 + 1 !== jump?.skip && (f > .06 || calm > .4)) ensure(i0 + 1); for (const i of [...live.keys()]) if (abs(i - q) > 1.9) drop(i);
    const A = L[clamp(i0, 1, M.last)], B = L[clamp(i0 + 1, 1, M.last)]; back(A, B, smooth(.35, .8, f), q);
    // 앞 단계가 다음 단계의 제자리로 줄어들도록 가운데를 옮긴다
    turn.slerpQuaternions(L[i0]?.rot ?? QI, L[i0 + 1]?.rot ?? L[i0]?.rot ?? QI, smooth(.15, .85, f)); const own = i => q4.copy(turn).multiply(q5.copy(L[i].rot ?? QI).invert());
    const at = O.set(0, 0, 0); if (L[i0]?.off) at.addScaledVector(t1.copy(L[i0].off).applyQuaternion(own(i0)), -grow(i0, q) * (1 - f)); if (L[i0 + 1]?.off) at.addScaledVector(t1.copy(L[i0 + 1].off).applyQuaternion(own(i0 + 1)), -smooth(.45, 1, f)); M.home = at;
    // 다음 단계는 지금 단계 속의 어느 한 곳(hot)에서 자라난다
    const hot = out ? null : live.get(i0)?.hot, w = smooth(0, .34, f), hs = hot ? grow(i0, q) : 0;
    for (const [i, st] of live) { const d = q - i, a = smooth(-.72, -.34, d) * (1 - smooth(.42, .8, d)); st.uA.value = i === M.last && d > 0 ? 1 : a; st.g.visible = a > .004; const s = grow(i, q); st.g.scale.setScalar(s); st.g.position.copy(at); if (hot) st.g.position.addScaledVector(hot, i <= i0 ? -hs * w : hs * (1 - w)); st.g.quaternion.copy(own(i)); st.s = s; if (st.g.visible || d > -1) { st.tick(dt, t, a); st.fx?.flush(); } }
    if (dq) { const u = [A.view, B.view]; u.forEach((v, k) => { if (!v || held > 0) return; const w = (k ? f : 1 - f) * (1 - exp(-abs(dq) * 5)); let e = v[0] - M.yaw; e -= Math.round(e / 6.2832) * 6.2832; M.yaw += e * w; M.pitch += (v[1] - M.pitch) * w; }); } held -= dt; M.yaw += dt * .035; const D = cam.aspect < 1 ? 11.5 : 9.5, cp = cos(M.pitch); cam.position.set(sin(M.yaw) * cp * D, sin(M.pitch) * D, cos(M.yaw) * cp * D); cam.lookAt(0, 0, 0);
    // 빨려 드는 동안 시야가 넓어지고 몸이 비틀리며, 닿는 순간 흔들린다
    cam.rotateZ(roll + shake * .035 * sin(t * 47)); cam.rotateX(shake * .012 * sin(t * 61)); cam.rotateY(shake * .012 * sin(t * 53)); const fov = 50 + 34 * smooth(.12, 1.3, abs(M.rush)) + M.lens; if (abs(fov - cam.fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  };
  M.px = h => { PX.value = h * .9; };
  return M;
}
