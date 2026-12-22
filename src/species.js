// 시대와 행성마다 고를 수 있는 생물들. 걷는 짐승은 beasts.js, 나는 것과 헤엄치는 것은 wings.js 에서 빚는다.
import * as THREE from 'three';
const { sin, cos, PI, max, abs } = Math, V2 = (x, y, z) => new THREE.Vector3(x, y, z);

// 그 행성의 대표 생물이 살 수 있을 때 함께 나타나는 이웃들
export const GROUP = {
  microbe: ['microbe', 'cyano'], trilobite: ['trilobite', 'anomalo', 'cyano'], tetrapod: ['tetrapod', 'dragonfly', 'dunk'], sauropod: ['sauropod', 'trex', 'ptero'], purga: ['purga', 'croc'], mammoth: ['mammoth', 'saber', 'human'], human: ['human', 'deer', 'eagle', 'bluewhale'], heir: ['heir', 'flish'],
  crystal: ['crystal', 'moth'], jelly: ['jelly', 'cloudray'], strider: ['strider', 'sandcrab'], whale: ['whale', 'stormjelly'], ray: ['ray', 'ringbird'], diamond: ['diamond', 'icewhale'], squid: ['squid', 'lantern'],
};
// [행동 이름, 길이(초), 종류]
export const ACT = {
  human: ['기도하기', 4, 'pray'], sauropod: ['포효', 1.8, 'roar'], mammoth: ['포효', 1.6, 'roar'], trex: ['포효', 1.8, 'roar'], saber: ['덮치기', .9, 'leap'], tetrapod: ['돌진', 1.2, 'dash'], heir: ['뛰어오르기', 1.1, 'jump'], strider: ['뛰어오르기', 1.4, 'jump'], deer: ['뛰어오르기', 1, 'jump'], purga: ['뛰어오르기', .6, 'jump'], croc: ['물기', 1, 'dash'],
  crystal: ['섬광', 1.4, 'flash'], sandcrab: ['모래 뿌리기', 1, 'dash'], trilobite: ['돌진', 1.2, 'dash'], anomalo: ['낚아채기', 1.1, 'dash'], dunk: ['깨물기', 1.1, 'dash'], microbe: ['분열', 1.6, 'split'], cyano: ['광합성', 1.8, 'air'], bluewhale: ['노래', 3, 'song'], whale: ['포효', 2.2, 'roar'], icewhale: ['노래', 3, 'song'],
  eagle: ['급강하', 2.6, 'dive'], ptero: ['급강하', 3, 'dive'], ringbird: ['급강하', 2.6, 'dive'], flish: ['급강하', 2.2, 'dive'], dragonfly: ['급가속', .9, 'dash'], moth: ['섬광', 1.4, 'flash'], ray: ['돌진', 1.8, 'dash'], cloudray: ['돌진', 1.8, 'dash'], diamond: ['돌진', 1.2, 'dash'], squid: ['돌진', 1.6, 'dash'], lantern: ['등불', 1.6, 'flash'], jelly: ['섬광', 1.8, 'flash'], stormjelly: ['번개', 1.4, 'flash'],
};
export const moreEnv = E => ({
  deer: E.human, eagle: { ...E.human, mode: 'fly', land: 1, alt: 13, hill: 26, fog: .0058 }, bluewhale: { ...E.trilobite, zen: '#58c4e6', hor: '#07406a', gr: ['#4a5a5a', '#7a8a80', '#33423f'], hill: 22, fog: .013, alt: 12, flora: 'coral', fc: '#5a8a4a' },
  saber: E.mammoth, trex: E.sauropod, ptero: { ...E.sauropod, mode: 'fly', land: 1, alt: 15, hill: 28, fog: .0062 }, purga: { ...E.tetrapod, zen: '#5a5048', hor: '#d08a58', sun: '#ffb070', gr: ['#2a241c', '#4a4030', '#5a4a3a'], grass: '#5a6a2a', fc: '#3f6a30', fog: .02, clouds: .85 }, croc: { ...E.tetrapod, zen: '#5a5048', hor: '#d08a58', sun: '#ffb070', grass: '#5a6a2a', fog: .016, clouds: .85 },
  dragonfly: { ...E.tetrapod, mode: 'fly', land: 1, alt: 2.6 }, dunk: { ...E.trilobite, zen: '#3aa8c0', hor: '#093c50', hill: 9, fog: .022 }, anomalo: E.trilobite, cyano: { ...E.microbe, zen: '#4a8a5a', hor: '#1c5a4a', sun: '#d8ffc0', fc: '#4ac08a' }, flish: { ...E.heir, mode: 'fly', land: 1, alt: 8, hill: 20 },
  moth: { ...E.crystal, mode: 'fly', land: 1, alt: 4 }, cloudray: E.jelly, sandcrab: E.strider, stormjelly: { ...E.whale, zen: '#2a1830', hor: '#c86a50' }, ringbird: E.ray, icewhale: E.diamond, lantern: { ...E.squid, zen: '#0e2a7a', hor: '#02061c' },
});
// 이미 있는 몸에 다른 빛깔을 입힌 생물
export const SKIN = {
  cloudray: ['ray', { a: '#8a4a1a', b: '#ffcf70', g: '#ffb038' }], stormjelly: ['jelly', { a: '#6a5ac0', b: '#e0d0ff', g: '#9a8aff', c: '#c8b8ff' }], sandcrab: ['crystal', { a: '#7a3218', b: '#d88a50', g: '#ff8a3a', s: '#ffc890' }], icewhale: ['whale', { a: '#24506a', b: '#9adcec', g: '#7ae8ff', f: '#2f6a80' }],
  moth: ['dragonfly', { a: '#8a8a9a', b: '#ffffff', g: '#a0b0ff', w: '#dfe8ff', metal: .8 }], ringbird: ['eagle', { a: '#8a6a3a', b: '#f4dca0', g: '#ffd070', h: '#fff0c8' }], lantern: ['dunk', { a: '#0a1230', b: '#243a7a', g: '#2a6aff', c: '#16245a', lamp: 1 }],
};

