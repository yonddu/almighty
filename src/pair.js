// 서로를 도는 두 블랙홀. 중력파로 에너지를 잃을수록 가까워지고 빨라지다가 하나가 된다.
// 마지막 나선은 거리가 (남은 시간)^(1/4) 로, 도는 빠르기는 케플러 법칙대로 (남은 시간)^(-3/8) 로 변한다(피터스의 식).
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = x => x * x * (3 - 2 * x);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const K = 40, GAP = .11, C = 13, NEAR = 7, G2 = 760, LAST = 7.5; // 파동을 재는 칸 수와 간격, 퍼지는 빠르기, 마지막 나선의 거리와 세기와 시간

export function makePair({ W, fx, on, dropHole }) {
  const S = { on: 0, c: C, gap: GAP, src: new THREE.Vector3(), list: Array.from({ length: K }, () => new THREE.Vector2()), born: -1, age: 99, power: 0 }, H = []; let P = null, clk = 0, ring = 0, ph = 0, om = 0;
  const bind = () => {
    const L = W.holes.filter(h => !h.white && !h.evap).sort((x, y) => !!y.core - !!x.core || y.gm - x.gm); if (L.length < 2) return; const [a, b] = L, M = a.gm + b.gm + 1e-6, wa = a.core ? 0 : b.gm / M, r = v1.copy(b.pos).sub(a.pos), d = Math.max(r.length(), .5), w0 = (r.z * (b.vel.x - a.vel.x) - r.x * (b.vel.z - a.vel.z)) / -(d * d), near = Math.min(d, NEAR);
    const c = a.pos.clone().addScaledVector(r, wa), v = a.vel.clone().multiplyScalar(1 - wa).addScaledVector(b.vel, wa); P = { a, b, wa, M, t: 0, d0: d, near, T1: d > NEAR ? 2.2 + d * .085 : 0, T2: Math.max(3, LAST * Math.pow(near / NEAR, 1.6)), w0, dir: Math.sign(w0) || 1, c, v, core: a.core, sung: false }; ph = Math.atan2(r.z, r.x);
    // 둘의 한가운데가 별 가까이라면 안전한 거리로 비켜서 돈다
    if (!P.core) { const R = c.length(), h = a.pos.length() > 1 ? Math.atan2(a.pos.z, a.pos.x) : 0, q = Math.max(R, 19 + W.sunR); P.th = R > 8 ? Math.atan2(c.z, c.x) : h; P.R = q; P.w = Math.sqrt(W.gm / q ** 3); }
    S.src.copy(c); on('bind', a, b);
  };
  const log = amp => { H.push([clk, ph, amp]); while (H.length > 2 && H[1][0] < clk - (K + 1) * GAP) H.shift(); };
  function end() {
    const { a, b, c, v } = P, core = a.core; ring = 1; S.born = clk; S.age = 0; S.power = 1; S.src.copy(c); P = null; fx.wave(c, 60, [.5, .7, 1.4], 3.4); fx.wave(c, 26, [1.4, .9, .5], 1.6); fx.burst(c, { n: 1300, speed: 13, life: 2.4, size: .15, col: [1.4, .75, .3], mix: [.6, .85, 1.6], flat: .9, r: 1.6 });
    // 합친 질량의 5% 쯤은 중력파가 되어 사라진다. 지평선의 넓이는 줄지 않는다
    const n = core ? a : W.addHole(c.clone(), false, v.clone(), true), R = Math.min(2.8, Math.max((a.R + b.R) * .95, Math.hypot(a.R, b.R))), nm = x => x.ko.replace(/ ?블랙홀$/, ''); n.gm = core ? a.gm + b.gm * .95 : (a.gm + b.gm) * .95; n.rs = Math.max(a.rs, b.rs) * 1.1; n.R = R; n.ate = a.ate + b.ate + (core ? 1 : 0); n.fed = 1; if (!core) n.ko = [nm(a), nm(b)].filter(Boolean).join('·') + ([nm(a), nm(b)].some(Boolean) ? ' ' : '') + '블랙홀';
    on('wed', n, a, b); if (!core) dropHole(a); dropHole(b);
  }
  function step(dt) {
    const { a, b, wa, dir } = P; if (!W.holes.includes(a) || !W.holes.includes(b) || a.evap || b.evap) { P = null; return; } P.t += dt; let r, amp;
    if (P.t < P.T1) { const s = P.t / P.T1, k = smooth(s); r = P.near + (P.d0 - P.near) * (1 - s) * (1 - s) * (1 + 2 * s * .6); om = lerp(P.w0, dir * Math.sqrt(G2 / r ** 3), smooth(clamp(P.t / 1.6))); amp = .2 * Math.min(1, NEAR / r) * k; }
    else { const x = clamp(1 - (P.t - P.T1) / P.T2, 0, 1); r = P.near * Math.pow(x, .25); om = dir * Math.min(Math.sqrt(G2 / Math.max(r, .4) ** 3), 11); amp = Math.min(1, .2 * NEAR / Math.max(r, .5)); const left = P.T2 * x; if (!P.sung && left < 1.7) { P.sung = true; on('chirp', left); } if (r < (a.rs + b.rs) * .92 || x <= 0) { ph += om * dt; log(1); return end(); } }
    ph += om * dt; if (!P.core) { P.th += P.w * dt; const e = smooth(clamp(P.t / Math.max(P.T1, 2))); P.c.addScaledVector(P.v, dt); v1.set(Math.cos(P.th) * P.R, 0, Math.sin(P.th) * P.R); v2.copy(P.c).lerp(v1, e); v3.set(-Math.sin(P.th), 0, Math.cos(P.th)).multiplyScalar(P.w * P.R); P.c.copy(v2); P.v.lerp(v3, 1 - Math.exp(-dt * 2)); }
    S.src.copy(P.c); const x = Math.cos(ph) * r, z = Math.sin(ph) * r, tx = -Math.sin(ph) * r * om, tz = Math.cos(ph) * r * om, set = (h, k) => { if (h.core) return; h.pos.set(P.c.x + x * k, 0, P.c.z + z * k); h.vel.set(P.v.x + tx * k, 0, P.v.z + tz * k); const R = h.pos.length(), m = W.star.dead ? 0 : W.sunR + 2.6; if (R < m) h.pos.multiplyScalar(m / Math.max(R, .1)); };
    set(a, -wa); set(b, 1 - wa); log(amp);
  }
  S.update = dt => {
    clk += dt; if (!P && !W.crunch) bind(); if (P) step(dt); if (!P) { if (ring > .003) { ring *= Math.exp(-dt / .32); ph += om * dt; log(ring); } else if (H.length) log(0); }
    if (S.age < 99) { S.age += dt; S.power = Math.exp(-S.age * .55); if (S.age > 9) S.age = 99; }
    let j = H.length - 1; S.on = 0; for (let i = 0; i < K; i++) { const t = clk - i * GAP; while (j > 0 && H[j][0] > t) j--; const p = H[j], q = H[Math.min(j + 1, H.length - 1)], o = S.list[i]; if (!p || p[0] > t) { o.set(p?.[1] ?? 0, 0); continue; } const f = q[0] > p[0] ? clamp((t - p[0]) / (q[0] - p[0])) : 0; o.set(lerp(p[1], q[1], f), lerp(p[2], q[2], f)); S.on = Math.max(S.on, o.y); }
  };
  // 어느 자리를 지금 지나는 파동의 세기. 두 팔 나선의 무늬로 퍼진다
  S.at = p => { if (S.on < .004) return 0; const x = p.x - S.src.x, z = p.z - S.src.z, r = Math.hypot(x, z), s = r / C / GAP, i = Math.floor(s); if (i >= K - 1) return 0; const a = S.list[i], b = S.list[i + 1], f = s - i; return lerp(a.y, b.y, f) * Math.cos(2 * (Math.atan2(z, x) - lerp(a.x, b.x, f))) / (1 + r * .05); };
  S.reset = () => { P = null; H.length = 0; ring = 0; S.on = 0; S.age = 99; for (const o of S.list) o.set(0, 0); };
  Object.defineProperty(S, 'pair', { get: () => P }); Object.defineProperty(S, 'wake', { get: () => S.age < 99 ? S.age * C : 0 });
  return S;
}
