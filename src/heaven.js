// 땅에서 올려다보는 하늘. 행성이 제 축으로 돌면 해와 달과 별이 뜨고 지고, 달은 해를 등지거나 가린다.
// 우주에서 벌어진 일(폭풍, 혜성, 튕긴 궤도, 눌린 별)이 우주에서 보던 그 별자리 아래 그대로 비친다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';

const { sin, cos, tan, PI, max, min, abs, pow, hypot, acos, asin, atan2, exp, random } = Math, TAU = PI * 2, DEG = PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const st = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => ((a + PI) % TAU + TAU) % TAU - PI;
// 해와 달은 실제보다 여섯 배쯤 크게 그리지만 서로의 크기는 실제처럼 거의 같다. 하루는 200초, 한 달은 이레
const SUN_R = 1.6 * DEG, MOON_R = 1.71 * DEG, DAY = 200, MONTH = 7;
const v1 = V(), v2 = V(), v3 = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), c1 = C('#000'), WHITE = C('#fff');

// 행성 b 에 서서 본 우주. 방향은 모두 우주의 좌표다. soon 이면 곧 달이 해를 가린다
export function skyFrom(W, b, soon) {
  W.moons.polish(b);
  const D = max(hypot(b.pos.x, b.pos.z), .5), sun = V(-b.pos.x / D, 0, -b.pos.z / D), a0 = atan2(sun.z, sun.x), au = W.au(D), S = W.star, dead = S.dead || !!W.era?.core, moons = [], stars = [], comets = [];
  for (const m of b.moons) if (m.k > .4 && !m.fall) { const s = W.moons.sight(b, m); moons.push({ el: (m.a - a0) * ((b.d.spin ?? 1) < 0 ? -1 : 1), r: clamp(s.r, .3, 3.4), w: s.w, luna: !!m.luna, eq: !m.luna && (W.uni.solar || !!b.d.gas), inc: m.inc, c: C(m.face === 'titan' ? '#d98a3c' : '#cfc9c0'), skin: m, haze: m.u.uHaze.value, melt: m.u.uMelt.value * (1 - m.u.uDry.value), seed: m.r * 40, ko: m.ko }); }
  for (const c of W.bodies) {
    if (c === b) continue; const q = c.pos.clone().sub(b.pos), d = max(q.length(), .1), R = max(c.pos.length(), 1); q.divideScalar(d); if (c.d.comet) { if (c.active > .06 || d < 14) comets.push({ a: q, b: c.pos.clone().multiplyScalar(1 + (5 + 7 * (c.active ?? 0)) / R).sub(b.pos).normalize(), k: clamp(.35 + (c.active ?? 0)) * clamp(26 / d, .25, 1.4) }); continue; }
    // 행성은 멀리서는 깜박이지 않는 별이고, 바싹 다가오면 하늘을 메운다
    const near = clamp((4.6 - d / (b.scale + c.scale)) / 2.4); if (near > .02) moons.push({ dir: q, el: 0, w: 0, r: lerp(.25, asin(min(.7, c.scale / d)) / MOON_R, near * near), c: c.u.uC2.value.clone(), c0: c.u.uC0.value.clone(), c1: c.u.uC1.value.clone(), gas: c.d.gas ? 1 : 0, planet: 1, seed: c.seed });
    else if (!c.d.small) stars.push({ dir: q, k: clamp(pow(c.r / .8, .8) / pow(max(W.au(R) * .3, abs(W.au(R) - au), .25), .3) / pow(W.au(R), .15), .2, 1.7) * (dead ? .1 : 1), c: c.u.uC2.value.clone().lerp(WHITE, .35) });
  }
  const holes = W.holes.filter(h => !h.core).map(h => { const q = h.pos.clone().sub(b.pos), d = q.length(); return { dir: q.divideScalar(d), r: clamp(asin(min(.6, h.rs / d)) / MOON_R, .35, 9), white: h.white }; });
  const lit = S.lit(D), size = W.sunR / 3.4 / au, e = W.eco(b), luna = moons.find(m => m.luna) ?? moons.find(m => !m.planet); if (luna && (soon || b.ecl)) luna.soon = 1;
  return { sun, axis: V(0, 1, 0).applyEuler(new THREE.Euler(0, 0, b.d.tilt ?? .3)).multiplyScalar((b.d.spin ?? .1) < 0 ? 1 : -1), day: DAY * clamp(pow(.16 / max(abs(b.d.spin ?? .16), .01), .55), .55, 1.5) * clamp((W.moons.hours(b) || 24) / 24, .3, 1.3), flux: (W.au(b.R0) / au) ** 2 * lit, off: lit < .02, hole: dead, gone: S.gone, size: pow(size, .75), hot: abs(Math.log2(max(S.m, .01))) > .01 || W.e?.sr > 6 || W.e?.sr < 1.2 && W.uni.solar ? W.hot.clone() : null, moons, stars, comets, holes, aur: b.aur ?? 0, g: clamp((b.d.g ?? Math.cbrt(b.d.mass / .07)) * (b.mass / b.d.mass) * (b.d.r / b.r) ** 2 * (W.uni.twist?.gm ?? 1), .16, 4), shield: b.d.home || !!b.d.gas, gas: !!b.d.gas, temp: !b.d.gas && (b.d.home || e.water > .1) ? W.temp(b) : null, shower: W.bodies.some(c => c.d.comet && abs(c.pos.length() - D) < 12) };
}
// 겹친 두 원: 달이 해를 가린 넓이의 비율
const cover = (R, r, d) => { if (d >= R + r) return 0; if (d <= r - R) return 1; if (d <= R - r) return r * r / R / R; const a = acos(clamp((d * d + R * R - r * r) / (2 * d * R), -1)), b = acos(clamp((d * d + r * r - R * R) / (2 * d * r), -1)); return (R * R * (a - sin(2 * a) / 2) + r * r * (b - sin(2 * b) / 2)) / (PI * R * R); };

