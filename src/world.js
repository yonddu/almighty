// 태양계의 상태와 물리. 평면 위 뉴턴 중력을 leapfrog 로 적분한다.
import * as THREE from 'three';
import { SOLAR } from './universe.js';
import { MOONS } from './data.js';
import { makePlanet, makeRing, SUN } from './gfx/planet.js';
import { bakeMoon, moonMaterial, BALL } from './gfx/moon.js';
import { bakePlanet, cubeTarget } from './gfx/bake.js';
import { makeHole } from './gfx/hole.js';
import { GROUP } from './species.js';
import { makeSmall } from './small.js';
import { makePair } from './pair.js';
import { makeStar } from './star.js';
import { makeKeep } from './keep.js';
import { makeMoons } from './moons.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = x => x * x * (3 - 2 * x);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();
const TN = 150, CALM = .05, STEAM = new THREE.Color('#ffcf87');
// 온도 눈금(0~1)과 섭씨의 짝. 바다와 공기가 있는 고향 행성과 그 밖의 행성이 다르다
const HOME = [[0, -273], [.1, -50], [.34, -14], [.36, 4], [.42, 10], [.5, 15], [.58, 22], [.62, 27], [.72, 50], [.76, 95], [.8, 130], [.88, 320], [.95, 850], [1, 1500]], BARE = [[0, -273], [.08, -214], [.1, -195], [.17, -178], [.22, -140], [.24, -63], [.34, -12], [.42, 4], [.5, 15], [.58, 24], [.72, 60], [.8, 167], [.9, 464], [1, 1300]];
const along = (T, x, a, b) => { let i = 1; while (i < T.length - 1 && x > T[i][a]) i++; const p = T[i - 1], q = T[i]; return p[b] + (q[b] - p[b]) * Math.min(1, Math.max(0, (x - p[a]) / (q[a] - p[a]))); };
// 화면의 거리와 실제 거리(천문단위)의 짝. 우리 태양계는 먼 행성을 당겨 놓았다
const FAR = [[.1, .001], [3.4, .1], [8, .387], [11, .723], [15, 1], [19, 1.524], [27, 5.203], [36, 9.54], [44, 19.19], [51, 30.07], [85, 110], [180, 700]].map(p => p.map(Math.log));

