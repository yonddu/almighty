// 하던 우주를 적어 두고 다시 편다. 별과 행성과 위성과 구멍의 자리, 빠르기, 환경을 숫자로만 남긴다.
import * as THREE from 'three';
import { makeRing, SUN } from './gfx/planet.js';

const n3 = x => +(+x).toFixed(3), INKS = ['uC0', 'uC1', 'uC2', 'uSea', 'uAtmC', 'uVegC'], MOD = ['heat', 'water', 'air', 'cloud'];
export function makeKeep({ W, scene, addBody, addMoon, removeBody, dropHole }) {
  const flags = b => [b.seeded, b.lush, b.bare, b.merged, b.ring, b.reborn, b.loose].reduce((a, x, i) => a | (x ? 1 << i : 0), 0);
  W.pack = () => {
    // 부서져 먼지 구름이 된 행성은 다시 뭉친 모습으로 적는다
    const P = W.uni.planets, s = W.star, all = [...W.bodies.filter(b => b.alive && !b.d.comet), ...W.clouds.filter(h => !h.body && !h.dead).map(h => ({ ...h.src, pos: h.pos, vel: h.vel, r: h.full, scale: h.full, crush: 0, reborn: true, moons: [], ring: null }))]; return { v: 1, u: W.uni.solar ? 0 : W.uni.seed, p: n3(W.p), s: [n3(s.m), +s.dead, +s.gone], lost: [...W.lost],
      b: all.slice(0, 26).map(b => { const i = P.findIndex(d => d.id === b.id); return { d: i < 0 ? { ...b.d, moons: 0, ring: null } : i, ko: b.ko, e: b.seed, x: [b.pos.x, b.pos.z, b.vel.x, b.vel.z].map(n3), r: n3(b.crush ? b.r0 : b.reborn ? Math.max(b.r, b.scale) : b.r), m: n3(b.mass), R: n3(b.R0), k: MOD.map(x => n3(b.mod[x])), l: n3(b.life), h: n3(b.shock), i: [b.ice ?? 0, b.boil ?? 0, n3(b.vap ?? 0)], f: flags(b), c: b.merged || b.reborn ? INKS.map(k => b.u[k].value.getHex()) : 0, o: b.moons.filter(m => !m.fall).map(m => [m.r, m.d, m.a % 6.283185, m.inc].map(n3).concat(m.luna ? 1 : 0)) }; }),
      h: W.holes.filter(h => !h.evap).map(h => ({ w: +h.white, c: +!!h.core, x: [h.pos.x, h.pos.z, h.vel.x, h.vel.z].map(n3), R: n3(h.R), g: n3(h.gm), ko: h.ko, n: h.ate })) };
  };
  W.unpack = o => {
    const s = W.star, [m, dead, gone] = o.s; W.reset(); [...W.bodies].forEach(removeBody); [...W.holes].forEach(dropHole); W.lost.clear();
    Object.assign(s, { m, dead: !!dead, gone: !!gone, L: dead || gone ? 0 : Math.pow(m, 3.5) }); W.gm = gone ? 0 : W.uni.gm * m; if (dead || gone) SUN.front.value = 999;
    for (const q of o.b) {
      const at = Number.isInteger(q.d), d = at ? { ...W.uni.planets[q.d], moons: 0, ring: null } : q.d, [x, z, u, w] = q.x, f = i => !!(q.f >> i & 1); d.seed = q.e; if (![x, z, u, w, q.r].every(Number.isFinite)) continue;
      const b = addBody(d, new THREE.Vector3(x, 0, z), new THREE.Vector3(u, 0, w), { ko: q.ko, r: q.r, scale: q.r, mass: q.m, R0: q.R, life: q.l, shock: q.h, seeded: f(0), lush: f(1), bare: f(2), merged: f(3), reborn: f(5), loose: f(6), mod: Object.fromEntries(MOD.map((k, i) => [k, q.k[i]])) });
      [b.ice, b.boil, b.vap] = q.i ?? [0, 0, 0]; b.frost = b.ice;
      if (f(4)) { const g = at && W.uni.planets[q.d].ring || { color: '#b8a894', inner: 1.35, outer: 2.05, alpha: 1 }; b.ring = makeRing(b.u, g); b.g.add(b.ring); if (!g.dense) b.u.uRing.value = 1; }
      if (q.c) INKS.forEach((k, i) => b.u[k].value.setHex(q.c[i])); for (const [r, D, a, inc, luna] of q.o) { const y = addMoon(b, { r, d: D, a }); y.inc = inc; y.k = 1; y.luna = !!luna; }
    }
    W.era = null; W.setTime(o.p, true); for (const i of o.lost) W.lost.add(i);
    if (dead) W.core(true); for (const q of o.h) { const [x, z, u, w] = q.x; let h = q.c ? W.holes.find(y => y.core) : null; if (q.c && !h) continue; h ??= W.addHole(new THREE.Vector3(x, 0, z), !!q.w, new THREE.Vector3(u, 0, w), true); Object.assign(h, { R: q.R, rs: q.R, gm: q.g, ko: q.ko, ate: q.n }); }
    W.small.fill(); W.small.calm();
  };
}