export const moreSpecies = ({ mat, loft, M, eye }) => {
  const G = () => new THREE.Group(), bone = () => new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: .3 });
  const cone = (g, m, r, h, x, y, z, rx = 0, rz = 0) => { const o = M(new THREE.ConeGeometry(r, h, 7), m, x, y, z, g); o.rotation.set(rx, 0, rz); return o; };
  // 날개: 어깨에서 끝까지 이어지는 얇은 막. 끝으로 갈수록 크게 퍼덕인다
  const wings = (g, m, pts) => { for (const s of [1, -1]) M(loft(pts.map(([x, y, z, c, t]) => [x * s, y, z, c, t]), 10, 6), m, 0, 0, 0, g); };
  return {
    anomalo: (p = {}) => { const g = G(), m = mat(p.a ?? '#7a2a1c', p.b ?? '#d8885a', { glow: p.g, pat: 4, rough: .3, rim: '#5a2a1a' }), l = mat(p.c ?? '#a84a30', p.b ?? '#f0b080', { glow: p.g, pat: 5, rough: .3, side: 2, rim: '#6a3020' }), lobes = [], arms = [];
      M(loft([[0, 0, -1.15, .05, .03], [0, 0, -.6, .2, .09], [0, 0, 0, .3, .12], [0, 0, .5, .27, .11], [0, 0, .8, .14, .08], [0, 0, .86, .03, .03]], 16, 6), m, 0, 0, 0, g);
      for (let i = 0; i < 11; i++) for (const s of [1, -1]) { const q = G(), k = sin((i + 1.6) / 12 * PI), z = .52 - i * .145; q.position.set(s * .2 * k, 0, z); g.add(q); const f = M(new THREE.SphereGeometry(1, 14, 8), l, s * .26 * k, 0, -.03, q); f.scale.set(.32 * k + .06, .012, .1); f.rotation.y = s * .3; lobes.push([q, i, s]); }
      for (const s of [1, -1]) { const q = G(); q.position.set(s * .09, -.02, .78); g.add(q); M(loft([[0, 0, 0, .055], [s * .06, 0, .3, .05], [s * .05, -.14, .52, .036], [0, -.3, .5, .012]], 8, 7), m, 0, 0, 0, q); for (let i = 0; i < 6; i++) cone(q, m, .012, .13, s * .05, -.08 - i * .022, .14 + i * .062, PI); arms.push([q, s]); M(loft([[s * .12, .05, .66, .025], [s * .25, .13, .72, .022]], 6, 3), m, 0, 0, 0, g); for (let i = 0; i < 3; i++) M(loft([[s * .03, .02, -.95 - i * .06, .05, .01], [s * (.2 + i * .07), .24 - i * .03, -1.15 - i * .1, .07, .006], [s * (.28 + i * .1), .4 - i * .05, -1.26 - i * .14, .008]], 6, 3), l, 0, 0, 0, g); } eye(g, .28, .16, .74, .07);
      return { g, m: [m], r: .75, cd: 4.6, ch: .35, v: 4, anim(t, v, c) { lobes.forEach(([q, i, s]) => q.rotation.z = s * sin(t * 6 + i * .62) * (.28 + .2 * v)); const k = c?.at > 0 ? sin(c.at * 9) * .7 : sin(t * 1.3) * .15; arms.forEach(([q]) => q.rotation.x = k); } }; },
    cyano: () => { const g = G(), m = mat('#1a7a4a', '#7af0b0', { pat: 5, glow: '#2aff9a', alpha: .82, rough: .15, amp: .13, k: 1.5, sp: 2 }), pts = [], n = 13; for (let i = 0; i <= n * 2; i++) pts.push([0, 0, i * .15 - n * .15, i % 2 ? .16 : i && i < n * 2 ? .1 : .04]); M(loft(pts, 14, 4), m, 0, 0, 0, g); M(new THREE.SphereGeometry(.23, 16, 12), mat('#e8d880', '#fff8c0', { glow: '#ffe080', alpha: .85, amp: .13, k: 1.5, sp: 2 }), 0, 0, .3, g); return { g, m: [m], r: .9, cd: 6, ch: 0, v: 1.8, anim() { } }; },
    flish: () => { const g = G(), m = mat('#2a5a8a', '#ff8ab0', { pat: 3, rough: .25, metal: .3, glow: '#ff5a9a', amp: .05, k: 3, sp: 7 }), w = mat('#5a3a8a', '#ffb0d0', { pat: 4, alpha: .8, rough: .2, side: 2, flap: 1.6, sp: 8, glow: '#ff6ab0' }); M(loft([[0, 0, -.62, .02, .05], [0, 0, -.4, .05, .09], [0, 0, 0, .1, .15], [0, .01, .3, .085, .12], [0, 0, .5, .03, .04]], 14, 6), m, 0, 0, 0, g); M(loft([[0, 0, -.56, .012, .06], [0, 0, -.8, .008, .24], [0, 0, -.92, .004, .3]], 8, 4), w, 0, 0, 0, g); wings(g, w, [[.06, .04, .12, .16, .012], [.45, .1, .1, .14, .008], [.85, .1, -.1, .07, .005], [1, .08, -.24, .01, .003]]); eye(g, .075, .05, .36, .022, '#fff'); return { g, m: [m, w], r: .6, cd: 3.8, ch: .2, v: 7, wing: 1, anim(t, v, c) { w.userData.u.uFlap.value = .25 + 1.45 * (c?.pow ?? 1); } }; },
  };
};
