// 위성의 걸음과 속. 행성의 적도를 따라 돌고, 가까울수록 빨리 돌고, 당겨질수록 속이 달아오르고, 때가 되면 멀어지거나 떨어진다.
import * as THREE from 'three';
import { MOONS } from './data.js';
import { bakeMoon, moonMaterial, makePlume, makeMist, makePath, lump, BALL, PLUMES, FACES, TINT } from './gfx/moon.js';
import { makeAir, makeRing } from './gfx/planet.js';
import { cubeTarget } from './gfx/bake.js';

const { PI, min, max, abs, pow, sqrt, log, log2, exp, sin, cos, sign, random } = Math, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ramp = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// 짝지은 두 눈금. 표의 바깥으로는 마지막 기울기대로 이어진다
const along = (T, x, a = 0, b = 1) => { let i = 1; while (i < T.length - 1 && x > T[i][a]) i++; const p = T[i - 1], q = T[i]; return p[b] + (q[b] - p[b]) * (x - p[a]) / (q[a] - p[a]); };
const ROCHE = 1.55, HOLD = 5.1, STEP = .75; // 행성 반지름의 몇 배보다 가까우면 찢기고, 멀면 놓치는지. 한 번에 당기는 몫
const GIRTH = { earth: .6378, mars: .339, jupiter: 7.149, saturn: 6.027, uranus: 2.556, neptune: 2.476 }, MASS = { earth: 1, mars: .107, jupiter: 317.8, saturn: 95.2, uranus: 14.5, neptune: 17.1 }; // 실제 반지름(만 km)과 질량(지구의 배수)
const TURN = { mars: 24.66, jupiter: 9.93, saturn: 10.66, uranus: 17.24, neptune: 16.11 }; // 실제 하루의 길이(시간)
const SEC = { earth: 7.5 / 27.3217, mars: 4.6 / .31891, jupiter: 5.2 / 1.769138, saturn: 4 / .942422, uranus: 6 / 1.413479, neptune: 12 / 5.876854 }; // 실제 하루를 화면의 몇 초로 볼지
// 달까지의 거리(만 km)와 지구의 하루(시간). 바다가 끓어 마르면 제동도 멎는다
const LUNA = [[-45.2, 2.6], [-45, 9], [-44, 17], [-38, 25], [-32, 26.9], [-24.6, 32.2], [-6.2, 37], [0, 38.44], [2.5, 39.4], [11, 42.4], [77, 43]], DAYS = [[-45.7, 5], [-45, 6], [-44, 9], [-38, 12], [-32, 13], [-24.6, 17], [-6.2, 21.9], [0, 24], [2.5, 25.4], [11, 30], [77, 30.5]];
// 저절로 가라앉아 찢기는 위성: 찢기는 때와 그 고리가 흩어지는 때(억 년), 고리의 빛깔
const DOOM = { phobos: { at: .43, end: 1.4, ring: { color: '#8a7460', inner: 1.35, outer: 1.95, dense: .7 } }, triton: { at: 36, end: 1e9, ring: { color: '#d8c0b4', inner: 1.35, outer: 2.35, dense: 1.1 } } };
const DENT = { phobos: [[new THREE.Vector3(-.32, .05, .95).normalize(), .42, .17], [new THREE.Vector3(.7, -.5, -.4).normalize(), .3, .07], [new THREE.Vector3(-.5, .75, -.3).normalize(), .26, .06]], deimos: [[new THREE.Vector3(.2, -.95, .2).normalize(), .8, .13]] }, STONE = [1.12, .86, .97];
const rough = (id, n) => lump(MOONS[id]?.dim ? id : 'stone', MOONS[id]?.dim ?? STONE, DENT[id] ?? DENT.deimos, n);
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();

