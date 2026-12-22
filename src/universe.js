// 우주의 설계도. 우리 우주는 data.js 그대로이고, 새 우주는 씨앗 숫자 하나에서 별과 행성과 법칙과 생물을 모두 뽑아낸다.
import * as THREE from 'three';
import { PLANETS, ERAS, CREATURES, yearText } from './data.js';
import { SKIN, GROUP, ACT } from './species.js';
import { ENV } from './life.js';

const rngOf = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const col = new THREE.Color(), hsl = (h, s, l) => '#' + col.setHSL(((h % 1) + 1) % 1, s, l).getHexString();
const bar = eras => `linear-gradient(90deg,${eras.map((e, i) => `${i > eras.length - 4 ? e.sc : e.atm} ${(i / (eras.length - 1) * 100).toFixed(1)}%`).join(',')})`;

export const SOLAR = { solar: true, seed: 0, ko: '우리 우주', star: '태양', sub: '노란 별 하나와 여덟 행성', planets: PLANETS, eras: ERAS, gm: 83, twist: {}, sky: { seed: 0, a: '#ffffff', b: '#ffffff' }, bar: null, text: yearText };

// 별마다 빛깔과 크기와 수명이 다르다. life 는 억 년
const STARS = {
  blue: { ko: '푸른 거성', sc: '#2f66ff', sh: '#a4c8ff', sr: 4.6, sp: 1.42, life: .3, sub: '눈부시게 밝지만 수명은 3천만 년뿐입니다' },
  yellow: { ko: '노란 별', sc: '#ff8c29', sh: '#ffedbd', sr: 3.4, sp: 1, life: 100, sub: '태양을 닮아 백억 년을 삽니다' },
  orange: { ko: '주황 별', sc: '#ff6a1c', sh: '#ffd09a', sr: 2.9, sp: .88, life: 300, sub: '태양보다 순하고 세 배 오래 삽니다' },
  red: { ko: '붉은 왜성', sc: '#ff3a14', sh: '#ff9a68', sr: 2.1, sp: .72, life: 40000, sub: '작고 붉지만 4조 년을 삽니다' },
  binary: { ko: '쌍둥이 별', sc: '#ff9a3a', sh: '#fff0cc', sr: 2.5, sp: 1.05, life: 110, sub: '두 별이 서로를 돌아 하늘에 해가 둘입니다' },
  pulsar: { ko: '펄서', sc: '#2a9aff', sh: '#c8ecff', sr: .85, sp: 1.35, life: 60, sub: '초신성이 남긴 별의 심장이 등대처럼 돕니다' },
};
export const TWISTS = [
  { ko: '무거운 우주', sub: '중력이 1.6배 강합니다. 행성은 더 빨리 돌고 좀처럼 달아나지 못합니다.', gm: 1.6 },
  { ko: '가벼운 우주', sub: '중력이 절반입니다. 살짝만 튕겨도 멀리 떠나갑니다.', gm: .52 },
  { ko: '엇갈린 우주', sub: '행성 절반이 거꾸로 돕니다. 마주 오는 행성을 조심하세요.', retro: 1 },
  { ko: '고리의 우주', sub: '모든 행성이 고리를 둘렀습니다.', rings: 1 },
  { ko: '쌍소멸 우주', sub: '물질과 반물질이 섞여 있습니다. 부딪히면 둘 다 빛으로 사라집니다.', anti: 1 },
  { ko: '물의 우주', sub: '모든 행성에 물이 넘칩니다. 생명이 쉽게 자랍니다.', water: 1 },
  { ko: '달의 우주', sub: '행성마다 달을 여럿 거느립니다. 하나만 더 달면 로슈 한계가 기다립니다.', moons: 1 },
];
const A = ['아르', '세레', '미르', '노아', '가온', '벨라', '이루', '나래', '루미', '다온', '시엘', '카이', '해루', '온새', '라온', '아스테', '에우', '헬리', '오르', '새벽'], B = ['온', '라', '누스', '디아', '리스', '엘', '단', '테아', '로스', '미르', '아', '벨', '카', '린'];
const TOP = [.025, .075, .17, .27, .4, .5, .57, .65, .72, .8, .88, .96], HUE = ['붉은', '주홍', '금빛', '풀빛', '초록', '청록', '하늘빛', '푸른', '남빛', '보랏빛', '자줏빛', '분홍'], MOOD = ['안개', '메아리', '새벽', '바람', '별', '물결', '노을', '유리', '꿈', '서리'];
const hueName = h => HUE[((h = ((h % 1) + 1) % 1) >= .96 ? 0 : TOP.findIndex(x => h < x))];
// 몸의 틀: [이름, 사는 곳을 빌려 올 생물, 행동]
const FORM = { ray: ['가오리', 'ray'], jelly: ['해파리', 'jelly'], crystal: ['수정게', 'strider'], whale: ['고래', 'whale'], dragonfly: ['날개벌레', 'dragonfly'], eagle: ['새', 'eagle'], dunk: ['갑옷고기', 'dunk'], heir: ['뿔짐승', 'heir'], strider: ['걸음이', 'strider'], squid: ['오징어', 'squid'], diamond: ['비늘고기', 'diamond'], anomalo: ['집게새우', 'anomalo'] };

