// 빛의 거인 몸을 부호거리함수(SDF)로 조각하고 surface nets 로 메시를 뽑아 src/assets/giant.bin 에 굽는다.
// 형식: u32 정점수, u32 인덱스수, i16[3] 위치(/16000), i8[3] 법선, u8[2] 뼈, u8 가중치, 인덱스 u16
import { writeFileSync, mkdirSync } from 'node:fs';
const { hypot, max, min, abs, exp } = Math;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const ell = (c, r) => (x, y, z) => {
  x -= c[0]; y -= c[1]; z -= c[2];
  const k0 = hypot(x / r[0], y / r[1], z / r[2]), k1 = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2);
  return k1 < 1e-6 ? -min(...r) : k0 * (k0 - 1) / k1;
};
const cone = (a, b, r1, r2, fz = 1) => (x, y, z) => { // 끝 반지름이 다른 캡슐 근사, fz<1 이면 앞뒤로 납작
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = max(0, min(1, (px * d[0] + py * d[1] + pz * d[2]) / l));
  return (hypot(px - d[0] * t, py - d[1] * t, (pz - d[2] * t) / fz) - (r1 + (r2 - r1) * t)) * (fz < 1 ? fz : 1);
};
const P = []; // [함수, 매끄럽게 섞는 정도]
const add = (k, f) => P.push([f, k]);
const both = (k, mk) => { add(k, mk(1)); add(k, mk(-1)); };
// 몸통
add(.05, ell([0, 1.34, -.005], [.15, .165, .1]));
add(.06, cone([0, 1.0, 0], [0, 1.24, 0], .126, .132, .72));
add(.05, ell([0, .955, -.005], [.142, .1, .098]));
both(.03, s => ell([s * .072, 1.39, .066], [.082, .05, .026]));
both(.05, s => ell([s * .115, 1.3, -.03], [.055, .15, .065]));
both(.05, s => cone([0, 1.545, -.02], [s * .16, 1.49, -.015], .045, .036));
both(.05, s => ell([s * .07, .905, -.055], [.08, .085, .07]));
both(.02, s => cone([s * .03, 1.06, .083], [s * .034, 1.25, .085], .022, .026, .6));
both(.04, s => ell([s * .195, 1.475, 0], [.062, .06, .062]));
// 팔
both(.03, s => cone([s * .2, 1.47, 0], [s * .47, 1.47, 0], .05, .037));
both(.03, s => ell([s * .325, 1.483, .008], [.095, .04, .043]));
both(.03, s => cone([s * .47, 1.47, 0], [s * .735, 1.47, 0], .038, .023));
both(.03, s => ell([s * .545, 1.472, 0], [.09, .04, .042]));
// 손
both(.022, s => ell([s * .785, 1.469, .002], [.056, .016, .04]));
[[-.031, .072, .0075], [-.0105, .092, .0085], [.0105, .1, .009], [.0315, .09, .0088]].forEach(([z, l, r]) => {
  both(.008, s => cone([s * .82, 1.47, z], [s * (.828 + l * .48), 1.468, z * 1.18], r * 1.12, r));
  both(.006, s => cone([s * (.828 + l * .48), 1.468, z * 1.18], [s * (.826 + l), 1.455, z * 1.28], r, r * .8));
});
both(.016, s => cone([s * .757, 1.465, .026], [s * .797, 1.456, .064], .0145, .0115));
both(.007, s => cone([s * .797, 1.456, .064], [s * .836, 1.45, .078], .011, .0085));
// 목, 머리
add(.035, cone([0, 1.48, -.015], [0, 1.6, .0], .054, .047));
add(.04, ell([0, 1.713, -.008], [.071, .087, .09]));
add(.035, ell([0, 1.652, .022], [.05, .062, .058]));
add(.015, ell([0, 1.606, .062], [.022, .014, .015]));
add(.018, ell([0, 1.716, .068], [.048, .011, .016]));
add(.012, cone([0, 1.705, .079], [0, 1.668, .097], .006, .0105));
add(.012, ell([0, 1.638, .078], [.02, .008, .009]));
both(.02, s => ell([s * .034, 1.675, .058], [.018, .013, .018]));
both(.008, s => ell([s * .073, 1.685, -.005], [.008, .026, .016]));
// 다리 (발끝을 늘어뜨린 채 떠 있는 자세)
both(.045, s => cone([s * .088, .89, 0], [s * .092, .5, 0], .084, .049));
both(.04, s => ell([s * .1, .71, .022], [.062, .17, .058]));
both(.03, s => cone([s * .092, .49, .002], [s * .09, .1, -.012], .045, .027));
both(.03, s => ell([s * .095, .355, -.03], [.045, .115, .043]));
both(.02, s => ell([s * .092, .487, .03], [.03, .036, .024]));
both(.025, s => cone([s * .09, .075, -.02], [s * .094, -.045, .058], .03, .022, .9));
const carve = [[.03, 1.694, .094], [-.03, 1.694, .094]];
function sdf(x, y, z) {
  let d = 1e3;
  for (const [f, k] of P) { const v = f(x, y, z); if (v < d + k) d = smin(v, d, k); }
  for (const c of carve) { const v = .0155 - hypot(x - c[0], (y - c[1]) * 1.35, z - c[2]); if (v > d - .012) d = -smin(-d, -v, .012); }
  return d;
}
// 뼈: [시작, 끝, 반지름, 쪽]
const B = [
  [[0, .93, 0], [0, 1.08, 0], .13, 0], [[0, 1.12, 0], [0, 1.42, 0], .145, 0], [[0, 1.58, 0], [0, 1.74, 0], .07, 0],
  [[.21, 1.47, 0], [.46, 1.47, 0], .058, 1], [[.48, 1.47, 0], [.725, 1.47, 0], .045, 1], [[.765, 1.47, 0], [.9, 1.47, 0], .04, 1],
  [[-.21, 1.47, 0], [-.46, 1.47, 0], .058, -1], [[-.48, 1.47, 0], [-.725, 1.47, 0], .045, -1], [[-.765, 1.47, 0], [-.9, 1.47, 0], .04, -1],
  [[.09, .85, 0], [.092, .5, 0], .085, 1], [[.092, .47, 0], [.09, 0, 0], .05, 1],
  [[-.09, .85, 0], [-.092, .5, 0], .085, -1], [[-.092, .47, 0], [-.09, 0, 0], .05, -1]];