export function makeMoons({ W, scene, fx, on, renderer, shade, removeBody }, low) {
  const M = { gone: new Set(), sel: null }, maps = new Map(), mists = new Map(), RULE = {};
  // 멀리서는 점으로 보이므로 작게 구워 두고, 처음 다가갈 때 한 틱에 하나씩 곱게 다시 굽는다
  M.skin = (face, seed = FACES.indexOf(face)) => { const k = face + seed; if (!maps.has(k)) { const rt = cubeTarget(40); bakeMoon(renderer, rt, face, seed); maps.set(k, rt); } return maps.get(k); };
  function fine(face, seed) {
    const k = face + seed, old = maps.get(k); if (!old || old.fine) return; const rt = cubeTarget(low ? 128 : 192); bakeMoon(renderer, rt, face, seed); rt.fine = 1; maps.set(k, rt);
    const swap = (o, u) => { if (o.rt !== old) return; if (u.uMap.value === old.texture) u.uMap.value = rt.texture; o.rt = rt; }; for (const b of W.bodies) { swap(b, b.u); for (const m of b.moons) swap(m, m.u); } old.dispose();
  }

  M.polish = b => { for (const m of b.moons) fine(m.face, m.seed); };

  // --- 화면의 거리와 실제 거리 ---
  const mine = b => W.uni.solar && GIRTH[b.id], girth = b => b.crush ? b.r0 : b.r, tribe = id => Object.values(MOONS).filter(m => m.of === id).sort((a, b) => a.at - b.at);
  const rule = id => RULE[id] ??= [[ROCHE * .97, 2.1 * GIRTH[id]], ...tribe(id).map(m => [m.at, m.km])].map(p => p.map(log));
  M.km = (b, d) => { const x = d / girth(b); return mine(b) ? exp(along(rule(b.id), log(x))) : 13 * x * girth(b) / .88; };
  M.far = (b, km) => (mine(b) ? exp(along(rule(b.id), log(km), 1, 0)) : km / 13 / girth(b) * .88) * girth(b);
  M.day = (b, d) => { const km = M.km(b, d); if (!mine(b)) return 27.32 * pow(km / 38.4, 1.5) / sqrt(b.mass / .07); const k = tribe(b.id)[0]; return abs(k.day) * pow(km / k.km, 1.5) / sqrt(b.mass / b.d.mass); };
  const home = (b, m) => m.s && m.s.of === b.id && W.uni.solar, kept = (b, m) => home(b, m) && abs(m.d / (m.s.at * b.r) - 1) < 2e-3 && abs(b.mass / b.d.mass - 1) < .01;
  M.speed = (b, m) => (mine(b) ? TAU / SEC[b.id] / (kept(b, m) ? abs(m.s.day) : M.day(b, m.d)) : 1.5 * pow(m.d / girth(b) / 2, -1.5)) * m.dir;
  // 때에 따라 저절로 바뀌는 거리. 조석력은 가까울수록 가팔라 마지막에는 곤두박질친다
  const drift = (id, y) => id === 'luna' ? along(LUNA, y) : DOOM[id] ? MOONS[id].km * pow(max(1 - y / DOOM[id].at, 1e-4), 2 / 13) : MOONS[id].km;
  // 한 바퀴 도는 날수, 땅에서 본 크기(우리 달을 1로), 그 하늘을 옮겨 가는 빠르기(우리 달을 1로)
  M.period = (b, m) => kept(b, m) ? abs(m.s.day) : M.day(b, m.d);
  M.sight = (b, m) => { if (!mine(b)) return { r: m.r * m.k / m.d / .0923, w: pow(m.d / girth(b) / 2, -1.5) / .557 }; const G = GIRTH[b.id], rk = m.s?.rk ?? m.r / girth(b) * G * (b.d.gas ? 2e3 : 1e4); return { r: 2 * rk * m.k / ((M.km(b, m.d) - G) * 1e4) / .00904, w: (b.id === 'earth' ? 27.3217 : 7) / M.period(b, m) * (M.hours(b) || TURN[b.id]) / 24 * m.dir * ((b.d.spin ?? 1) < 0 ? -1 : 1) }; };
  M.hours = b => W.uni.solar && b.id === 'earth' ? along(DAYS, W.y) : 0;
  // 빈 자리 가운데 가장 넓은 곳
  const gap = b => { const L = b.moons.map(m => m.d / b.r), lo = b.ring ? 2.55 : 1.85; let best = -1, at = lo; for (let x = lo; x < 4.6; x += .1) { const q = min(...L.map(y => abs(log(y / x))), .3) - (x - lo) * .02 + random() * .02; if (q > best) { best = q; at = x; } } return at * b.r; };
  // 별빛만으로 데워졌을 때의 온도(K)에 조석력이 주무르는 열을 더한다
  M.temp = (b, m) => pow(pow(W.moonK(m.s?.t ?? -120, b.R0, Math.hypot(b.pos.x, b.pos.z)), 4) + pow(90 * pow(max(0, m.q - (m.s?.hot ?? .02)), .4), 4), .25) + 170 * (m.hurt ?? 0);
  const stir = (b, m) => { const s = m.s; return min(900, s ? s.hot * pow((MASS[b.id] ?? 20) / MASS[s.of], 2.5) * pow(s.km / M.km(b, m.d), 7.5) : .02 * pow(m.d0 / m.d, 9)) * m.ecc; };

  // --- 낳고 거두기 ---
  M.add = (b, o = {}) => {
    const s = MOONS[o.id], n = b.moons.length, big = b.d.gas, face = o.face ?? s?.face ?? (s ? o.id : ['ice', 'rock', 'callisto', 'europa', 'ganymede', 'io', 'titan', 'triton'][(big ? (b.seed * 7 + n * 5) % 8 : (b.seed + n) % 2) | 0]);
    if (s) for (const c of [...W.bodies]) { if (c.d.moon === o.id) removeBody(c); else c.moons = c.moons.filter(x => x.id !== o.id || M.drop(x)); } const seed = o.seed ?? s?.seed ?? FACES.indexOf(face), rt = M.skin(face, seed), hazy = face === 'titan', mat = moonMaterial({ map: rt.texture, face, relief: s?.relief ?? .2, haze: hazy ? .97 : 0, atm: '#d9862f' }), u = mat.uniforms, stone = face === 'rubble';
    const far = stone ? rough(o.id, 40) : BALL[0], mesh = new THREE.Mesh(far, mat); scene.add(mesh);
    const m = { host: b, id: o.id, s, face, seed, stone, rt, u, mesh, pos: mesh.position, vel: new THREE.Vector3(), r: o.r ?? s?.r ?? min(b.r * (.1 + random() * .1), .36), d: o.d ?? (s && s.of === b.id && W.uni.solar ? M.far(b, drift(o.id, W.y)) : gap(b)), a: o.a ?? s?.a ?? random() * TAU, inc: o.inc ?? s?.inc ?? (random() - .5) * .12, k: 0, q: s?.hot ?? .02, ecc: 1, luna: o.id === 'luna', ko: s?.ko ?? o.ko ?? `${b.ko} ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][n] ?? 'X'}`, mine: !!o.mine };
    m.dir = o.dir ?? (s?.day < 0 ? -1 : 1) * ((b.d.spin ?? 1) < 0 ? -1 : 1); m.d0 = m.d; m.far = far; m.vents = PLUMES[face]; if (hazy) { m.air = makeAir(u); mesh.add(m.air); u.uAtm.value = 1.15; } u.uHeat.value = face === 'io' ? 1 : 0;
    m.path = makePath(TINT[face]); scene.add(m.path); m.b = Object.defineProperty({}, 'pos', { get: () => m.pos }); set(m, b); b.moons.push(m); return m;
  };
  function set(m, b) { m.host = b; const u = m.u; u.uHostP.value = b.pos; u.uHostC.value.copy(b.u.uC1.value); if (!b.d.gas) u.uHostC.value.lerp(c1.setRGB(.42, .5, .6), .55); m.q1 = null; }
  M.drop = m => { scene.remove(m.mesh, m.path); if (m.plume) { scene.remove(m.plume); m.plume.geometry.dispose(); m.plume.material.dispose(); } m.air?.material.dispose(); m.mesh.material.dispose(); m.path.material.dispose(); m.off = true; if (hi === m) hi = null; };
  M.lose = (b, m) => { if (m.id) M.gone.add(m.id); if (m.luna) b.bare = true; };
  // 다른 행성이 위성을 가로챈다
  M.give = (m, a, b, d, th) => { delete m.beat; a.moons = a.moons.filter(x => x !== m); M.lose(a, m); m.d = max(d, b.r * 1.9); m.to = 0; m.a = th; m.mine = true; m.inc = (random() - .5) * .5; b.moons.push(m); set(m, b); if (home(b, m)) { M.gone.delete(m.id); if (m.luna) b.bare = false; } };
  // 손아귀에서 놓아 준다. 이제부터 홀로 별을 도는 천체를 돌려준다
  M.cut = (m, s = .9) => { const b = m.host; b.moons = b.moons.filter(x => x !== m); return W.free(b, m, s); };
  // 끌려 온 위성이 다른 위성의 길에 들면 언젠가 부딪혀 한 덩이가 되고, 그 열로 땅이 녹는다
  function crash() {
    for (const b of W.bodies) for (let i = 0; i < b.moons.length; i++) for (let j = i + 1; j < b.moons.length; j++) {
      let p = b.moons[i], q = b.moons[j]; if (!p.mine && !q.mine || p.k < .9 || q.k < .9 || p.fall || q.fall || abs(p.d - q.d) > p.r + q.r || p.pos.distanceTo(q.pos) > p.r + q.r) continue; if (p.r < q.r) [p, q] = [q, p];
      const at = v1.copy(p.pos).lerp(q.pos, p.r / (p.r + q.r)).clone(); fx.burst(at, { n: 700, speed: 4 * sqrt(p.r), life: 2.4, size: .16 * p.r, col: [1.5, .7, .25], mix: [.8, .9, 1.4], r: q.r, base: p.vel }); fx.wave(at, p.r * 9, [1.3, .8, .4], 1.4); for (let n = 0; n < 26; n++) fx.rock(at.clone(), new THREE.Vector3().randomDirection().multiplyScalar(1.2 + random() * 1.6).add(p.vel), q.r * (.08 + .16 * random()), 5);
      b.moons = b.moons.filter(x => x !== q); M.lose(b, q); M.drop(q); p.r = Math.cbrt(p.r ** 3 + q.r ** 3); p.hurt = min(6, 9 * q.r / p.r); on('crash', b, p, q); return;
    }
  }
  M.rough = d => rough(d.moon, 96);
  M.has = id => W.bodies.some(b => b.d.moon === id || b.moons.some(m => m.id === id));

  // 거리를 조금씩 바꾼다. k 가 1보다 작으면 당기고 크면 민다
  M.shift = (m, k) => { const b = m.host, d = m.to || m.d; m.mine = true; m.ecc = max(m.ecc, 1); let to = M.far(b, M.km(b, d) * k); const h = m.s && home(b, m) ? M.far(b, m.s.km) : 0; if (h && abs(to / h - 1) < .012) to = h; m.to = to; return to < ROCHE * girth(b) ? 'roche' : to > HOLD * girth(b) ? 'loose' : ''; };

  // --- 걸음 ---
  // 길 위의 한 점과 거기서 나아가는 쪽
  M.spot = (b, m, a, p, v) => { const q = seat(b, m); p.set(cos(a), 0, sin(a)).applyQuaternion(q); v?.set(-sin(a), 0, cos(a)).applyQuaternion(q); };
  const seat = (b, m) => { q1.setFromAxisAngle(Z, m.luna ? 0 : b.d.tilt ?? .3); if (m.inc) q1.multiply(q2.setFromAxisAngle(X, m.inc)); return q1; };
  M.step = (b, dt, sdt) => {
    const R = girth(b);
    for (const m of [...b.moons]) {
      if (m.fall) { m.d -= dt * b.r * .8; if (m.d < ROCHE * R) { if (!m.doom) M.lose(b, m); W.toRing(b, m); continue; } }
      else if (m.to) { m.d += (m.to - m.d) * (1 - exp(-dt * 1.3)); if (abs(m.to / m.d - 1) < .002) { m.d = m.to; m.to = 0; } if (m.d < ROCHE * R) m.fall = 1; if (m.d > HOLD * R) { on('leave', b, m, M.cut(m)); continue; } }
      else if (!m.mine && home(b, m)) m.d += (M.far(b, drift(m.id, W.y)) - m.d) * (1 - exp(-dt * 3));
      m.k = min(1, m.k + dt * .8); if (m.hurt) m.hurt = m.hurt < .02 ? 0 : m.hurt * exp(-dt * .12); m.a += sdt * M.speed(b, m); const q = seat(b, m), old = v1.copy(m.pos), had = m.set; m.set = 1;
      m.pos.set(cos(m.a) * m.d, 0, sin(m.a) * m.d).applyQuaternion(q).add(b.pos); if (had && sdt > 1e-5) m.vel.copy(m.pos).sub(old).divideScalar(sdt);
      m.scale = m.r * m.k; m.mesh.scale.setScalar(max(m.scale * W.vis * (1 - W.crunch), 1e-4)); m.mesh.quaternion.copy(q).multiply(q2.setFromAxisAngle(Y, -m.a)); shade(m.mesh, m.pos, m.scale); m.u.uHostR.value = b.scale;
      const e = W.eye?.distanceTo(m.pos) ?? 99, near = e < m.r * 30; if (near !== !!m.near) { m.near = near; m.mesh.geometry = near ? m.stone ? rough(m.id, 96) : BALL[1] : m.far; }
      if (!m.rt.fine && !M.baked && e < m.r * 300) { M.baked = 1; fine(m.face, m.seed); } feel(b, m, dt); bloom(m, e);
    }
  };
  // 속의 열과 온도가 겉모습을 바꾼다. 끌려온 길은 길쭉해 세게 주물러지지만, 박자를 맞춰 당기는 이웃이 없으면 차츰 동그래져 열도 식는다
  function feel(b, m, dt) {
    const keep = m.beat ?? (!m.mine || kept(b, m)), was = m.ecc; m.ecc += ((keep ? 1 : .03) - m.ecc) * (1 - exp(-dt * (keep ? .35 : .035))); if (m.beat === false && was > .4 && m.ecc <= .4) on('hush', b, m);
    const q = stir(b, m), k = 1 - exp(-dt * .9); m.q += (q - m.q) * k; const T = m.T = M.temp(b, m); face(m, T, m.q, k); const sea = m.u.uMelt.value * (1 - m.u.uDry.value);
    if (sea > .5 && !m.sea) { m.sea = 1; on('thaw', b, m); } if (sea < .2) m.sea = 0;
  }
  function face(m, T, q, k, wet = 0, fire = 0) {
    const u = m.u, ice = m.s ? m.s.ice : ['ice', 'europa', 'ganymede', 'callisto', 'titan', 'triton', 'enceladus'].includes(m.face), rock = min(q, 1.2) + .45 * log2(max(1, q)) + (m.hurt ?? 0), go = (n, to) => { u[n].value += (to - u[n].value) * k; }, thaw = ramp(246, 288, T);
    go('uMelt', max(ice ? thaw : 0, wet * thaw)); go('uDry', ice ? ramp(395, 560, T) * (1 - wet) : 0); go('uHeat', (m.face === 'io' ? rock : ice ? m.hurt ?? 0 : q > .3 || m.hurt ? rock : 0) + clamp((T - 700) / 110, 0, 5) + fire); if (m.face === 'titan') go('uHaze', .97 * (1 - .8 * ramp(170, 285, T)));
  }
  function bloom(m, e) {
    const L = m.vents; if (!L) return; const on = e < m.r * 110; if (on && !m.plume) { m.plume = makePlume(m.u, m.face, L); scene.add(m.plume); } if (!m.plume) return; m.plume.visible = on && W.vis > .9 && !W.crunch;
    const q = m.q, t = W.time, sea = 1 - m.u.uMelt.value; m.plume.userData.a.value = m.face === 'io' ? pow(min(q, 1), .7) * (1 + .22 * log2(max(1, q))) : m.face === 'europa' ? sea * (.5 * ramp(.2, .9, sin(t * .23) + .3 * sin(t * .61)) * ramp(.02, .2, q) + .6 * log2(1 + max(0, q - .3))) : m.face === 'triton' ? .8 * sea * (.6 + .4 * sin(t * .4)) : sea * min(1.7, pow(q / .45, .6)) * (.85 + .15 * sin(t * .5));
  }

  // --- 함께 얽힌 것들 ---
  const pick = (b, id) => { const m = b.moons.find(x => x.id === id); return m && !m.fall && !m.to ? m : null; }, two = (b, i, j) => { const p = pick(b, i), q = pick(b, j); return !!p && !!q && abs(M.day(b, q.d) / M.day(b, p.d) / 2 - 1) < .03; };
  function mist(b, key, color, w, A, dt, m) {
    let o = mists.get(key); if (!o) { if (A < .01) return; o = makeMist(b.u, color, 1.35, 5); mists.set(key, o); scene.add(o); } const u = o.userData.u; if (o.b !== b) { o.b = b; for (const n of ['uCenter', 'uRadius', 'uSun', 'uSunCol', 'uRingN', 'uOcc']) u[n] = b.u[n]; o.material.uniforms = u; }
    u.uA.value += (A - u.uA.value) * (1 - exp(-dt * (A > u.uA.value ? .5 : .16))); if (m) { u.uAt.value = m.d / girth(b); u.uPh.value = m.a; } u.uW.value = w; o.visible = u.uA.value > .01 && W.vis > .5; o.position.copy(b.pos); o.quaternion.setFromAxisAngle(Z, b.d.tilt ?? .3); o.scale.setScalar(max(girth(b) * W.vis * (1 - W.crunch), 1e-4));
  }
  M.update = (dt, sdt) => {
    M.baked = 0; M.gap = 0; if (!W.crunch) crash();
    if (W.uni.solar) {
      const J = W.byId('jupiter'), S = W.byId('saturn'); M.beat = 0;
      if (J) { const a = two(J, 'io', 'europa'), c = two(J, 'europa', 'ganymede'), io = J.moons.find(m => m.id === 'io'), eu = J.moons.find(m => m.id === 'europa'); M.beat = a && c;
        if (io) io.beat = a; if (eu) eu.beat = a || c;
        mist(J, 'io', [.9, .42, .12], .2, io && !io.fall ? .55 * min(io.q, 2) : 0, dt, io); } else if (mists.get('io')) mists.get('io').visible = false;
      if (S) { const e = S.moons.find(m => m.id === 'enceladus'); mist(S, 'ice', [.5, .72, 1], .42, e && !e.fall ? min(e.q / .45, 1.6) * (1 - e.u.uMelt.value) : 0, dt, e);
        const g = S.ring?.material.uniforms.uGap, m = pick(S, 'mimas'); if (g) { const open = m && abs(m.d / S.r / 2.5 - 1) < .04 && W.y < .4 ? 1 : 0; g.value += clamp(open - g.value, -dt * .09, dt * .09); M.gap = open && g.value > .9; } } else if (mists.get('ice')) mists.get('ice').visible = false;
    } else for (const o of mists.values()) o.visible = false;
    const f = M.sel, h = f?.host ?? f; for (const b of W.bodies) for (const m of b.moons) { const A = m.path.userData.u.uA; A.value += ((h === b ? f === m ? .5 : .26 : 0) - A.value) * (1 - exp(-dt * 2.2)); m.path.visible = A.value > .004; if (!m.path.visible) continue; m.path.position.copy(b.pos); m.path.quaternion.copy(seat(b, m)); m.path.scale.setScalar(m.d); m.path.userData.u.uPh.value = m.a; m.path.userData.u.uDir.value = m.dir; }
    // 홀로 떠도는 위성은 주물러 줄 행성이 없어 속이 식고, 햇빛만으로 얼거나 녹는다
    for (const b of W.bodies) { if (!b.d.face) continue; if (!b.rt.fine && !M.baked && W.eye?.distanceTo(b.pos) < b.r * 300) { M.baked = 1; fine(b.d.face, b.d.fs); } const e = W.eco(b), T = W.moonK(b.d.t0 ?? -120, b.R0, Math.hypot(b.pos.x, b.pos.z)); b.q = (b.q ?? 1) * exp(-dt * .25); b.u.uHostP.value.set(0, 1e4, 0); face({ u: b.u, face: b.d.face, s: MOONS[b.d.moon] }, T, b.d.face === 'io' ? b.q : 0, 1 - exp(-dt * .9), clamp(e.water * 1.4), b.shock * 4); }
  };

  // --- 때맞춰 일어나는 일 ---
  // 시간을 되돌리면 부서지거나 고리가 된 위성도 제 행성에 돌아온다
  M.back = () => { if (!W.uni.solar) return; for (const id of [...M.gone]) { const b = W.byId(MOONS[id].of); if (M.has(id) || !b) continue; M.gone.delete(id); if (id === 'luna') b.bare = false; else { M.add(b, { id }).k = 1; if (b.ring?.userData.of === id) unring(b); } } };
  const unring = b => { b.g.remove(b.ring); b.ring.geometry.dispose(); b.ring.material.dispose(); b.ring = null; b.u.uRing.value = 0; };
  M.sync = jump => {
    if (!W.uni.solar) return; const y = W.y;
    for (const id in DOOM) {
      const D = DOOM[id], b = W.byId(MOONS[id].of); if (!b) continue; const m = b.moons.find(x => x.id === id), late = y >= D.at, own = b.ring?.userData.of === id;
      if (late && m && !m.mine) { if (jump) { b.moons = b.moons.filter(x => x !== m); M.drop(m); if (y < D.end && !b.ring) M.ring(b, id, 1); } else if (!m.fall) { m.fall = 1; m.doom = 1; } }
      else if (late && jump && !m && !b.ring && y < D.end && !M.gone.has(id) && !M.has(id)) M.ring(b, id, 1);
      if (own && (y >= D.end || (jump && !late))) { if (jump) unring(b); else b.ring.userData.fade = 1; }
      if (jump && !late && !M.gone.has(id) && !M.has(id)) M.add(b, { id }).k = 1;
    }
    if (jump) for (const b of W.bodies) for (const m of b.moons) if (!m.mine && home(b, m)) m.d = M.far(b, drift(m.id, y));
  };
  M.ring = (b, id, a = 0) => { const o = DOOM[id]?.ring ?? { color: id ? '#' + c1.set(TINT[MOONS[id].face ?? id]).lerp(c2.set('#b8a894'), .4).getHexString() : '#b8a894', inner: 1.28, outer: 1.7, dense: 1 }; b.ring = makeRing(b.u, { ...o, alpha: a }); Object.assign(b.ring.userData, { grow: 1, of: DOOM[id] && id, made: o }); b.g.add(b.ring); b.u.uRing.value = 1; return b.ring; };

  // --- 가까이 보기 ---
  let hiRT = null, hi = null;
  M.detail = m => { if (hi && hi !== m) { hi.u.uMap.value = hi.rt.texture; hi = null; } if (!m || hi === m) return; hiRT ??= cubeTarget(low ? 512 : 768); bakeMoon(renderer, hiRT, m.face, m.seed); m.u.uMap.value = hiRT.texture; hi = m; };

  // --- 적어 두기 ---
  const n3 = x => +(+x).toFixed(3);
  // 예전에 적어 둔 것에 없는 위성은 이미 잃은 것으로 친다
  M.missing = () => { if (W.uni.solar) for (const id in MOONS) if (id !== 'luna' && W.byId(MOONS[id].of) && !M.has(id) && !(DOOM[id] && W.y >= DOOM[id].at)) M.gone.add(id); };
  M.pack = m => [...[m.r, m.d, m.a % TAU, m.inc].map(n3), m.id ?? '', m.face, n3(m.seed), +m.mine, m.dir, m.s ? '' : m.ko];
  M.unpack = (b, L) => { const own = W.uni.planets.find(d => d.id === b.id)?.moons; let n = 0; for (const [r, d, a, inc, id, face, seed, mine, dir, ko] of L) {
    // 예전에 적어 둔 것에는 이름이 없다. 안쪽부터 제 이름을 돌려준다
    if (typeof id === 'number') { const real = id ? 'luna' : Array.isArray(own) ? own[n++] : null; if (real && real !== 'luna' && DOOM[real] && W.y >= DOOM[real].at) continue; M.add(b, real ? { id: real } : { r, d, a, inc }).k = 1; continue; }
    if (![r, d, a].every(Number.isFinite)) continue; M.add(b, { id: MOONS[id] ? id : undefined, r, d, a, inc, face: FACES.includes(face) ? face : undefined, seed, mine: !!mine, dir: dir < 0 ? -1 : 1, ko: ko || undefined }).k = 1; } };
  return M;
}