export function makeWorld({ renderer, scene, fx, sun, sky, low = 160, hi = 640, steps = 56, on }) {
  const W = { uni: SOLAR, gm: SOLAR.gm, crunch: 0, vis: 1, glow: 1, flare: 0, clouds: [], bodies: [], holes: [], p: 0, era: SOLAR.eras[0], y: SOLAR.eras[0].y, sunR: 3.4, time: 0, slow: 1 };
  const hiRT = cubeTarget(hi); let hiBody = null, hiKey = '';
  const paint = (rt, b, modern) => b.d.face ? bakeMoon(renderer, rt, b.d.face, b.d.fs) : bakePlanet(renderer, rt, { kind: b.d.kind, seed: b.seed, modern });
  let seed = 1;

  function trail(color) {
    const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(TN * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', a);
    g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(TN).map((_, i) => i / (TN - 1)), 1));
    const l = new THREE.Line(g, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: .5 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float k;varying float vK;void main(){vK=k;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vK;uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*vK*vK*uA,1.);}' }));
    l.frustumCulled = false; l.renderOrder = 1; scene.add(l); return l;
  }
  function addBody(d, pos, vel, extra = {}) {
    const rt = d.face ? moons.skin(d.face, d.fs) : cubeTarget(d.small ? 64 : low), sd = d.seed ?? seed++; if (!d.face) bakePlanet(renderer, rt, { kind: d.kind, seed: sd, modern: 0 });
    const g = makePlanet({ mat: d.face && moonMaterial({ map: rt.texture, face: d.face, relief: MOONS[d.moon]?.relief ?? .2, haze: d.face === 'titan' ? .97 : 0, atm: d.atm }), geo: d.face && (d.face === 'rubble' ? moons.rough(d) : BALL[1]), c: d.c, sea: d.sea, veg: d.veg, atm: d.atm, uGas: d.gas ?? 0, uRelief: d.relief ?? .12, uCloudTint: d.tint ?? 0, map: rt.texture }); scene.add(g);
    const tilt = d.tilt ?? .2 + Math.random() * .2; g.rotation.z = tilt;
    const b = { d, id: d.id, ko: d.ko, r: d.r, R0: d.R ?? Math.max(4, Math.hypot(pos.x, pos.z)), mass: d.mass, pos: pos.clone(), vel: vel.clone(), g, u: g.userData.u, ball: g.userData.ball, rt, seed: sd, moons: [], spin: Math.random() * 6, mod: { heat: 0, water: 0, air: 0, cloud: 0 }, life: 0, seeded: false, shock: 0, crack: 0, stretch: 0, alive: true, scale: 1, sm: null, modern: 0, tr: trail(d.trail ?? d.c[1]), ti: 0, ...extra };
    if (d.ring) { b.ring = makeRing(b.u, d.ring); g.add(b.ring); if (!d.ring.dense) b.u.uRing.value = 1; }
    if (d.small) fillFlat(b); else fillTrail(b); W.bodies.push(b); if (Array.isArray(d.moons)) { for (const id of d.moons) if (id !== 'luna' && !moons.gone.has(id)) moons.add(b, { id }); } else for (let i = 0; i < (d.moons ?? 0); i++) moons.add(b); return b;
  }
  function fillTrail(b) { // 처음에는 지나온 궤도를 거꾸로 채운다
    const a = b.tr.geometry.attributes.position, R = Math.hypot(b.pos.x, b.pos.z) || 1, w = Math.sqrt(W.gm / R ** 3) * (b.d.retro ? -1 : 1), th = Math.atan2(b.pos.z, b.pos.x);
    for (let i = 0; i < TN; i++) { const q = th - w * (TN - 1 - i) * b_dt(b); a.setXYZ(i, Math.cos(q) * R, 0, Math.sin(q) * R); } a.needsUpdate = true;
  }
  const b_dt = b => Math.min(.35, .012 * Math.max(b.pos.length(), 6));
  function removeBody(b) {
    b.alive = false; scene.remove(b.g, b.tr); b.moons.splice(0).forEach(moons.drop); if (!b.d.face) b.rt.dispose(); b.tr.geometry.dispose();
    W.bodies = W.bodies.filter(x => x !== b); if (hiBody === b) hiBody = null; on('gone', b);
  }
  function spawn(d) { const a = d.a0 ?? Math.random() * 6.28, v = Math.sqrt(W.gm / d.R) * (d.retro ? -1 : 1); return addBody(d, new THREE.Vector3(Math.cos(a) * d.R, 0, Math.sin(a) * d.R), new THREE.Vector3(-Math.sin(a) * v, 0, Math.cos(a) * v)); }
  W.reset = () => { moons.gone.clear(); star.reset(); pair.reset(); if (W.era) W.setTime(W.p); W.clouds.splice(0).forEach(h => h.dead = true); W.strike && scene.remove(W.strike.g); W.strike = null; W.theia = false; [...W.bodies].forEach(removeBody); [...W.holes].forEach(h => dropHole(h)); W.uni.planets.forEach((d, i) => { if (W.uni.solar) d.seed = 1 + i; d.a0 = 1.1 + i * 2.33; spawn(d); }); syncMoon(true); moons.sync(true); small.fill(); small.calm(); };
  // 다른 우주로 갈아 끼운다
  W.load = u => { W.uni = u; W.gm = u.gm; W.lost.clear(); W.p = 0; W.era = null; W.reset(); W.setTime(0, true); on('uni', u); };
  W.byId = id => W.bodies.find(b => b.id === id);
  const mine = b => W.uni.planets.some(d => d.id === b.id);

  // --- 시간 ---
  W.setTime = (p, jump) => {
    const ERAS = W.uni.eras; p = clamp(p, 0, ERAS.length - 1); const old = W.p, i = Math.min(Math.floor(p), ERAS.length - 2), f = p - i, A = ERAS[i], B = ERAS[i + 1]; W.p = p;
    const fs = B.ev === 'supernova' ? clamp((f - .965) / .035) : B.ev === 'nebula' ? clamp((f - .8) / .2) : f; // 별의 마지막은 갑자기 온다
    const e = {}; for (const k of ['heat', 'water', 'air', 'cloud', 'veg', 'city', 'life', 'sr', 'sp']) { const s = k === 'city' ? clamp(f * 6 - 5) : k.startsWith('s') ? fs * fs * (3 - 2 * fs) : f; e[k] = lerp(A[k], B[k], s); }
    if (B.name === '적색거성') { const s = clamp((f - .55) / .45); e.sr = lerp(A.sr, B.sr, s * s); e.sp = lerp(A.sp, B.sp, s); }
    W.y = A.y > 0 && B.y > A.y * 100 ? A.y * Math.pow(B.y / A.y, f) : lerp(A.y, B.y, f); W.e = e; const idx = f > .999 ? i + 1 : i; W.idx = idx;
    const E = ERAS[idx]; c1.set(A.atm).lerp(c2.set(B.atm), f); W.atm = '#' + c1.getHexString();
    const su = sun.userData.u; su.uCol.value.set(A.sc).lerp(c2.set(B.sc), fs); su.uHot.value.set(A.sh).lerp(c2.set(B.sh), fs); star.tint(su); W.sunR = Math.max(e.sr * star.size(), .3); W.sunPow = e.sp * star.shine();
    if (W.era !== E || jump) { const prev = W.era; W.era = E; on('era', E, prev, jump); }
    if (jump && p < old) { for (const d of W.uni.planets) if (W.lost?.has(d.id) && !W.byId(d.id)) { W.lost.delete(d.id); if (Array.isArray(d.moons)) for (const id of d.moons) moons.gone.delete(id); spawn(d); } }
    if (W.unpacking) return; if (jump && p < old) moons.back(); if (jump) syncMoon(true); else if (idx > theia) syncMoon(false); moons.sync(jump);
  };
  W.lost = new Set();
  const theia = SOLAR.eras.findIndex(e => e.ev === 'theia');
  function syncMoon(force, now) { const b = W.uni.solar && W.byId('earth'); if (!b || b.bare) return; const has = b.moons.some(m => m.luna); if ((now || W.p >= theia + .35) && !has && (force || !W.theia)) moons.add(b, { id: 'luna' }); if (W.p < theia && has) b.moons = b.moons.filter(m => { if (m.luna) moons.drop(m); return !m.luna; }); }
  W.syncMoon = syncMoon;

  // --- 생태 ---
  // 받는 별빛은 거리의 제곱으로 옅어지고, 온도는 그 네제곱근을 따라간다. 태어난 자리에서는 배수가 1 이다
  W.au = R => W.uni.solar ? Math.exp(along(FAR, Math.log(Math.max(R, .2)), 0, 1)) : R / 15; const back = au => W.uni.solar ? Math.exp(along(FAR, Math.log(Math.max(au, .002)), 1, 0)) : au * 15;
  const scaleOf = b => b.d.home ? HOME : BARE, lit = b => { if (b.d.small) return 1; const R = Math.hypot(b.pos.x, b.pos.z), f = Math.sqrt(W.au(b.R0) / W.au(Math.max(R, 1.5))) * Math.pow(Math.max(star.lit(R), 1e-7), .25); return 1 + (f - 1) * smooth(clamp((Math.abs(f - 1) - .008) / .022)); };
  const inner = b => { const big = b.d.home ? 0 : clamp((W.e.sr - 4.2) / 9), cold = W.e.sp < .3 ? .5 : 0; return clamp((b.d.home ? W.e : b.d.eco).heat + b.mod.heat + (b.d.home ? 0 : big * clamp(1.4 - b.pos.length() / 55) - cold)); };
  // 공기를 더하면 온실 효과로 데워지고, 얼음에 덮이면 빛을 되비쳐 더 추워지고, 바다가 끓어 오른 수증기는 열을 가둔다
  const own = b => b.d.home ? W.e : b.d.eco, blanket = b => b.d.gas || b.d.small ? 0 : 36 * (clamp(own(b).air + b.mod.air, 0, 2.2) - own(b).air);
  const calm = b => (along(scaleOf(b), inner(b), 0, 1) + 273) * lit(b) - 273 + blanket(b), trap = b => 380 * (b.vap ?? 0) - 20 * (b.frost ?? 0);
  W.eco = b => {
    const base = own(b), f = lit(b), g = blanket(b) + trap(b), heat = clamp((Math.abs(f - 1) < .004 && Math.abs(g) < .3 ? inner(b) : along(scaleOf(b), calm(b) + trap(b), 1, 0)) + b.shock);
    const w0 = clamp(base.water + b.mod.water), water = w0 * clamp((.905 - heat) * 7.5), air = clamp(base.air + b.mod.air); // 끓은 바다는 구름이 된다
    return { heat, water, air, cloud: clamp(base.cloud + b.mod.cloud + (b.d.gas ? 0 : (w0 - water) * .5 * clamp((1.04 - heat) * 9)), 0, 1.2) * (air > .1 ? 1 : 0) };
  };
  // 태어난 자리(R0)에서 t0 도이던 맨몸이 지금 거리와 지금 별빛에서 갖는 온도(K). 태양은 적색거성의 끝에서 지금의 2천 7백 배쯤 밝다
  W.moonK = (t0, R0, R) => (t0 + 273) * Math.pow(2700, clamp((W.e.sr - 4.2) / 9) / 4) * (W.e.sp < .3 ? .35 : 1) * Math.sqrt(W.au(R0) / W.au(Math.max(R, 1.5))) * Math.pow(Math.max(star.lit(R), 1e-7), .25);
  // 자전의 빠르기. 지구는 달에 끌려 시대마다 느려진다
  W.whirl = b => { const h = moons.hours(b); return b.d.spin * (h ? 24 / h : 1); };
  W.temp = b => Math.round(b.d.face ? W.moonK(b.d.t0 ?? -120, b.R0, Math.hypot(b.pos.x, b.pos.z)) - 273 + 900 * b.shock : along(scaleOf(b), W.eco(b).heat, 0, 1));
  // 이 행성이 얼지도 끓지도 않는 거리
  W.zone = b => { const T = scaleOf(b), k = along(T, inner(b), 0, 1) + 273, g = blanket(b), at = h => back(W.au(b.R0) * Math.sqrt(Math.max(star.L, 1e-7)) * (k / Math.max(along(T, h, 0, 1) + 273 - g, 30)) ** 2); return [at(.72), at(.34)]; };
  // 지금 도는 길: 거리와 한 해의 길이(년). 붙잡혀 있지 않으면 year 가 0 이다
  W.orbit = b => { const near = x => Math.abs(x / b.R0 - 1) < .025 ? b.R0 : x, R = Math.hypot(b.pos.x, b.pos.z), E = b.vel.lengthSq() / 2 - W.gm / R, a = E < -1e-4 ? -W.gm / 2 / E : 0; return { au: W.au(near(R)), year: a ? yearOf(near(a)) : 0 }; };
  const yearOf = a => Math.pow(W.au(a), 1.5) / Math.sqrt(star.m || 1);
  // 지금 놓으면: 한 해의 길이, 별로 떨어지면 0, 붙잡히지 않으면 -1
  W.fate = (b, v) => { const R = Math.hypot(b.pos.x, b.pos.z), E = v.lengthSq() / 2 - W.gm / R, l = b.pos.x * v.z - b.pos.z * v.x, k = l * l / Math.max(W.gm, 1e-6), a = -W.gm / 2 / E, e = Math.sqrt(Math.max(0, 1 + 2 * E * k / Math.max(W.gm, 1e-6))), near = W.gm > 0 ? k / (1 + e) : Math.abs(l) / Math.max(v.length(), 1e-3); // 별에 가장 가까워지는 거리
    const free = E > -1e-4; return { year: near < W.sunR && (!free || b.pos.dot(v) < 0) ? 0 : free ? -1 : yearOf(a) }; };
  // 가장 넓게 빈 궤도를 골라 새 행성을 놓는다. 온도는 그 거리의 별빛이 정한다
  W.place = d => {
    const L = W.bodies.filter(b => !b.d.small).map(b => b.pos.length()), lo = W.sunR + 4; let R = 0, best = 1.5; for (let r = lo; r < 56; r += .5) { const q = Math.min(...L.map(x => Math.abs(x - r)), r - lo + 1.6) * (.75 + .5 * Math.random()) * (r > 11 && r < 42 ? 1 : .55); if (q > best) { best = q; R = r; } }
    if (!R) return null; d = { ...d, R, id: 'new' + seed, au: W.au(R), a0: undefined, retro: 0, eco: { ...d.eco, heat: clamp(along(BARE, 278 / Math.sqrt(W.au(R)) - 273 + (d.gas ? 0 : d.eco.air * 34), 1, 0)) } }; const b = spawn(d); b.scale = .04; b.shock = .9;
    fx.wave(b.pos, 5 + 3 * b.r, [1.2, .8, .4], 1.6); fx.burst(b.pos, { n: 900, speed: -3.4, life: 1.8, size: .16 * b.r, col: [1.4, .7, .3], mix: [.7, .8, 1.3], r: b.r * 5, flat: .85, base: b.vel }); return b;
  };
  // 태어난 궤도에서 얼마나 벗어났는지(0~1)
  W.stray = b => clamp((Math.abs(Math.hypot(b.pos.x, b.pos.z) - b.R0) / b.R0 - .09) * 4);
  W.viable = b => { const e = W.eco(b); return e.water < .28 ? '물이 부족합니다' : e.air < .3 ? '대기가 부족합니다' : e.heat < .34 ? '너무 춥습니다' : e.heat > .72 ? '너무 뜨겁습니다' : ''; };
  W.creature = b => b.d.home && !b.seeded ? (b.life > .1 ? W.era.creature : null) : b.life > .25 ? (b.d.home ? (W.era.creature ?? (W.uni.solar ? 'heir' : b.d.creature)) : b.d.creature) : null;
  W.species = b => { const c = W.creature(b); return c ? GROUP[c] ?? [c] : []; };

  // 기후의 되먹임. 한번 얼면 얼음이 빛을 되비쳐 좀처럼 녹지 않고, 한번 끓으면 수증기가 열을 가둬 남김없이 마른다
  function climate(b, e, dt) {
    if (b.d.gas || b.d.small) return; const m = b.mod, base = own(b), wild = Math.abs(lit(b) - 1) > .03 || m.heat || m.air || m.water, C = calm(b), born = along(scaleOf(b), clamp(base.heat), 0, 1), wet = clamp(base.water + m.water);
    if (!wild || wet < .2 || C > 8) b.ice = 0; else if (C < -4) b.ice = 1;
    if (!wild || wet < .1 || e.air < .1 || C < Math.max(35, born + 5)) b.boil = 0; else if (C > Math.max(52, born + 15)) b.boil = 1;
    const go = (k, to, rate, ev) => { const x = b[k] ?? 0; let y = x + (to - x) * (1 - Math.exp(-dt * rate)); if (Math.abs(y - to) < .002) y = to; b[k] = y; if (x < .4 && y >= .4) on('climate', b, ev); };
    go('frost', b.ice ? 1 : 0, .5, 'albedo'); go('vap', b.boil ? clamp(wet * 1.6) : 0, .35, 'runaway');
    // 작은 행성은 공기를 오래 붙들지 못한다. 차가울수록 천천히 새고, 생명이 퍼지면 스스로 채운다
    if (b.r < .52 && m.air > 0 && b.life < .5) { const k = dt * .022 * clamp(((C + 273) / 440) ** 3, .03, 2); m.air = Math.max(0, m.air - k); for (let n = dt * 420 * (.2 + m.air) + Math.random(); n >= 1; n--) { v2.copy(b.pos).normalize(); v3.randomDirection(); fx.emit(v1.copy(b.pos).addScaledVector(v3, b.scale * 1.03), v2.multiplyScalar(2.2 * b.r).addScaledVector(v3, 2.1 * b.r).addScaledVector(b.vel, 1.55), [.2, .32, .62], .6 + .5 * Math.random(), (.06 + .1 * Math.random()) * b.r); } if (!b.leak) { b.leak = 1; on('climate', b, 'retain'); } }
  }
  // 가장 세게 당기는 이웃 쪽과 그 반대쪽으로 바다가 부푼다. 해와 나란할 때 더 커진다
  function tide(b, dt) {
    const T = b.u.uTide.value; if (b.d.gas || b.d.small || b.sm.uWater < .03) { T.w = 0; return; } let A = 0; v3.set(0, 0, 0); const pull = (p, m) => { const q = v2.copy(p).sub(b.pos), d = Math.max(q.length(), b.r), a = 25 * m / d ** 3; if (a > A) { A = a; v3.copy(q).divideScalar(d); } };
    for (const m of b.moons) if (!m.fall) pull(m.pos, m.r ** 3 * m.k * 1.3); for (const c of W.bodies) if (c !== b && !c.d.small && c.r > b.r * .6 && b.pos.distanceTo(c.pos) < 14) pull(c.pos, .05 * c.r ** 3); for (const h of W.holes) if (!h.core && !h.white) pull(h.pos, 8.3 * Math.min(1, h.rs / h.R));
    if (A < 1e-4) { T.w = 0; b.tide = 0; return; } const c = v3.dot(v2.copy(b.pos).normalize()); A = Math.min(.4, A + Math.min(A, .012) * .46 * (1.5 * c * c - .5) * (star.gone ? 0 : 1)); b.tide = A; if (v3.x * T.x + v3.y * T.y + v3.z * T.z < 0) v3.negate(); const go = 1 - Math.exp(-dt * 2.5), n = v2.set(T.x, T.y, T.z).lerp(v3, T.w < .001 ? 1 : go).normalize(); T.set(n.x, n.y, n.z, T.w + (A - T.w) * go);
  }
  function look(b, dt, near) {
    const e = W.eco(b), u = b.u, k = 1 - Math.exp(-dt * 1.4), earth = !!b.d.home, bad = W.viable(b);
    const off = earth ? Math.abs(e.heat - clamp(W.e.heat)) : 0, target = earth && !b.seeded ? W.e.life * (bad ? 1 - clamp((off - .1) * 4) : 1) : b.seeded && !bad ? 1 : 0;
    const was = b.life; b.life = earth && !b.seeded ? lerp(b.life, target, k) : clamp(b.life + Math.sign(target - b.life) * dt / 14, 0, 1);
    if (b.seeded && was > .05 && b.life <= .05 && bad) { b.seeded = false; on('extinct', b); }
    if (was <= .25 && b.life > .25 && b.seeded) on('alive', b);
    if (earth && !b.seeded) { if (b.life > .5) b.lush = true; if (b.lush && b.life < .06 && bad) { b.lush = false; on('extinct', b); } }
    const t = { uWater: e.water, uLava: clamp((e.heat - .84) * 6.5), uIce: e.water > .02 ? (clamp((.42 - e.heat) * 2.7) + (e.water > .3 ? .22 : .1)) * clamp(.3 + e.water * 2) + .5 * (b.frost ?? 0) : 0, uCloud: Math.min(e.cloud, 1.2), uAtm: e.air, uVeg: b.d.gas ? 0 : earth && !b.seeded ? W.e.veg * clamp(b.life * 2) : b.life, uCity: earth && !b.seeded ? W.e.city * clamp(b.life * 1.6 - .4) * (1 - (b.out ?? 0) * (.75 + .25 * Math.sin(W.time * 31) * Math.sin(W.time * 17))) : 0, uGlow: earth ? 0 : b.life, uCrack: b.crack };
    if (b.d.gas) t.uIce = 0; if (!b.sm) b.sm = { ...t };
    for (const n in t) { b.sm[n] = n === 'uCrack' ? t[n] : lerp(b.sm[n], t[n], k); u[n].value = b.sm[n]; }
    if (earth) u.uAtmC.value.set(W.atm).lerp(STEAM, .85 * (b.vap ?? 0)); u.uCloudTint.value = Math.max(b.d.tint ?? 0, .7 * (b.vap ?? 0)); climate(b, e, dt); tide(b, dt);
    b.shock *= Math.exp(-dt * .09); if (b.shock < .01) b.shock = 0;
  }
  // 가까이 볼 때만 고해상도로 굽는다
  W.detail = b => {
    const now = Math.round(clamp(W.uni.eras[W.idx].modern) * 20) / 20, m = b?.id === 'earth' ? now : 0;
    if (b) { const key = b.seed + ':' + m; if (hiBody !== b || hiKey !== key) { if (hiBody && hiBody !== b) hiBody.u.uMap.value = hiBody.rt.texture; paint(hiRT, b, m); b.u.uMap.value = hiRT.texture; hiBody = b; hiKey = key; if (b.modern !== m) { b.modern = m; paint(b.rt, b, m); } } }
    else { if (hiBody) { hiBody.u.uMap.value = hiBody.rt.texture; hiBody = null; } const E = W.byId('earth'), n = now; if (E && E.modern !== n) { E.modern = n; bakePlanet(renderer, E.rt, { kind: 2, seed: E.seed, modern: n }); } }
  };

  // 내려앉을 자리를 찾는다. 구워 둔 표면의 높이를 읽어 햇빛이 드는 물가를 먼저, 없으면 땅을 고른다. 카메라(dir)에서 가까울수록 좋다. sea 이면 바다를 고른다
  W.spot = (b, dir, sea) => {
    const iq = b.ball.getWorldQuaternion(new THREE.Quaternion()).invert(), d0 = dir.clone().normalize().applyQuaternion(iq), sun = b.pos.clone().negate().normalize().applyQuaternion(iq), out = { d: d0, ko: b.d.gas ? '이 구름 아래' : '이 자리' }, d = new THREE.Vector3(); if (b.d.gas) { if (d0.dot(sun) < .4) out.d = d0.clone().addScaledVector(sun, .9).normalize(); return out; }
    const n = b.rt.width, px = new Uint16Array(n * n * 4), level = lerp(-.08, .66, b.u.uWater.value), F = THREE.DataUtils.fromHalfFloat, dry = (i, j) => F(px[(clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)) * 4]) > level, step = Math.max(1, n >> 5), w = Math.max(1, n >> 6); let best = 9;
    for (let f = 0; f < 6; f++) {
      const at = (x, y) => (f === 0 ? d.set(1, -y, -x) : f === 1 ? d.set(-1, -y, x) : f === 2 ? d.set(x, 1, y) : f === 3 ? d.set(x, -1, -y) : f === 4 ? d.set(x, -y, 1) : d.set(-x, -y, -1)).normalize(), rate = () => (1 - d.dot(d0)) * 1.6 + 2.4 * Math.max(0, .62 - d.dot(sun)) + .5 * Math.max(0, Math.abs(d.y) - .5);
      let hope = 9; for (const [x, y] of [[0, 0], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { at(x, y); hope = Math.min(hope, rate()); } if (hope > best + .5) continue; try { renderer.readRenderTargetPixels(b.rt, 0, 0, n, n, px, f); } catch { return out; }
      for (let j = step >> 1; j < n; j += step) for (let i = step >> 1; i < n; i += step) { if (dry(i, j) === !!sea) continue; at((i + .5) / n * 2 - 1, (j + .5) / n * 2 - 1); const shore = level > 0 && [[w, 0], [-w, 0], [0, w], [0, -w]].some(([u, v]) => dry(i + u, j + v) === !!sea), s = rate() - (shore && !sea ? .16 : 0); if (s < best) { best = s; out.d = d.clone(); out.ko = sea ? '이 바다' : shore ? '이 물가' : '이 땅'; } }
    } return out;
  };

  // --- 천체 조작 ---
  W.explode = (b, power = 1) => { if (b.dying) return; b.dying = .0001; b.power = power; };
  function boom(b) {
    const keep = b.moons.splice(0); small.scatter(b); const home = b.r > .3 ? reform(b) : null; fx.blast(b.pos, b.r, b.vel, c1.set(b.d.atm ?? '#88aaff').toArray(), home); on('boom', b);
    keep.slice(0, 4).forEach(m => free(b, m, 1.1));
    keep.slice(4).forEach(m => { moons.lose(b, m); moons.drop(m); }); removeBody(b);
  }
  // 위성이 모행성의 손을 떠나 홀로 난다
  function free(b, m, s) { const p = m.pos.clone(), q = v1.copy(p).sub(b.pos).setY(0), low = q.length() / b.r; if (low < .3) q.copy(m.vel).sub(b.vel).setY(0); if (q.lengthSq() < 1e-6) q.x = 1; q.normalize(); moons.lose(b, m); moons.drop(m); const o = addBody({ id: 'moon' + seed, ko: m.ko, kind: 8, face: m.face, fs: m.seed, moon: m.id, t0: m.s?.t, g: m.s?.g, R: b.R0, r: m.r, mass: .004, small: 1, spin: .3, c: ['#4a4642', '#8a857e', '#cfc9c0'], atm: m.face === 'titan' ? '#d9862f' : '#a0b4d0', eco: { heat: .3, water: 0, air: m.face === 'titan' ? 1.1 : 0, cloud: 0 }, creature: 'crystal', tag: '모행성을 잃은 위성' }, p, new THREE.Vector3(-q.z, 0, q.x).multiplyScalar(s * m.dir).addScaledVector(q, 4 * clamp(1.6 - low)).add(b.vel)); o.from = b; o.freed = W.time; return o; }
  W.free = free;
  // 힐 권: 무거운 것이 가까이 지나가면 바깥쪽 위성부터 떨어져 나가거나 그쪽으로 옮겨 간다
  function pry(b, dt) {
    if (!b.moons.length || b.dying || b.crush) return; const own = 18 * b.r ** 3; for (const c of [...W.bodies, ...W.holes]) {
      if (c === b || c.d?.small || (!c.hole && (c.r < b.r * .5 || (W.stray(b) < .05 && W.stray(c) < .05)))) continue; const D = b.pos.distanceTo(c.pos); if (D > 26) continue; const H = D * Math.cbrt(own / 3 / (c.hole ? 150 * Math.min(1, c.rs / c.R) : 8 * c.r ** 3));
      for (const m of [...b.moons]) { if (m.d < H || m.k < .9 || m.fall) { m.pry = 0; continue; } if ((m.pry = (m.pry ?? 0) + dt) < .22) continue; b.moons = b.moons.filter(x => x !== m); const p = m.pos, d = p.distanceTo(c.pos);
        if (!c.hole && d < c.r * 4.2 && c.moons.length < 7) { moons.give(m, b, c, d, Math.atan2(p.z - c.pos.z, p.x - c.pos.x)); on('steal', b, c, m); } else on('strip', b, c, m, free(b, m, Math.min(2.4, 1.5 * Math.pow(m.d / b.r / 2, -1.5) * m.d) * .75)); }
    }
  }
  // 무거운 행성 곁을 스치며 빨라진 만큼을 잰다
  function swing(b) {
    if (b.d.gas || b.held) { b.fly = null; return; } const E = () => b.vel.lengthSq() / 2 - W.gm / Math.max(b.pos.length(), 1); if (!b.fly) { for (const c of W.bodies) if (c !== b && c.mass > .1 && b.pos.distanceTo(c.pos) < c.r * 4) { b.fly = { c, E: E() }; break; } }
    else { const { c, E: e } = b.fly; if (!c.alive || b.pos.distanceTo(c.pos) > c.r * 5.5) { b.fly = null; if (c.alive && E() - e > .16) on('assist', b, c); } }
  }
  // 잔해 구름의 중심. 끌려온 파편의 부피만큼 새 행성이 자란다
  function reform(b) {
    const h = { pos: b.pos.clone(), vel: b.vel.clone(), r: b.r * .16, full: b.r * .93, age: 0, n: 0, src: b, dead: false, body: null, eat(o) { h.n++; h.r = Math.min(h.full, Math.cbrt(h.r ** 3 + (h.full ** 3) / 62)); if (h.body) { h.body.r = h.r; h.body.shock = Math.min(1, h.body.shock + .12); } fx.burst(o.p, { n: 7, speed: .9, life: .8, size: .05 * b.r, col: [1.4, .6, .2], base: h.vel }); } };
    W.clouds.push(h); return h;
  }
  function clouds(dt) {
    for (const h of [...W.clouds]) {
      h.age += dt; if (h.body) { if (!h.body.alive || h.body.dying) { h.dead = true; W.clouds.splice(W.clouds.indexOf(h), 1); continue; } h.pos.copy(h.body.pos); h.vel.copy(h.body.vel); }
      else { acc(h.pos, v1, null); h.vel.addScaledVector(v1, dt); h.pos.addScaledVector(h.vel, dt); h.pos.y *= 1 - dt; if (W.pull(h.pos, h.vel.clone(), 0)) { h.dead = true; W.clouds.splice(W.clouds.indexOf(h), 1); continue; } }
      if (Math.random() < dt * 60) { const a = Math.random() * 6.28, R = h.full * (2.2 + Math.random() * 3); v1.set(Math.cos(a), (Math.random() - .5) * .16, Math.sin(a)); fx.emit(v2.copy(h.pos).addScaledVector(v1, R), new THREE.Vector3(-v1.z, 0, v1.x).multiplyScalar(1.3).addScaledVector(v1, -R * .9).add(h.vel), [1, .5, .2], 1.7, .1 * h.full); }
      if (!h.body && h.age > 2.4) { const o = h.src, d = { ...o.d, seed: undefined, r: h.r, a0: 0, moons: 0, ring: null }; h.body = addBody(d, h.pos, h.vel, { ko: o.ko, shock: 1, mod: { ...o.mod, heat: Math.max(o.mod.heat, 0) }, merged: o.merged }); h.body.mass = o.mass * .85; h.body.scale = .05; h.body.reborn = true; for (const n of ['uC0', 'uC1', 'uC2', 'uSea', 'uAtmC', 'uVegC']) h.body.u[n].value.copy(o.u[n].value); }
      if (h.age > 13) { h.dead = true; W.clouds.splice(W.clouds.indexOf(h), 1); const b = h.body; b.r = Math.max(b.r, h.full * .8); const n = 1 + (Math.random() * 2.4 | 0); for (let i = 0; i < n; i++) if (b.id === 'earth' && !i && W.uni.solar && !moons.has('luna')) { moons.add(b, { id: 'luna' }); moons.gone.delete('luna'); b.bare = false; } else moons.add(b); fx.burst(b.pos, { n: 400, speed: 2 * b.r, life: 2, size: .06 * b.r, col: [1.2, .8, .4], flat: .9, r: b.r * 1.7, base: b.vel }); on('reform', b, n); }
    }
  }
  // 거인이 행성을 움켜쥐어 슈바르츠실트 반지름 아래로 누른다
  W.crush = (b, done) => { if (b.dying || b.crush) return; b.crush = .001; b.r0 = b.r; b.crushed = done; };
  W.predict = (b, vel, n = 220, h = .05) => { const p = b.pos.clone(), v = vel.clone(), out = [], a = new THREE.Vector3(); for (let i = 0; i < n; i++) { acc(p, a, b); v.addScaledVector(a, h); p.addScaledVector(v, h); out.push(p.x, 0, p.z); const R = Math.hypot(p.x, p.z); if (R < W.sunR || R > 170 || W.holes.some(o => !o.white && p.distanceTo(o.pos) < o.rs * 1.3)) break; } return out; };
  W.merge = (a, b) => {
    if (b.mass > a.mass) [a, b] = [b, a]; if (a.dying || b.dying) return; const M = a.mass + b.mass, k = b.mass / M;
    a.vel.multiplyScalar(1 - k).addScaledVector(b.vel, k); a.pos.lerp(b.pos, k * .5); fx.wave(v1.copy(a.pos).lerp(b.pos, .5), (a.r + b.r) * 5, [1.3, .8, .4], 1.8);
    fx.burst(v1, { n: 900, speed: 7 * Math.sqrt(a.r), life: 3, size: .12 * a.r, col: [1.4, .6, .2], mix: [.8, .9, 1.4], r: b.r, base: a.vel });
    const ob = b.u, oa = a.u; for (const n of ['uC0', 'uC1', 'uC2', 'uSea', 'uAtmC', 'uVegC']) oa[n].value.lerp(ob[n].value, clamp(k * 1.6, .12, .5));
    const ea = W.eco(a), eb = W.eco(b); a.mod.water += clamp(eb.water * .5 - 0, 0, .3); a.mod.air += eb.air * .2; a.shock = Math.max(a.shock, .7 * clamp(k * 3 + .25)); a.life = Math.max(a.life, b.life) * .4; a.seeded ||= b.seeded;
    a.r = Math.cbrt(a.r ** 3 + b.r ** 3); a.mass = M; if (b.r > .3) { a.ko += '·' + b.ko; a.merged = true; }
    for (const m of [...b.moons]) if (a.moons.length < 8) moons.give(m, b, a, a.r * 1.9 + a.r * .5 * a.moons.length, m.a);
    if (hiBody === b) { b.u.uMap.value = b.rt.texture; hiBody = null; } removeBody(b); on('merge', a, b); return a;
  };
  W.addMoon = b => {
    if (b.moons.length >= 8 || b.moons.filter(m => !m.id).length >= 4) { const m = b.moons.reduce((a, x) => (x.id ? 99 : 0) + x.d < (a.id ? 99 : 0) + a.d ? x : a); m.fall = 1; return 'roche'; }
    const m = moons.add(b); fx.burst(b.pos, { n: 260, speed: 3 * b.r, life: 1.6, size: .07 * b.r, col: [.8, .95, 1.4], flat: .9, r: b.r * 1.6, base: b.vel }); return m;
  };
  W.toRing = (b, m) => {
    b.moons = b.moons.filter(x => x !== m); moons.drop(m);
    for (let i = 0; i < 40; i++) { const a = m.a + (Math.random() - .5) * 1.6, v = new THREE.Vector3(); moons.spot(b, m, a, v1, v); fx.rock(v2.copy(b.pos).addScaledVector(v1, m.d), v.multiplyScalar(1.6 * m.dir).add(b.vel), b.r * .035, 5); }
    fx.burst(b.pos, { n: 500, speed: 1.2 * b.r, life: 3, size: .06 * b.r, col: [1, .85, .6], flat: .97, r: b.r * 1.6, base: b.vel });
    if (!b.ring) moons.ring(b, m.id);
    on('roche', b, m);
  };
  // 열린 구멍도 별을 돈다. 눌린 행성은 돌던 빠르기를 그대로 물려준다
  W.addHole = (pos, white, vel, quiet) => {
    const same = W.holes.filter(h => h.white === white && !h.core); if (same.length >= (white ? 2 : 3) && !quiet) dropHole(same[0]);
    const g = makeHole(sky.userData.cube.texture, white, steps); g.position.copy(pos); scene.add(g);
    const R = Math.hypot(pos.x, pos.z), spin = Math.sqrt(W.gm / Math.max(R, 1)) * (R > 2 ? 1 / R : 0), h = { white, pos: pos.clone(), vel: vel ?? new THREE.Vector3(-pos.z * spin, 0, pos.x * spin), fed: 0, g, u: g.userData.u, gm: white ? 24 : 34, rs: .02, R: white ? .8 : .95, ko: white ? '화이트홀' : '블랙홀', hole: true, ate: 0 };
    h.u.uC.value = h.pos; W.holes.push(h); fx.wave(pos, 16, white ? [.7, .9, 1.4] : [1.2, .6, .25], 2.2); fx.burst(pos, { n: 700, speed: white ? 12 : 5, life: 2.4, size: .16, col: white ? [.7, .9, 1.5] : [1.3, .6, .2], flat: .9, r: white ? .2 : 5 }); return h;
  };
  function dropHole(h) { scene.remove(h.g); h.g.material.dispose(); W.holes = W.holes.filter(x => x !== h); on('gone', h); }
  W.evaporate = h => { h.evap = 1; };
  // 화이트홀은 바깥에서 들어온 빛과 물질이 지평선 앞에 조금만 쌓여도 블랙홀로 무너진다
  W.turn = h => { const p = h.pos.clone(), rs = h.rs; dropHole(h); const n = W.addHole(p, false, h.vel); n.rs = rs * .6; fx.burst(p, { n: 1600, speed: -7, life: 1.5, size: .16, col: [1.4, 1.1, .7], mix: [.7, .95, 1.6], r: 11, flat: .5 }); fx.wave(p, 18, [1.3, 1.1, .8], 1.4); return n; };
  // 초신성이 남긴 한가운데의 블랙홀. 별의 중력을 그대로 물려받는다
  W.core = want => { const has = W.holes.find(h => h.core); if (want && !has) { const h = W.addHole(new THREE.Vector3(), false); h.core = true; h.gm = 0; h.R = 1.5; h.ko = W.uni.star + ' 블랙홀'; } else if (!want && has) dropHole(has); };
  W.impact = (target, r, cb) => { const a = Math.random() * 6.28; W.strike = { target, r, cb, t: 0, off: new THREE.Vector3(Math.cos(a), .25, Math.sin(a)).multiplyScalar(target.r * 14), g: null };
    const s = W.strike; const mat = moonMaterial({ map: moons.skin(r > .3 ? 'rock' : 'rubble').texture, face: 'rock', relief: .3 }); mat.uniforms.uHeat.value = r > .3 ? 3.4 : 2.2; s.g = new THREE.Mesh(BALL[1], mat); scene.add(s.g); };

  // --- 적분 ---
  // 제 궤도를 도는 행성끼리는 실제 태양계처럼 아주 약하게만 끌어당겨 오래도록 흐트러지지 않는다. 던져지거나 떠밀린 행성(loose)은 제 무게대로 휘젓는다
  function settle(b) {
    if (b.d.small || b.held) return; const R = Math.hypot(b.pos.x, b.pos.z), E = b.vel.lengthSq() / 2 - W.gm / R, a = E < 0 ? -W.gm / 2 / E : 1e9, l = b.pos.x * b.vel.z - b.pos.z * b.vel.x; if (!b.loose) { if (W.stray(b) > .3) b.loose = true; return; }
    if (Math.abs(a / b.R0 - 1) < .05 && l * l / (W.gm * a) > .995 && !W.holes.some(h => !h.core)) b.loose = false;
  }
  function acc(p, out, self) {
    const free = !self?.d || self.d.small || self.loose;
    const r2 = p.x * p.x + p.z * p.z, d = Math.sqrt(r2 + .2); out.set(p.x, 0, p.z).multiplyScalar(-W.gm / (d * d * d));
    for (const h of W.holes) { if (h === self) continue; const x = h.pos.x - p.x, z = h.pos.z - p.z, q = Math.sqrt(x * x + z * z + .5); let k = h.gm * Math.min(1, h.rs / h.R) / (q * q * q); if (h.white) k *= Math.max(1 - Math.pow(3.6 * h.rs / q, 4), -5); out.x += x * k; out.z += z * k; }
    for (const b of W.bodies) { if (b === self || b.mass < .02) continue; const x = b.pos.x - p.x, z = b.pos.z - p.z, q = Math.sqrt(x * x + z * z + b.r * b.r); const k = b.mass * (free || b.loose ? 1.6 : CALM) / (q * q * q); out.x += x * k; out.z += z * k; }
    return out;
  }
  W.pull = (p, v, dt) => { acc(p, v2, null); v.addScaledVector(v2, dt); if (p.length() < W.sunR) return true; for (const h of W.holes) if (!h.white && p.distanceTo(h.pos) < h.rs * 1.2) return true; return false; };

  // 별빛을 가로막는 천체를 골라 셰이더에 넘긴다. 위성은 행성에 일식을, 행성은 위성에 월식을 드리운다
  function eclipse() {
    SUN.r.value = Math.max(.35, W.sunR * .24); const all = W.bodies; for (const b of all) {
      const put = (U, n, at, R, p, r) => { if (n > 3) return n; const D = Math.max(at.length(), .1); v1.copy(at).multiplyScalar(-1 / D); v2.copy(p).sub(at); const t = v2.dot(v1); if (t <= 0 || t > D || v2.addScaledVector(v1, -t).length() > R + r * 1.7) return n; U[n].set(p.x, p.y, p.z, r); return n + 1; };
      const U = b.u.uOcc.value, R = b.scale * (b.ring ? 2.3 : 1); let n = 0; for (const m of b.moons) n = put(U, n, b.pos, R, m.pos, m.r * m.k); b.ecl = 0; for (let i = 0; i < n; i++) { v1.copy(b.pos).normalize(); v2.set(U[i].x, U[i].y, U[i].z).sub(b.pos); if (v2.addScaledVector(v1, -v2.dot(v1)).length() < b.scale) b.ecl = 1; }
      // 행성을 실제보다 크게 그리므로 행성끼리는 바싹 붙었을 때만 서로를 가린다
      if (all.length < 24) for (const c of all) if (c !== b && !c.d.small) { const f = clamp((2.1 - b.pos.distanceTo(c.pos) / (b.scale + c.scale)) / .6); if (f > .02) n = put(U, n, b.pos, R, c.pos, c.scale * f); } while (n < 4) U[n++].w = 0;
      for (const m of b.moons) { const M = m.mesh.material.uniforms, o = M.uOcc.value; let k = put(o, 0, m.pos, m.r, b.pos, b.scale); M.uRed.value = b.d.gas ? 0 : b.sm?.uAtm ?? 0; for (const x of b.moons) if (x !== m) k = put(o, k, m.pos, m.r, x.pos, x.r * x.k); while (k < 4) o[k++].w = 0; }
    }
  }
  W.update = (dt, t, camera) => {
    W.time = t;
    const sdt = dt * W.slow, n = W.crunch ? 0 : Math.max(1, Math.ceil(sdt / .012)), h = sdt / n;
    if (W.crunch) for (const b of W.bodies) { const R = Math.hypot(b.pos.x, b.pos.z), a = Math.atan2(b.pos.z, b.pos.x) + dt * (1.2 + 16 * W.crunch / (1 + R * .12)), q = R * Math.exp(-dt * (.25 + 4.2 * W.crunch)); b.pos.set(Math.cos(a) * q, 0, Math.sin(a) * q); b.vel.set(0, 0, 0); b.r *= Math.exp(-dt * 1.3 * W.crunch); fx.burst(b.pos, { n: 3, speed: .8, life: .9, size: .1 * b.scale, col: [1.4, .9, .5], r: b.scale }); }
    if (W.crunch) for (const o of W.holes) { o.pos.multiplyScalar(Math.exp(-dt * 3 * W.crunch)); o.R = Math.max(.1, o.R * Math.exp(-dt * 1.4 * W.crunch)); }
    for (let s = 0; s < n; s++) {
      for (const b of W.bodies) { if (b.held) continue; let k = 1; for (const o of W.holes) if (!o.white) k = Math.min(k, clamp((b.pos.distanceTo(o.pos) - o.rs) / 5, .25, 1)); b.clock = k;
        acc(b.pos, v1, b); b.vel.addScaledVector(v1, h * .5); b.pos.addScaledVector(b.vel, h); acc(b.pos, v1, b); b.vel.addScaledVector(v1, h * .5); b.vel.y = 0; b.pos.y *= 1 - h * 2; }
      if (!W.pin) for (const o of W.holes) { if (o.core || o === pair.pair?.a || o === pair.pair?.b) continue; acc(o.pos, v1, o); o.vel.addScaledVector(v1, h * .5); o.pos.addScaledVector(o.vel, h); acc(o.pos, v1, o); o.vel.addScaledVector(v1, h * .5); }
    }
    if (!W.crunch) { clouds(sdt); if (!W.pin) pair.update(sdt); } small.update(dt, sdt, t); star.update(dt, sdt, t);
    if (!W.crunch) for (const o of [...W.holes]) { const R = o.pos.length(); if (!o.core && !o.white && star.on && R < W.sunR + o.rs * .6) { fx.burst(star.pos, { n: 1500, speed: 14, life: 2.6, size: .24, col: [1.6, .8, .3], r: W.sunR }); dropHole(o); const h = star.collapse(1.5); h.ate = o.ate + 1; on('devour', h, o); } else if (R > 190 && !o.core) dropHole(o); }
    // 만남
    if (!W.crunch) for (const b of [...W.bodies]) {
      if (!b.alive) continue; const R = b.pos.length();
      if (b.crush) { b.crush += dt / 2.6; const k = clamp(b.crush); b.r = b.r0 * (1 - .94 * k * k); b.crack = k; b.spinK = 1 + k * 26; fx.burst(b.pos, { n: 9, speed: -2.2 * b.r0, life: .9, size: .07 * b.r0, col: [1.3, .7, .3], mix: [.6, .8, 1.5], r: b.r0 * 2.2, base: b.vel }); if (k >= 1) { const p = b.pos.clone(), m = b.mass, f = b.crushed; if (mine(b)) W.lost.add(b.id); removeBody(b); const h = W.addHole(p, false, b.vel.clone()); h.gm = 16 + m * 45; h.R = .55 + Math.cbrt(m) * .7; h.ko = b.ko + ' 블랙홀'; f?.(h); continue; } }
      if (b.dying) { b.dying += dt; b.crack = clamp(b.dying / 1.3); fx.burst(b.pos, { n: 6, speed: 2 * b.r, life: 1, size: .06 * b.r, col: [1.4, .5, .1], r: b.r, base: b.vel }); if (b.dying > 1.35) { boom(b); continue; } }
      if (R < W.sunR + b.r * .3 && !b.held) { fx.burst(b.pos, { n: 700, speed: 9, life: 2.4, size: .2, col: [1.6, .8, .3], r: b.r }); if (mine(b)) W.lost.add(b.id); removeBody(b); on('sun', b); continue; }
      if (b.moons.length) pry(b, sdt); swing(b);
      if (R > 170 && !b.held) { on('escape', b); removeBody(b); continue; }
      b.stretch = 0;
      for (const o of W.holes) { const d = b.pos.distanceTo(o.pos);
        if (o.white) { continue; }
        if (d < 12 && !b.near) { b.near = 1; on('near', b, o); }
        if (d < 7) { b.stretch = clamp((7 - d) / 6) * 1.1; b.toHole = o; if (!b.held) { b.vel.lerp(o.vel, clamp(dt * .55)); b.vel.addScaledVector(v1.copy(o.pos).sub(b.pos).normalize(), dt * 5); fx.burst(b.pos, { n: 5, speed: 1, life: 1.4, size: .08 * b.r, col: [1.3, .6, .2], r: b.r, base: v1.multiplyScalar(6) }); } }
        if (d < o.rs * 1.25 + b.r * .3 && !b.held) { const w = W.holes.find(x => x.white);
          if (w) { const a = Math.random() * 6.28; b.pos.set(w.pos.x + Math.cos(a) * 2.6, 0, w.pos.z + Math.sin(a) * 2.6); b.vel.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(5.5); b.near = 0; fx.wave(w.pos, 12, [.7, .9, 1.5], 1.8); fx.burst(w.pos, { n: 800, speed: 10, life: 2.5, size: .15, col: [.7, .95, 1.6], flat: .8 }); fillFlat(b); on('worm', b, w); }
          else { o.ate++; o.fed = 1; for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, q = o.rs * (2.6 + 3.4 * Math.random()), s = Math.sqrt(34 / q) * .8; fx.rock(new THREE.Vector3(o.pos.x + Math.cos(a) * q, 0, o.pos.z + Math.sin(a) * q), new THREE.Vector3(o.vel.x - Math.sin(a) * s, 0, o.vel.z + Math.cos(a) * s), b.r * (.03 + .06 * Math.random()), 9); } o.gm += b.mass * 22 + 1.5; o.R = Math.min(2.2, o.R + .12 + b.mass * .4); fx.wave(o.pos, 10, [1.3, .6, .2], 1.5); if (mine(b)) W.lost.add(b.id); removeBody(b); on('eaten', b, o); }
          break; }
      }
      if (!b.alive) continue;
      for (const c of W.bodies) { if (c === b || !c.alive || !b.alive) continue; const d = b.pos.distanceTo(c.pos);
        if (b.d.comet || c.d.comet) { if (d < (b.r + c.r) * .95 && !b.held && !c.held && !b.dying && !c.dying) { const [x, y] = b.d.comet ? [b, c] : [c, b]; if (!y.d.comet) { small.splash(x, y); if (x === b) break; } } continue; }
        if (d < (b.r + c.r) * .92 && !b.held && !c.held && !b.crush && !c.crush && W.uni.twist.anti && !b.dying && !c.dying) { v1.copy(b.pos).lerp(c.pos, .5); const k = b.r + c.r; fx.wave(v1, k * 15, [.55, .5, .8], 2.4); fx.burst(v1, { n: 1800, speed: 16, life: 2.6, size: .16 * k, col: [1.5, 1.4, 1.8], mix: [1.6, 1.2, .7], r: k * .4 }); for (const o of [b, c]) { if (mine(o)) W.lost.add(o.id); removeBody(o); } on('annihil', b, c); break; }
        if (d < (b.r + c.r) * .92 && !b.held && !c.held && !b.crush && !c.crush) { const rel = v1.copy(b.vel).sub(c.vel).length(); if (rel > 9.5 && Math.min(b.r, c.r) > .3 && !b.pulling && !c.pulling) { on('smash', b, c); W.explode(b.r < c.r ? b : c, 1); (b.r < c.r ? b : c).dying = 1.3; (b.r < c.r ? c : b).shock = .8; b.vel.lerp(c.vel, .2); } else if (!b.dying && !c.dying) W.merge(b, c); break; }
        if (b.pulling === c) { v1.copy(c.pos).sub(b.pos); const l = v1.length(); b.vel.lerp(v1.multiplyScalar((5 + l * .8) / l).add(c.vel), 1 - Math.exp(-dt * 3)); }
        if (b.r < c.r * .32 && d < c.r * 2.1 && !b.held && !b.pulling && b.small !== 0 && b.d.small && !b.dying && !(b.from === c && W.time - b.freed < 5)) { W.bodies.includes(b) && addMoonFrom(c, b); break; } }
    }
    if (W.strike) { const s = W.strike; s.t += dt / 2.6; const b = s.target; if (!b.alive || s.t >= 1) { scene.remove(s.g); W.strike = null; if (b.alive) { fx.wave(b.pos, b.r * 7, [1, .55, .28], 2.2); fx.burst(b.pos, { n: 900, speed: 7, life: 3.5, size: .1, col: [1.5, .6, .2], mix: [1.4, 1.1, .7], base: b.vel, r: b.r * .8 }); s.cb(b); } }
      else { const k = 1 - s.t; s.g.position.copy(b.pos).addScaledVector(s.off, k * k * .3 + k * .7); s.g.scale.setScalar(s.r); s.g.rotation.y += dt; fx.burst(s.g.position, { n: 8, speed: 1, life: 1.2, size: s.r * .22, col: [1.4, .6, .2], r: s.r * .6, base: b.vel }); shade(s.g, s.g.position, s.r); } }
    for (const b of W.bodies) {
      settle(b); look(b, dt); b.spin += sdt * W.whirl(b) * (b.clock ?? 1) * 1.3 * (b.spinK ?? 1) * (1 - (b.still ?? 0)); b.still = Math.max(0, (b.still ?? 0) - dt * .6); b.scale = lerp(b.scale, b.r, 1 - Math.exp(-dt * 2.4));
      const g = b.g; g.position.copy(b.pos); b.ball.rotation.y = -b.spin; const sc = b.scale * W.vis; g.scale.setScalar(Math.max(sc, 1e-4)); b.tr.material.uniforms.uA.value = .5 * W.vis * (1 - W.crunch);
      if (b.stretch > .02 && b.toHole) { const a = Math.atan2(b.toHole.pos.z - b.pos.z, b.toHole.pos.x - b.pos.x); g.rotation.set(0, -a, 0); g.scale.set(b.scale * (1 + b.stretch * 2.2), b.scale * (1 - b.stretch * .55), b.scale * (1 - b.stretch * .55)); } else g.rotation.set(0, 0, b.d.tilt ?? .3);
      { const q = pair.at(b.pos) * .3; if (q) { g.scale.x *= 1 + q; g.scale.z *= 1 - q; } }
      g.updateMatrixWorld(true); shade(b.ball, b.pos, b.scale); b.u.uRingN.value.set(0, 1, 0).applyEuler(g.rotation);
      if (b.ring?.userData.grow) { const a = b.ring.material.uniforms.uAlpha, f = b.ring.userData.fade; a.value = clamp(a.value + (f ? -dt * .12 : dt * .25)); if (f && !a.value) { b.g.remove(b.ring); b.ring.geometry.dispose(); b.ring.material.dispose(); b.ring = null; b.u.uRing.value = 0; } }
      b.ti += sdt; if (b.ti > b_dt(b) || b.held) { b.ti = 0; const a = b.tr.geometry.attributes.position; a.array.copyWithin(0, 3); a.setXYZ(TN - 1, b.pos.x, b.pos.y, b.pos.z); a.needsUpdate = true; }
      moons.step(b, dt, sdt);
    }
    moons.update(dt, sdt); eclipse();
    for (const o of [...W.holes]) { if (o.evap) { o.R -= dt * .55; fx.burst(o.pos, { n: 14, speed: 8, life: 1.2, size: .1, col: [1, 1, 1.4], r: o.rs }); if (o.R < .06) { fx.wave(o.pos, 22, [1.4, 1.4, 1.6], 1.6); fx.burst(o.pos, { n: 1200, speed: 18, life: 2, size: .16, col: [1.3, 1.3, 1.6] }); if (o.core) star.vanish(); dropHole(o); on('evap', o); continue; } }
      o.rs = lerp(o.rs, o.R, 1 - Math.exp(-dt * (o.evap ? 9 : 2.2))); o.g.position.copy(o.pos); o.g.scale.setScalar(o.rs * 14.2); o.u.uRs.value = o.rs; o.u.uTime.value = t; o.fed = Math.max(0, (o.fed ?? 0) - sdt * .1); if (!o.white) { const f = smooth(o.fed); o.u.uJet.value = f; o.u.uAct.value = 1 + f * .8; }
      if (o.white) for (let i = dt * 120 * W.slow; i > 0; i--) if (Math.random() < i) { // 솟는 물질: 대부분은 원반을 따라 풀려 나가고 일부는 위아래로 뿜는다
        const a = Math.random() * 6.28, up = Math.random() < .28 ? Math.sign(Math.random() - .5) : 0, w = Math.random(); v1.set(Math.cos(a), 0, Math.sin(a)); v2.copy(o.pos).addScaledVector(v1, up ? o.rs * .25 : o.rs * 1.1); if (up) v2.y += up * o.rs; v1.multiplyScalar(up ? .8 : 6 + 5 * w); v1.y = up ? up * (9 + 8 * w) : (Math.random() - .5) * 2.4; if (!up) { v3.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(-3.4); v1.add(v3); } fx.emit(v2, v1.clone(), w > .82 ? [1.7, 1.2, .6] : [.55, .85, 1.6], 1.6 + w * 1.3, .07 + .1 * w); } }
    const su = sun.userData; su.u.uTime.value = t; const cr = W.crunch, sR = Math.max(lerp(W.sunR, 1.1, cr) * W.glow, .02); su.u.uR.value = sR; su.u.uPow.value = lerp(W.sunPow, 2.4, cr * cr) * Math.min(1, W.glow) * (1 + W.flare * 3) * (1 - .3 * (W.shade ?? 0)); su.u.uNear.value = W.shade ?? 0; if (cr) { su.u.uHot.value.lerp(c2.setRGB(1, 1, 1), cr * .1); su.u.uCol.value.lerp(c2.setRGB(1, .8, .5), cr * .1); } su.ball.scale.setScalar(sR); su.look?.(t, W, sR); sun.updateMatrixWorld(true);
    c1.copy(su.u.uHot.value).lerp(c2.setRGB(1, 1, 1), .35); const br = Math.min(1, W.glow) * lerp(W.sunPow, 1.2, cr) * (W.sunR > 6 ? 1.35 : 1) * (W.sunR < 1 && W.uni.type !== 'pulsar' ? .5 : 1); SUN.col.copy(c1).multiplyScalar(br * 1.85);
  };
  const K = { W, scene, fx, on, sun, acc, addBody, removeBody, dropHole, renderer, shade }, moons = K.moons = makeMoons(K, low < 160), small = makeSmall(K, low < 160), pair = makePair(K), star = makeStar(K); Object.assign(W, { small, pair, star, moons }); makeKeep(K);
  function addMoonFrom(c, b) { const p = b.pos.clone(), d = b.d; removeBody(b); if (c.moons.length > 7) return; const m = moons.add(c, { id: d.moon, face: d.face ?? 'rubble', seed: d.fs, ko: d.face ? d.ko : undefined, r: b.r, d: Math.max(p.distanceTo(c.pos), c.r * 1.8), a: Math.atan2(p.z - c.pos.z, p.x - c.pos.x), mine: true }); m.k = 1; if (m.s?.of === c.id) { moons.gone.delete(m.id); if (m.luna) c.bare = false; } on('capture', c, m); }
  function fillFlat(b) { const a = b.tr.geometry.attributes.position; for (let i = 0; i < TN; i++) a.setXYZ(i, b.pos.x, 0, b.pos.z); a.needsUpdate = true; }
  function shade(mesh, pos, r) { mesh.updateMatrixWorld(true); const u = mesh.material.uniforms; u.uRot.value.setFromMatrix4(mesh.matrixWorld); const e = u.uRot.value.elements; for (let c = 0; c < 3; c++) { const l = Math.hypot(e[c * 3], e[c * 3 + 1], e[c * 3 + 2]) || 1; for (let k = 0; k < 3; k++) e[c * 3 + k] /= l; } u.uCenter.value.copy(pos); u.uRadius.value = r; }
  return W;
}
