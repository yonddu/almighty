// 이음매 없는 짐승의 몸. 등뼈와 다리에 두른 살을 녹여 붙인 거리장에서 살갗 한 겹을 떠내고, 점마다 어느 뼈를 얼마나 따를지 적는다
import * as THREE from 'three';

const { sin, cos, PI, max, min, abs, hypot, exp, sqrt, ceil, floor, random } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), st = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => min(b, max(a, x));

// 점들을 매끄럽게 잇는다. pts: [x, y, z, 옆 반지름, 위아래 반지름]
const smooth = (pts, sub) => { const m = pts.length - 1, R = [], at = (i, k) => { const p = pts[clamp(i, 0, m)]; return k === 4 ? p[4] ?? p[3] : p[k]; }; for (let i = 0; i <= m * sub; i++) { const s = min(m - 1, floor(i / sub)), f = i / sub - s; R.push([0, 1, 2, 3, 4].map(k => { const a = at(s - 1, k), b = at(s, k), c = at(s + 1, k), d = at(s + 2, k), v = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); return k > 2 ? max(v, min(b, c) * .7, .001) : v; })); } return R; };
// 한 덩이의 살. bone(i) 는 i 번째 마디가 따르는 뼈
function limb(pts, bone, k, sub = 3) {
  if (pts.length < 2) pts = [pts[0], pts[0].map((v, i) => i === 2 ? v + .001 : v)]; const q = smooth(pts, sub), n = q.length - 1, S = new Float64Array(n * 11), O = new Float64Array(n * 4), B = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const a = q[i], b = q[i + 1], d = [0, 1, 2].map(j => b[j] - a[j]); S.set([a[0], a[1], a[2], d[0], d[1], d[2], 1 / max(1e-9, d[0] ** 2 + d[1] ** 2 + d[2] ** 2), a[3], b[3] - a[3], a[4], b[4] - a[4]], i * 11); O.set([a[0] + d[0] / 2, a[1] + d[1] / 2, a[2] + d[2] / 2, hypot(...d) / 2 + max(a[3], a[4], b[3], b[4])], i * 4); B.push(bone((i + .5) / sub)); }
  for (const p of q) for (let j = 0; j < 3; j++) { const r = max(p[3], p[4]); lo[j] = min(lo[j], p[j] - r); hi[j] = max(hi[j], p[j] + r); } return { S, B, O, n, k, lo, hi, at: 0 };
}
// 마디 하나까지의 거리. 단면이 타원이라 기울기로 나누어 거리로 고친다
const seg = (S, i, x, y, z) => { const ux = x - S[i], uy = y - S[i + 1], uz = z - S[i + 2], dx = S[i + 3], dy = S[i + 4], dz = S[i + 5]; let t = (ux * dx + uy * dy + uz * dz) * S[i + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ox = ux - dx * t, oy = uy - dy * t, oz = uz - dz * t, rx = S[i + 7] + t * S[i + 8], ry = S[i + 9] + t * S[i + 10], a = ox * ox / (rx * rx), b = (oy * oy + oz * oz) / (ry * ry), q = a + b; if (q < .04) return -.9 * min(rx, ry); const r = sqrt(q); return (r - 1) * r / sqrt(a / (rx * rx) + b / (ry * ry)); };
// 지난번에 가장 가까웠던 마디부터 재고, 그보다 멀 수밖에 없는 마디는 건너뛴다
const near = (P, x, y, z) => { const O = P.O, w = P.at; let d = seg(P.S, w * 11, x, y, z); for (let i = 0; i < P.n; i++) { if (i === w) continue; const j = i * 4, a = x - O[j], b = y - O[j + 1], c = z - O[j + 2], l = O[j + 3] + d; if (l <= 0 || a * a + b * b + c * c > l * l) continue; const e = seg(P.S, i * 11, x, y, z); if (e < d) { d = e; P.at = i; } } return d; }, melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };

// 거리장을 격자에 적고 표면만 떠낸 뒤, 점마다 진짜 표면으로 밀어 붙인다. 오래 걸리므로 군데군데 쉬어 갈 수 있게 한다
function* skinOf(parts, nodes, paint) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of parts) for (let j = 0; j < 3; j++) { lo[j] = min(lo[j], p.lo[j]); hi[j] = max(hi[j], p.hi[j]); }
  const c = Math.cbrt((hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]) / nodes), o = lo.map(v => v - c * 1.5), N = hi.map((v, j) => ceil((v - o[j]) / c) + 3), [nx, ny, nz] = N, sy = nx, sz = nx * ny, F = new Float32Array(nx * ny * nz).fill(9e2), D = new Float32Array(nx * ny * nz).fill(9e2);
  for (const P of parts) {
    const m = P.k + c * 1.8, box = (a, b) => [0, 1, 2].map(j => [max(0, floor((a[j] - m - o[j]) / c)), min(N[j] - 1, ceil((b[j] + m - o[j]) / c))]);
    for (let s = 0; s < P.n; s++) { const i = s * 11, S = P.S, r = max(S[i + 7], S[i + 7] + S[i + 8], S[i + 9], S[i + 9] + S[i + 10]), a = [0, 1, 2].map(j => min(S[i + j], S[i + j] + S[i + 3 + j]) - r), b = [0, 1, 2].map(j => max(S[i + j], S[i + j] + S[i + 3 + j]) + r), [X, Y, Z] = box(a, b); for (let z = Z[0]; z <= Z[1]; z++) for (let y = Y[0]; y <= Y[1]; y++) for (let x = X[0], n = x + y * sy + z * sz; x <= X[1]; x++, n++) { const d = seg(S, i, o[0] + x * c, o[1] + y * c, o[2] + z * c); if (d < D[n]) D[n] = d; } yield; }
    const [X, Y, Z] = box(P.lo, P.hi); for (let z = Z[0]; z <= Z[1]; z++) for (let y = Y[0]; y <= Y[1]; y++) for (let x = X[0], n = x + y * sy + z * sz; x <= X[1]; x++, n++) if (D[n] < 9e2) { F[n] = melt(F[n], D[n], P.k); D[n] = 9e2; }
  }
  const field = (x, y, z) => { let f = 9e2; for (const P of parts) { const m = P.k + c; if (x < P.lo[0] - m || x > P.hi[0] + m || y < P.lo[1] - m || y > P.hi[1] + m || z < P.lo[2] - m || z > P.hi[2] + m) continue; f = melt(f, near(P, x, y, z), P.k); } return f; };
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], of = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  for (let z = 0; z < nz - 1; z++, yield) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const n = x + y * sy + z * sz; let k = 0; for (let q = 0; q < 8; q++) if (F[n + of[q]] < 0) k |= 1 << q; if (!k || k === 255) continue; let X = 0, Y = 0, Z = 0, w = 0; for (const [a, b] of E) { if (!((k >> a & 1) ^ (k >> b & 1))) continue; const fa = F[n + of[a]], t = fa / (fa - F[n + of[b]]); X += lerp(a & 1, b & 1, t); Y += lerp(a >> 1 & 1, b >> 1 & 1, t); Z += lerp(a >> 2, b >> 2, t); w++; } id[n] = P.length / 3; P.push(o[0] + (x + X / w) * c, o[1] + (y + Y / w) * c, o[2] + (z + Z / w) * c); }
  const ax = [[1, sy, sz], [sy, sz, 1], [sz, 1, sy]]; for (let z = 1; z < nz - 1; z++, yield) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const n = x + y * sy + z * sz; if (id[n] < 0) continue; const a = F[n] < 0; for (const [e, u, v] of ax) if (a !== F[n + e] < 0) { const q = [id[n], id[n - u], id[n - u - v], id[n - v]]; if (q.some(i => i < 0)) continue; a ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  const n = P.length / 3, nor = new Float32Array(n * 3), col = new Float32Array(n * 4), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), h = c * .3; let nb = 0; for (const p of parts) for (const b of p.B) nb = max(nb, b + 1); const B = new Float64Array(nb);
  for (let i = 0; i < n; i++) {
    if (!(i & 63)) yield; let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz, l; for (let k = 0; k < 2; k++) { const f = field(x, y, z); gx = (field(x + h, y, z) - f) / h; gy = (field(x, y + h, z) - f) / h; gz = (field(x, y, z + h) - f) / h; l = max(gx * gx + gy * gy + gz * gz, .2); const s = clamp(f / l, -c * .7, c * .7); x -= gx * s; y -= gy * s; z -= gz * s; }
    gx = field(x + h, y, z) - field(x - h, y, z); gy = field(x, y + h, z) - field(x, y - h, z); gz = field(x, y, z + h) - field(x, y, z - h); l = hypot(gx, gy, gz) || 1; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l;
    // 뼈마다의 살까지의 거리로 몫을 나눈다. 가까운 뼈일수록 더 따른다
    B.fill(9e2); let d0 = 9e2, r0 = 1; for (const p of parts) for (let k = 0; k < p.n; k++) { const j = k * 4, ax = x - p.O[j], ay = y - p.O[j + 1], az = z - p.O[j + 2], q = p.O[j + 3] * 1.6 + c; if (ax * ax + ay * ay + az * az > q * q) continue; const d = seg(p.S, k * 11, x, y, z), b = p.B[k]; if (d < B[b]) B[b] = d; if (d < d0) { d0 = d; r0 = min(p.S[k * 11 + 7], p.S[k * 11 + 9]); } }
    const kp = max(r0 * .26, c * .3), W = []; for (let b = 0; b < nb; b++) { const e = exp(-(B[b] - d0) / kp); if (e > .012) W.push([e, b]); } W.sort((a, b) => b[0] - a[0]); W.length = min(W.length, 4); const s = W.reduce((q, w) => q + w[0], 0); W.forEach(([e, b], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = e / s; });
    const q = paint(x, y, z, nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); col.set([q[0], q[1], q[2], q[3] ?? 1], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I); return g;
}