// 이 우주의 별과 은하와 은하단을 부르는 이름. 같은 번호는 언제나 같은 이름이다
// 미르미르, 가온온처럼 같은 소리가 겹치면 끝을 다음 것으로 바꾼다
const join = (a, b) => a + (a.endsWith(b) ? B[(B.indexOf(b) + 1) % B.length] : b), caller = seed => i => { const R = rngOf(seed * 104729 + i * 31 + 7); R(); return join(A[R() * A.length | 0], B[R() * B.length | 0]); };

export function makeUniverse(seed) {
  const R = rngOf(seed * 7919 + 13), pick = a => a[R() * a.length | 0], rr = (a, b) => a + (b - a) * R(), used = new Set();
  const name = () => { let n; do n = join(pick(A), pick(B)); while (used.has(n)); used.add(n); return n; };
  const type = pick(['blue', 'yellow', 'orange', 'orange', 'red', 'red', 'binary', 'binary', 'pulsar']), S = STARS[type], twist = pick(TWISTS), ko = name(), hz = { blue: 24, yellow: 15, orange: 13.5, red: 10.5, binary: 17, pulsar: 14 }[type];

  // 생물 하나를 새로 빚어 표에 올린다
  let sid = 0; const wild = (form, p, land) => {
    const id = `u${seed}-${sid++}`, h = R(), [n, home] = FORM[form], own = ENV[home], W = ENV[land], base = !W ? own : W.mode === 'walk' && own.mode !== 'walk' ? { ...W, mode: 'fly', land: 1, alt: own.land ? own.alt : 12, hill: W.hill + 8 } : W, sw = base.mode === 'swim', cloudy = base.mode === 'fly' && !base.land, hA = p.hA, l = v => rr(v * .85, v * 1.15);
    SKIN[id] = [form, { a: hsl(h, .5, .22), b: hsl(h + rr(0, .05), .7, .6), g: hsl(h + rr(-.03, .03), .95, .5), c: hsl(h + .1, .6, .5), f: hsl(h + .05, .45, .3), s: hsl(h + .2, .8, .8), w: hsl(h + .3, .7, .85), h: hsl(h + .15, .5, .85), metal: rr(0, .6) }];
    ENV[id] = { ...base, zen: sw ? hsl(hA, .7, l(.6)) : hsl(hA, .55, l(type === 'red' ? .16 : .3)), hor: sw ? hsl(hA + .04, .75, l(.18)) : hsl(hA + rr(.05, .45), .65, l(.68)), sun: S.sh, gr: cloudy ? [hsl(p.hG, .5, .34), hsl(p.hG + .03, .55, .58), hsl(p.hG + .06, .6, .84)] : [hsl(p.hG, .34, .13), hsl(p.hG + .02, .36, .27), hsl(p.hG + .06, .26, .42)], fc: hsl(p.hV + .08, .65, .45), ...(base.grass ? { grass: hsl(p.hV, .55, .4) } : {}), bigSun: Math.max(1, S.sr / 2), stars: Math.max(base.stars ?? 0, R() < .4 ? .5 : 0), ring: p.ring && base.mode !== 'swim' ? 1 : base.ring, twin: type === 'binary' ? '#ff6a4a' : null };
    CREATURES[id] = `${hueName(h)} ${pick(MOOD)} ${n}`; ACT[id] = ACT[form]; return id;
  };
  const clan = (forms, p, land) => { const ids = forms.map(f => wild(f, p, land)); GROUP[ids[0]] = ids; return ids[0]; };
  const hues = () => ({ hA: R(), hG: R(), hV: R(), ring: 0 });

  // 행성들. 생명 가능 지대에 놓인 하나가 이 우주의 고향이 된다
  const n = twist.moons ? 6 : 5 + (R() * 4 | 0), planets = []; let r0 = rr(7.5, 9) + Math.max(0, S.sr - 3.4) * 2 + (type === 'binary' ? 3 : 0), homeAt = 0;
  const dist = []; for (let i = 0; i < n; i++) { dist.push(r0); r0 += Math.max(2.9, r0 * rr(.22, .42)); } { const k = Math.min(1, 53 / dist[n - 1]); for (let i = 0; i < n; i++) dist[i] = Math.max(dist[i] * k, i ? dist[i - 1] * k + 2.6 : 7); }
  homeAt = dist.reduce((b, d, i) => Math.abs(d - hz) < Math.abs(dist[b] - hz) ? i : b, 0); dist[homeAt] = Math.max(hz, (dist[homeAt - 1] ?? 5) + 2.4); for (let i = homeAt + 1; i < n; i++) dist[i] = Math.max(dist[i], dist[i - 1] + 3.4);
  for (let i = 0; i < n; i++) {
    const p = hues(), home = i === homeAt, out = i - homeAt, giant = out > 1 && R() < .8, ice = giant && out > 3, kind = home ? 2 : giant ? (ice ? pick([6, 7]) : pick([4, 5])) : out < 0 ? pick([0, 1, 3]) : pick([3, 0, 2]), h = p.hG, wet = twist.water && !giant;
    const ring = twist.rings || (giant && R() < .35); p.ring = ring; const d = {
      id: `${seed}-${i}`, ko: name(), kind, R: dist[i], r: home ? rr(.85, 1) : giant ? (ice ? rr(1, 1.3) : rr(1.4, 2.2)) : rr(.42, .85), au: dist[i] / 15, spin: rr(.06, .34) * (R() < .15 ? -1 : 1), tilt: rr(0, .6), home, seed: 20 + seed % 97 + i * 3.1, retro: twist.retro && i % 2 ? 1 : 0,
      c: giant ? [hsl(h, .5, .25), hsl(h + .04, .5, .52), hsl(h + .09, .45, .84)] : [hsl(h, .38, .15), hsl(h + .03, .45, .36), hsl(h + .07, .3, .6)], sea: giant ? hsl(h + .5, .6, .4) : hsl(p.hA, .8, .1), veg: hsl(p.hV, .55, .17), atm: hsl(p.hA, .85, .66), gas: giant ? 1 : undefined, relief: .13, tint: kind === 1 ? 1 : 0,
      moons: twist.moons ? (giant ? 6 : 4) : giant ? R() * 5 | 0 : R() * 2.4 | 0, ring: ring ? { color: hsl(h + .05, .35, .72), dense: ice ? .3 : 1 } : undefined,
      eco: giant ? { heat: rr(.1, .24), water: .5, air: 1, cloud: .4 } : { heat: Math.min(.95, .5 * Math.pow(hz / dist[i], .8)), water: wet ? rr(.5, .8) : R() < .5 ? 0 : rr(.05, .35), air: wet ? rr(.6, 1) : R() * (out < 0 ? .5 : .6), cloud: rr(0, .6) },
    };
    d.mass = giant ? d.r ** 3 * .065 : d.r ** 3 * .1; d.tag = home ? '이 우주에서 생명이 살기 좋은 자리' : giant ? pick(['끝없는 구름뿐인 거인', '폭풍이 멎지 않는 세계', '땅이 없는 하늘']) : pick(['아무도 밟지 않은 돌의 세계', '낮과 밤이 선명한 세계', '거친 협곡의 세계']);
    d.creature = giant ? (ice ? clan([pick(['squid', 'diamond']), 'dunk'], p) : clan([pick(['whale', 'ray']), pick(['jelly', 'eagle'])], p, pick(['whale', 'ray', 'jelly']))) : clan([pick(['strider', 'crystal']), pick(['dragonfly', 'heir'])], p); planets.push(d);
  }

  // 고향 행성의 역사. 별의 수명에 맞춰 늘이고 줄인다
  const p = { ...hues(), ring: !!planets[homeAt].ring }, H = planets[homeAt], L = S.life, sc = S.sc, sh = S.sh, sr = S.sr, sp = S.sp, atm = H.atm, base = { heat: .5, water: .68, air: 1, cloud: .55, veg: 0, city: 0, life: 0, modern: 0, atm, sr, sc, sh, sp }, E = [], add = (y, name, sub, o = {}) => E.push({ ...base, y, name, sub, ...o });
  p.hV = R(); H.veg = hsl(p.hV, .6, .16); const hot = { heat: 1, water: 0, air: .7, cloud: .3, atm: '#ff7a3a' };
  add(0, '먼지 원반', `${ko}의 둘레에서 먼지가 뭉쳐 행성이 됩니다`, hot);
  add(type === 'blue' ? .02 : .6, '마그마의 바다', '갓 태어난 행성은 온통 녹아 있습니다', { ...hot, heat: .97 });
  if (type === 'blue') {
    add(.1, '짧은 바다', '비가 내려 바다가 생겼지만 시간이 얼마 없습니다', { heat: .62, water: .7 });
    add(.24, '부푸는 별', '별이 연료를 다 써 가며 붉게 부풉니다', { heat: .86, water: .2, sr: 9, sc: '#ff5a2a', sh: '#ffc48a', sp: 1.2 });
    add(.3, '초신성', '별이 제 무게를 이기지 못하고 무너지며 터집니다', { ...hot, heat: 1, water: 0, air: 0, atm: '#a0b8ff', sr: .3, sc: '#5a7cff', sh: '#eef4ff', sp: 1.5, ev: 'supernova', core: 1 });
    add(900, '검은 심장', '별이 있던 자리에 블랙홀이 남았습니다', { heat: .06, water: 0, air: 0, cloud: 0, atm: '#506080', sr: .3, sc: '#22304a', sh: '#40506a', sp: .16, core: 1 });
  } else {
    const t = type === 'red' ? [6, 14, 40, 120, 900, 9000] : type === 'pulsar' ? [3, 9, 18, 28, 40, 52] : [.08, .16, .3, .45, .6, .75].map(k => k * L), germ = clan(['jelly', 'squid'], p, 'microbe');
    add(t[0], '첫 바다', '식은 땅 위로 긴 비가 내립니다', { heat: .66, water: .7, cloud: .9 });
    add(t[1], '첫 생명', '바닷속 어딘가에서 무언가가 스스로를 베낍니다', { life: .25, creature: germ, heat: .56 });
    add(t[2], '바다의 시대', '바다가 눈과 지느러미로 가득 찹니다', { life: .6, creature: clan([pick(['dunk', 'anomalo']), pick(['squid', 'diamond']), 'whale'], p, 'trilobite'), veg: .1 });
    add(t[3], '숲의 시대', `${hueName(p.hV + .05)} 숲이 땅을 덮습니다`, { life: .85, creature: clan([pick(['heir', 'strider']), 'dragonfly', 'eagle'], p, 'sauropod'), veg: 1 });
    add(t[4], '꿈꾸는 자들', '밤의 땅에 처음으로 불빛이 켜집니다', { life: 1, creature: clan(['heir', pick(['eagle', 'ray']), 'crystal'], p, 'human'), veg: 1, city: 1 });
    add(t[5], '저무는 시대', '불빛은 꺼지고 숲만 남았습니다', { life: .6, creature: clan(['strider', 'dragonfly'], p, 'heir'), veg: .5, heat: .62, cloud: .4 });
    if (type === 'yellow' || type === 'orange' || type === 'binary') {
      add(L * .97, '적색거성', '연료가 바닥난 별이 안쪽 행성을 삼키며 부풉니다', { ...hot, air: 0, sr: 14, sc: '#ff2f08', sh: '#ffa040', sp: .62, atm: '#ff5a2a' });
      add(L, '행성상 성운', '별이 겉옷을 벗고 백색왜성이 됩니다', { heat: .3, water: 0, air: 0, cloud: 0, sr: .42, sc: '#7fb4ff', sh: '#f2f8ff', sp: 2.2, ev: 'nebula', atm: '#a0c0ff' });
    } else if (type === 'red') {
      add(L * .9, '푸른 왜성', '붉은 별이 마지막에 이르러 푸르게 뜨거워집니다. 아직 아무도 본 적 없는 별입니다', { heat: .82, water: .2, sr: 1.8, sc: '#6aa8ff', sh: '#f0f8ff', sp: 1.5 });
      add(L, '하얀 재', '별은 조용히 식어 백색왜성이 됩니다', { heat: .2, water: .3, air: .3, cloud: 0, sr: .42, sc: '#9ac0ff', sh: '#f2f8ff', sp: 1 });
    } else add(L, '멎은 등대', '회전이 느려진 별이 더는 깜박이지 않습니다', { heat: .1, water: .3, air: .3, cloud: 0, sr: .6, sc: '#3a6a90', sh: '#a0c0d0', sp: .5 });
  }
  add(1e7, '마지막 빛', '천조 년 뒤, 식어 버린 별 곁에 거인만 남습니다', { heat: 0, water: 0, air: 0, cloud: 0, atm: '#405060', sr: .3, sc: '#4a1608', sh: '#803018', sp: .22, ev: 'end', core: type === 'blue' ? 1 : 0 });
  const text = y => y < .0001 ? '태어난 순간' : y >= 1e6 ? '천조 년째' : y >= 1e4 ? `${(y / 1e4).toFixed(1)}조 년째` : y >= 1 ? `${y >= 100 ? Math.round(y).toLocaleString() : y.toFixed(1)}억 년째` : `${Math.max(1, Math.round(y * 1e4)).toLocaleString()}만 년째`;
  return { seed, call: caller(seed), ko: ko + ' 우주', star: ko, type, starKo: S.ko, sub: `${S.ko}. ${S.sub}`, twist, planets, eras: E, gm: 83 * (twist.gm ?? 1), sky: { seed: 1 + seed % 53, a: hsl(R(), .7, .6), b: hsl(R(), .7, .6) }, bar: bar(E), text };
}
SOLAR.bar = 'linear-gradient(90deg,#ff5a1c 0,#c9763a 11%,#4d92ff 24%,#bfe0ff 30%,#3fae5a 42%,#4d92ff 64%,#e0a060 78%,#ff3a10 88%,#a9c8ff 94%,#2a2024)';
