// 사람의 몸. 뼈대 하나에 살갗과 옷을 한 장씩 입혀 관절이 끊기지 않고, 옷자락은 앞서는 다리와 뒤에 남은 다리를 따라 벌어진다
import * as THREE from 'three';

const { sin, cos, PI, max, min, abs, hypot, exp, random } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), st = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k, pk = a => a[random() * a.length | 0];

// 맞닿은 첫 줄과 끝 줄의 결을 이어 솔기를 없앤다
const seam = (g, seg) => { g.computeVertexNormals(); const N = g.attributes.normal; for (let a = 0; a + seg < N.count; a += seg + 1) { const b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } return g; };
const grid = (P, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };

// 단면을 이은 관. 반지름까지 매끄럽게 이어 마디가 지지 않는다. pts: [x, y, z, 옆 반지름, 앞뒤 반지름]
function tube(pts, seg, rings, { ref = [0, 0, 1], bend } = {}) {
  const m = pts.length - 1, n = m * rings, P = [], I = [], t = V(), X = V(), Y = V(), R = V(...ref);
  const at = (u, k) => { const i = min(u | 0, m - 1), f = u - i, g = j => { const p = pts[max(0, min(m, j))]; return k === 4 ? p[4] ?? p[3] : p[k]; }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
  for (let i = 0; i <= n; i++) {
    const u = i / rings, a = max(0, u - .02), b = min(m, u + .02); t.set(at(b, 0) - at(a, 0), at(b, 1) - at(a, 1), at(b, 2) - at(a, 2)).normalize(); Y.copy(R).addScaledVector(t, -R.dot(t)).normalize(); X.crossVectors(Y, t); const rx = max(0, at(u, 3)), ry = max(0, at(u, 4)), x = at(u, 0), y = at(u, 1), z = at(u, 2);
    for (let j = 0; j <= seg; j++) { const q = (j % seg) / seg * PI * 2, c = cos(q) * rx, s = sin(q) * ry, p = [x + X.x * c + Y.x * s, y + X.y * c + Y.y * s, z + X.z * c + Y.z * s]; bend?.(p, u, q); P.push(...p); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  return seam(grid(P, I), seg);
}
// 머리. 앞쪽에 점을 더 모은 구를 얼굴 모양으로 민다. off 는 살갗에서 얼마나 떠 있는지(머리카락, 두건)
const HY = 1.664, face = (x, y, z) => {
  const G = (a, b, sx, sy, k) => k * exp(-(((x - a) / sx) ** 2) - (((y - b) / sy) ** 2)), G2 = (a, b, sx, sy, k) => G(a, b, sx, sy, k) + G(-a, b, sx, sy, k), f = st(0, .35, z);
  const X = x * .0755 * (1 - .2 * st(-.05, -1, y)) * (1 + .03 * st(.1, .5, y)), Z = z * (z > 0 ? .093 : .101 * (1 - .34 * st(.05, -.8, y))) + f * (.03 * st(-.32, -.88, y) * exp(-((x / .62) ** 2)) + G(0, .5, .6, .3, .008) + G2(.33, .24, .24, .1, .0045) + G2(.37, .06, .17, .1, -.0085) + G(0, .02, .085, .2, .0095) + G(0, -.25, .11, .1, .021) + G2(.12, -.29, .07, .07, .0065) + G2(.5, -.12, .2, .17, .0045) + G(0, -.53, .19, .055, .0036) + G(0, -.63, .16, .055, .0036) + G(0, -.72, .22, .05, -.0035) + G(0, -.87, .2, .1, .004));
  return [X, HY + y * .119, Z];
};
function shell(W, H, off) {
  const P = [], I = [], O = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const v = j / H * PI, u = (i % W) / W * PI * 2, a = u - .45 * sin(u), x = sin(v) * sin(a), y = cos(v), z = sin(v) * cos(a), p = face(x, y, z), o = off ? off(a > PI ? a - 2 * PI : a, y) : 0; P.push(p[0] + x * o, p[1] + y * o, p[2] + z * o); O.push(o); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + W + 1; if (off && max(O[a], O[a + 1], O[b], O[b + 1]) < -.002) continue; I.push(a, b, a + 1, a + 1, b, b + 1); }
  return seam(grid(P, I), W);
}
// 머리를 두른 띠. 살 위에서는 붙고 머리카락 위에서는 떠오른다
function band(W, at, h, out) { const P = [], I = [], R = [[-1, -.004], [-1, 0], [-.4, .0025], [.4, .0025], [1, 0], [1, -.004]]; R.forEach(([k, d], j) => { for (let i = 0; i <= W; i++) { const a = (i % W) / W * PI * 2, y = at(a) + k * h, r = Math.sqrt(1 - y * y), e = a > PI ? a - PI * 2 : a, x = r * sin(a), z = r * cos(a), p = face(x, y, z), o = lerp(.0045, out, st(hairline(e) - .1, hairline(e) + .22, y)) + d; P.push(p[0] + x * o, p[1] + y * o, p[2] + z * o); if (j && i < W) { const n = j * (W + 1) + i, m = n - W - 1; I.push(m, m + 1, n, m + 1, n + 1, n); } } }); return seam(grid(P, I), W); }
// 이마에서 귀 뒤를 지나 목덜미로 내려가는 머리털의 끝선. 앞이 0, 뒤가 π
const LINE = [[0, .62], [.55, .64], [.95, .4], [1.2, .02], [1.5, .2], [1.85, -.25], [2.3, -.62], [3.2, -.7]], hairline = a => { a = abs(a); let i = 0; while (i < LINE.length - 2 && a > LINE[i + 1][0]) i++; const p = LINE[i], q = LINE[i + 1]; return lerp(p[1], q[1], st(p[0], q[0], a)); };

export function makePerson({ mat, cold = 0 }) {
  const g = new THREE.Group(), J = (p, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; };
  const HIP = .91, KN = .44, SH = 1.392, b = J(g, 0, 0, 0), hd = J(b, 0, 1.53, -.004), arm = s => { const a = J(b, s * .186, SH, -.004), k = J(a, 0, -.285, 0); return [a, k]; }, leg = s => { const a = J(g, s * .088, HIP, 0), k = J(a, 0, -KN, 0), f = J(k, 0, -.39, 0); return [a, k, f]; };
  const la = arm(1), ra = arm(-1), ll = leg(1), rl = leg(-1), sf = J(g, 0, HIP, 0), sb = J(g, 0, HIP, 0), bones = [b, hd, ...la, ...ra, ...ll, ...rl, sf, sb]; g.updateMatrixWorld(true);
  const sets = [0, 1].map(() => ({ p: [], n: [], c: [], i: [], s: [], w: [] }));
  const put = (S, geo, col, wt) => { const p = geo.attributes.position, n = geo.attributes.normal, o = S.p.length / 3; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = typeof col === 'function' ? col(x, y, z) : [col.r, col.g, col.b], w = wt(x, y, z); S.p.push(x, y, z); S.n.push(n.getX(i), n.getY(i), n.getZ(i)); S.c.push(c[0], c[1], c[2], c[3] ?? 1); for (let k = 0; k < 4; k++) { S.s.push(w[k * 2] ?? 0); S.w.push(w[k * 2 + 1] ?? 0); } } for (const i of geo.index.array) S.i.push(i + o); };
  const [skin, cloth] = sets, ball = (x, y, z, r, s = [1, 1, 1], seg = 12) => { const e = new THREE.SphereGeometry(r, seg, seg - 3); e.scale(...s); e.translate(x, y, z); return e; };

  // --- 뼈를 따르는 정도 ---
  const wHead = (x, y) => { const k = st(1.49, 1.575, y); return [0, 1 - k, 1, k]; }, onHead = () => [1, 1], onBody = () => [0, 1];
  const wArm = s => (x, y) => { const i = s > 0 ? 2 : 4, a = y < 1.3 ? 1 : lerp(st(.128, .172, abs(x)), 1, st(1.36, 1.3, y)), k = st(1.15, 1.065, y); return [0, 1 - a, i, a * (1 - k), i + 1, a * k]; };
  const wLeg = s => (x, y, z) => { const i = s > 0 ? 6 : 9, a = st(.97, .74, y), k = st(KN + .1, KN - .02, y), f = max(st(.125, .06, y), st(.05, .1, z) * st(.2, .12, y)); return f > .5 ? [i + 1, 1 - f, i + 2, f] : [0, 1 - a, i, a * (1 - k), i + 1, a * k * (1 - f), i + 2, a * k * f]; };
  const wRobe = (x, y, z) => { if (y > 1.24) { const k = .5 * st(.105, .175, abs(x)) * st(1.26, 1.35, y); return [0, 1 - k, x > 0 ? 2 : 4, k]; } return wSkirt(x, y, z); }, wSkirt = (x, y, z) => { const k = st(.96, .74, y) * .95, l = st(-.1, .1, x), f = st(-.07, .07, z), o = .42 * st(.02, .16, abs(x)); return [0, 1 - k, l > .5 ? 6 : 9, k * o, 12, k * (1 - o) * f, 13, k * (1 - o) * (1 - f)]; };

  // --- 빛깔과 생김새 ---
  const tone = C(pk(['#8a5a3c', '#b67c58', '#5e3c28', '#d8a884', '#a07048'])), cl = pk([['#9a3a26', '#d8a860'], ['#2a5672', '#c8b88a'], ['#b08a44', '#6a3420'], ['#4e6844', '#c8b070'], ['#cfc6b4', '#8a3a28'], ['#5a3a5c', '#d0a878']]), base = C(cl[0]), trim = C(cl[1]), hc = C(pk(['#120b06', '#1c120a', '#2e1b10', '#4c2f1a', '#8d8780'])), hide = C('#4a2e1a'), fur = C(pk(['#7a6046', '#9c8a70', '#54402e'])), style = random() * 4 | 0, fem = random() < .5 ? 1 : 0, beard = !fem && random() < .4;
  const n3 = (x, y, z) => .5 + .25 * (sin(x * 1.7 + 3 * sin(z * .9 + y)) + sin(y * 2.3 + 2 * sin(x * 1.1 - z))), dim = (c, k) => [c.r * k, c.g * k, c.b * k], blend = (a, e, k) => [lerp(a.r, e.r, k), lerp(a.g, e.g, k), lerp(a.b, e.b, k)];
  // 얼굴과 목
  const lip = (x, y, z) => { const u = x / .0755, v = (y - HY) / .119, k = z > .05 ? exp(-((u / .27) ** 2) - (((v + .575) / .075) ** 2)) : 0, h = z > 0 && beard ? st(-.38, -.62, v) * (1 - k) * .85 : 0, c = [tone.r * (1 + .1 * k), tone.g * (1 - .32 * k), tone.b * (1 - .28 * k)]; return c.map((q, i) => lerp(q, [hc.r, hc.g, hc.b][i], h)); };
  put(skin, shell(34, 42, beard ? (a, y) => abs(a) < 1.35 && y < -.42 && !(abs(a) < .32 && y > -.7) ? .004 : 0 : null), lip, onHead);
  put(skin, tube([[0, 1.40, -.02, .085, .062], [0, 1.47, -.014, .06, .056], [0, 1.53, -.008, .049, .051], [0, 1.59, .0, .048, .052], [0, 1.64, .002, .046, .05]], 18, 4), tone, wHead);
  for (const s of [1, -1]) {
    // 눈, 눈꺼풀, 눈썹, 귀
    const ex = s * .0292, ey = HY + .0075, ez = .0712, lid = (a, l, r) => { const e = new THREE.SphereGeometry(.0137, 14, 6, 0, PI * 2, a, l); e.rotateX(r); e.translate(ex, ey, ez); return e; };
    put(skin, ball(ex, ey, ez, .0125), C('#cfc8be'), onHead); put(skin, ball(ex - s * .0006, ey, ez + .0066, .0073, [1, 1, .85], 12), C('#1a0e08'), onHead); put(skin, lid(0, PI * .37, .3), dim(tone, .8).length ? () => dim(tone, .82) : tone, onHead); put(skin, lid(PI * .66, PI * .34, .1), () => dim(tone, .9), onHead);
    put(skin, tube([[s * .012, HY + .0262, .0905, .0012], [s * .022, HY + .0295, .0893, .0034, .0024], [s * .035, HY + .0305, .083, .003, .0022], [s * .047, HY + .0265, .0725, .001]], 6, 3, { ref: [0, 1, 0] }), () => dim(hc, .8), onHead);
    if (!cold) { const e = ball(0, 0, 0, .03, [.24, 1, .58], 12); e.rotateX(-.16); e.rotateY(s * .42); e.translate(s * .0765, HY - .002, -.008); put(skin, e, () => dim(tone, .92), onHead); }
  }
  // 머리카락. 추우면 털 두건이 얼굴만 남기고 덮는다
  const streak = c => (x, y, z) => [...dim(c, .75 + .5 * n3(x * 30, y * 9, z * 30)), 0];
  if (cold) put(cloth, shell(34, 34, (a, y) => { const o = hypot(a / 1.0, (y + .1) / .86); return -.012 + .036 * st(.8, 1.08, o) + .008 * exp(-(((o - 1.1) / .12) ** 2)) + .004 * n3(a * 14, y * 16, 1); }), (x, y, z) => blend(fur, C('#d8ccb4'), z > .02 ? st(.02, .07, z) * .7 : 0), onHead);
  else {
    put(skin, shell(40, 34, (a, y) => { const e = hairline(a) - (style === 3 ? .05 : 0), k = st(e - .05, e + .2, y); return -.007 + k * (.017 + (fem ? .004 : 0) + .0035 * sin(a * 21 + sin(y * 7) * 1.4) + .006 * n3(a * 5, y * 6, 2)); }), streak(hc), onHead);
    if (style === 0) put(skin, tube([[0, 1.745, -.06, .03, .02], [0, 1.69, -.092, .066, .03], [0, 1.58, -.093, .072, .032], [0, 1.45, -.112, .066, .024], [0, 1.33, -.124, .046, .016], [0, 1.27, -.122, .004, .003]], 18, 5), streak(hc), wHead);
    if (style === 1) { put(skin, ball(0, 1.715, -.108, .021, [1.1, 1, .8]), hide, onHead); put(skin, tube([[0, 1.72, -.105, .014], [0, 1.712, -.142, .027, .026], [0, 1.63, -.165, .031, .027], [0, 1.52, -.16, .025, .02], [0, 1.43, -.146, .003]], 14, 5), streak(hc), (x, y) => { const k = st(1.44, 1.62, y); return [0, 1 - k, 1, k]; }); }
    if (style === 2 && fem) put(skin, ball(0, 1.765, -.082, .043, [1.05, .9, 1], 16), streak(hc), onHead);
    if (style === 3 || (style === 2 && !fem)) put(skin, band(48, a => .47 + .06 * cos(a), .085, .031), trim, onHead);
  }
  // 팔과 손
  for (const s of [1, -1]) {
    const x = s * .19, w = wArm(s); if (!cold) put(skin, tube([[x, 1.33, -.004, .03], [x, 1.25, -.004, .042, .046], [x, 1.16, -.002, .039, .042], [x, 1.1, 0, .035, .038], [x, 1.04, .002, .037, .039], [x, .95, .005, .031, .034], [x, .87, .008, .022, .028], [x, .84, .009, .02, .027]], 14, 4), tone, w);
    put(skin, tube([[x, .86, .008, .019, .025], [x, .83, .009, .019, .029], [x, .795, .012, .019, .038], [x - s * .003, .765, .015, .016, .038], [x - s * .005, .75, .017, .004, .02]], 12, 4), cold ? hide : tone, w);
    for (let i = 0; i < 4; i++) { const z = .042 - i * .0185, l = [.058, .068, .064, .05][i], c = .012 + i * .002; put(skin, tube([[x - s * .002, .772, z, .009, .0095], [x - s * .005, .772 - l * .45, z + .002, .0088, .009], [x - s * (.007 + c), .772 - l * .85, z + .003, .0078, .008], [x - s * (.01 + c * 1.6), .772 - l * 1.05, z + .003, .001]], 7, 3), cold ? hide : tone, w); }
    put(skin, tube([[x, .826, .026, .012], [x - s * .008, .8, .05, .0115], [x - s * .016, .772, .062, .0095], [x - s * .022, .755, .066, .001]], 7, 3), cold ? hide : tone, w);
    // 소매. 끝을 안으로 접어 두께가 보이게 한다
    const e = cold ? .87 : 1.19 - .03 * fem, f = cold ? .042 : .06; put(cloth, tube([[x, e + .05, 0, .02], [x, e + .018, 0, f - .009], [x, e, 0, f, f + .003], [x, lerp(e, 1.31, .35), 0, f * .97, f + .001], [x, lerp(e, 1.31, .72), -.003, cold ? .044 : .055, cold ? .048 : .061], [x - s * .002, 1.31, -.004, cold ? .046 : .053, cold ? .052 : .063], [x - s * .01, 1.348, -.006, .047, .06], [x - s * .034, 1.378, -.008, .039, .054], [x - s * .08, 1.395, -.01, .028, .04], [x - s * .12, 1.4, -.01, .004]], 18, 4, { bend: (p, u, q) => { const k = .0035 * sin(q * 3 + p[1] * 46 + s) * st(0, 2, u) * st(9, 5, u); p[0] += cos(q) * k; p[2] += sin(q) * k; } }), (X, y) => { const k = st(e + .035, e + .026, y); return blend(base, trim, k); }, w);
    // 바지와 신
    const lx = s * .088, wl = wLeg(s), pants = C('#3a3026'); put(cloth, tube([[s * .06, 1.0, -.005, .03], [s * .066, .96, -.002, .056, .075], [s * .078, .87, 0, .062, .084], [lx, .74, 0, .072, .084], [lx, .56, .004, .064, .074], [lx, KN + .03, .008, .06, .067], [lx, .36, -.002, .058, .068], [lx, .24, -.006, .054, .062], [lx, .17, -.005, .057, .063], [lx, .15, -.004, .03]], 16, 4, { bend: (p, u, q) => { const k = .004 * sin(q * 2 + p[1] * 40) * st(1, 3, u); p[0] += cos(q) * k; p[2] += sin(q) * k; } }), pants, wl);
    const boot = [tube([[lx, .23, -.006, .02], [lx, .225, -.006, .058, .064], [lx, .17, -.006, .05, .057], [lx, .1, -.006, .044, .054], [lx, .05, -.004, .042, .054], [lx, .02, -.002, .03, .04]], 14, 3), tube([[lx, .045, -.07, .008], [lx, .042, -.062, .034, .034], [lx, .046, -.03, .041, .044], [lx, .05, .03, .043, .048], [lx + s * .004, .038, .09, .049, .036], [lx + s * .006, .03, .14, .042, .027], [lx + s * .005, .026, .172, .022, .017], [lx + s * .004, .024, .18, .004]], 14, 3, { ref: [0, 1, 0], bend: p => { p[1] = max(p[1], .002); } })]; for (const e of boot) put(skin, e, (X, y) => dim(hide, y < .02 ? .5 : .85 + .3 * n3(X * 60, y * 50, 0)), wl);
  }
  // 몸옷. 허리띠 아래로 주름이 지고 자락 끝에 단을 댄다
  const ph = random() * 9, sW = 1.02 - .05 * fem, wa = 1 - .07 * fem, hi = 1 + .05 * fem, HEM = .5 + random() * .1; put(cloth, tube([[0, HEM + .1, 0, .06, .05], [0, HEM + .03, 0, .185, .165], [0, HEM, 0, .2 * hi, .178], [0, HEM + .05, 0, .197 * hi, .175], [0, HEM + .062, 0, .196 * hi, .174], [0, .72, 0, .184 * hi, .163], [0, .85, -.002, .168 * hi, .148], [0, .95, -.002, .15 * hi, .13], [0, 1.025, 0, .131 * wa, .108], [0, 1.09, .002, .147 * wa, .12], [0, 1.2, .004, .156, .12 + .006 * fem], [0, 1.29, .003, .172 * sW, .118 + .01 * fem], [0, 1.36, -.005, .18 * sW, .104], [0, 1.405, -.01, .158 * sW, .088], [0, 1.44, -.014, .114, .075], [0, 1.468, -.014, .083, .066], [0, 1.482, -.012, .073, .062], [0, 1.474, -.012, .062, .054], [0, 1.44, -.016, .045, .035]], 40, 3, { bend: (p, u, q) => { const y = p[1], a = .017 * st(.99, .62, y) * st(.5, 2, u), w = .0035 * st(1.03, 1.08, y) * st(1.4, 1.2, y), k = a * (sin(q * 9 + ph + sin(y * 6 + ph)) * .7 + .5 * sin(q * 16 + ph * 2)) + w * (sin(q * 13 + y * 30 + ph) + sin(q * 5 - y * 50)); p[0] += cos(q) * k; p[2] += sin(q) * k; } }), (x, y) => { return blend(base, trim, min(1, st(HEM + .06, HEM + .05, y) + st(1.45, 1.462, y))); }, wRobe);
  put(skin, tube([[0, 1.0, 0, .1], [0, 1.0, 0, .138 * wa + .002, .115], [0, 1.024, 0, .14 * wa + .002, .117], [0, 1.05, 0, .14 * wa + .002, .115], [0, 1.052, 0, .1]], 28, 3), hide, onBody); if (random() < .5) { const s = pk([1, -1]); put(skin, tube([[s * .13, 1.01, .03, .02], [s * .145, .99, .034, .034, .042], [s * .158, .93, .036, .036, .048], [s * .16, .9, .036, .01]], 12, 3), () => dim(hide, 1.25), onBody); }
  // 추위에 두르는 털 망토. 팔을 들면 자락이 따라 올라간다
  if (cold) put(cloth, tube([[0, 1.55, -.01, .06], [0, 1.53, -.01, .092, .088], [0, 1.47, -.012, .13, .108], [0, 1.41, -.012, .22, .14], [0, 1.32, -.006, .284, .182], [0, 1.16, -.002, .312, .212], [0, 1.0, 0, .33, .232], [0, .9, 0, .336, .24], [0, .895, 0, .3, .21], [0, .95, 0, .1]], 40, 4, { bend: (p, u, q) => { const y = p[1], k = .02 * st(1.36, 1, y) * sin(q * 8 + ph) + .007 * sin(q * 31 + y * 70) + .006 * sin(q * 19 - y * 90); p[0] += cos(q) * k; p[2] += sin(q) * k; } }), (x, y, z) => blend(fur, C('#e0d4bc'), max(st(1.47, 1.5, y), st(.93, .91, y)) * .75), (x, y) => { const k = st(.13, .29, abs(x)) * .72 * st(1.45, 1.33, y); return [0, 1 - k, x > 0 ? 2 : 4, k]; });

  const mats = [mat('#ffffff', '#f2e4da', { vc: 1, pat: 1.6, rough: .58, rim: '#2a160c' }), mat('#ffffff', '#dcd6cc', { vc: 1, pat: 5, rough: .93, rim: '#241c14', side: 2, bump: [7, .045] })], skel = new THREE.Skeleton(bones);
  sets.forEach((S, i) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(S.c, 4)); e.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S.s, 4)); e.setAttribute('skinWeight', new THREE.Float32BufferAttribute(S.w, 4)); e.setIndex(S.i); const o = new THREE.SkinnedMesh(e, mats[i]); o.castShadow = o.receiveShadow = true; o.boundingSphere = new THREE.Sphere(V(0, .95, 0), 1.5); g.add(o); o.bind(skel, new THREE.Matrix4()); });

  // --- 몸짓 ---
  // 걸음의 빠르기는 나아간 거리에서 얻어 발이 미끄러지지 않는다. 다리를 벌린 만큼 골반이 내려앉는다
  let pray = 0, pw = 0, q = random() * 6, t0 = null, gl = 0, gx = 0, gy = 0, gt = 0, tilt = 0;
  const air = [0, 0]; return { g, m: [], feet: [ll[2], rl[2]], sole: [.075, .15, 3], r: .4, cd: 3.7, ch: 1.35, v: 2.6, pray: v => pray = v, anim(t, v, c) {
    const dt = t0 === null ? 0 : max(0, min(.1, t - t0)), w0 = c?.nod ?? 0, si = c?.sit ?? 0; t0 = t; v = max(0, v);
    const go = st(0, .16, v), A = go * (.2 + .33 * min(v, 1.25)), run = st(.95, 1.25, v), L = max(.25, 3.55 * sin(A)); q += dt * PI * 2 * 2.6 * v / L; const sq = sin(q), drop = .88 * (1 - cos(A * sq)) * .8;
    pw += ((pray ? 1 : 0) - pw) * min(1, dt * 4); const w = pw * (1 - min(v, 1)), rx = [];
    for (const [l, p, n] of [[ll, 0, 0], [rl, PI, 1]]) { const h = -sin(q + p) * A - 1.42 * si, up = max(0, cos(q + p)), a = up > 0; if (air[n] && !a && go > .5) c?.steps?.push(l[2]); air[n] = a; const k = go * (.1 + up * (.5 + .55 * min(v, 1.2)) + .16 * max(0, sin(q + p - .5))) + 1.36 * si; l[0].rotation.x = h; l[0].position.y = HIP - drop - .45 * si; l[1].rotation.x = k; l[2].rotation.x = max(-.75, min(.6, -(h + k) * .82 + go * .34 * up)); rx.push(h); }
    // 옷자락의 앞은 앞선 다리를, 뒤는 뒤진 다리를 따른다
    sf.rotation.x = min(rx[0], rx[1]) * .92; sb.rotation.x = lerp(max(rx[0], rx[1]) * .92, -.5, si); sf.position.y = sb.position.y = HIP - drop - .45 * si;
    const br = sin(t * 1.5), tw = sq * .1 * go;
    for (const [l, p, s] of [[la, PI, 1], [ra, 0, -1]]) { const sw = -sin(q + p), wv = s < 0 ? w0 : 0; l[0].rotation.set(sw * A * (.85 + .35 * run) * (cold ? .6 : 1) - .1 * run - w * 2.5 - wv * (2.5 + sin(t * 9) * .22) - .62 * si + br * .012, -s * .25 * si, s * ((cold ? .03 : .085) + (cold ? 0 : .05) * go + w * .26 + .01 * br) - wv * .25); l[1].rotation.x = -.16 - .22 * go - .95 * run - max(0, -sw) * .25 * go - .62 * si - .1 * w; }
    b.position.y = -drop - .45 * si + br * .0025 + run * .03 * abs(cos(q)); b.rotation.set(.03 * go + .13 * run - .13 * w + .1 * si, tw, sin(t * .37) * .012 * (1 - go));
    // 가끔 다른 데를 본다. 기도할 때는 하늘을 본다
    if ((gt -= dt) < 0) { gt = 1.6 + random() * 3.5; gx = (random() - .5) * (random() < .5 ? .2 : 1.3); gy = (random() - .6) * .3; } gl += (gx * (1 - .7 * go) * (1 - w) - gl) * min(1, dt * 3); tilt += (gy * (1 - w) - .42 * w + .08 * si - tilt) * min(1, dt * 3); hd.rotation.set(tilt - .1 * run, gl - tw * .8, -gl * .08);
  } };
}