function skin(x, y, z) {
  const w = B.map(([a, b, r, s], i) => {
    if (s && s * x < -.012) return [0, i];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    const t = max(0, min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l));
    return [exp(-5 * hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) / r), i];
  }).sort((p, q) => q[0] - p[0]);
  return [w[0][1], w[1][1], w[0][0] / (w[0][0] + w[1][0])];
}
const V = [], I = [];
function mesh(x0, y0, z0, x1, y1, z1, h) { // naive surface nets
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1;
  const g = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[at(i, j, k)] = sdf(x0 + i * h, y0 + j * h, z0 + k * h);
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; for (let q = 0; q < 8; q++) c.push(g[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    let n = 0, s = [0, 0, 0];
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) {
      const t = c[a] / (c[a] - c[b]); n++;
      for (let q = 0; q < 3; q++) { const A = a >> q & 1, B2 = b >> q & 1; s[q] += A + (B2 - A) * t; }
    }
    if (!n) continue;
    let p = [x0 + (i + s[0] / n) * h, y0 + (j + s[1] / n) * h, z0 + (k + s[2] / n) * h], e = .002, N;
    for (let it = 0; it < 3; it++) {
      const d = sdf(...p);
      N = [sdf(p[0] + e, p[1], p[2]) - sdf(p[0] - e, p[1], p[2]), sdf(p[0], p[1] + e, p[2]) - sdf(p[0], p[1] - e, p[2]), sdf(p[0], p[1], p[2] + e) - sdf(p[0], p[1], p[2] - e)];
      const l = hypot(...N) || 1; N = N.map(v => v / l);
      if (it < 2) p = p.map((v, q) => v - N[q] * max(-h * .5, min(h * .5, d)));
    }
    id[at(i, j, k)] = V.length; V.push([p, N, skin(...p)]);
  }
  const quad = (a, b, c, d, f) => { if (min(a, b, c, d) < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = g[at(i, j, k)] < 0;
    if (v !== g[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], v);
    if (v !== g[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], v);
    if (v !== g[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], v);
  }
}
mesh(-.75, -.1, -.17, .75, 1.6, .17, .0125);
mesh(-.12, 1.56, -.12, .12, 1.83, .14, .0062);
for (const s of [1, -1]) mesh(s > 0 ? .715 : -.945, 1.42, -.06, s > 0 ? .945 : -.715, 1.51, .11, .0042);
const nv = V.length, ni = I.length, buf = Buffer.alloc(8 + nv * 12 + ni * 2);
buf.writeUInt32LE(nv, 0); buf.writeUInt32LE(ni, 4);
V.forEach(([p, n, s], i) => {
  const o = 8 + i * 12;
  p.forEach((v, q) => buf.writeInt16LE(Math.round(v * 16000), o + q * 2));
  n.forEach((v, q) => buf.writeInt8(Math.round(v * 127), o + 6 + q));
  buf.writeUInt8(s[0], o + 9); buf.writeUInt8(s[1], o + 10); buf.writeUInt8(Math.round(s[2] * 255), o + 11);
});
I.forEach((v, i) => buf.writeUInt16LE(v, 8 + nv * 12 + i * 2));
mkdirSync('src/assets', { recursive: true }); writeFileSync('src/assets/giant.bin', buf);
console.log({ nv, tris: ni / 3, kb: buf.length >> 10 });