// 하늘의 바탕빛. 해도 달도 이 공기 너머에 있으므로 같은 식을 나눠 쓴다
const SKYC = /* glsl */`uniform vec3 uZ,uH,uS,uD,uGl;uniform float uGo;
vec3 skyc(vec3 d){float y=d.y,s=max(dot(d,uD),0.);vec3 c=mix(uH,uZ,pow(smoothstep(-.03,.62,y),.62));c*=mix(1.,.8,smoothstep(0.,-.2,y));c+=uS*(pow(s,9.)*.42+pow(s,80.)*.8);float h=max(dot(normalize(d.xz+1e-4),normalize(uD.xz+1e-4)),0.);return c+uGl*exp(-max(y,0.)*mix(6.5,9.,uGo))*mix(.22+.78*h*h*h,1.,uGo);}`;
const FAR = 'vec4 far=projectionMatrix*v;gl_Position=far.xyww*vec4(1.,1.,.9999,1.);';

export function makeHeaven({ root, env, T, sunD, K, info, sky, low, swim, fly, hold }) {
  const H = { night: 0, tot: 0, q: 1, hush: 0, day: 1, au: 0, moonlit: 0, tide: 0, hold: hold || !info, held: null, storm: info?.aur ?? 0, seen: new Set() }, add = (m, o, u) => { m.frustumCulled = false; m.renderOrder = o; m.userData.u = u; root.add(m); return m; };
  const Z0 = K.zen.clone(), H0 = K.hor.clone(), S0 = K.sun.clone(), air = 1 - .55 * min(1, env.stars ?? 0) - (env.stars === 1 ? .45 : 0), veil = env.veil ?? 0, blue = clamp((Z0.b - Z0.r) / max(Z0.b, Z0.r, .001)), LAT = (env.ring ? 25 : 42) * DEG, flux = info ? clamp(pow(info.flux, .45), 0, 1.7) : 1, off = info?.off || info?.gone;
  if (info?.hot) S0.copy(info.hot).lerp(S0, .25); const dusk = env.dusk ? C(env.dusk) : S0.clone().multiply(c1.setRGB(1, .3, .075)), rs = SUN_R * (info ? max(info.size, info.moons.length ? .1 : .08) : env.bigSun ?? 1), day = info?.day ?? DAY;
  const noonZ = Z0.clone().multiplyScalar(1.12), noonH = H0.clone().lerp(Z0.clone().lerp(WHITE, .55).multiplyScalar(.95), lerp(.18, .85, blue)), duskZ = Z0.clone().lerp(C(env.dusk ? '#5a3a26' : '#5a4a78'), env.dusk ? .6 : .4).multiplyScalar(.42), duskH = H0.clone().lerp(dusk, env.dusk ? .15 : .55).multiplyScalar(.62), nightZ = C('#000').setRGB(.0030, .0052, .0165), nightH = Z0.clone().multiplyScalar(.012).add(C('#000').setRGB(.0105, .0150, .0330));
  H.sheen = C('#000'); const U = { uZ: { value: K.zen }, uH: { value: K.hor }, uS: { value: S0.clone() }, uD: { value: sunD }, uGl: { value: C('#000') }, uGo: { value: 0 }, uT: T }, R3 = { value: new THREE.Matrix3() }, Ri = { value: new THREE.Matrix3() }; H.glow = U.uS.value;

  // --- 하늘의 축 ---
  // e1 은 땅에 내린 순간의 해 쪽, A 는 자전축. th 는 해가 가장 높이 뜬 때부터 잰 각
  const s0 = (info?.sun ?? V(0, 0, 1)).clone(), t0 = V(0, -1, 0).cross(s0), A = V(), e1 = V(), e2 = V(), X = V(), E = V(), Up = V(), N = V(), B = new THREE.Matrix4(), R = new THREE.Matrix4(), dec = asin(clamp(s0.dot(info?.axis ?? V(0, -1, 0)), -.34, .34)), sL = sin(LAT), cL = cos(LAT);
  A.copy(info?.axis ?? V(0, -1, 0)).addScaledVector(s0, -A.dot(s0)); if (A.lengthSq() < 1e-4) A.set(0, -1, 0); A.normalize().multiplyScalar(cos(dec)).addScaledVector(s0, sin(dec)).normalize(); e1.copy(s0).addScaledVector(A, -s0.dot(A)).normalize(); e2.crossVectors(A, e1);
  const at = h => acos(clamp((h - sL * sin(dec)) / (cL * cos(dec)), -1)); let th = -at(sunD.y), thT = null, run = null;
  const frame = () => { X.copy(e1).multiplyScalar(cos(th)).addScaledVector(e2, sin(th)); E.crossVectors(A, X); Up.copy(X).multiplyScalar(cL).addScaledVector(A, sL); N.copy(A).multiplyScalar(cL).addScaledVector(X, -sL); m1.makeBasis(E, Up, N).transpose(); R.multiplyMatrices(B, m1); R3.value.setFromMatrix4(R); Ri.value.copy(R3.value).transpose(); };
  { B.makeBasis(V(1, 0, 0), V(0, 1, 0), V(0, 0, -1)); frame(); const p = s0.clone().applyMatrix4(R), a = atan2(-sunD.z, sunD.x) - atan2(-p.z, p.x); B.makeBasis(V(cos(a), 0, -sin(a)), V(0, 1, 0), V(-sin(a), 0, -cos(a))); frame(); }
  const pole = A.clone().applyMatrix4(R), pN = V(pole.x, 0, pole.z).normalize();

  // --- 바탕 ---
  const nil = () => { const t = new THREE.CubeTexture(); return t; }, base = add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uDeep: { value: env.deep ?? 0 }, uIce: { value: env.ice ?? 0 }, uTw: { value: C(env.twin ?? '#000') }, uD2: { value: V(0, -1, 0) }, uRg: { value: env.ring ?? 0 }, uPo: { value: pole }, uNi: { value: 0 }, uRi: Ri, uRd: { value: 1 }, uSky: { value: sky?.userData.cube.texture ?? nil() } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww*vec4(1.,1.,.99999,1.);}',
    fragmentShader: NOISE + SKYC + /* glsl */`varying vec3 vD;uniform vec3 uTw,uD2,uPo;uniform float uT,uDeep,uRg,uNi,uRd,uIce;uniform samplerCube uSky;uniform mat3 uRi;void main(){vec3 d=normalize(vD);float y=d.y,s=max(dot(d,uD),0.);
 if(uDeep>.5){vec3 c=mix(uH*.35,uH,smoothstep(-.6,-.04,y));c=mix(c,uZ,smoothstep(.02,.95,y));vec2 q=d.xz/max(y,.12);float ca=pow(1.-abs(vn(vec3(q*3.,uT*.4))*2.-1.),5.)+pow(1.-abs(vn(vec3(q*5.+4.,uT*.5))*2.-1.),6.);if(uIce>.01&&y>0.){vec2 z=q*2.2;float n=fbm(vec3(z*1.3,4.),4),k=pow(1.-abs(vn(vec3(z*.9,1.))*2.-1.),26.)+.6*pow(1.-abs(vn(vec3(z*2.1+5.,2.))*2.-1.),20.);c=mix(c,uZ*(.28+.5*n)+uS*vec3(.55,.85,.95)*(.05+.10*n+.42*k),smoothstep(.1,.5,y)*uIce);ca*=1.-uIce;}c+=uS*ca*smoothstep(.25,.9,y)*.55+uS*pow(s,5.)*.35;
  float sh=pow(vn(vec3(atan(d.x,d.z)*9.,uT*.12,2.)),3.)*smoothstep(-.2,.7,y);c+=uS*sh*.35;gl_FragColor=vec4(c,1.);return;}
 vec3 c=skyc(d);if(uNi>.004)c+=max(textureCube(uSky,uRi*d).rgb-.004,0.)*uNi*smoothstep(-.02,.3,y);
 {float e=max(dot(d,uD2),0.);c+=uTw*uRd*(smoothstep(.9993,.9996,e)*6.+pow(e,260.)*.7+pow(e,14.)*.12);}
 // 고리의 안쪽 땅에서 올려다본 무지개다리. 밤에는 행성의 그림자가 고리를 끊어 먹는다
 if(uRg>0.){float k=dot(d,uPo),t=-uPo.y/k;if(t>0.&&y>-.03){vec3 p=vec3(0.,1.,0.)+d*t;float r=length(p),q=dot(p,uD),a=smoothstep(1.22,1.3,r)*smoothstep(2.3,2.26,r)*mix(.34,1.,smoothstep(1.5,1.56,r))*(1.-.86*smoothstep(1.94,1.96,r)*smoothstep(2.04,2.02,r))*(.45+.55*vn(vec3(r*150.,1.,1.)))*(.7+.3*vn(vec3(r*31.,4.,1.)));
  float lit=q<0.?smoothstep(.96,1.04,length(p-uD*q)):1.;c=mix(c,vec3(1.,.9,.7)*mix(.8,1.05,uRd),a*lit*.66*smoothstep(-.02,.14,y));}}
 gl_FragColor=vec4(c,1.);}` })), -10); const bu = base.material.uniforms;

  // --- 별 --- 우주에서 보던 그 별들. 밝은 별부터 나타나고, 땅 가까운 별빛은 두꺼운 공기를 지나며 깜박인다
  const SV = 'attribute vec3 color;attribute float size;varying vec3 vC;uniform float uPx,uVis,uT,uTwk;uniform mat3 uR;void main(){vec3 d=uR*position;float y=d.y,m=max(color.r,max(color.g,color.b)),h=mix(3.6,.05,sqrt(uVis)),k=fract(size*91.7+m*37.);float tw=1.+uTwk*(1.-.75*clamp(y,0.,1.))*(.55*sin(uT*(5.+k*11.)+k*60.)+.35*sin(uT*(13.+k*7.)+k*90.));vC=color*smoothstep(h,h*2.6,m)*smoothstep(-.015,.2,y)*max(tw,.1)*uVis*1.5;vec4 v=vec4(mat3(viewMatrix)*d*800.,1.);' + FAR + 'gl_PointSize=size*uPx;}', SF = 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-r*r*3.5)*step(r,1.),1.);}';
  const px = sky?.userData.pts.material.uniforms.uPx ?? { value: 1.4 }, vis = { value: 0 }, points = (g, tw) => add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: px, uVis: vis, uT: T, uTwk: { value: tw }, uR: R3 }, vertexShader: SV, fragmentShader: SF })), -9), pts = [];
  if (sky && !swim && !veil) { pts.push(points(sky.userData.pts.geometry, air > .3 ? 1 : 0)); const L = info?.stars ?? []; if (L.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(s => s.dir.toArray()), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.flatMap(s => s.c.clone().multiplyScalar(4.4 * s.k).toArray()), 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(L.map(s => 3 + 2.6 * s.k), 1)); pts.push(points(g, 0)); } }

  // --- 해 --- 달이 꼭 맞게 가리면 숨어 있던 코로나가 드러난다
  const quad = new THREE.PlaneGeometry(2, 2), K9 = 7.5, su = { ...U, uSd: { value: S0.clone() }, uR0: { value: rs }, uK: { value: K9 }, uTot: { value: 0 }, uBd: { value: 0 }, uMo: { value: V(0, 1, 0) }, uSq: { value: 0 }, uAx: { value: pole }, uFl: { value: 0 } };
  const BV = d => `vec4 v=viewMatrix*vec4(cameraPosition+${d}*800.,1.);`, sunM = swim ? null : add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: su,
    vertexShader: 'varying vec2 vP,vB,vA;uniform vec3 uD,uMo,uAx;uniform float uR0,uK;void main(){vP=position.xy*uK;' + BV('uD') + 'v.xy+=vP*tan(uR0)*800.;vB=(mat3(viewMatrix)*(uD-uMo)).xy;vB/=max(length(vB),1e-6);vA=normalize((mat3(viewMatrix)*uAx).xy+1e-5);' + FAR + '}',
    fragmentShader: NOISE + /* glsl */`varying vec2 vP,vB,vA;uniform vec3 uSd;uniform float uT,uTot,uBd,uSq,uK,uFl;void main(){vec2 p=vP*vec2(1.,1.+uSq);float r=length(p),w=fwidth(r);vec2 q=p/max(r,1e-3);
 vec3 c=uSd*(1.-smoothstep(1.-w,1.+w,r))*(.5+.5*sqrt(max(1.-r*r,0.)))*7.;
 if(uTot>.001&&r>.9){float e=abs(dot(q,vec2(vA.y,-vA.x))),n=fbm(vec3(q*2.3,uT*.02),4),f=pow(1.-abs(vn(vec3(q*9.,r*.35-uT*.012))*2.-1.),2.),x=r-1.,s=mix(.5,1.25,pow(e,1.4))*(.55+.9*n);
  c+=uTot*(vec3(1.,.96,.92)*(exp(-x*7.)*1.5+exp(-x*2.1/s)*.62*(.5+.7*f)+exp(-x*.85/s)*.2*(.3+f))+vec3(2.4,.3,.36)*(exp(-pow((r-1.05)/.028,2.))*(.4+1.5*smoothstep(.56,.78,vn(vec3(q*5.,3.))))));}
 // 달의 가장자리 골짜기로 새는 마지막 햇빛
 if(uBd>.001){vec2 b=p-vB;float l=length(b);c+=uSd*uBd*(exp(-l*7.)*16.+exp(-l*1.7)*1.1+exp(-abs(b.x)*16.-abs(b.y)*1.1)*1.6+exp(-abs(b.y)*16.-abs(b.x)*1.1)*1.6);}
 if(uFl>.001)c+=vec3(1.5,.6,.2)*uFl*exp(-r*.8)*(.4+vn(vec3(q*7.,uT*2.-r*2.)));
 gl_FragColor=vec4(c*smoothstep(uK,uK*.5,r),1.);}` })), -8);
  const S = H.S = { sun: 1, d: sunD, r: rs };

  // --- 달과 가까운 행성 ---
  const discs = (info?.moons ?? []).slice(0, 5).map((o, i) => {
    const r = MOON_R * o.r, u = { ...U, uM: { value: V(0, 1, 0) }, uR0: { value: r }, uC: { value: o.c.clone().lerp(WHITE, o.planet ? .1 : .25) }, uC0: { value: o.c0 ?? C('#000') }, uC1: { value: o.c1 ?? C('#000') }, uPl: { value: o.planet ? 1 + o.gas : 0 }, uMk: { value: 1 }, uSe: { value: o.seed % 40 }, uEs: { value: 0 }, uMap: { value: o.skin?.rt.texture ?? null }, uTx: { value: o.skin ? 1 : 0 }, uHz: { value: o.haze ?? 0 }, uMl: { value: o.melt ?? 0 }, uUm: { value: max(r * 2.7, 3.2 * DEG) }, uX: { value: V(1, 0, 0) }, uY: { value: V(0, 1, 0) } }, m = { ...o, r, d: V(0, 1, 0), i: V(), sep: 9, u, full: r >= rs * .995 && !o.planet };
    if (o.soon) m.el = -(rs + r) - 8 * TAU / (day * MONTH) * o.w; if (swim) return m;
    m.m = add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec2 vP;varying vec3 vR,vU;uniform vec3 uM;uniform float uR0;void main(){vP=position.xy*1.05;' + BV('uM') + 'v.xy+=vP*tan(uR0)*800.;vec3 u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vU=normalize(u-uM*dot(u,uM));vR=cross(vU,-uM);' + FAR + '}',
      fragmentShader: NOISE + SKYC + /* glsl */`varying vec2 vP;varying vec3 vR,vU;uniform vec3 uM,uC,uC0,uC1,uX,uY;uniform float uR0,uMk,uSe,uEs,uUm,uPl,uTx,uHz,uMl;uniform samplerCube uMap;
float hole(vec3 p,float k){vec3 i=floor(p*k),f=fract(p*k)-.5,o=(h33(i+uSe)-.5)*.5;float h=h31(i+uSe+3.),d=length(f-o)/(.12+.2*h);return smoothstep(1.,.7,d)*-.5+smoothstep(.3,0.,abs(d-1.))*.5;}
void main(){float r2=dot(vP,vP),r=sqrt(r2),w=fwidth(r);if(r>1.+w)discard;vec3 n=vR*vP.x+vU*vP.y-uM*sqrt(max(1.-r2,0.)),d=normalize(uM+(vR*vP.x+vU*vP.y)*tan(uR0)),q=vec3(dot(n,uX),dot(n,uY),dot(n,-uM));float l=dot(n,uD);vec3 al;
 // 우주에서 보던 그 얼굴. 행성을 보는 쪽(-x)이 늘 이쪽을 향한다
 if(uTx>.5){vec3 s=normalize(q+vec3(dot(uD,uX),dot(uD,uY),dot(uD,-uM))*.03);vec4 t=textureCube(uMap,vec3(-q.z,q.y,q.x));float lv=mix(.02,1.02,uMl),ld=uMl>.01?smoothstep(lv-.03,lv+.02,t.a):1.;al=mix(mix(vec3(.03,.10,.16),t.rgb*1.2,ld),uC,uHz);l=smoothstep(-.02,.24,l+(t.a-textureCube(uMap,vec3(-s.z,s.y,s.x)).a)*2.2*(1.-uHz))*(.74+.26*l);}
 else if(uPl<.5){float a=fbm(q*4.3+uSe,5),b=fbm(q*1.35+uSe*1.7+4.+(a-.5)*.5,4),ma=smoothstep(.40,.62,b+(a-.5)*.3);vec3 z=q-normalize(vec3(.22,-.72,.62));float y=length(z),g=atan(z.x,z.y);al=uC*(.56+.6*a)*(1.-(.34+.3*a)*ma)*(1.+(hole(q,3.2)*.30+hole(q+3.,7.)*.26+hole(q+5.,13.)*.2)*(1.-.75*ma))+uC*(.3*exp(-y*5.)*(.4+pow(vn(vec3(g*4.,uSe,2.)),2.)*1.5)+.25*exp(-y*y*900.));l=smoothstep(-.02,.24,l+hole(q,5.)*.06)*(.72+.28*l);}
 else{float a=uPl>1.5?fbm(vec3(q.x*1.2,q.y*7.+fbm(q*3.,3)*1.2,q.z*1.2+uSe),4):fbm(q*2.4+uSe,5);al=mix(uC0,mix(uC1,uC,smoothstep(.45,.7,a)),smoothstep(.3,.55,a));l=smoothstep(-.12,1.,l)*1.25;}
 vec3 c=al*(l*uMk+uEs);
 // 행성의 그림자 속으로 들면 노을빛만 남아 붉어진다
 if(uPl<.5){float a=acos(clamp(dot(d,-uD),-1.,1.))/uUm;c=mix(al*vec3(1.05,.27,.10)*(.2+.62*a*a)*uMk,c,smoothstep(.84,1.1,a));}
 float ex=smoothstep(-.03,.3,d.y);c*=mix(vec3(1.,.5,.22)*.5,vec3(1.),ex)*smoothstep(-.05,.02,d.y);
 gl_FragColor=vec4(skyc(d)*(1.-.62*uGo)+c,1.-smoothstep(1.-w,1.+w,r));}` })), -7 + i * .01); return m;
  });
  const lead = discs.find(m => m.soon) ?? discs.find(m => m.luna) ?? discs.find(m => m.full), ey = V(); H.lead = lead; H.pole = pole;
  // --- 하늘에 떠 있는 구멍 --- 눌린 태양과 열어 둔 블랙홀
  const pits = swim ? [] : [...(info?.hole ? [{ core: 1, r: 1.6 }] : []), ...(info?.holes ?? [])].map(o => ({ ...o, d: V(), m: add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uM: { value: V(0, 1, 0) }, uR0: { value: MOON_R * o.r }, uW: { value: o.white ? 1 : 0 }, uAx: { value: pole } },
    vertexShader: 'varying vec2 vP,vA;uniform vec3 uM,uAx;uniform float uR0;void main(){vP=position.xy*6.;' + BV('uM') + 'v.xy+=vP*tan(uR0)*800.;vA=normalize((mat3(viewMatrix)*uAx).xy+1e-5);' + FAR + '}',
    fragmentShader: NOISE + /* glsl */`varying vec2 vP,vA;uniform float uT,uW,uR0;void main(){vec2 p=vec2(dot(vP,vec2(vA.y,-vA.x)),dot(vP,vA));float r=length(p),a=atan(p.y,p.x);vec3 hot=mix(vec3(1.7,.85,.3),vec3(.7,1.,1.8),uW);
 float n=.5+.8*vn(vec3(cos(a)*2.,sin(a)*2.,r*2.6-uT*.8)),e=length(p*vec2(1.,6.5)),ring=exp(-pow((r-1.08)/.07,2.))*2.6+exp(-max(r-1.08,0.)*2.4)*step(1.,r)*.5,disc=smoothstep(1.4,1.8,e)*exp(-(e-1.5)*.62)*1.7*n*(1.+.55*p.x/max(r,.1));
 float dark=(1.-smoothstep(.94,1.,r))*(1.-uW);vec3 c=hot*(ring+disc*(r<1.&&p.y>0.?0.:1.))+vec3(1.4,1.7,2.2)*uW*exp(-r*r*1.6)*3.;c*=mix(.62,.5,smoothstep(.02,.1,uR0));if(uW<.5)c*=mix(1.,smoothstep(.55,1.,r+max(0.,-p.y)*.6),step(r,1.));gl_FragColor=vec4(c*smoothstep(6.,3.,r),dark);}`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), -7.5) }));

  // --- 구름 ---
  const cl = env.clouds && !swim ? { ...U, uCl: { value: env.clouds }, uMl: { value: C('#000') }, uMd: { value: V(0, 1, 0) } } : null; if (cl) add(new THREE.Mesh(new THREE.SphereGeometry(880, 48, 20, 0, TAU, 0, PI / 2), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: cl, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 v=viewMatrix*vec4(position+cameraPosition,1.);' + FAR + '}',
    fragmentShader: NOISE + 'varying vec3 vD;uniform vec3 uZ,uH,uS,uD,uMl,uMd;uniform float uT,uCl;void main(){vec3 d=normalize(vD);float y=d.y;if(y<=.01)discard;float s=max(dot(d,uD),0.);vec2 q=d.xz/(y+.09)*.85+uT*.006;float n=fbm(vec3(q,uT*.012),6),a=smoothstep(.98-uCl*.58,1.1-uCl*.3,n+.1);if(a<.004)discard;float n2=fbm(vec3(q+uD.xz*.14,uT*.012),4),l=clamp(.62+(n-n2)*3.4,0.,1.3);vec3 k=mix(uZ*.55+uH*.22,uS*1.15,l*min(1.,dot(uS,vec3(3.))))+uS*pow(s,8.)*.9;if(uMl.b>.001)k+=uMl*(.25*n+pow(max(dot(d,uMd),0.),18.)*1.6*(1.-.7*a));gl_FragColor=vec4(k,a*smoothstep(.01,.2,y)*.92);}' })), -5);

  // --- 오로라 --- 자기장을 따라 쏟아진 입자가 대기를 때려 켠 커튼. 옆에서 겹쳐 볼수록 밝다
  let au = null; if (!swim && !hold && info?.shield && air > .3) {
    const n = low ? 3 : 4, sg = low ? 150 : 240, P = [], I = []; for (let i = 0; i < n; i++) for (let a = 0; a <= sg; a++) for (let v = 0; v <= 4; v++) { const k = P.length / 3; P.push(a / sg, v / 4, i); if (a < sg && v < 4) I.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const c = info.gas ? ['#ff5a9a', '#8a4aff', '#ffb0a0'] : ['#2aff86', '#a03cff', '#ff5aa8'];
    au = { uT: T, uN: { value: pN }, uAu: { value: 0 }, uA0: { value: C(c[0]) }, uA1: { value: C(c[1]) }, uA2: { value: C(c[2]) } };
    add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: au,
      vertexShader: /* glsl */`uniform float uT;uniform vec3 uN;varying vec3 vP,vW;float w(float x,float s){return sin(x+s)+.6*sin(x*2.3+s*1.7+uT*.05)+.35*sin(x*5.1-uT*.11+s*3.)+.2*sin(x*11.3+uT*.2+s)+.1*sin(x*23.7-uT*.36);}
void main(){vP=position;float i=position.z,a=(position.x-.5)*(i>2.5?2.4:3.6)+.1*sin(uT*.03+i*2.),s=i*4.1,R=(i>2.5?210.:440.+i*110.)*(1.+.17*w(a*2.1+i*3.,uT*.05+s)),h0=(i>2.5?120.:64.+i*42.)+R*.03*sin(a*1.7+uT*.04+i),h1=h0+R*(.36+.11*sin(a*3.1+i*5.+uT*.07)+.05*sin(a*7.+uT*.13));vec3 f=uN,r=vec3(-uN.z,0.,uN.x);vec3 p=(f*cos(a)+r*sin(a))*R;p.y=mix(h0,h1,position.y);vW=p;vec4 v=vec4(mat3(viewMatrix)*p,1.);` + FAR + '}',
      fragmentShader: NOISE + /* glsl */`varying vec3 vP,vW;uniform float uT,uAu;uniform vec3 uA0,uA1,uA2;void main(){float u=vP.x,v=vP.y,i=vP.z;vec3 N=normalize(cross(dFdx(vW),dFdy(vW)));float e=min(1./max(abs(dot(N,normalize(vW))),.2),4.);
 float ray=.3+1.1*pow(vn(vec3(u*230.+i*17.,uT*.6,i)),1.6)+.5*vn(vec3(u*70.-uT*.2,uT*.2,i+4.)),pa=smoothstep(.36,.82,vn(vec3(u*5.+i*3.1,uT*.08,i*7.))+.16*uAu),lo=smoothstep(0.,.07,v),k=lo*exp(-v*mix(5.2,2.6,clamp(ray-.4,0.,1.)));
 vec3 c=mix(uA0,uA1,smoothstep(.16,.7,v+ray*.07))*k+uA2*exp(-pow((v-.05)/.035,2.))*pa*.55*uAu;c*=ray*pa*e*.42*uAu*smoothstep(0.,.08,u)*smoothstep(1.,.92,u)*smoothstep(1.,.66,v);gl_FragColor=vec4(c,1.);}` })), -6.5);
  }
  let tonight = 0;

  // --- 혜성과 별똥별 ---
  const tails = swim ? [] : (info?.comets ?? []).slice(0, 3).map(o => ({ ...o, m: add(new THREE.Mesh(new THREE.PlaneGeometry(1, 2, 24, 2).translate(.5, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: V() }, uB: { value: V() }, uK: { value: 0 }, uT: T }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP;uniform vec3 uA,uB;void main(){vP=position.xy;float u=position.x-.03;vec3 d=normalize(mix(uA,uB,u)),s=normalize(cross(uB-uA,d));vec4 v=vec4(mat3(viewMatrix)*(d*800.+s*position.y*(14.+120.*max(u,0.))),1.);' + FAR + '}',
    fragmentShader: NOISE + 'varying vec2 vP;uniform float uK,uT;void main(){float u=max(vP.x-.03,0.),w=14.+120.*u,y=vP.y*w,h=length(vec2((vP.x-.03)*150.,y*.55));float ion=exp(-pow(y/(1.6+9.*u),2.))*exp(-u*2.2)*(.6+.6*vn(vec3(y*.35,u*14.-uT*.7,1.))),x=y-34.*u*u-6.*u,du=exp(-pow(x/(4.+42.*u),2.))*exp(-u*3.4)*(.7+.4*vn(vec3(x*.12,u*5.,2.)));vec3 c=vec3(.35,.62,1.4)*ion*.7+vec3(1.2,.95,.62)*du*.55+vec3(1.3,1.5,1.7)*exp(-h*h*.05)*2.2+vec3(.5,1.,.8)*exp(-h*.16)*.5;gl_FragColor=vec4(c*uK*smoothstep(1.,.8,abs(vP.y))*smoothstep(1.,.7,vP.x),1.);}' })), -8.5) }));
  const ms = !swim && !hold && air > .3 && { t: 9, T: 1, next: 5, a: V(), b: V(), u: { uA: { value: V(0, 1, 0) }, uB: { value: V(0, 1, .1) }, uK: { value: 0 }, uP: { value: 0 } } }; if (ms) ms.m = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 2, 16, 1).translate(.5, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: ms.u,
    vertexShader: 'varying vec2 vP;uniform vec3 uA,uB;void main(){vP=position.xy;vec3 d=normalize(mix(uA,uB,position.x)),s=normalize(cross(uB-uA,d));vec4 v=vec4(mat3(viewMatrix)*(d*800.+s*position.y*3.2),1.);' + FAR + '}', fragmentShader: 'varying vec2 vP;uniform float uK,uP;void main(){float x=(uP*1.35-vP.x)/.34,k=x<0.?exp(-x*x*900.):exp(-x*3.2)*step(x,1.)*(1.-x);gl_FragColor=vec4(mix(vec3(.6,1.2,1.),vec3(1.7,1.5,1.2),exp(-abs(x)*8.))*k*exp(-vP.y*vP.y*(3.+16.*max(x,0.)))*uK*2.4,1.);}' })), -6);

  H.out = { discs, pits, tails };
  // --- 시계 ---
  const flow = dt => {
    H.hush = lead?.full && !off ? st(6 * DEG, 3.2 * DEG, lead.sep) * st(-.02, .04, sunD.y) : 0; const el0 = th;
    if (run) { run.t += dt; th = run.a + run.d * st(0, run.T, run.t); if (run.t >= run.T) run = null; } else if (thT !== null) th += (thT - th) * (1 - exp(-dt * 12)); else if (!H.held) th += dt * TAU / day * (1 - .93 * H.hush) * (1 + .3 * H.night);
    for (const m of discs) { if (m === H.held) { m.el += (m.to - m.el) * (1 - exp(-dt * 10)); continue; } m.el += (run ? (th - el0) / MONTH : dt * TAU / (day * MONTH) * (m.full ? lerp(.1, 1, st(.12 * DEG, .6 * DEG, m.sep)) : 1)) * m.w; }
  };
  // 밤으로, 또는 아침으로 시간을 훌쩍 보낸다
  H.skip = () => { const go = sunD.y > -.1, to = go ? at(-.4) : -at(.3); let d = (to - th) % TAU; if (d < .2) d += TAU; run = { a: th, d, t: 0, T: 2.4 + d * .8 }; thT = null; return go; };
  Object.defineProperty(H, 'th', { get: () => th }); H.at = (a, e) => { th = a ?? th; if (lead) lead.el = e ?? lead.el; };
  // 해와 달을 손으로 잡는다. 해는 하루의 길을, 달은 한 달의 길을 따라 움직인다
  const ray = (x, y, W, h, cam) => v1.set(x / W * 2 - 1, 1 - y / h * 2, .5).unproject(cam).sub(cam.position).normalize(), b1 = V(0, 1, 0).addScaledVector(pole, -pole.y).normalize(), b2 = V().crossVectors(pole, b1), turn = d => atan2(d.dot(b2), d.dot(b1)); let moved = 0;
  H.grab = (x, y, W, h, cam) => { if (H.hold || swim || run) return null; let best = null, bd = 1; for (const o of [S, ...discs]) { if (o.d.y < -.02 || o.planet || o.sun && off) continue; v1.copy(o.d).multiplyScalar(100).add(cam.position).project(cam); if (v1.z > 1) continue; const l = hypot((v1.x * .5 + .5) * W - x, (.5 - v1.y * .5) * h - y) / max(34, o.r / cam.fov / DEG * h * 1.5); if (l < bd) { bd = l; best = o; } } H.held = best; moved = 0; if (best && !best.sun) best.to = best.el; return best; };
  H.drag = (x, y, W, h, cam) => { const o = H.held; if (!o) return; const d = ray(x, y, W, h, cam); if (o.sun) { thT = th - clamp(wrap(turn(d) - turn(sunD)), -.5, .5); moved = 1; } else { d.applyMatrix4(m2.copy(R).transpose()); let e = atan2(d.dot(t0), d.dot(s0)); if (abs(e) < 1.5 * DEG || PI - abs(e) < 1.2 * DEG) e = abs(e) < 1 ? 0 : PI; o.to = o.el + clamp(wrap(e - o.el), -.6, .6); moved = 1; } };
  H.drop = () => { const o = H.held; H.held = null; thT = null; return o && !moved ? o : null; };
  // 땅에서 해를 건드리면 폭풍이 인다. 입자는 며칠 걸려 닿으므로 오로라는 다음 밤에 켜진다
  H.flare = () => { H.storm = 1; su.uFl.value = 1; tonight = 0; };

  // --- 한 순간의 하늘 ---
  H.update = (dt, L) => {
    if (!H.hold) flow(dt); if (!H.hold || !H.set) { frame(); if (info) sunD.copy(s0).applyMatrix4(R).normalize(); } const h = sunD.y;
    let q = 1, glow = 0, gm = null; for (const m of discs) {
      if (m.planet) m.i.copy(m.dir); else if (m.eq) m.i.copy(e1).multiplyScalar(cos(m.el)).addScaledVector(e2, sin(m.el)).addScaledVector(A, tan(m.inc ?? 0) * sin(m.el)).normalize(); else m.i.copy(s0).multiplyScalar(cos(m.el)).addScaledVector(t0, sin(m.el)).addScaledVector(v1.set(0, 1, 0), tan(m.inc ?? 0) * sin(m.el)).normalize(); m.d.copy(m.i).applyMatrix4(R); m.sep = acos(clamp(m.i.dot(s0), -1)); const f = cover(rs, m.r, m.sep); q *= 1 - f; m.f = f;
      const far = PI - m.sep, um = m.planet ? 1 : lerp(.05, 1, st(m.u.uUm.value * .8 - m.r * .4, m.u.uUm.value + m.r * .8, far)), ph = (1 - m.i.dot(s0)) / 2, k = ph * min(1.6, m.r / MOON_R) * um * st(-.03, .16, m.d.y); m.um = um; if (k > glow) { glow = k; gm = m; }
      const u = m.u; u.uM.value.copy(m.d); if (m.skin) { ey.copy(pole); u.uMap.value = m.skin.rt.texture; } else ey.set(0, 1, 0).applyMatrix4(R); ey.addScaledVector(m.d, -ey.dot(m.d)).normalize(); u.uY.value.copy(ey); u.uX.value.crossVectors(ey, v1.copy(m.d).negate()); m.ph = ph;
    }
    const low1 = st(0, .28, h), hi = st(.32, .8, h), up = st(-.02, .3, h), ni = off ? 1 : st(.03, -.27, h), D = off ? 0 : st(-.035, .17, h), day1 = off ? .02 : st(-.24, .26, h), tot = off ? 0 : st(.04, 0, q) * st(-.08, .02, h), dim = pow(q, .5);
    Object.assign(H, { night: ni, tot, q, day: D, moonlit: glow, gm, low: h > -.06 && h < .1 && !off && air > .3 && !swim });
    // 바탕빛: 한낮, 낮은 해, 노을, 밤
    const Z = K.zen, Ho = K.hor, sc = K.sun; if (air < .05) { Z.copy(Z0); Ho.copy(H0).multiplyScalar(max(.08, D)); } else if (swim) { const b = lerp(.26 + .16 * glow, 1, day1) * lerp(1, .12, tot) * flux; Z.copy(Z0).multiplyScalar(b); Ho.copy(H0).multiplyScalar(b); Z.b *= 1 + .35 * (1 - b); }
    else { Z.copy(duskZ).lerp(Z0, up).lerp(noonZ, hi).multiplyScalar(lerp(1, flux, .6)).lerp(nightZ, ni); Ho.copy(duskH).lerp(H0, up).lerp(noonH, hi).multiplyScalar(lerp(1, flux, .6)).lerp(nightH, ni); if (q < 1) { Z.multiplyScalar(dim).lerp(c1.setRGB(.004, .008, .03), tot); Ho.multiplyScalar(dim).lerp(c1.copy(dusk).multiplyScalar(.055).add(nightH), tot); } if (glow && ni) { Z.r += .003 * glow * ni; Z.g += .006 * glow * ni; Z.b += .017 * glow * ni; Ho.r += .007 * glow * ni; Ho.g += .011 * glow * ni; Ho.b += .022 * glow * ni; } }
    sc.copy(dusk).lerp(S0, air < .05 ? 1 : env.dusk ? .25 + .75 * low1 : low1).lerp(c1.copy(S0).lerp(WHITE, lerp(.2, .6, blue)), hi); const pw = flux * pow(q, .6);
    U.uS.value.copy(sc).multiplyScalar(swim ? day1 * pw * (1 - tot) + .06 * glow * ni : off ? 0 : st(-.14, .1, h) * lerp(1, .82, hi) * flux * pow(q, .8) * (1 - .97 * tot) * (air < .05 && !H.hold ? .16 : 1)); U.uGo.value = tot; U.uGl.value.copy(dusk).multiplyScalar(off || air < .05 ? 0 : lerp(st(-.34, -.03, h) * (1 - st(.05, .3, h)) * .95 * air * flux, .62 * air, tot));
    // 해와 달
    su.uSd.value.copy(sc).multiplyScalar(off ? 0 : lerp(.55, 1, st(-.01, .2, h)) * min(1.5, max(.5, flux))); su.uSq.value = .26 * st(.07, -.01, h) * air; su.uTot.value = tot; su.uBd.value = lead?.full && h > -.02 && !off ? st(.03, .008, q) * st(0, .0012, q) : 0; if (lead) su.uMo.value.copy(lead.d); su.uFl.value *= exp(-dt * .5);
    const nk = max(ni, .5 * tot); for (const m of discs) { m.u.uMk.value = m.planet ? lerp(.75, .95, nk) : lerp(.42, 1.12, nk) * (off ? .02 : 1); m.u.uEs.value = off ? 0 : (m.planet ? .004 : .05 * m.i.dot(s0) * (m.i.dot(s0) > 0 ? 1 : 0)) * ni; } for (const p of pits) { if (p.core) p.d.copy(sunD); else p.d.copy(p.dir).applyMatrix4(R); p.m.material.uniforms.uM.value.copy(p.d); }
    vis.value = max(clamp(ni * 1.15 - .1) * (1 - .3 * glow), .34 * tot, env.stars === 1 ? .8 : (env.stars ?? 0) * .5); bu.uNi.value = veil ? 0 : max(ni * ni * (1 - .55 * glow), env.stars === 1 ? .8 : 0) * 1.3; bu.uRd.value = off ? .1 : 1; if (env.twin) { if (!H.tw) H.tw = sunD.clone().applyAxisAngle(V(0, 1, 0), -.34).add(V(0, .1, 0)).normalize().applyMatrix4(m2.copy(R).transpose()); bu.uD2.value.copy(H.tw).applyMatrix4(R); }
    // 오로라는 밤마다 세기가 다르다. 폭풍이 있었던 날 밤이 가장 거세다
    if (h > .05) tonight = 0; else if (!tonight && h < -.02) { tonight = max(H.storm, .3 + .4 * random()); H.storm *= .5; } H.au += ((au ? tonight * st(-.1, -.3, h) : 0) - H.au) * (1 - exp(-dt * .9)); if (au) { au.uAu.value = H.au; H.sheen.copy(au.uA0.value).multiplyScalar(.16 * H.au); }
    for (const t of tails) { const u = t.m.material.uniforms; u.uA.value.copy(t.a).applyMatrix4(R); u.uB.value.copy(t.b).applyMatrix4(R); u.uK.value = t.k * max(nk, .05) * st(-.1, .1, u.uA.value.y); }
    if (ms) { ms.t += dt; if (ms.t > ms.T) { ms.u.uK.value = 0; if ((ms.next -= dt * (info.shower ? 7 : 1)) < 0 && ni > .6 && L?.cam) { ms.next = 4 + random() * 9; ms.t = 0; ms.T = .5 + random() * .5; L.cam.getWorldDirection(v1); const a = atan2(v1.z, v1.x) + (random() - .5) * .8, y = .18 + random() * .5, b = a + (random() - .5) * .9; ms.u.uA.value.set(cos(a), y + .16, sin(a)).normalize(); ms.u.uB.value.set(cos(b), y - .1 - random() * .12, sin(b)).normalize(); H.seen.add('meteor'); } } else { ms.u.uP.value = ms.t / ms.T; ms.u.uK.value = min(1, (ms.T - ms.t) * 6) * min(1, ms.t * 14) * (.5 + .6 * random()); } }
    if (cl) { cl.uCl.value = env.clouds * (1 - .55 * ni) * (1 - .3 * tot); cl.uMl.value.setRGB(.05, .075, .135).multiplyScalar(glow * ni); if (gm) cl.uMd.value.copy(gm.d); }
    // 달과 해가 바다를 당긴 높이
    H.tide = 0; if (!H.hold) for (const m of discs) if (!m.planet) H.tide += (1.5 * m.d.y ** 2 - .5) * min(2, (m.r / MOON_R) ** 3); if (!off && !H.hold) H.tide += .46 * (1.5 * h * h - .5);
    H.dusky = h < -.1; H.set = 1; if (L) light(L, { h, D, ni, day1, tot, pw, glow, gm, sc });
  };
  // 땅에 닿는 빛. 해가 지면 달이, 달도 없으면 지평선의 거인이 비춘다
  const night = C('#3f5fb4'), pale = C('#a9c2ff'), lv0 = C('#000');
  function light(L, { h, D, ni, day1, tot, pw, glow, gm, sc }) {
    const { sunL, amb, back, b0 } = L, sunk = D * pw < .012 && gm, d = sunk ? gm.d : sunD, m = 1.15 * glow * ni; K.lightD.copy(d).setY(max(d.y, .045)).normalize(); if (sunk) sunL.color.copy(pale); else sunL.color.copy(sc); sunL.intensity = (sunk ? m : b0.sun * D * pw * (1 - .985 * tot)); K.lightC.copy(sunL.color).multiplyScalar(sunk ? .5 * m : swim ? 1 : clamp(D * pw * (1 - tot), 0, 1.4));
    const a = lerp(swim ? .46 : .28 + .1 * glow, 1, day1) * lerp(1, .13, tot) * lerp(1, flux, .7) * lerp(1, pow(max(H.q, 0), .5), .8); amb.intensity = b0.amb * a; amb.color.copy(b0.sky).lerp(night, ni * .85); amb.groundColor.copy(b0.gnd).multiplyScalar(lerp(.35, 1, day1)); if (H.au > .02) { amb.color.g += .5 * H.au * ni; amb.intensity += .16 * H.au * ni; }
    K.lev.copy(lv0.copy(night).lerp(WHITE, .25).multiplyScalar(.4 + .22 * glow)).lerp(WHITE, day1).multiplyScalar(lerp(1, .16, tot) * lerp(1, flux, .7)); const w = max(ni, tot); back.intensity = lerp(b0.back, 1.5, w) * (swim ? lerp(1, .5, w) : 1); if (L.gd) back.position.copy(b0.bp).lerp(v2.copy(L.gd).setY(.45), w);
    K.fog.copy(K.hor).multiplyScalar(swim ? 1 : .72);
  }
  return H;
}