const cache = new Map();
// 한 번 빚은 모양은 같은 종끼리 나눠 쓴다. make 는 모양을 바로 주거나, 쉬어 가며 빚는 일감을 준다
let job = null, gently = false;
export function keep(key, make) { if (cache.has(key)) return cache.get(key); let q = make(); if (q.next) { if (gently) throw { key, it: q }; let r; do r = q.next(); while (!r.done); q = r.value; } cache.set(key, q); return q; }
// 화면이 멎지 않게 한 번에 몇 밀리초씩만 빚는다. 다 되었으면 fn 의 값을, 아직이면 null 을 준다
export function brew(fn, ms = 5) { if (job) { const end = performance.now() + ms, j = job; let r; do r = j.it.next(); while (!r.done && performance.now() < end); if (r.done) { cache.set(j.key, r.value); job = null; } return null; } gently = true; try { return fn(); } catch (e) { if (!e?.it) throw e; job = e; return null; } finally { gently = false; } }
// 살덩이 여럿을 한 겹으로 녹여 붙인다. list: [점들, 녹는 폭, 뼈의 번호 또는 자리마다의 번호, 마디를 나누는 수]
export const meld = (list, paint, nodes = 9e4) => skinOf(list.map(([p, k, b = 0, sub = 4]) => limb(p, typeof b === 'function' ? b : () => b, k || .001, sub)), nodes, paint);
// 멀리 있는 몸에 입힐 성긴 살갗. 가까운 점들을 한 점으로 모은다
function coarse(g) {
  if (g.userData.far) return g.userData.far; const A = g.attributes, n = A.position.count, I = g.index.array, P = A.position.array, T = I.length / 3, id = new Uint32Array(n), at = new Map(), pick = [], S = [], N = [], J = []; let e = 0; for (let i = 0; i < 300; i++) { const t = i * 7919 % T * 3, a = I[t] * 3, b = I[t + 1] * 3; e += hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) / 300; }
  const k = e * 1.8, q = v => floor(v / k) + 512; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], c = q(x) + q(y) * 1024 + q(z) * 1048576; let j = at.get(c); if (j === undefined) { at.set(c, j = pick.length); pick.push(i); S.push(0, 0, 0); N.push(0); } id[i] = j; S[j * 3] += x; S[j * 3 + 1] += y; S[j * 3 + 2] += z; N[j]++; }
  const o = new THREE.BufferGeometry(); for (const a in A) { const s = A[a], w = s.itemSize, b = new s.array.constructor(pick.length * w); pick.forEach((i, j) => { for (let c = 0; c < w; c++) b[j * w + c] = a === 'position' ? S[j * 3 + c] / N[j] : s.array[i * w + c]; }); o.setAttribute(a, new THREE.BufferAttribute(b, w, s.normalized)); }
  for (let t = 0; t < I.length; t += 3) { const a = id[I[t]], b = id[I[t + 1]], c = id[I[t + 2]]; if (a !== b && b !== c && a !== c) J.push(a, b, c); } o.setIndex(J); return g.userData.far = o;
}
// 가까우면 고운 살갗을, 멀면 성긴 살갗을 입힌다. 깃과 날개막은 가늘어서 성기게 하면 부서지므로 그대로 둔다
export const refine = (g, far) => g.traverse(o => { const u = o.userData; if (o.isMesh && (u.fine ??= o.geometry.index?.count > 9000 && !o.geometry.attributes.fe ? o.geometry : 0)) o.geometry = far ? coarse(u.fine) : u.fine; });
export function skinned(geo, m, bones) { const o = new THREE.SkinnedMesh(geo, m); o.castShadow = o.receiveShadow = true; geo.boundingSphere ?? geo.computeBoundingSphere(); o.boundingSphere = geo.boundingSphere.clone(); o.boundingSphere.radius *= 1.4; o.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); return o; }
// 눈. 홍채 위에 둥글거나 세로로 째진 동공을 얹는다
export function eyes(H, x, y, z, r, tone = '#2a1608', slit = 0) { const a = new THREE.MeshStandardMaterial({ color: tone, roughness: .1 }), k = new THREE.MeshStandardMaterial({ color: '#050302', roughness: .08 }), M = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); H.add(o); return o; }; for (const s of [1, -1]) { M(new THREE.SphereGeometry(r, 14, 10), a, s * x, y, z); M(new THREE.SphereGeometry(r * .62, 10, 8), k, s * (x + r * .46), y + r * .04, z + r * .2).scale.set(.92, slit ? 1.15 : 1, slit ? .36 : 1); } }
// 네발짐승과 두발짐승. spine 은 꼬리에서 머리까지, neck 과 tail 은 휘는 자리의 번호, legs 는 [x, y, z, 길이, 굵기, 걸음의 차례]
// graze: 고개를 숙여 풀을 뜯는 각도, flesh: 덧붙일 살 [점들, 녹는 폭, 따를 목뼈의 번호], paint: 자리마다의 빛깔
export function quad({ spine, m, legs, eyeAt, eye, extra, stride = .5, neck = [], tail = [], graze = 0, gallop = 0, trunk = 0, flesh = [], paint, belly = 1.35, hoof = .4, nodes = 1.2e5, leg = {} }) {
  const g = new THREE.Group(), J = (p, a, q = [0, 0, 0]) => { const o = new THREE.Group(); o.position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); p.add(o); return o; }, body = J(g, [0, 0, 0]), bones = [body], NB = [], TB = [], LB = [];
  { let p = body, q; for (const i of neck) { p = J(p, spine[i], q); q = spine[i]; NB.push(p); bones.push(p); } p = body; q = undefined; for (const i of tail) { p = J(p, spine[i], q); q = spine[i]; TB.push(p); bones.push(p); } }
  const back = min(...legs.map(l => l[2])), one = legs.every(l => l[2] === legs[0][2]), parts = [], thick = [];
  parts.push(limb(spine, u => { let b = 0; neck.forEach((i, k) => { if (u > i) b = 1 + k; }); tail.forEach((i, k) => { if (u < i) b = 1 + neck.length + k; }); return b; }, .001, 4));
  for (const [x, y, z, l, r, ph] of legs) {
    // 앞다리는 팔꿈치가 뒤로, 뒷다리는 무릎이 앞으로 뒤꿈치가 뒤로 꺾인다. 굵은 짐승일수록 기둥처럼 곧다
    const hind = one || z === back, s = st(.17, .06, r / l), T = lerp(1.2, hind ? 2.3 : 1.9, s), b = l * s, i = bones.length, hip = J(body, [x, y, z]), kz = z + (hind ? -.055 : 0) * b, kn = J(hip, [x, y - l * .52, kz], [x, y, z]), ft = J(kn, [x, y - l * .92, z - .01 * b], [x, y - l * .52, kz]); bones.push(hip, kn, ft); LB.push({ hip, kn, ft, ph, hind, l });
    const f = leg.foot ?? 1, P = hind ? [[x * .8, y + l * .1, z + .03 * b, r * T * .8, r * T * 1.15], [x * .95, y - l * .08, z + .035 * b, r * T, r * T * 1.25], [x, y - l * .3, z + .05 * b, r * lerp(1.1, 1.35, s), r * lerp(1.12, 1.6, s)], [x, y - l * .5, z - .045 * b, r * .84, r * lerp(.9, 1.05, s)], [x, y - l * .57, z - .062 * b, r * .74], [x, y - l * .78, z - .035 * b, r * lerp(.78, .56, s)], [x, y - l * .92, z - .012 * b, r * .74], [x, y - l * .965, z + r * .5 * f, r * .86 * f, r * .55]] : [[x * .85, y + l * .12, z - .02 * b, r * T * .75, r * T * 1.1], [x, y - l * .04, z, r * T, r * T * 1.12], [x, y - l * .25, z - .03 * b, r * 1.22, r * lerp(1.1, 1.4, s)], [x, y - l * .5, z + .005 * b, r * .86], [x, y - l * .56, z + .004 * b, r * .8], [x, y - l * .78, z - .004 * b, r * lerp(.78, .55, s)], [x, y - l * .92, z - .005 * b, r * .74], [x, y - l * .965, z + r * .5 * f, r * .86 * f, r * .55]];
    parts.push(limb(P, u => u < 3.35 ? i : u < 6.2 ? i + 1 : i + 2, r * lerp(.9, 1.7, s)));
  }
  for (const [pts, k, b = 0] of flesh) { const i = b < 0 ? 0 : b; for (const s of pts.some(p => p[0]) ? [1, -1] : [1]) parts.push(limb(pts.map(p => [p[0] * s, ...p.slice(1)]), () => i, k)); }
  const ly = legs[0][1], ll = legs[0][3], skin = keep(JSON.stringify([spine, legs, neck, tail, flesh, belly, hoof, leg]), () => skinOf(parts, nodes, (x, y, z, X, Y, Z) => { const h = (y - ly + ll) / ll, k = lerp(1, belly, st(-.2, -.85, Y) * st(.35, .6, h)) * lerp(1, .8, st(.3, .9, Y)) * lerp(hoof, 1, st(.03, .07, h)), c = paint?.(x, y, z, X, Y, Z, h) ?? [1, 1, 1]; return [c[0] * k, c[1] * k, c[2] * k, c[3] ?? 1]; }));
  g.updateMatrixWorld(true); g.add(skinned(skin, m, bones));
  const head = NB[NB.length - 1 - trunk] ?? body, hq = neck.length ? spine[neck[neck.length - 1 - trunk]] : [0, 0, 0], H = J(head, [0, 0, 0], hq); if (eyeAt) eye(H, ...eyeAt); extra?.(body, m, H, TB.map((b, i) => J(b, [0, 0, 0], spine[tail[i]])));

  const nn = NB.length - trunk, base = max(...legs.map(l => l[3])); let q = random() * 6, t0 = null, gl = 0, gx = 0, gy = 0, gt = 0, gz = 0, eat = 0, et = 2 + random() * 5, tilt = 0, turn = 0, h0 = null;
  return { g, m: [m], head: H, feet: LB.map(l => l.ft), sole: [legs[0][4] * (leg.foot ?? 1) * 1.15, legs[0][4] * (leg.foot ?? 1) * 1.45, leg.toe ?? 0], anim(t, v, c) {
    const dt = t0 === null ? 0 : max(0, min(.1, t - t0)); t0 = t; v = max(0, v); const go = st(0, .16, v), run = gallop * st(.85, 1.25, v), A = go * stride * (.42 + .5 * min(v, 1.3)), L = max(base * .3, 3.7 * base * sin(A)) * (1 + .5 * run); q += dt * PI * 2 * (c?.v ?? 3) * v / L; const s2 = sin(q * 2);
    const lw = c?.lw ?? 0, lq = c?.lq ?? 0; let dn = 0; for (const l of LB) { const p = q + lerp(l.ph, (l.hind ? PI * 1.05 : 0) + (l.ph > 2 && l.ph < 3.3 || l.ph > 3.3 ? .55 : 0), run), up = max(0, cos(p)); let h = -sin(p) * A - run * .08, k = go * (up * (.35 + .6 * min(v, 1.2)) * (stride * 1.7) + .06); if (lw > 0) { const H = l.hind ? lerp(.8, -.4, st(.1, .95, lq)) : -.45 - .5 * sin(min(1, lq * 1.5) * PI * .5) + .35 * st(.65, 1, lq), K = l.hind ? .15 + .95 * sin(lq * PI) : .08 + 1.25 * (1 - st(.4, .92, lq)); h += (H - h) * lw; k += (K - k) * lw; } l.hip.rotation.x = h; l.kn.rotation.x = k; l.ft.rotation.x = clamp(-(h + k) * .75 + go * up * .45, -.9, .7); dn += (1 - cos(h)) * l.l * (1 - lw); const a = cos(p) > 0; if (l.air && !a && go > .5) c?.steps?.push(l.ft); l.air = a; }
    body.position.y = -dn / LB.length * .8 * (1 - run * .5) + run * base * .09 * max(0, sin(q * 1 + .6)); body.rotation.x = run * .085 * sin(q + 2.2) + go * (1 - run) * .012 * s2; body.rotation.z = go * (1 - run) * .022 * sin(q);
    // 가만히 있으면 두리번거리거나 고개 숙여 풀을 뜯는다
    if ((gt -= dt) < 0) { gt = 1.4 + random() * 3.6; gx = (random() - .5) * (random() < .4 ? .3 : 1.5); gy = (random() - .5) * .24; } if ((et -= dt) < 0) { eat = eat ? 0 : 1; et = eat ? 4 + random() * 6 : 3 + random() * 6; }
    const e = graze && eat && v < .06 && (c?.st ?? 'rest') !== 'gaze' && !(c?.nod > .1) && !(c?.roar > .01) ? 1 : 0; gz += (e - gz) * min(1, dt * 1.6); gl += (gx * (1 - .75 * go) * (1 - gz * .7) - gl) * min(1, dt * 2.6); tilt += (gy * (1 - gz) - tilt) * min(1, dt * 2.6);
    if (h0 !== null && dt) turn += (clamp((((c?.h ?? 0) - h0 + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, -.1, .1) / dt * .25 - turn) * min(1, dt * 4); h0 = c?.h ?? null; const r = c?.roar ?? 0;
    for (let i = 0; i < nn; i++) { const f = i === nn - 1 ? 1.25 : 1; NB[i].rotation.set((graze * gz * (i === nn - 1 ? .55 : 1.2) + tilt + go * .035 * s2 - run * .12 * sin(q + 2.2) - r * .45 * (i === nn - 1 ? .4 : 1) + gz * sin(t * 5) * .02 * f) / nn * 1.3, (gl * f + clamp(turn, -.7, .7) * .5) / nn, 0); }
    for (let i = 0; i < trunk; i++) NB[nn + i].rotation.set(sin(t * .8 + i * .9) * .14 - r * .7 * (i < trunk - 1 ? 1 : .5), 0, sin(t * .53 + i * .7) * .12);
    TB.forEach((b, i) => { const w = 1 / TB.length; b.rotation.set(-run * .25 * w + sin(t * .9 + i) * .05 * w, (sin(t * 1.25 - i * .8) * (.22 + .1 * go) - clamp(turn, -1, 1) * .7) * w * 1.6, 0); });
  } };
}
