// 작은 천체들: 소행성대, 라그랑주 점의 무리, 부서진 행성의 파편, 혜성. 모두 행성과 같은 중력을 느낀다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';
import { SUN } from './gfx/planet.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = 6.283185, rnd = Math.random;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const ICE = { ko: '혜성', kind: 8, r: .17, mass: .001, small: 1, comet: 1, spin: 1.1, relief: .22, c: ['#15181c', '#3a444c', '#93a6ae'], atm: '#9fd8ff', trail: '#5b86c4', moons: 0, eco: { heat: .2, water: .5, air: 0, cloud: 0 } };

export function makeSmall({ W, scene, fx, on, acc, addBody, removeBody }, low) {
  // --- 바위 떼 ---
  const N = low ? 640 : 1100, TR = low ? 96 : 160, X = low ? 150 : 260, M = N + TR + X, pos = new Float32Array(M * 3), vx = new Float32Array(M), vz = new Float32Array(M), info = new Float32Array(M * 4); // 크기, 씨앗, 빛깔, 기울기
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), I = new THREE.BufferAttribute(info, 4); P.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('info', I);
  const u = { uPx: fx.px, uK: { value: 0 }, uTime: { value: 0 }, uSunCol: { value: SUN.col }, uFront: SUN.front };
  // 가까이서는 울퉁불퉁한 바위로, 멀리서는 넓이만큼 옅어진 점으로 보인다
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 info;varying vec4 vI;varying vec3 vL;uniform float uPx,uK,uFront;void main(){vec3 p=position;p.y+=info.w*sin(atan(p.z,p.x)+info.y*6.283);vec4 w=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;
 float s=info.x*2.1*uPx/max(-w.z,.05),q=clamp(s,1.6,uPx*.2);gl_PointSize=info.x>0.?q*1.35:0.;if(info.x<=0.||uK<.01)gl_Position=vec4(9.,9.,9.,1.);vI=vec4(min(1.,s*s/(q*q)*4.5)*uK,info.y,info.z,q);vL=normalize((viewMatrix*vec4(-p,0.)).xyz)*smoothstep(uFront-1.2,uFront+1.2,length(p));}`,
    fragmentShader: NOISE + `varying vec4 vI;varying vec3 vL;uniform vec3 uSunCol;uniform float uTime;void main(){vec2 p=(gl_PointCoord-.5)*2.7;p.y=-p.y;float a=vI.y*40.+uTime*(vI.y-.5)*1.6,c=cos(a),s=sin(a);vec2 q=mat2(c,s,-s,c)*p;
 float l=length(q),n=vn(vec3(q*1.5,vI.y*90.)),m=vn(vec3(q*4.4,vI.y*50.)),r=.66+.5*n;float al=smoothstep(r,r-.09-2.4/vI.w,l);if(al<=0.)discard;
 vec3 N=normalize(vec3(p+(vec2(n,m)-.5)*.9,sqrt(max(r*r-l*l,.02))));float far=smoothstep(9.,3.,vI.w),d=mix(max(dot(N,vL),0.),.85*length(vL),far);vec3 k=mix(vec3(.27,.22,.18),vec3(.5,.4,.3),vI.z)*mix(.55+.7*m,1.25,far);gl_FragColor=vec4(k*(d*uSunCol*1.25+.02),al*vI.x);}` }));
  pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts);
  const S = { zone: null, mesh: pts }; let head = 0, src = [];
  const put = (i, x, z, a, b, size, inc) => { pos[i * 3] = x; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = z; vx[i] = a; vz[i] = b; info[i * 4] = size; info[i * 4 + 1] = rnd(); info[i * 4 + 2] = rnd(); info[i * 4 + 3] = inc; }, size = () => .035 + .15 * Math.pow(rnd(), 5), kill = i => { info[i * 4] = 0; I.needsUpdate = true; };
  // 행성 사이가 가장 넓게 빈 곳에 띠를 두고, 가장 무거운 행성의 앞뒤 60도에 무리를 둔다
  S.fill = () => {
    const D = [...W.uni.planets].sort((a, b) => a.R - b.R), h = Math.max(0, D.findIndex(d => d.home)); let best = -1, k = h; for (let i = h; i < D.length - 1; i++) { const q = (D[i + 1].R - D[i + 1].r * 1.6 - D[i].R - D[i].r) / Math.pow(D[i].R, .7); if (q > best) { best = q; k = i; } }
    const a = D[k], b = D[k + 1] ?? { R: a.R * 1.5, r: 1 }, lo = a.R + a.r + (b.R - a.R) * .17, hi = b.R - b.r - (b.R - a.R) * .2, mid = (lo + hi) / 2, gaps = [[5, 4], [4, 3], [3, 2], [7, 5]].map(([p, q]) => b.R * Math.pow(q / p, 2 / 3)), dir = W.uni.planets.filter(d => d.retro).length > W.uni.planets.length / 2 ? -1 : 1; S.zone = [lo, hi];
    S.seat = i => { let R; do R = mid + (hi - lo) * .5 * (rnd() + rnd() + rnd() - 1.5) / 1.25; while (gaps.some(x => Math.abs(x - R) < .11)); const t = rnd() * TAU, v = Math.sqrt(W.gm / R) * dir * (1 + (rnd() - .5) * .02), w = (rnd() - .5) * .05; put(i, Math.cos(t) * R, Math.sin(t) * R, -Math.sin(t) * v + Math.cos(t) * w, Math.cos(t) * v + Math.sin(t) * w, size(), (rnd() - .5) * 1.7); }; for (let i = 0; i < N; i++) S.seat(i);
    const J = W.bodies.filter(x => !x.d.small).sort((x, y) => y.mass - x.mass)[0]; S.boss = J;
    for (let i = N; i < N + TR; i++) { if (!J || J.mass < .15) { info[i * 4] = 0; continue; } const f = (i & 1 ? 1 : -1) * (Math.PI / 3 + (rnd() + rnd() + rnd() - 1.5) * .22), c = Math.cos(f), s = Math.sin(f), q = 1 + (rnd() - .5) * .022, w = 1 / Math.sqrt(q); put(i, (J.pos.x * c - J.pos.z * s) * q, (J.pos.x * s + J.pos.z * c) * q, (J.vel.x * c - J.vel.z * s) * w, (J.vel.x * s + J.vel.z * c) * w, size() * .9, (rnd() - .5) * 2.2); }
    for (let i = N + TR; i < M; i++) info[i * 4] = 0; I.needsUpdate = P.needsUpdate = true; S.lost = 0;
  };
  // 부서진 행성의 조각 일부는 다시 뭉치지 못하고 궤도에 남아 새 소행성 떼가 된다
  S.scatter = b => { const n = Math.min(X, Math.round((low ? 34 : 60) * Math.sqrt(b.r))); for (let i = 0; i < n; i++) { const k = N + TR + head; head = (head + 1) % X; const a = rnd() * TAU, s = (1 + 2.6 * rnd()) * Math.sqrt(b.r); put(k, b.pos.x + Math.cos(a) * b.r, b.pos.z + Math.sin(a) * b.r, b.vel.x + Math.cos(a) * s, b.vel.z + Math.sin(a) * s, size() * 1.2, (rnd() - .5) * 2.4); } I.needsUpdate = true;
    for (let i = 0; i < M; i++) { const x = pos[i * 3] - b.pos.x, z = pos[i * 3 + 2] - b.pos.z, d = Math.hypot(x, z), R = b.r * 7; if (d < R && d > b.r) { const f = (1 - d / R) * 3.4 / d; vx[i] += x * f; vz[i] += z * f; } } };
  let mend = 0;
  function flock(dt) {
    // 행성에 부딪혀 사라진 바위는 태양계가 고요할 때 하나씩 다시 채워진다
    if ((mend -= dt) < 0) { mend = 1.2; if (W.star.on && !W.crunch && !W.holes.length && W.bodies.every(b => !b.loose)) { const o = rnd() * N | 0; for (let k = 0; k < N; k++) { const i = (o + k) % N; if (!info[i * 4]) { S.seat(i); I.needsUpdate = true; break; } } } }
    // 제 궤도에 있는 행성은 소행성을 거의 흔들지 않고, 떠밀려 온 행성은 세게 휘젓는다
    src.length = 0; for (const h of W.holes) if (h.gm) src.push(h.pos.x, h.pos.z, h.gm * Math.min(1, h.rs / h.R), .4, h.white ? 3.6 * h.rs : 0); for (const b of W.bodies) { if (b.d.small) continue; const s = W.stray(b), k = b.mass * (s > .05 ? .14 + 2.6 * s : b.mass > .1 ? .14 : 0); if (k) src.push(b.pos.x, b.pos.z, k, b.r * b.r * .5, 0); }
    const n = clamp(Math.ceil(dt / .02), 1, 4), h = dt / n, gm = W.gm, L = src.length, sr = W.sunR * W.sunR, big = W.bodies.filter(b => !b.d.small && !b.dying);
    for (let i = 0; i < M; i++) {
      if (!info[i * 4]) continue; let x = pos[i * 3], z = pos[i * 3 + 2], a = vx[i], b = vz[i];
      for (let s = 0; s < n; s++) { let r2 = x * x + z * z + .2, k = -gm / (r2 * Math.sqrt(r2)), ax = x * k, az = z * k; for (let j = 0; j < L; j += 5) { const dx = src[j] - x, dz = src[j + 1] - z, q2 = dx * dx + dz * dz + src[j + 3], q = Math.sqrt(q2); let f = src[j + 2] / (q2 * q); if (src[j + 4]) f *= Math.max(1 - Math.pow(src[j + 4] / q, 4), -5); ax += dx * f; az += dz * f; } a += ax * h; b += az * h; x += a * h; z += b * h; }
      pos[i * 3] = x; pos[i * 3 + 2] = z; vx[i] = a; vz[i] = b; const r2 = x * x + z * z; if (r2 < sr || r2 > 32400) { kill(i); continue; }
      for (const c of big) { const dx = x - c.pos.x, dz = z - c.pos.z; if (dx * dx + dz * dz < c.scale * c.scale) { kill(i); S.lost++; c.shock = Math.min(1, c.shock + .003 / c.r); fx.burst(v1.set(x, 0, z), { n: 5, speed: 2, life: .8, size: .07, col: [1.4, .7, .3], base: c.vel }); break; } }
      for (const o of W.holes) { if (o.white) continue; const dx = x - o.pos.x, dz = z - o.pos.z; if (dx * dx + dz * dz < o.rs * o.rs * 1.7) { kill(i); o.fed = Math.min(1, (o.fed ?? 0) + .03); break; } }
    }
  }
  const shrink = (dt, k) => { const e = Math.exp(-dt * (.25 + 4.2 * k)); for (let i = 0; i < M; i++) { const x = pos[i * 3], z = pos[i * 3 + 2], R = Math.hypot(x, z), w = dt * (1.2 + 16 * k / (1 + R * .12)), c = Math.cos(w) * e, s = Math.sin(w) * e; pos[i * 3] = x * c - z * s; pos[i * 3 + 2] = x * s + z * c; } };

  // --- 혜성 ---
  // 꼬리 둘. 푸른 이온 꼬리는 태양의 바로 뒤로 곧게, 누런 먼지 꼬리는 지나온 쪽으로 휘어 넓게 퍼진다
  const T = low ? 460 : 820, tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T * 3).map(rnd), 3)); tg.setAttribute('k', new THREE.BufferAttribute(new Float32Array(T).map((_, i) => i ? i / T : -1), 1));
  const tail = () => { const U = { uP: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3() }, uA: { value: 0 }, uTime: u.uTime, uPx: fx.px }, m = new THREE.Points(tg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float k;uniform vec3 uP,uV;uniform float uA,uTime,uPx;varying vec3 vC;void main(){vec3 r=position,o=normalize(uP+1e-4),s=normalize(cross(o,vec3(0.,1.,.001))),p=uP;float z=1.;
 if(k<0.){vC=vec3(.42,1.15,.95)*min(uA*1.5,1.)*.85;z=.5+1.1*uA;}
 else{float ion=step(k,.4),t=fract(r.x+uTime*mix(.14,.42,ion)*(.7+.6*r.y)),be=.3+.7*r.y,L=mix(13.,27.,ion)*uA,a=r.z*6.283,q=sqrt(uA);
 p+=o*(t*L*mix(be,1.,ion)-.1)-uV*t*t*uA*mix(1.5*(1.25-be),.12,ion)+(s*cos(a)+vec3(0.,.55,0.)*sin(a))*mix(.12+t*2.3*be,.07+t*.5,ion)*q*(.3+.7*fract(r.z*7.));p+=s*sin(t*15.-uTime*4.5)*.07*t*L*.3*ion;
 vC=mix(vec3(1.1,.85,.58)*.27,vec3(.24,.62,1.7)*.42,ion)*pow(1.-t,1.4)*smoothstep(0.,.03,t)*min(uA*2.,1.);z=mix(.6+2.*t,.3+.8*t,ion)*(.4+.6*q);}
 vec4 w=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;gl_PointSize=clamp(z*uPx/-w.z,1.5,uPx*.16);}`,
    fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*(exp(-r*r*4.5)+exp(-r*r*40.)*.8)*smoothstep(1.,.8,r),1.);}' })); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; scene.add(m); return m; };
  const pool = [tail(), tail(), tail(), tail()]; let no = 0, wait = 16;
  W.comets = () => W.bodies.filter(b => b.d.comet);
  W.comet = (p, v) => { const old = W.comets(); if (old.length >= pool.length) removeBody(old[0]); return addBody({ ...ICE, id: 'comet' + no++ }, p, v); };
  // 멀리서 길쭉한 타원을 그리며 찾아온다
  const visit = graze => { const a = rnd() * TAU, q = graze ? W.sunR * .7 : W.sunR + 3 + 8 * rnd(), Q = 70 + 34 * rnd(), R = 64, s = rnd() < .72 ? 1 : -1, vt = Math.sqrt(W.gm * 2 * q * Q / (q + Q)) / R, vr = -Math.sqrt(Math.max(W.gm * (2 / R - 2 / (q + Q)) - vt * vt, 0)), c = Math.cos(a), n = Math.sin(a); return W.comet(new THREE.Vector3(c * R, 0, n * R), new THREE.Vector3(c * vr - n * vt * s, 0, n * vr + c * vt * s)); };
  W.visit = visit;
  // 놓은 자리를 가장 먼 점으로 삼아 별을 스치는 타원에 올린다
  W.coast = b => { const R = Math.max(b.pos.length(), 1), q = Math.min(W.sunR + 3.4, R * .9), v = Math.sqrt(W.gm * (2 / R - 2 / (R + q))); b.vel.set(-b.pos.z / R * v, 0, b.pos.x / R * v); };
  // 고른 행성으로 혜성을 보낸다. 부딪힐 때의 자리를 먼저 구하고, 거기서 시간을 거꾸로 되짚어 떠날 자리를 찾는다
  W.summon = c => {
    const h = .02, p = c.pos.clone(), v = c.vel.clone(), T = 4.6; for (let t = 0; t < T; t += h) { acc(p, v1, c); v.addScaledVector(v1, h); p.addScaledVector(v, h); } let out = null, far = 0;
    for (let k = 0; k < 9; k++) { const q = p.clone(), R = q.length(), a = Math.atan2(q.z, q.x) + Math.PI + (rnd() - .5) * 2.1, s = 1.25 * Math.sqrt(W.gm / Math.max(R, 4)) + 2.2, w = new THREE.Vector3(Math.cos(a) * s, 0, Math.sin(a) * s); let near = 99; for (let t = 0; t < T; t += h) { acc(q, v1, c); w.addScaledVector(v1, -h); q.addScaledVector(w, -h); near = Math.min(near, q.length()); } const d = q.length(); if (near > W.sunR + 2 && d < 95 && d > far) { far = d; out = [q, w]; } }
    if (!out) { v1.copy(p).normalize(); out = [p.clone().addScaledVector(v1, 26), v1.multiplyScalar(-5.4).clone()]; } const b = W.comet(...out); b.to = c; return b;
  };
  // 혜성이 행성에 떨어진다. 얼음은 바다와 구름이 되고, 빠른 만큼 뜨거워진다
  S.splash = (b, c) => { const rel = v3.copy(b.vel).sub(c.vel).length(), gas = c.d.gas, p = v4.copy(b.pos).sub(c.pos).setLength(c.scale).add(c.pos).clone(), s = Math.sqrt(c.r); fx.wave(p, 2.4 + c.r * 3.4, [.8, .95, 1.3], 1.5); fx.burst(p, { n: 520, speed: 5.5 * s, life: 2.2, size: .1 * s, col: [1.5, .8, .35], mix: [.6, .95, 1.5], base: c.vel, r: .1 }); c.shock = Math.min(1, c.shock + (gas ? .1 : clamp(.07 + rel * .013, .08, .24))); if (!gas) { c.mod.water = Math.min(1.2, c.mod.water + .15); c.mod.air = Math.min(1.2, c.mod.air + .06); c.mod.cloud = Math.min(1.2, c.mod.cloud + .12); } removeBody(b); on('comet', b, c); };
  function comets(dt) {
    let i = 0; for (const b of W.comets()) {
      const R = Math.max(b.pos.length(), .1), A = clamp(1.3 * Math.pow(20 / R, 1.5) - .24, 0, 1.35) * clamp(W.star.L * 2) * clamp(W.sunPow * 2) * W.vis * clamp(b.r / .12), m = pool[i++]; if (m) { const U = m.material.uniforms; U.uP.value.copy(b.pos); U.uV.value.copy(b.vel).clampLength(0, 9); U.uA.value += (A - U.uA.value) * (1 - Math.exp(-dt * 3)); m.visible = U.uA.value > .01; } b.active = A;
      if (b.held) continue; b.r -= dt * .0032 * A; if (b.r < .06) { fx.burst(b.pos, { n: 90, speed: 1.4, life: 2, size: .12, col: [.5, .9, 1.2], base: b.vel }); removeBody(b); continue; }
      const c = b.to; if (c) { if (!c.alive || c.dying) b.to = null; else { v1.copy(c.pos).sub(b.pos); v2.copy(c.vel).sub(b.vel); const t = clamp(v1.length() / Math.max(v2.length(), 1), .05, 9); if (t < 2.4) b.vel.addScaledVector(v1.addScaledVector(v2, t), (1 - Math.exp(-dt * 2.6)) / t); } }
    }
    for (; i < pool.length; i++) { pool[i].visible = false; pool[i].material.uniforms.uA.value = 0; }
    // 어린 태양계에는 혜성이 쏟아졌다
    if (W.vis >= 1 && W.gm > 1 && !W.star.dead && !W.era?.core && W.idx < W.uni.eras.length - 2 && (wait -= dt) < 0) { const young = W.uni.solar && W.y < -38 && W.y > -45.5; wait = young ? 5 + 5 * rnd() : 48 + 45 * rnd(); if (W.comets().filter(b => b.pos.length() < 90).length < (young ? 4 : 2)) { const e = W.bodies.find(b => b.d.home); if (young && e && rnd() < .5) W.summon(e); else visit(); } }
  }
  S.update = (dt, sdt, t) => { u.uTime.value = t; u.uK.value = W.vis * clamp(.25 + W.p * 1.4) * Math.min(1, .25 + W.glow); if (W.crunch) shrink(dt, W.crunch); else flock(sdt); P.needsUpdate = true; comets(sdt); };
  S.calm = () => { wait = 22 + 20 * rnd(); };
  return S;
}
