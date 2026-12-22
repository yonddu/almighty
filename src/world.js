// 태양계의 상태와 물리. 평면 위 뉴턴 중력을 leapfrog 로 적분한다.
import * as THREE from 'three';
import { SOLAR } from './universe.js';
import { makePlanet, makeRing, planetMaterial, SUN } from './gfx/planet.js';
import { bakePlanet, cubeTarget } from './gfx/bake.js';
import { makeHole } from './gfx/hole.js';
import { GROUP } from './species.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();
const moonGeo = new THREE.SphereGeometry(1, 28, 20);
const TN = 150;

export function makeWorld({ renderer, scene, fx, sun, sky, low = 160, hi = 640, steps = 56, on }) {
  const W = { uni: SOLAR, gm: SOLAR.gm, crunch: 0, vis: 1, glow: 1, flare: 0, clouds: [], bodies: [], holes: [], p: 0, era: SOLAR.eras[0], y: SOLAR.eras[0].y, sunR: 3.4, time: 0, slow: 1 };
  const hiRT = cubeTarget(hi), moonRT = cubeTarget(128); let hiBody = null, hiKey = '';
  bakePlanet(renderer, moonRT, { kind: 8, seed: 4 });
  let seed = 1;

  function trail(color) {
    const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(TN * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', a);
    g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(TN).map((_, i) => i / (TN - 1)), 1));
    const l = new THREE.Line(g, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: .5 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float k;varying float vK;void main(){vK=k;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vK;uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*vK*vK*uA,1.);}' }));
    l.frustumCulled = false; l.renderOrder = 1; scene.add(l); return l;
  }
  function addMoon(b, o = {}) {
    const n = b.moons.length, mat = planetMaterial({ c: o.c ?? ['#4a4642', '#8a857e', '#cfc9c0'], map: moonRT.texture, uRelief: .2 });
    const mesh = new THREE.Mesh(moonGeo, mat); scene.add(mesh);
    const mo = { mesh, r: o.r ?? b.r * (.12 + Math.random() * .13), d: o.d ?? b.r * (b.ring ? 2.7 : 1.9) + b.r * .55 * n, a: o.a ?? Math.random() * 6.28, inc: (Math.random() - .5) * .5, k: 0 };
    b.moons.push(mo); return mo;
  }
  function addBody(d, pos, vel, extra = {}) {
    const rt = cubeTarget(d.small ? 64 : low), sd = d.seed ?? seed++; bakePlanet(renderer, rt, { kind: d.kind, seed: sd, modern: 0 });
    const g = makePlanet({ c: d.c, sea: d.sea, veg: d.veg, atm: d.atm, uGas: d.gas ?? 0, uRelief: d.relief ?? .12, uCloudTint: d.tint ?? 0, map: rt.texture }); scene.add(g);
    const tilt = d.tilt ?? .2 + Math.random() * .2; g.rotation.z = tilt;
    const b = { d, id: d.id, ko: d.ko, r: d.r, mass: d.mass, pos: pos.clone(), vel: vel.clone(), g, u: g.userData.u, ball: g.userData.ball, rt, seed: sd, moons: [], spin: Math.random() * 6, mod: { heat: 0, water: 0, air: 0, cloud: 0 }, life: 0, seeded: false, shock: 0, crack: 0, stretch: 0, alive: true, scale: 1, sm: null, modern: 0, tr: trail(d.trail ?? d.c[1]), ti: 0, ...extra };
    if (d.ring) { b.ring = makeRing(b.u, d.ring); g.add(b.ring); if (!d.ring.dense) b.u.uRing.value = 1; }
    for (let i = 0; i < (d.moons ?? 0); i++) if (d.id !== 'earth') addMoon(b);
    fillTrail(b); W.bodies.push(b); return b;
  }
  function fillTrail(b) { // 처음에는 지나온 궤도를 거꾸로 채운다
    const a = b.tr.geometry.attributes.position, R = Math.hypot(b.pos.x, b.pos.z) || 1, w = Math.sqrt(W.gm / R ** 3) * (b.d.retro ? -1 : 1), th = Math.atan2(b.pos.z, b.pos.x);
    for (let i = 0; i < TN; i++) { const q = th - w * (TN - 1 - i) * b_dt(b); a.setXYZ(i, Math.cos(q) * R, 0, Math.sin(q) * R); } a.needsUpdate = true;
  }
  const b_dt = b => Math.min(.35, .012 * Math.max(b.pos.length(), 6));
  function removeBody(b) {
    b.alive = false; scene.remove(b.g, b.tr); b.moons.forEach(m => scene.remove(m.mesh)); b.rt.dispose(); b.tr.geometry.dispose();
    W.bodies = W.bodies.filter(x => x !== b); if (hiBody === b) hiBody = null; on('gone', b);
  }
  function spawn(d) { const a = d.a0 ?? Math.random() * 6.28, v = Math.sqrt(W.gm / d.R) * (d.retro ? -1 : 1); return addBody(d, new THREE.Vector3(Math.cos(a) * d.R, 0, Math.sin(a) * d.R), new THREE.Vector3(-Math.sin(a) * v, 0, Math.cos(a) * v)); }
  W.reset = () => { W.clouds.splice(0).forEach(h => h.dead = true); W.strike && scene.remove(W.strike.g); W.strike = null; W.theia = false; [...W.bodies].forEach(removeBody); [...W.holes].forEach(h => dropHole(h)); W.uni.planets.forEach((d, i) => { if (W.uni.solar) d.seed = 1 + i; d.a0 = 1.1 + i * 2.33; spawn(d); }); syncMoon(true); };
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
    const su = sun.userData.u; su.uCol.value.set(A.sc).lerp(c2.set(B.sc), fs); su.uHot.value.set(A.sh).lerp(c2.set(B.sh), fs); W.sunR = e.sr; W.sunPow = e.sp;
    if (W.era !== E || jump) { const prev = W.era; W.era = E; on('era', E, prev, jump); }
    if (jump && p < old) { for (const d of W.uni.planets) if (W.lost?.has(d.id) && !W.byId(d.id)) { W.lost.delete(d.id); spawn(d); } }
    if (jump) syncMoon(true); else if (idx > theia) syncMoon(false);
  };
  W.lost = new Set();
  const theia = SOLAR.eras.findIndex(e => e.ev === 'theia');
  function syncMoon(force, now) { const b = W.uni.solar && W.byId('earth'); if (!b) return; const has = b.moons.some(m => m.luna); if ((now || W.p >= theia + .35) && !has && (force || !W.theia)) { const m = addMoon(b, { r: .24, d: 2.6 }); m.luna = true; } if (W.p < theia && has) { b.moons = b.moons.filter(m => { if (m.luna) scene.remove(m.mesh); return !m.luna; }); } }
  W.syncMoon = syncMoon;

  // --- 생태 ---
  W.eco = b => {
    const base = b.d.home ? W.e : b.d.eco, big = clamp((W.sunR - 4.2) / 9), cold = W.sunPow < .3 ? .5 : 0, h2 = b.d.home ? 0 : big * clamp(1.4 - b.pos.length() / 55) - cold;
    const heat = clamp(base.heat + b.mod.heat + h2 + b.shock), water = clamp(base.water + b.mod.water) * clamp((1.02 - heat) * 7), air = clamp(base.air + b.mod.air);
    return { heat, water, air, cloud: clamp(base.cloud + b.mod.cloud, 0, 1.2) * (air > .1 ? 1 : 0) };
  };
  W.viable = b => { const e = W.eco(b); return e.water < .28 ? '물이 부족합니다' : e.air < .3 ? '대기가 부족합니다' : e.heat < .34 ? '너무 춥습니다' : e.heat > .72 ? '너무 뜨겁습니다' : ''; };
  W.creature = b => b.d.home && !b.seeded ? (b.life > .1 ? W.era.creature : null) : b.life > .25 ? (b.d.home ? (W.era.creature ?? (W.uni.solar ? 'heir' : b.d.creature)) : b.d.creature) : null;
  W.species = b => { const c = W.creature(b); return c ? GROUP[c] ?? [c] : []; };

  function look(b, dt, near) {
    const e = W.eco(b), u = b.u, k = 1 - Math.exp(-dt * 1.4), earth = !!b.d.home, bad = W.viable(b);
    const target = earth && !b.seeded ? W.e.life * (bad && W.e.life > .5 ? .3 : 1) : b.seeded && !bad ? 1 : 0;
    const was = b.life; b.life = earth && !b.seeded ? lerp(b.life, target, k) : clamp(b.life + Math.sign(target - b.life) * dt / 14, 0, 1);
    if (b.seeded && was > .05 && b.life <= .05 && bad) { b.seeded = false; on('extinct', b); }
    if (was <= .25 && b.life > .25 && b.seeded) on('alive', b);
    const t = { uWater: e.water, uLava: clamp((e.heat - .84) * 6.5), uIce: e.water > .02 ? clamp((.42 - e.heat) * 2.7) + (e.water > .3 ? .22 : .1) : 0, uCloud: Math.min(e.cloud, 1.2), uAtm: e.air, uVeg: b.d.gas ? 0 : earth && !b.seeded ? W.e.veg * clamp(b.life * 2) : b.life, uCity: earth && !b.seeded ? W.e.city : 0, uGlow: earth ? 0 : b.life, uCrack: b.crack };
    if (b.d.gas) t.uIce = 0; if (!b.sm) b.sm = { ...t };
    for (const n in t) { b.sm[n] = n === 'uCrack' ? t[n] : lerp(b.sm[n], t[n], k); u[n].value = b.sm[n]; }
    if (earth) u.uAtmC.value.set(W.atm);
    b.shock *= Math.exp(-dt * .09); if (b.shock < .01) b.shock = 0;
  }
  // 가까이 볼 때만 고해상도로 굽는다
  W.detail = b => {
    const now = Math.round(clamp(W.uni.eras[W.idx].modern) * 20) / 20, m = b?.id === 'earth' ? now : 0;
    if (b) { const key = b.seed + ':' + m; if (hiBody !== b || hiKey !== key) { if (hiBody && hiBody !== b) hiBody.u.uMap.value = hiBody.rt.texture; bakePlanet(renderer, hiRT, { kind: b.d.kind, seed: b.seed, modern: m }); b.u.uMap.value = hiRT.texture; hiBody = b; hiKey = key; if (b.modern !== m) { b.modern = m; bakePlanet(renderer, b.rt, { kind: b.d.kind, seed: b.seed, modern: m }); } } }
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
    const keep = b.moons.splice(0); const home = b.r > .3 ? reform(b) : null; fx.blast(b.pos, b.r, b.vel, c1.set(b.d.atm ?? '#88aaff').toArray(), home); on('boom', b);
    keep.slice(0, 4).forEach((m, i) => { const p = m.mesh.position.clone().setY(0); scene.remove(m.mesh); v1.copy(p).sub(b.pos).normalize(); addBody({ id: 'moon' + seed, ko: '떠돌이 위성', kind: 8, r: m.r, mass: .004, small: 1, c: ['#4a4642', '#8a857e', '#cfc9c0'], eco: { heat: .3, water: 0, air: 0, cloud: 0 }, creature: 'crystal', tag: '모행성을 잃은 위성' }, p, b.vel.clone().add(new THREE.Vector3(-v1.z, 0, v1.x).multiplyScalar(1.1))); });
    keep.slice(4).forEach(m => scene.remove(m.mesh)); removeBody(b);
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
      if (h.age > 13) { h.dead = true; W.clouds.splice(W.clouds.indexOf(h), 1); const b = h.body; b.r = Math.max(b.r, h.full * .8); const n = 1 + (Math.random() * 2.4 | 0); for (let i = 0; i < n; i++) { const m = addMoon(b); m.k = 0; if (b.id === 'earth' && !i) m.luna = true; } fx.burst(b.pos, { n: 400, speed: 2 * b.r, life: 2, size: .06 * b.r, col: [1.2, .8, .4], flat: .9, r: b.r * 1.7, base: b.vel }); on('reform', b, n); }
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
    a.r = Math.cbrt(a.r ** 3 + b.r ** 3); a.mass = M; const nm = x => x.ko.replace('떠돌이 위성', '위성'); if (b.r > .3) { a.ko = nm(a) + '·' + nm(b); a.merged = true; }
    b.moons.splice(0).forEach(m => { m.d = a.r * 1.9 + a.r * .5 * a.moons.length; if (a.moons.length < 8) a.moons.push(m); else scene.remove(m.mesh); });
    if (hiBody === b) { b.u.uMap.value = b.rt.texture; hiBody = null; } removeBody(b); on('merge', a, b); return a;
  };
  W.addMoon = b => {
    if (b.moons.length >= 7 || (b.moons.length >= 5 && !b.ring)) { const m = b.moons.reduce((a, x) => x.d < a.d ? x : a); m.fall = 1; return 'roche'; }
    const m = addMoon(b); m.grow = 0; fx.burst(b.pos, { n: 260, speed: 3 * b.r, life: 1.6, size: .07 * b.r, col: [.8, .95, 1.4], flat: .9, r: b.r * 1.6, base: b.vel }); return 'moon';
  };
  function toRing(b, m) {
    b.moons = b.moons.filter(x => x !== m); scene.remove(m.mesh);
    for (let i = 0; i < 40; i++) { const a = m.a + (Math.random() - .5) * 1.6; v1.set(Math.cos(a), 0, Math.sin(a)); fx.rock(v2.copy(b.pos).addScaledVector(v1, m.d), new THREE.Vector3(-v1.z, 0, v1.x).multiplyScalar(1.6).add(b.vel), b.r * .035, 5); }
    fx.burst(b.pos, { n: 500, speed: 1.2 * b.r, life: 3, size: .06 * b.r, col: [1, .85, .6], flat: .97, r: b.r * 1.6, base: b.vel });
    if (!b.ring) { b.ring = makeRing(b.u, { color: '#b8a894', inner: 1.35, outer: 2.05, alpha: 0 }); b.ring.userData.grow = 1; b.g.add(b.ring); b.u.uRing.value = 1; }
    on('roche', b);
  }
  W.addHole = (pos, white) => {
    const same = W.holes.filter(h => h.white === white && !h.core); if (same.length >= 2) dropHole(same[0]);
    const g = makeHole(sky.userData.cube.texture, white, steps); g.position.copy(pos); scene.add(g);
    const h = { white, pos: pos.clone(), g, u: g.userData.u, gm: white ? 24 : 34, rs: .02, R: white ? .8 : .95, ko: white ? '화이트홀' : '블랙홀', hole: true, ate: 0 };
    h.u.uC.value = h.pos; W.holes.push(h); fx.wave(pos, 16, white ? [.7, .9, 1.4] : [1.2, .6, .25], 2.2); fx.burst(pos, { n: 700, speed: white ? 12 : 5, life: 2.4, size: .16, col: white ? [.7, .9, 1.5] : [1.3, .6, .2], flat: .9, r: white ? .2 : 5 }); return h;
  };
  function dropHole(h) { scene.remove(h.g); h.g.material.dispose(); W.holes = W.holes.filter(x => x !== h); on('gone', h); }
  W.evaporate = h => { h.evap = 1; };
  // 화이트홀은 바깥에서 들어온 빛과 물질이 지평선 앞에 조금만 쌓여도 블랙홀로 무너진다
  W.turn = h => { const p = h.pos.clone(), rs = h.rs; dropHole(h); const n = W.addHole(p, false); n.rs = rs * .6; fx.burst(p, { n: 1600, speed: -7, life: 1.5, size: .16, col: [1.4, 1.1, .7], mix: [.7, .95, 1.6], r: 11, flat: .5 }); fx.wave(p, 18, [1.3, 1.1, .8], 1.4); return n; };
  // 초신성이 남긴 한가운데의 블랙홀. 별의 중력을 그대로 물려받는다
  W.core = want => { const has = W.holes.find(h => h.core); if (want && !has) { const h = W.addHole(new THREE.Vector3(), false); h.core = true; h.gm = 0; h.R = 1.5; h.ko = W.uni.star + ' 블랙홀'; } else if (!want && has) dropHole(has); };
  W.impact = (target, r, cb) => { const a = Math.random() * 6.28; W.strike = { target, r, cb, t: 0, off: new THREE.Vector3(Math.cos(a), .25, Math.sin(a)).multiplyScalar(target.r * 14), g: null };
    const s = W.strike; const mat = planetMaterial({ c: ['#3a2a22', '#6a4a38', '#a08068'], map: moonRT.texture, uRelief: .25, uLava: r > .3 ? .5 : .3 }); s.g = new THREE.Mesh(moonGeo, mat); scene.add(s.g); };

  // --- 적분 ---
  function acc(p, out, self) {
    const r2 = p.x * p.x + p.z * p.z, d = Math.sqrt(r2 + .2); out.set(p.x, 0, p.z).multiplyScalar(-W.gm / (d * d * d));
    for (const h of W.holes) { const x = h.pos.x - p.x, z = h.pos.z - p.z, q = Math.sqrt(x * x + z * z + .5); let k = h.gm * Math.min(1, h.rs / h.R) / (q * q * q); if (h.white) k *= Math.max(1 - Math.pow(3.6 * h.rs / q, 4), -5); out.x += x * k; out.z += z * k; }
    for (const b of W.bodies) { if (b === self || b.mass < .02) continue; const x = b.pos.x - p.x, z = b.pos.z - p.z, q = Math.sqrt(x * x + z * z + b.r * b.r); const k = b.mass * 1.6 / (q * q * q); out.x += x * k; out.z += z * k; }
    return out;
  }
  W.pull = (p, v, dt) => { acc(p, v2, null); v.addScaledVector(v2, dt); if (p.length() < W.sunR) return true; for (const h of W.holes) if (!h.white && p.distanceTo(h.pos) < h.rs * 1.2) return true; return false; };

  W.update = (dt, t, camera) => {
    const sdt = dt * W.slow, n = W.crunch ? 0 : Math.max(1, Math.ceil(sdt / .012)), h = sdt / n;
    if (W.crunch) for (const b of W.bodies) { const R = Math.hypot(b.pos.x, b.pos.z), a = Math.atan2(b.pos.z, b.pos.x) + dt * (1.2 + 16 * W.crunch / (1 + R * .12)), q = R * Math.exp(-dt * (.25 + 4.2 * W.crunch)); b.pos.set(Math.cos(a) * q, 0, Math.sin(a) * q); b.vel.set(0, 0, 0); b.r *= Math.exp(-dt * 1.3 * W.crunch); fx.burst(b.pos, { n: 3, speed: .8, life: .9, size: .1 * b.scale, col: [1.4, .9, .5], r: b.scale }); }
    if (W.crunch) for (const o of W.holes) { o.pos.multiplyScalar(Math.exp(-dt * 3 * W.crunch)); o.R = Math.max(.1, o.R * Math.exp(-dt * 1.4 * W.crunch)); }
    for (let s = 0; s < n; s++) {
      for (const b of W.bodies) { if (b.held) continue; let k = 1; for (const o of W.holes) if (!o.white) k = Math.min(k, clamp((b.pos.distanceTo(o.pos) - o.rs) / 5, .25, 1)); b.clock = k;
        acc(b.pos, v1, b); b.vel.addScaledVector(v1, h * .5); b.pos.addScaledVector(b.vel, h); acc(b.pos, v1, b); b.vel.addScaledVector(v1, h * .5); b.vel.y = 0; b.pos.y *= 1 - h * 2; }
    }
    if (!W.crunch) clouds(sdt);
    // 만남
    if (!W.crunch) for (const b of [...W.bodies]) {
      if (!b.alive) continue; const R = b.pos.length();
      if (b.crush) { b.crush += dt / 2.6; const k = clamp(b.crush); b.r = b.r0 * (1 - .94 * k * k); b.crack = k; b.spinK = 1 + k * 26; fx.burst(b.pos, { n: 9, speed: -2.2 * b.r0, life: .9, size: .07 * b.r0, col: [1.3, .7, .3], mix: [.6, .8, 1.5], r: b.r0 * 2.2, base: b.vel }); if (k >= 1) { const p = b.pos.clone(), m = b.mass, f = b.crushed; if (mine(b)) W.lost.add(b.id); removeBody(b); const h = W.addHole(p, false); h.gm = 16 + m * 45; h.R = .55 + Math.cbrt(m) * .7; h.ko = b.ko + ' 블랙홀'; f?.(h); continue; } }
      if (b.dying) { b.dying += dt; b.crack = clamp(b.dying / 1.3); fx.burst(b.pos, { n: 6, speed: 2 * b.r, life: 1, size: .06 * b.r, col: [1.4, .5, .1], r: b.r, base: b.vel }); if (b.dying > 1.35) { boom(b); continue; } }
      if (R < W.sunR + b.r * .3 && !b.held) { fx.burst(b.pos, { n: 700, speed: 9, life: 2.4, size: .2, col: [1.6, .8, .3], r: b.r }); if (mine(b)) W.lost.add(b.id); removeBody(b); on('sun', b); continue; }
      if (R > 170 && !b.held) { on('escape', b); removeBody(b); continue; }
      b.stretch = 0;
      for (const o of W.holes) { const d = b.pos.distanceTo(o.pos);
        if (o.white) { continue; }
        if (d < 12 && !b.near) { b.near = 1; on('near', b, o); }
        if (d < 7) { b.stretch = clamp((7 - d) / 6) * 1.1; b.toHole = o; if (!b.held) { b.vel.multiplyScalar(1 - dt * .55); b.vel.addScaledVector(v1.copy(o.pos).sub(b.pos).normalize(), dt * 5); fx.burst(b.pos, { n: 5, speed: 1, life: 1.4, size: .08 * b.r, col: [1.3, .6, .2], r: b.r, base: v1.multiplyScalar(6) }); } }
        if (d < o.rs * 1.25 + b.r * .3 && !b.held) { const w = W.holes.find(x => x.white);
          if (w) { const a = Math.random() * 6.28; b.pos.set(w.pos.x + Math.cos(a) * 2.6, 0, w.pos.z + Math.sin(a) * 2.6); b.vel.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(5.5); b.near = 0; fx.wave(w.pos, 12, [.7, .9, 1.5], 1.8); fx.burst(w.pos, { n: 800, speed: 10, life: 2.5, size: .15, col: [.7, .95, 1.6], flat: .8 }); fillFlat(b); on('worm', b, w); }
          else { o.ate++; o.gm += b.mass * 22 + 1.5; o.R = Math.min(2.2, o.R + .12 + b.mass * .4); fx.wave(o.pos, 10, [1.3, .6, .2], 1.5); if (mine(b)) W.lost.add(b.id); removeBody(b); on('eaten', b, o); }
          break; }
      }
      if (!b.alive) continue;
      for (const c of W.bodies) { if (c === b || !c.alive || !b.alive) continue; const d = b.pos.distanceTo(c.pos);
        if (d < (b.r + c.r) * .92 && !b.held && !c.held && !b.crush && !c.crush && W.uni.twist.anti && !b.dying && !c.dying) { v1.copy(b.pos).lerp(c.pos, .5); const k = b.r + c.r; fx.wave(v1, k * 15, [.55, .5, .8], 2.4); fx.burst(v1, { n: 1800, speed: 16, life: 2.6, size: .16 * k, col: [1.5, 1.4, 1.8], mix: [1.6, 1.2, .7], r: k * .4 }); for (const o of [b, c]) { if (mine(o)) W.lost.add(o.id); removeBody(o); } on('annihil', b, c); break; }
        if (d < (b.r + c.r) * .92 && !b.held && !c.held && !b.crush && !c.crush) { const rel = v1.copy(b.vel).sub(c.vel).length(); if (rel > 9.5 && Math.min(b.r, c.r) > .3 && !b.pulling && !c.pulling) { on('smash', b, c); W.explode(b.r < c.r ? b : c, 1); (b.r < c.r ? b : c).dying = 1.3; (b.r < c.r ? c : b).shock = .8; b.vel.lerp(c.vel, .2); } else if (!b.dying && !c.dying) W.merge(b, c); break; }
        if (b.pulling === c) { v1.copy(c.pos).sub(b.pos); const l = v1.length(); b.vel.lerp(v1.multiplyScalar((5 + l * .8) / l).add(c.vel), 1 - Math.exp(-dt * 3)); }
        if (b.r < c.r * .32 && d < c.r * 2.1 && !b.held && !b.pulling && b.small !== 0 && b.d.small) { W.bodies.includes(b) && addMoonFrom(c, b); break; } }
    }
    if (W.strike) { const s = W.strike; s.t += dt / 2.6; const b = s.target; if (!b.alive || s.t >= 1) { scene.remove(s.g); W.strike = null; if (b.alive) { fx.wave(b.pos, b.r * 7, [1, .55, .28], 2.2); fx.burst(b.pos, { n: 900, speed: 7, life: 3.5, size: .1, col: [1.5, .6, .2], mix: [1.4, 1.1, .7], base: b.vel, r: b.r * .8 }); s.cb(b); } }
      else { const k = 1 - s.t; s.g.position.copy(b.pos).addScaledVector(s.off, k * k * .3 + k * .7); s.g.scale.setScalar(s.r); s.g.rotation.y += dt; fx.burst(s.g.position, { n: 8, speed: 1, life: 1.2, size: s.r * .22, col: [1.4, .6, .2], r: s.r * .6, base: b.vel }); shade(s.g, s.g.position, s.r); } }
    for (const b of W.bodies) {
      look(b, dt); b.spin += dt * b.d.spin * (b.clock ?? 1) * 1.3 * (b.spinK ?? 1) * (1 - (b.still ?? 0)); b.still = Math.max(0, (b.still ?? 0) - dt * .6); b.scale = lerp(b.scale, b.r, 1 - Math.exp(-dt * 2.4));
      const g = b.g; g.position.copy(b.pos); b.ball.rotation.y = b.spin; const sc = b.scale * W.vis; g.scale.setScalar(Math.max(sc, 1e-4)); b.tr.material.uniforms.uA.value = .5 * W.vis * (1 - W.crunch);
      if (b.stretch > .02 && b.toHole) { const a = Math.atan2(b.toHole.pos.z - b.pos.z, b.toHole.pos.x - b.pos.x); g.rotation.set(0, -a, 0); g.scale.set(b.scale * (1 + b.stretch * 2.2), b.scale * (1 - b.stretch * .55), b.scale * (1 - b.stretch * .55)); } else g.rotation.set(0, 0, b.d.tilt ?? .3);
      g.updateMatrixWorld(true); shade(b.ball, b.pos, b.scale); b.u.uRingN.value.set(0, 1, 0).applyEuler(g.rotation);
      if (b.ring?.userData.grow) { const a = b.ring.material.uniforms.uAlpha; a.value = Math.min(1, a.value + dt * .25); }
      b.ti += sdt; if (b.ti > b_dt(b) || b.held) { b.ti = 0; const a = b.tr.geometry.attributes.position; a.array.copyWithin(0, 3); a.setXYZ(TN - 1, b.pos.x, b.pos.y, b.pos.z); a.needsUpdate = true; }
      for (const m of [...b.moons]) { if (m.fall) { m.d -= dt * b.r * .8; if (m.d < b.r * 1.55) { toRing(b, m); continue; } } m.k = Math.min(1, m.k + dt * .8); m.a += sdt * 1.5 * Math.pow(m.d / b.r / 2, -1.5); const y = Math.sin(m.a) * m.inc; m.mesh.position.set(b.pos.x + Math.cos(m.a) * m.d, b.pos.y + y * m.d, b.pos.z + Math.sin(m.a) * m.d); m.mesh.scale.setScalar(Math.max(m.r * m.k * W.vis * (1 - W.crunch), 1e-4)); m.mesh.rotation.y = -m.a; shade(m.mesh, m.mesh.position, m.r); }
    }
    for (const o of [...W.holes]) { if (o.evap) { o.R -= dt * .55; fx.burst(o.pos, { n: 14, speed: 8, life: 1.2, size: .1, col: [1, 1, 1.4], r: o.rs }); if (o.R < .06) { fx.wave(o.pos, 22, [1.4, 1.4, 1.6], 1.6); fx.burst(o.pos, { n: 1200, speed: 18, life: 2, size: .16, col: [1.3, 1.3, 1.6] }); dropHole(o); on('evap', o); continue; } }
      o.rs = lerp(o.rs, o.R, 1 - Math.exp(-dt * (o.evap ? 9 : 2.2))); o.g.position.copy(o.pos); o.g.scale.setScalar(o.rs * 14.2); o.u.uRs.value = o.rs; o.u.uTime.value = t;
      if (o.white) for (let i = dt * 120 * W.slow; i > 0; i--) if (Math.random() < i) { // 솟는 물질: 대부분은 원반을 따라 풀려 나가고 일부는 위아래로 뿜는다
        const a = Math.random() * 6.28, up = Math.random() < .28 ? Math.sign(Math.random() - .5) : 0, w = Math.random(); v1.set(Math.cos(a), 0, Math.sin(a)); v2.copy(o.pos).addScaledVector(v1, up ? o.rs * .25 : o.rs * 1.1); if (up) v2.y += up * o.rs; v1.multiplyScalar(up ? .8 : 6 + 5 * w); v1.y = up ? up * (9 + 8 * w) : (Math.random() - .5) * 2.4; if (!up) { v3.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(-3.4); v1.add(v3); } fx.emit(v2, v1.clone(), w > .82 ? [1.7, 1.2, .6] : [.55, .85, 1.6], 1.6 + w * 1.3, .07 + .1 * w); } }
    const su = sun.userData; su.u.uTime.value = t; const cr = W.crunch, sR = Math.max(lerp(W.sunR, 1.1, cr) * W.glow, .02); su.u.uR.value = sR; su.u.uPow.value = lerp(W.sunPow, 2.4, cr * cr) * Math.min(1, W.glow) * (1 + W.flare * 3); if (cr) { su.u.uHot.value.lerp(c2.setRGB(1, 1, 1), cr * .1); su.u.uCol.value.lerp(c2.setRGB(1, .8, .5), cr * .1); } su.ball.scale.setScalar(sR); su.look?.(t, W, sR); sun.updateMatrixWorld(true);
    c1.copy(su.u.uHot.value).lerp(c2.setRGB(1, 1, 1), .35); const br = Math.min(1, W.glow) * lerp(W.sunPow, 1.2, cr) * (W.sunR > 6 ? 1.35 : 1) * (W.sunR < 1 && W.uni.type !== 'pulsar' ? .5 : 1); SUN.col.copy(c1).multiplyScalar(br * 1.85);
  };
  function addMoonFrom(c, b) { const p = b.pos.clone(); removeBody(b); if (c.moons.length > 7) return; const m = addMoon(c, { r: b.r, d: Math.max(p.distanceTo(c.pos), c.r * 1.8), a: Math.atan2(p.z - c.pos.z, p.x - c.pos.x) }); m.k = 1; on('capture', c); }
  function fillFlat(b) { const a = b.tr.geometry.attributes.position; for (let i = 0; i < TN; i++) a.setXYZ(i, b.pos.x, 0, b.pos.z); a.needsUpdate = true; }
  function shade(mesh, pos, r) { mesh.updateMatrixWorld(true); const u = mesh.material.uniforms; u.uRot.value.setFromMatrix4(mesh.matrixWorld); const e = u.uRot.value.elements; for (let c = 0; c < 3; c++) { const l = Math.hypot(e[c * 3], e[c * 3 + 1], e[c * 3 + 2]) || 1; for (let k = 0; k < 3; k++) e[c * 3 + k] /= l; } u.uCenter.value.copy(pos); u.uRadius.value = r; }
  return W;
}
