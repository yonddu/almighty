// 분자보다 작은 단계들. 전자, 핵자, 쿼크, 그리고 시공간의 거품.
import * as THREE from 'three';
import { V, C, rnd, smooth } from './stages.js';
const { sin, cos, PI, max, min, abs, hypot, random, exp, floor, sqrt } = Math;
const Z1 = V(0, 0, 1);
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const TILT = new THREE.Euler(-.42, .5, .1);

// 구아닌과 사이토신. 결정 구조에서 잰 표준 자리(옹스트롬)
const GUA = { "C1'": [-2.477, 5.399], N9: [-1.289, 4.551], C8: [.023, 4.962], N7: [.87, 3.969], C5: [.071, 2.833], C6: [.424, 1.46], O6: [1.554, .955], N1: [-.7, .641], C2: [-1.999, 1.087], N2: [-2.949, .139], N3: [-2.342, 2.364], C4: [-1.265, 3.177] };
const CYT = { "C1'": [-2.477, 5.402], N1: [-1.285, 4.542], C2: [-1.472, 3.158], O2: [-2.628, 2.709], N3: [-.391, 2.344], C4: [.837, 2.868], N4: [1.875, 2.027], C5: [1.056, 4.275], C6: [-.023, 5.068] };
const DOUBLE = new Set(['G:C8N7', 'G:C6O6', 'G:C2N3', 'G:C4C5', 'C:C2O2', 'C:N3C4', 'C:C5C6']), VAL = { H: 2.2, C: 2.55, N: 3.04, O: 3.44, P: 2.19 };
const FOCUS = V(.424, 1.46, 0);
function base(o, tag, flip) {
  const A = Object.entries(o).map(([n, [x, y]]) => ({ n: tag + ':' + n, el: n[0], p: V(x, flip ? -y : y, 0) })), at = n => A.find(a => a.n === tag + ':' + n).p, add = (n, p) => A.push({ n: tag + ':' + n, el: 'H', p });
  const ring = (n, a, b, l) => add('H' + n, at(n).clone().add(at(n).clone().multiplyScalar(2).sub(at(a)).sub(at(b)).setLength(l))), amino = (n, c) => { for (const s of [1, -1]) add('H' + n + s, at(n).clone().add(at(n).clone().sub(at(c)).setLength(1.01).applyAxisAngle(Z1, s * PI / 3))); };
  if (tag === 'G') { ring('C8', 'N9', 'N7', 1.08); ring('N1', 'C6', 'C2', 1.01); amino('N2', 'C2'); } else { ring('C5', 'C4', 'C6', 1.08); ring('C6', 'C5', 'N1', 1.08); amino('N4', 'C4'); } return A;
}
// 당과 인산으로 된 뼈대. 결합 길이와 각도를 지키도록 풀어서 자리를 잡는다
function backbone(k) {
  const turn = (v, n) => v.clone().applyAxisAngle(Z1, n * PI / 5).add(t1.set(0, 0, n * 3.38)), cyl = (r, a, z) => V(r * cos(a * PI / 180), r * sin(a * PI / 180), z), P0 = turn(cyl(8.9, 94.6, -2), k), P1 = turn(cyl(8.9, 94.6, -2), k + 1), c1 = turn(V(-2.477, 5.4, 0), k), n = turn(V(-1.288, 4.546, 0), k), out = c1.clone().sub(n).normalize(), mid = P0.clone().lerp(P1, .5);
  const x = { n, c1, P: P0, Q: P1, o4: c1.clone().addScaledVector(out, 1).add(V(0, 0, -.9)), c2: c1.clone().addScaledVector(out, .9).add(V(0, 0, .9)), c4: c1.clone().lerp(mid, .6).add(V(0, 0, -.5)), c3: c1.clone().lerp(mid, .6).add(V(0, 0, .7)) }; x.c5 = x.c4.clone().lerp(P0, .4); x.o5 = x.c4.clone().lerp(P0, .7); x.o3 = x.c3.clone().lerp(P1, .5);
  const con = 'c1 o4 1.42,o4 c4 1.45,c4 c3 1.52,c3 c2 1.52,c2 c1 1.52,c4 c5 1.51,c5 o5 1.43,o5 P 1.6,c3 o3 1.43,o3 Q 1.6,o4 c3 2.35,c1 c4 2.35,c1 c3 2.4,c2 c4 2.4,o4 c2 2.35,c3 c5 2.55,o4 c5 2.4,c4 o5 2.45,c5 P 2.6,c4 o3 2.45,c2 o3 2.45,c3 Q 2.6,n o4 2.45,n c2 2.5'.split(',').map(s => s.split(' ')), fix = { n: 1, c1: 1, P: 1, Q: 1 };
  for (let i = 0; i < 260; i++) for (const [a, b, l] of con) { t1.copy(x[b]).sub(x[a]); const d = t1.length(), m = (d - l) / d, wa = fix[a] ? 0 : 1, wb = fix[b] ? 0 : 1; if (wa + wb) { x[a].addScaledVector(t1, m * wa / (wa + wb)); x[b].addScaledVector(t1, -m * wb / (wa + wb)); } }
  const u = x.o5.clone().sub(P0).normalize(), w = turn(x.o3, -1).sub(P0); /* 앞 잔기의 산소는 같은 꼴이므로 한 칸 돌려 쓴다 */ w.normalize(); const b = u.clone().add(w).negate().normalize(), m = u.clone().cross(w).normalize(), o = [1, -1].map(s => P0.clone().add(b.clone().multiplyScalar(.6).addScaledVector(m, s * .8).setLength(1.48)));
  const L = [['O4', x.o4], ['C2', x.c2], ['C3', x.c3], ['C4', x.c4], ['C5', x.c5], ['O5', x.o5], ['O3', x.o3], ['P', P0], ['O1', o[0]], ['O2', o[1]]]; return L.map(([nm, p]) => ({ n: 'B:' + nm, el: nm[0], p }));
}
const COL = { C: '#8fa6ae', N: '#4a7cff', O: '#ff4632', H: '#eef4ff', P: '#ffa030' }, RAD = { C: .36, N: .35, O: .34, H: .22, P: .44 };

export const quantum = (K, M) => {
  const { mat, mesh, inst, put, aim, dots, lines, sparks, vol, film, T } = K, low = K.low, ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
  // 광자: 물결치는 빛 한 묶음
  function photon(st, n = 56) { const L = lines(st, n, '#ffffff', .05), o = { on: false, t: 0 }; return { o, fire(from, to, c, T = 1.1, done) { Object.assign(o, { on: true, t: 0, from: from.clone(), to: to.clone(), c, T, done }); }, tick(dt) {
    if (!o.on) return; o.t += dt; const k = o.t / o.T, d = t1.copy(o.to).sub(o.from), len = d.length(); d.normalize(); const y = t2.crossVectors(d, V(.2, 1, .3)).normalize(), at = (s, out) => { const x = k * (len + 3) - s * 3, e = exp(-Math.pow((s - .5) * 4.2, 2)) * smooth(0, 1, x) * smooth(len, len - .7, x); out.copy(o.from).addScaledVector(d, min(x, len)).addScaledVector(y, sin(s * 46) * .34 * e); return e; };
    for (let i = 0; i < n; i++) { const e = at(i / n, t3); at((i + 1) / n, t4); L.set(i, t3, t4, o.c[0], o.c[1], o.c[2], .4 + e); if (o.t >= o.T) L.set(i, t3, t3, 0, 0, 0, 0); } L.flush(); if (o.t >= o.T) { o.on = false; o.done?.(); } } }; }

  // --- 분자 ---
  function molecule(st) {
    const S = .56, g = new THREE.Group(); g.rotation.copy(TILT); g.scale.setScalar(S); st.g.add(g); const box = { g, uA: st.uA, fog: st.fog }, fx = st.fx = sparks(st, 500);
    // 가운데 염기쌍과 위아래로 쌓인 이웃
    const all = []; for (const k of [0, -1, 1, -2]) { const G = [...base(GUA, 'G').map(a => ({ ...a, side: 0 })), ...backbone(0).map(a => ({ ...a, side: 0 }))], Y = [...base(CYT, 'C', true).map(a => ({ ...a, side: 1 })), ...backbone(0).map(a => ({ ...a, side: 1, p: V(a.p.x, -a.p.y, -a.p.z) }))]; for (const a of [...G, ...Y]) all.push({ ...a, k, o: a.p.applyAxisAngle(Z1, k * PI / 5).add(V(0, 0, k * 3.38)).sub(FOCUS), p: V(), ph: random() * 99 }); }
    const near = all.filter(a => !a.k), far = all.filter(a => a.k), link = L => { const B = []; for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const a = L[i], b = L[j]; if (a.k !== b.k || a.side !== b.side) continue; const d = a.o.distanceTo(b.o); if (d < (a.el === 'H' || b.el === 'H' ? 1.2 : a.el === 'P' || b.el === 'P' ? 1.75 : 1.64)) B.push([a, b, DOUBLE.has(a.n + b.n.slice(2)) || DOUBLE.has(b.n + a.n.slice(2))]); } return B; };
    const nb = link(near), fb = link(far), rod = new THREE.CylinderGeometry(.09, .09, 1, 10, 1, true).rotateX(PI / 2), sticks = nb.reduce((s, b) => s + (b[2] ? 2 : 1), 0);
    const AM = inst(box, ball(1, 26, 18), mat(st, { c0: '#8890a0', c1: '#ffffff', rim: '#405468', gl: '#10151c', pat: 0, sp: 1.3, fp: 2.4 }), near.length, i => COL[near[i].el]), BM = inst(box, rod, mat(st, { c0: '#5a7080', c1: '#a8c4d0', rim: '#80c8ff', gl: '#0c1822', pat: 0, sp: .8 }), sticks);
    const FM = inst(box, ball(1, 16, 12), mat(st, { c0: '#404a60', c1: '#8894b0', rim: '#90a8d8', al: .14, pat: 0, sp: 1, dw: false, fd: .05 }), far.length, i => COL[far[i].el]), FB = inst(box, rod, mat(st, { c0: '#2a3a50', c1: '#5a7090', rim: '#7aa0d0', al: .2, pat: 0, dw: false, fd: .05 }), fb.length);
    far.forEach((a, i) => put(FM, i, a.o, RAD[a.el])); const stick = (im, i, a, b, off = 0) => { t1.copy(b).sub(a); const l = t1.length(); aim(q1, t1); t2.copy(a).add(b).multiplyScalar(.5); if (off) t2.addScaledVector(t3.set(-t1.y, t1.x, 0).normalize(), off); st.m4 ??= new THREE.Matrix4(); st.m4.compose(t2, q1, t4.set(off ? .65 : 1, off ? .65 : 1, l)); im.setMatrixAt(i, st.m4); }; fb.forEach(([a, b], i) => stick(FB, i, a.o, b.o));
    // 전자: 결합마다 두 원자 사이를 오가고, 고리 위아래로 흐른다
    const NB = nb.length, uB = { value: Array.from({ length: NB * 2 }, () => new THREE.Vector4()) }, rings = [['G', 'N1 C2 N3 C4 C5 C6'], ['G', 'C4 C5 N7 C8 N9'], ['C', 'N1 C2 N3 C4 C5 C6']].map(([t, s]) => s.split(' ').map(n => near.find(a => a.n === t + ':' + n))), uR = { value: rings.map(() => new THREE.Vector4()) };
    const eu = { uB, uR }, ed = `uniform vec4 uB[${NB * 2}],uR[3];`;
    dots(box, low ? 2600 : 5200, `float n=floor(h.x*${NB}.);int i=int(n);vec3 A=uB[i*2].xyz,B=uB[i*2+1].xyz;float pl=uB[i*2].w,t=uT*(.75+h.y*.7)+h.z*31.,k=floor(t),f=fract(t);vec3 r=h33(vec3(n*3.1+h.w*91.,k*.37,h.y*57.));vec3 u=normalize(B-A),x=normalize(cross(u,vec3(.13,.2,1.))),y=cross(u,x);
float o=r.x<.5+.28*pl?1.:-1.,w=mix(-.22,1.22,smoothstep(0.,1.,f));if(o<0.)w=1.-w;float an=r.y*6.28+f*7.*o,q=(.1+.34*r.z)*(.35+sin(3.1416*clamp(w,0.,1.)));p=mix(A,B,w)+(x*cos(an)+y*sin(an))*q;s=.2;c=mix(vec3(.25,.75,1.5),vec3(1.1,1.3,1.5),r.z*r.z);a=sin(3.1416*f)*.85;`, { u: eu, def: ed, soft: 5 });
    dots(box, low ? 520 : 900, `int i=int(floor(h.x*3.));vec4 R=uR[i];float sd=h.y<.5?1.:-1.,an=h.z*6.283+uT*(1.1+.5*h.w)*(i==1?1.:-1.)*sd,w=.62+.25*sin(uT*2.+h.w*30.);p=R.xyz+vec3(cos(an),sin(an),0.)*(R.w+(h.w-.5)*.75);p.z+=sd*w;s=.24;c=mix(vec3(1.5,.75,.18),vec3(1.5,.35,.6),h.w);a=.75;`, { u: eu, def: ed, soft: 5 });
    dots(box, NB * 2, `int i=gl_VertexID/2;p=mix(uB[i*2].xyz,uB[i*2+1].xyz,.25+.5*float(gl_VertexID%2));s=2.3+.3*sin(uT*2.+h.x*9.);c=vec3(.14,.4,.85);a=.075;`, { u: eu, def: ed, soft: 3 });
    const nk = low ? 12 : 18; dots(box, NB * nk, `int i=gl_VertexID/${nk};float n=float(i),k=float(gl_VertexID%${nk})/${nk}.,w=2.2+1.4*h21(vec2(n,3.)),t=(uT-k*.3)*w+n*2.4;vec3 A=uB[i*2].xyz,B=uB[i*2+1].xyz,u=normalize(B-A),x=normalize(cross(u,vec3(.13,.2,1.))),y=cross(u,x);float z=.5+.62*sin(t)+.12*uB[i*2].w,an=t*2.3+n;p=mix(A,B,z)+(x*cos(an)+y*sin(an))*(.34+.16*cos(t*2.));s=mix(.42,.1,k);c=vec3(.7,1.5,2.2);a=(1.-k)*(1.-k)*(k<.02?1.6:.55);`, { u: eu, def: ed, soft: 4 });
    // 염기를 잇는 수소 결합 셋
    const F = n => near.find(a => a.n === n), HB = [['C:HN41', 'G:O6'], ['G:HN1', 'C:N3'], ['G:HN2-1', 'C:O2']].map(([a, b]) => [F(a) ?? null, F(b)]), pick = (d, acc) => near.filter(a => a.el === 'H' && a.n[0] === d).sort((a, b) => a.o.distanceTo(acc.o) - b.o.distanceTo(acc.o))[0]; HB[0][0] = pick('C', HB[0][1]); HB[1][0] = pick('G', HB[1][1]); HB[2][0] = pick('G', HB[2][1]);
    const dash = { frag: 'c*=smoothstep(.15,.6,abs(fract(vU.x*vL*3.-uT*.9)-.5)*2.);' }, hl = lines(box, 3, '#ffe6a0', .16, dash);
    // 물 분자. 서로 수소를 내밀어 붙잡았다 놓는다
    const nW = low ? 34 : 54, W = Array.from({ length: nW }, () => ({ p: V().randomDirection().multiplyScalar(4 + random() * 7), v: V(), q: new THREE.Quaternion().random(), w: V(), h: [V(), V()], n: [null, null], d: [9, 9] })), wO = inst(box, ball(.4, 18, 12), mat(st, { c0: '#8a1c14', c1: '#ff6a50', rim: '#ffb0a0', gl: '#2a0604', pat: 0, sp: 1.6, al: .9, dw: true }), nW), wH = inst(box, ball(.25, 14, 10), mat(st, { c0: '#8090a8', c1: '#f4f8ff', rim: '#a0c0e0', gl: '#141a22', pat: 0, sp: 1.2 }), nW * 2), wl = lines(box, nW * 2, '#7ac8ff', .1, dash), solid = near.filter(a => a.el !== 'H'), HA = [V(.757, .586, 0), V(-.757, .586, 0)];
    let heat = 0, open = 0; st.act = () => { heat = 5.5; }; const Rz = 9;
    return (dt, t) => {
      heat = max(0, heat - dt); const hot = heat > 0 ? smooth(5.5, 4.5, heat) * smooth(0, 1.6, heat) : 0; open += (hot - open) * (1 - exp(-dt * 1.6)); const j = .035 + hot * .16;
      for (const a of near) { const s = a.side ? -1 : 1, w = 9 + (a.ph % 5); a.p.copy(a.o).add(t1.set(sin(t * w + a.ph), sin(t * w * 1.13 + a.ph * 2), sin(t * w * .9 + a.ph * 3)).multiplyScalar(j)); a.p.y += s * (open * 1.9 + .05 * sin(t * 2.3)); a.p.z += (a.o.x + .4) * .05 * sin(t * 1.4 + a.side) + s * open * .9 * sin(t * 1.9); }
      near.forEach((a, i) => put(AM, i, a.p, RAD[a.el])); AM.instanceMatrix.needsUpdate = true; let n = 0; nb.forEach(([a, b, d], i) => { if (d) { stick(BM, n++, a.p, b.p, .1); stick(BM, n++, a.p, b.p, -.1); } else stick(BM, n++, a.p, b.p); uB.value[i * 2].set(a.p.x, a.p.y, a.p.z, max(-1, min(1, (VAL[b.el] - VAL[a.el]) * 1.1))); uB.value[i * 2 + 1].set(b.p.x, b.p.y, b.p.z, 0); }); BM.instanceMatrix.needsUpdate = true;
      rings.forEach((r, i) => { t1.set(0, 0, 0); for (const a of r) t1.add(a.p); t1.multiplyScalar(1 / r.length); uR.value[i].set(t1.x, t1.y, t1.z, t1.distanceTo(r[0].p)); });
      HB.forEach(([a, b], i) => { const d = a.p.distanceTo(b.p), k = smooth(3, 2.1, d); hl.set(i, a.p, b.p, 1.3 * k, 1.3 * k, 1.3 * k, 1); }); hl.flush();
      // 물
      for (const w of W) { w.d[0] = w.d[1] = 9; w.n[0] = w.n[1] = null; for (let k = 0; k < 2; k++) w.h[k].copy(HA[k]).applyQuaternion(w.q); }
      const kick = 7 + hot * 34; for (let i = 0; i < nW; i++) { const a = W[i]; for (let k = 0; k < i; k++) { const b = W[k]; t1.copy(b.p).sub(a.p); const r = t1.length() + 1e-4; if (r > 4.4) continue; t1.multiplyScalar(1 / r); const f = r < 2.8 ? (r - 2.8) * 26 : r < 3.6 ? (r - 2.8) * 4 * (1 - hot) : 0; a.v.addScaledVector(t1, f * dt); b.v.addScaledVector(t1, -f * dt);
          for (const [x, y, s] of [[a, b, 1], [b, a, -1]]) for (let m = 0; m < 2; m++) { const e = r * (1.6 - x.h[m].dot(t1) * s); if (e < x.d[m] && x.n[1 - m] !== y) { x.d[m] = e; x.n[m] = y; } } }
        for (const s of solid) { t1.copy(a.p).sub(s.p); const r = t1.length(); if (r < 3) a.v.addScaledVector(t1, (3 - r) * 14 * dt / max(r, .5)); else if (r < 3.4 && s.el !== 'C' && r < a.d[0]) { a.d[0] = r; a.n[0] = s; } }
        a.v.add(t1.set(rnd(), rnd(), rnd()).multiplyScalar(kick * dt)); a.v.multiplyScalar(exp(-dt * 1.4)); const l = a.p.length(); if (l > Rz) a.v.addScaledVector(a.p, (Rz - l) * dt * .3); a.p.addScaledVector(a.v, dt); a.w.add(t1.set(rnd(), rnd(), rnd()).multiplyScalar((9 + hot * 50) * dt));
        for (let k = 0; k < 2; k++) { const o = a.n[k]; if (o) { t1.copy(o.p).sub(a.p); const r = t1.length(); t1.multiplyScalar(1 / r); t2.crossVectors(a.h[k], t1); a.w.addScaledVector(t2, dt * 16 * (1 - hot * .8)); const c = smooth(.72, .93, a.h[k].dot(t1)) * smooth(3.7, 3.1, r); wl.set(i * 2 + k, t3.copy(a.p).add(a.h[k]), o.p, .7 * c, .8 * c, c, 1); } else wl.set(i * 2 + k, a.p, a.p, 0, 0, 0, 0); }
        a.w.multiplyScalar(exp(-dt * 3)); const an = a.w.length() * dt; if (an > 1e-5) a.q.premultiply(q1.setFromAxisAngle(t1.copy(a.w).normalize(), an)); put(wO, i, a.p); put(wH, i * 2, t1.copy(a.p).add(a.h[0])); put(wH, i * 2 + 1, t1.copy(a.p).add(a.h[1])); }
      wO.instanceMatrix.needsUpdate = wH.instanceMatrix.needsUpdate = true; wl.flush(); if (hot > .3 && random() < .5) fx.emit(t1.randomDirection().multiplyScalar(5), t2.randomDirection().multiplyScalar(2), [1.2, .5, .1], .7, .1);
    };
  }

  // --- 원자 ---
  function atom(st) {
    const S = 1.95, g = new THREE.Group(); g.rotation.copy(TILT); g.scale.setScalar(S); st.g.add(g); const box = { g, uA: st.uA, fog: st.fog }, fx = st.fx = sparks(st, 500), nbr = [['O', 1.554, .955], ['N', -.7, .641], ['C', .071, 2.833]].map(([e, x, y]) => ({ e, p: V(x, y, 0).sub(FOCUS) })), uN = { value: nbr.map(n => n.p) }, uEx = { value: 0 }, uS = { value: V(0, 0, 0) }, uP = { value: V(1, 0, 0) };
    // 전자 구름. sp2 결합 세 갈래와 위아래의 파이 구름을 파동함수 그대로 겹치고, 같은 밀도를 잇는 면을 유리처럼 그린다
    film(box, 2.3, low ? 26 : 44, { uN, uEx, uS, uP }, `uniform vec3 uN[3],uS,uP;uniform float uEx;vec3 kc,ks;const vec3 ISO=vec3(.02,.0042,.009);
vec3 D(vec3 p){float r=length(p),e0=exp(-3.05*r),p1=p.z*e0,p2=0.,s=0.;for(int j=0;j<3;j++){vec3 w=p-uN[j],u=normalize(uN[j]);float rb=length(w),eb=exp(-(j==0?4.2:3.4)*rb),f=e0*(.577*r+1.414*dot(p,u))*kc[j]+eb*(.577*rb-1.414*dot(w,u))*1.15*ks[j];s+=f*f;p2+=(j==0?1.:-.6)*w.z*eb;}
float w=uT*3.4,re=p1*(1.-.6*uEx)+p2*(.42+.34*cos(w)),im=p2*.34*sin(w),x=exp(-1.2*r)*(1.-.66*r)*(dot(p,uP)*1.2+.32*cos(uT*5.))*uEx;return vec3(s,re*re+im*im,x*x*.55);}
vec3 tint(int k,vec3 p,float nv){return k==0?mix(vec3(.12,.5,1.5),vec3(.5,1.4,1.6),.5+.5*sin(length(p)*7.-uT*4.)):k==1?(p.z>0.?mix(vec3(1.7,.7,.12),vec3(1.7,1.2,.5),nv):mix(vec3(1.5,.18,.6),vec3(1.2,.5,1.4),nv)):vec3(.3,1.5,.8);}`, 'kc=cos(uS);ks=sin(uS);', 'e+=vec3(.12,.45,1.3)*v.x*1.5+(p.z>0.?vec3(1.5,.55,.08):vec3(1.4,.12,.5))*v.y*9.+vec3(.2,1.3,.6)*v.z*2.2+vec3(1.4,1.6,2.)*exp(-14.*length(p))*2.4;');
    // 전자를 만난 자리. 반짝임 하나가 관측 한 번이다
    dots(box, low ? 1700 : 3400, `float t=uT*(1.3+h.y)+h.z*40.,k=floor(t),f=fract(t);vec3 r=h33(vec3(h.x*97.,k*.31,h.w*61.)),v=h33(vec3(h.w*83.,h.x*47.,k*.43));
if(h.x<.62){int j=int(r.x*2.999);vec3 d=uN[j];float m=clamp(.5+(uS[j]-.785)*.5,0.,1.),q=length(d);vec3 u=d/q,x=normalize(cross(u,vec3(.1,.2,1.))),y=cross(u,x);float z=r.y+r.z-1.;z=.5+z*.72+(m-.5)*.6;float o=sqrt(-log(v.x+.02))*.2,an=v.y*6.283;p=u*q*z+(x*cos(an)+y*sin(an))*o;c=vec3(.45,.95,1.6);}
else{float R=-log((r.x+.01)*(r.y+.01)*(r.z+.01)*(v.x+.01))/6.1*(1.+uEx*1.5),z=pow(v.y,.33)*(v.z<.5?1.:-1.),an=h.y*6.283+k;p=vec3(vec2(cos(an),sin(an))*sqrt(1.-z*z),z)*R;if(h.x>.86)p+=uN[int(h.w*2.999)];c=z>0.?vec3(1.6,.85,.3):vec3(1.6,.4,.8);}
s=.045;a=exp(-f*3.5)*1.1;`, { u: { uN, uS, uEx }, def: 'uniform vec3 uN[3],uS;uniform float uEx;', soft: 5 });
    // 눈으로 따라갈 수 있게 그린 전자의 빛줄기
    const nE = 10, nT = low ? 34 : 54; dots(box, nE * nT, `float id=float(gl_VertexID/${nT}),k=float(gl_VertexID%${nT})/${nT}.;p=eP(id,uT-k*.34/(1.+uEx*1.2));s=mix(.12,.03,k);c=id<2.?vec3(1.7,1.7,2.):id<8.?vec3(.55,1.3,2.):vec3(2.,1.1,.4);a=(1.-k)*(1.-k)*(k<.03?2.4:.9);`, { u: { uN, uEx }, soft: 4, def: `uniform vec3 uN[3];uniform float uEx;vec3 eP(float id,float t){if(id<2.){float a=t*8.+id*3.14;return .15*vec3(cos(a),sin(a*1.31),sin(a)*.8);}
if(id<8.){int j=int(mod(id,3.));vec3 d=uN[j];float L=length(d),w=2.+.33*id,s=.5+.5*sin(t*w+id*2.4)+.1*sin(t*w*2.7+id),a=t*(4.6+id*.3)+id;vec3 u=d/L,x=normalize(cross(u,vec3(.1,.2,1.))),y=cross(u,x);return u*L*s+(x*cos(a)+y*sin(a))*(.1+.24*sin(3.1416*clamp(s,0.,1.)));}
float w=t*1.8+(id-8.)*3.14,b=tanh(5.*sin(w)),a=t*2.6+id*2.,r=(.5+.22*sin(t*3.1+id))*(1.+uEx*1.7);return vec3(cos(a)*r,sin(a)*r,b*(.55+.22*cos(w*2.))*(1.+uEx*.9));}` });
    // 원자핵은 점으로만 보인다
    dots(box, 4, `int i=gl_VertexID;p=i==0?vec3(0.):uN[i-1];s=.16;c=i==0?vec3(3.,2.2,1.4):i==1?vec3(2.4,.5,.3):i==2?vec3(.5,.9,2.6):vec3(1.5,1.7,1.9);a=.8+.2*sin(uT*9.+h.x*9.);`, { u: { uN }, def: 'uniform vec3 uN[3];', soft: 9 });
    const ph = photon(st); let ex = 0, tx = 0, idle = 4, held = 0; const hit = () => { if (ph.o.on || tx) return; idle = 12; const d = V(rnd(), .8 + random(), rnd(.4)).normalize(); ph.fire(d.clone().multiplyScalar(7), V(), [.5, 1.4, .9], 1.1, () => { tx = 1; held = 2.6; uP.value.copy(d).applyQuaternion(q1.setFromEuler(TILT).invert()).cross(Z1).normalize(); fx.pop(V(), 60, [.6, 1.6, 1], 2.6, .9, .14); M.on?.('photon'); }); }; st.act = hit;
    return (dt, t) => { idle -= dt; if (idle < 0) hit(); if (tx && (held -= dt) < 0) { tx = 0; const d = V(rnd(), rnd(), rnd(.4)).normalize(); ph.fire(V(), d.multiplyScalar(8), [1.5, .7, .25], 1.3); fx.pop(V(), 40, [1.6, .8, .3], 2, .8, .12); M.on?.('emit'); } ex += (tx - ex) * (1 - exp(-dt * (tx ? 5 : 3))); uEx.value = ex; uS.value.set(.98 + .2 * sin(t * 2.1), .86 + .22 * sin(t * 1.7 + 2), .785 + .24 * sin(t * 1.9 + 4)); ph.tick(dt); };
  }

  // --- 원자핵 ---
  function nucleus(st) {
    const fx = st.fx = sparks(st, 900), CP = C('#ff6a3a'), CN = C('#5a8cff'), R = .74, N = Array.from({ length: 12 }, (_, i) => ({ p: V().randomDirection().multiplyScalar(1 + random()), v: V(), q: i % 2, c: C(i % 2 ? '#ff6a3a' : '#5a8cff'), ph: random() * 9, h: V(), busy: 0, q0: new THREE.Quaternion().random(), ax: V().randomDirection() }));
    const shell = inst(st, ball(R, 40, 28), mat(st, { c0: '#565a68', c1: '#ffffff', rim: '#c8d0e8', gl: '#20242c', al: .62, pat: 2.6, sp: 1.1, fp: 2, wob: [.1, 2.6, 1.6], dw: true, pattern: 'float sw=vn(vP*4.+vec3(0.,0.,uT*1.4+vI));gl+=vK*pow(sw,4.)*1.7;b*=.55+.6*n;' }), 12, () => '#ffffff');
    dots(st, 12 * 3, `int i=gl_VertexID/3,k=gl_VertexID%3;float a=uT*(5.+h.x*2.)+float(k)*2.094+h.y;p=uC[i]+.3*vec3(cos(a),sin(a*1.2),sin(a)*cos(uT+h.z*6.));s=.3;c=k==0?vec3(1.6,.5,.4):k==1?vec3(.5,1.5,.6):vec3(.5,.7,1.8);a=.9;`.replace('float a=uT', 'float an=uT').replace('+h.y;p', '+h.y;p').replace('cos(a),sin(a*1.2),sin(a)', 'cos(an),sin(an*1.2),sin(an)'), { u: { uC: { value: N.map(n => n.p) } }, def: 'uniform vec3 uC[12];', soft: 4 });
    // 핵자를 둘러싼 파이온 구름
    dots(st, low ? 420 : 760, `int i=int(h.x*11.99);float t=uT*(.9+h.y)+h.z*30.,f=fract(t);vec3 d=normalize(h33(vec3(h.w*71.,floor(t)*.37,h.x*53.))*2.-1.);p=uC[i]+d*(${R.toFixed(2)}+.62*sin(3.1416*f));s=.13;c=vec3(1.5,1.,.35);a=sin(3.1416*f)*.55;`, { u: { uC: { value: N.map(n => n.p) } }, def: 'uniform vec3 uC[12];', soft: 4 });
    dots(st, 12, 'p=uC[gl_VertexID];s=4.4;c=vec3(.7,.4,.22);a=.09;', { u: { uC: { value: N.map(n => n.p) } }, def: 'uniform vec3 uC[12];', soft: 3 });
    const beam = lines(st, 30, '#ffc060', .3, { frag: 'float n=vn(vec3(vU.x*vL*4.-uT*3.,uT*2.,vL*9.));c*=smoothstep(.35,.8,n)*sin(3.1416*vU.x);' }), ex = Array.from({ length: 7 }, () => ({ on: 0 })), pi = dots(st, 7 * 12, `int i=gl_VertexID/12;float k=float(gl_VertexID%12)/12.;vec4 A=uX[i];p=A.xyz-uY[i].xyz*k*.5;s=mix(.42,.1,k);c=uY[i].w>.5?vec3(2.4,1.5,.4):vec3(1.7,1.9,2.2);a=A.w*(1.-k)*(1.-k);`, { u: { uX: { value: ex.map(() => new THREE.Vector4()) }, uY: { value: ex.map(() => new THREE.Vector4()) } }, def: 'uniform vec4 uX[7],uY[7];', soft: 3 }), X = pi.material.uniforms.uX.value, Y = pi.material.uniforms.uY.value;
    let hoyle = 0, mode = 0, spin = 0, next = 0; const grp = N.map(() => 0), G = [V(), V(), V()];
    st.act = () => { if (mode) return; mode = 1; hoyle = 5; const P = N.map((n, i) => i).filter(i => N[i].q), Q = N.map((n, i) => i).filter(i => !N[i].q); for (const L of [P, Q]) { L.sort((a, b) => Math.atan2(N[a].p.y, N[a].p.x) - Math.atan2(N[b].p.y, N[b].p.x)); L.forEach((i, k) => grp[i] = min(2, floor(k / 2))); } fx.pop(V(), 80, [1.4, 1, .4], 4, 1, .16); M.on?.('hoyle'); };
    return (dt, t) => {
      if (mode && (hoyle -= dt) < 0) { mode = 0; for (let i = 0; i < 90; i++) fx.emit(V(), t1.randomDirection().multiplyScalar(6), [.9, 1.3, 2], .8, .16); M.on?.('gamma'); } spin += dt * .7; G.forEach((c, i) => c.set(cos(spin + i * 2.094) * 1.95, sin(spin + i * 2.094) * 1.95, sin(spin * .7 + i * 2) * .3));
      if (!M.busy) { let e = 9; for (const n of N) if (n.q) { const d = n.p.length() - .25 * t1.copy(M.cam.position).normalize().dot(n.p); if (d < e) { e = d; st.hot = n.p; } } }
      let b = 0; for (let i = 0; i < 12; i++) { const a = N[i]; a.v.add(t1.set(rnd(), rnd(), rnd()).multiplyScalar(dt * 26)); if (mode) a.v.addScaledVector(t1.copy(G[grp[i]]).sub(a.p), dt * 34); else a.v.addScaledVector(a.p, -dt * 7);
        for (let k = 0; k < i; k++) { const o = N[k]; t1.copy(o.p).sub(a.p); const r = t1.length() + 1e-4, d0 = 1.36; t1.multiplyScalar(1 / r); const f = r < d0 ? (r - d0) * 190 : r < 2.3 ? (r - d0) * (2.3 - r) * 26 * (mode && grp[i] !== grp[k] ? 0 : 1) : 0; a.v.addScaledVector(t1, f * dt); o.v.addScaledVector(t1, -f * dt); if (r < 1.75 && b < 30) beam.set(b++, a.p, o.p, .5, .5, .5, 1); } }
      for (; b < 30; b++) beam.set(b, t1, t1, 0, 0, 0, 0); beam.flush(); N.forEach((a, i) => { a.v.multiplyScalar(exp(-dt * 3.2)); const l = a.v.length(); if (l > 5) a.v.multiplyScalar(5 / l); a.p.addScaledVector(a.v, dt); a.c.lerp(a.q ? CP : CN, 1 - exp(-dt * 7)); shell.setColorAt(i, a.c); a.q0.premultiply(q1.setFromAxisAngle(a.ax, dt * 1.6)); put(shell, i, a.p, 1 + .025 * sin(t * 6 + a.ph), a.q0); }); shell.instanceMatrix.needsUpdate = shell.instanceColor.needsUpdate = true;
      // 파이온을 주고받으며 양성자와 중성자가 서로 바뀐다
      next -= dt; if (next < 0) { next = .16 + random() * .2; const e = ex.find(e => !e.on), i = floor(random() * 12), L = N.map((_, k) => k).filter(k => k !== i && !N[k].busy && N[k].p.distanceTo(N[i].p) < 1.9); if (e && L.length && !N[i].busy) { const k = L[floor(random() * L.length)], ch = N[i].q !== N[k].q, [a, c] = ch && !N[i].q ? [k, i] : [i, k]; Object.assign(e, { on: 1, t: 0, a, b: c, ch }); N[a].busy = N[c].busy = 1; if (ch) N[a].q = 0; } }
      ex.forEach((e, i) => { if (!e.on) { X[i].w = 0; return; } e.t += dt * 2.6; const a = N[e.a].p, c = N[e.b].p; t1.copy(c).sub(a); t2.crossVectors(t1, Z1).normalize(); const p = t3.copy(a).lerp(c, min(e.t, 1)).addScaledVector(t2, sin(PI * min(e.t, 1)) * .55); p.addScaledVector(t4.copy(p).normalize(), sin(PI * min(e.t, 1)) * .7); X[i].set(p.x, p.y, p.z, 1); Y[i].set(t1.x, t1.y, t1.z, e.ch ? 1 : 0); if (e.t >= 1) { e.on = 0; N[e.a].busy = N[e.b].busy = 0; if (e.ch) N[e.b].q = 1; fx.pop(c, 7, e.ch ? [1.6, 1, .3] : [1, 1.1, 1.4], .9, .5, .12); } });
    };
  }

  // --- 양성자 ---
  function proton(st) {
    const fx = st.fx = sparks(st, 900), RGB = [C('#ff2a1c'), C('#28e85a'), C('#3a6cff')], Q = [0, 1, 2].map(i => ({ p: V(cos(i * 2.094), sin(i * 2.094), 0).multiplyScalar(1.1), v: V(), k: i, c: RGB[i].clone() })), J = V();
    const core = inst(st, ball(.34, 36, 24), mat(st, { c0: '#8a8a90', c1: '#ffffff', rim: '#808080', gl: '#ffffff', pat: 3, sp: 1.6, wob: [.12, 5, 3], pattern: 'gl*=1.1+2.4*pow(nv,3.);' }), 5, () => '#ffffff'), ghost = [V(), V()], uQ = { value: [V(), V(), V(), V(), V()] }, uK = { value: [V(), V(), V(), V(), V()] };
    dots(st, 5, 'p=uQ[gl_VertexID];s=2.6;c=uK[gl_VertexID];a=.5;', { u: { uQ, uK }, def: 'uniform vec3 uQ[5],uK[5];', soft: 5 });
    // 끓는 글루온장: 진공의 덩어리들이 돋았다 꺼진다
    vol(st, 2.5, { steps: low ? 24 : 34, u: { uQ, uK }, def: 'uniform vec3 uQ[5],uK[5];float gy(vec3 p){return dot(sin(p),cos(p.zxy));}', frag: `
float r=length(p);vec3 q=p*2.1+vec3(uT*.3,-uT*.22,uT*.17);q+=.7*sin(q.yzx*1.2+uT*.9);float n=gy(q)*.5+gy(q*1.9-uT*.6)*.28,l=smoothstep(.3,1.05,n)*smoothstep(2.45,1.5,r);vec3 h=.5+.5*cos(6.283*(vec3(.02,.36,.68)+n*.8+r*.14));e=h*h*l*(.5+1.9*l);a=l*1.5;
for(int j=0;j<5;j++){vec3 w=p-uQ[j];e+=uK[j]*exp(-dot(w,w)*3.2)*.8;}` });
    // 태어났다 사라지는 쿼크와 반쿼크 짝
    dots(st, low ? 260 : 420, `int i=gl_VertexID/2;float u=h21(vec2(float(i),3.)),w=h21(vec2(float(i),9.)),t=uT*(.5+u*.8)+w*20.,k=floor(t),f=fract(t);vec3 r=h33(vec3(float(i)*.7,k*.31,5.)),d=normalize(h33(vec3(float(i)*.9,k*.47,2.))*2.-1.);p=normalize(r*2.-1.)*2.1*pow(h21(vec2(float(i),k)),.4);float sg=gl_VertexID%2==0?1.:-1.;vec3 x=normalize(cross(d,vec3(.3,1.,.1)));p+=(d*cos(f*5.)+x*sin(f*5.))*sg*.34*sin(3.1416*f);s=.2;float m=mod(float(i),3.);vec3 b=m<1.?vec3(1.8,.3,.2):m<2.?vec3(.3,1.6,.5):vec3(.4,.6,2.);c=sg>0.?b:vec3(1.9)-b*.9;a=sin(3.1416*f)*.95;`, { soft: 4 });
    const tube = lines(st, 48, '#ffffff', .42, { seg: 10, frag: 'float sw=sin(vG*26.-uT*9.+sin(uT*2.+vG*5.)*2.),l1=exp(-pow((y-sw*.42)*7.,2.)),l2=exp(-pow((y+sw*.42)*7.,2.));c*=.22+.5*(l1+l2)+.75*exp(-y*y*50.);' }), glu = dots(st, 3 * 40, `int i=gl_VertexID/40;float k=float(gl_VertexID%40)/40.;vec4 A=uX[i],B=uY[i];float s0=clamp(A.w-k*.34,0.,1.);vec3 u=normalize(B.xyz-A.xyz+1e-4),x=normalize(cross(u,vec3(.2,.3,1.))),y=cross(u,x);float an=s0*34.;p=mix(A.xyz,B.xyz,s0)+(x*cos(an)+y*sin(an))*.2*sin(3.1416*s0);s=mix(.2,.07,k);c=mix(vec3(1.8,1.6,.5),vec3(1.,.5,1.8),k);a=B.w*(1.-k);`, { u: { uX: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uY: { value: [0, 1, 2].map(() => new THREE.Vector4()) } }, def: 'uniform vec4 uX[3],uY[3];', soft: 4 }), X = glu.material.uniforms.uX.value, Y = glu.material.uniforms.uY.value, ex = [0, 1, 2].map(() => ({ on: 0, w: random() }));
    const bag = mesh(st, ball(2.42, 48, 32), mat(st, { c0: '#1a1030', c1: '#402a70', rim: '#a890ff', al: .02, pat: 0, sp: .5, fp: 3.4, wob: [.45, 1, .7], dw: false })); bag.renderOrder = 6;
    let pull = 0, who = 0, dir = V(), me = null; st.act = () => { if (pull || me) return; pull = 1e-3; who = floor(random() * 3); dir.copy(Q[who].p).setZ(Q[who].p.z * .3).normalize(); dir.y += dir.y < 0 ? -.9 : .9; dir.normalize(); M.on?.('pull'); };
    return (dt, t) => {
      if (pull) { pull += dt; const q = Q[who]; q.p.lerp(t1.copy(dir).multiplyScalar(1.2 + min(pull, 1.7) * 1.75), 1 - exp(-dt * 7)); q.v.set(0, 0, 0); if (pull > 1.75) { me = { p: q.p.clone(), a: q.p.clone().multiplyScalar(.78), k: q.k, t: 0 }; q.p.multiplyScalar(.52); q.v.copy(dir).multiplyScalar(-5); pull = 0; fx.pop(me.a, 90, [1.8, 1.5, .9], 3.6, 1, .18); M.on?.('snap'); } }
      if (me) { me.t += dt; me.p.addScaledVector(dir, dt * (1.5 + me.t * 2)); me.a.copy(me.p).addScaledVector(t1.set(cos(me.t * 9), sin(me.t * 9), 0), .42); if (me.t > 3) me = null; }
      J.set(0, 0, 0); for (const q of Q) J.add(q.p); J.multiplyScalar(1 / 3); Q.forEach((q, i) => { q.v.addScaledVector(J, -dt * 16); q.v.add(t1.set(rnd(), rnd(), rnd()).multiplyScalar(dt * 60)); t1.copy(J).sub(q.p); const d = t1.length(); q.v.addScaledVector(t1, dt * 9 * (d > 1.5 ? 1.8 : 1)); q.v.addScaledVector(q.p, -dt * 2.4); for (const o of Q) if (o !== q) { t2.copy(q.p).sub(o.p); const r = t2.length(); if (r < 1.5) q.v.addScaledVector(t2, dt * (1.5 - r) * 24 / max(r, .2)); } q.v.addScaledVector(t2.set(-q.p.y, q.p.x, q.p.z * .3), dt * 3.4); q.v.multiplyScalar(exp(-dt * 1.7)); if (!(pull && i === who)) q.p.addScaledVector(q.v, dt); q.c.lerp(RGB[q.k], 1 - exp(-dt * 9)); });
      const list = [...Q.map(q => [q.p, q.c, 1]), me ? [me.p, RGB[me.k], 1 - smooth(1.8, 3, me.t)] : [J, RGB[0], 0], me ? [me.a, C('#fff').sub(RGB[me.k]).multiplyScalar(.9), 1 - smooth(1.8, 3, me.t)] : [J, RGB[0], 0]]; list.forEach(([p, c, k], i) => { put(core, i, p, max(k, .001)); core.setColorAt(i, c); uQ.value[i].copy(p); uK.value[i].set(c.r, c.g, c.b).multiplyScalar(k); }); core.instanceMatrix.needsUpdate = core.instanceColor.needsUpdate = true;
      // 세 쿼크를 Y자로 묶는 색의 끈
      let n = 0; const rope = (a, b, ca, cb, gain) => { const bend = t4.set(sin(t * 2.3 + n), cos(t * 1.9 + n), sin(t * 1.3 + n)).multiplyScalar(.2); for (let s = 0; s < 10; s++) { const k = s / 10, e = (s + 1) / 10; t1.copy(a).lerp(b, k).addScaledVector(bend, sin(PI * k)); t2.copy(a).lerp(b, e).addScaledVector(bend, sin(PI * e)); const m = k; tube.set(n++, t1, t2, (ca.r + (cb.r - ca.r) * m) * gain, (ca.g + (cb.g - ca.g) * m) * gain, (ca.b + (cb.b - ca.b) * m) * gain, 1); } }, wh = C('#ffe8c0'); Q.forEach((q, i) => rope(q.p, J, q.c, wh, .8 + (pull && i === who ? pull * .5 : 0))); if (me) rope(me.p, me.a, RGB[me.k], wh, 1 - smooth(1.8, 3, me.t)); for (; n < 48; n++) tube.set(n, J, J, 0, 0, 0, 0); tube.flush();
      ex.forEach((e, i) => { if (!e.on) { Y[i].w = 0; if ((e.w -= dt) < 0) { const a = floor(random() * 3), b = (a + 1 + floor(random() * 2)) % 3; Object.assign(e, { on: 1, t: 0, a, b, w: .25 + random() * .5 }); } return; } e.t += dt * 1.9; const a = Q[e.a], b = Q[e.b]; X[i].set(a.p.x, a.p.y, a.p.z, min(1, e.t)); Y[i].set(b.p.x, b.p.y, b.p.z, 1); if (e.t >= 1.15) { e.on = 0; if (!ex.some(o => o !== e && o.on && (o.a === e.a || o.b === e.a || o.a === e.b || o.b === e.b))) [a.k, b.k] = [b.k, a.k]; fx.pop(b.p, 9, [1.5, 1.3, .6], 1.2, .5, .12); } });
    };
  }

  // --- 쿼크 하나 ---
  function point(st) {
    const uS = { value: 1 }, fx = st.fx = sparks(st, 300);
    // 아무리 다가가도 커지지 않는 점. 둘레의 진공만 바깥으로 흘러간다
    const flow = 'float L=log(uS)*.27;'; dots(st, low ? 1500 : 2800, flow + `float k=fract(h.x+uT*.045+L),R=exp(mix(-2.4,2.6,k))/uS;vec3 d=normalize(h.yzw*2.-1.+1e-3);float an=uT*(.5+h.y)*.8+k*5.,cs=cos(an),sn=sin(an);d.xz=mat2(cs,-sn,sn,cs)*d.xz;p=d*R;float w=fract(uT*(.6+h.z)+h.w*9.);p+=normalize(cross(d,vec3(.2,1.,.3)))*sin(w*6.283)*R*.12;s=R*.055;c=mix(mix(vec3(1.8,.35,.3),vec3(.4,.6,2.),step(.5,h.w)),vec3(1.6,1.4,.8),h.y*.5);a=sin(3.1416*k)*sin(3.1416*w)*1.2;`, { u: { uS }, def: 'uniform float uS;', soft: 4 });
    vol(st, 5, { steps: low ? 22 : 30, u: { uS }, def: 'uniform float uS;', pre: 'float L=log(uS);', frag: 'float r=length(p)*uS+1e-4,l=log(r);vec3 d=p*uS/r;float sw=l*1.4-uT*.5;vec3 q=vec3(d.x*cos(sw)-d.z*sin(sw),d.y,d.x*sin(sw)+d.z*cos(sw));float n=vn(q*3.2+vec3(0.,(l-L*1.2-uT*.35)*1.6,0.)),f=pow(1.-abs(n*2.-1.),7.);e=(mix(vec3(.28,.08,.6),vec3(.06,.4,.7),n)*n*n*n*.07+mix(vec3(1.2,.5,1.5),vec3(.5,.9,1.6),n)*f*f*.55)*uS*exp(-r*.34)*smoothstep(0.,.5,r)*smoothstep(5.,3.5,length(p));' });
    dots(st, 3, 'p=vec3(0.);float i=float(gl_VertexID);s=(i<1.?.55:i<2.?1.7:5.)/uS*(1.+.05*sin(uT*7.+i));c=i<1.?vec3(6.,5.6,5.):i<2.?vec3(1.6,1.3,1.1):vec3(.35,.25,.6);a=1.;', { u: { uS }, def: 'uniform float uS;', soft: 5 });
    st.act = () => { for (let i = 0; i < 120; i++) { t1.randomDirection(); fx.emit(t2.copy(t1).multiplyScalar(5 / uS.value), t1.multiplyScalar(-5 / uS.value), [1.6, 1.2, .6], .9, .16 / uS.value); } M.on?.('probe'); };
    return () => { uS.value = max(st.s ?? 1, 1e-3); };
  }

  // --- 시공간의 거품 ---
  function foam(st) {
    const uB = { value: 0 };
    const m = film(st, 7.5, low ? 34 : 54, { uB }, `uniform float uB;const vec3 ISO=vec3(0.);float gy(vec3 p){return dot(sin(p),cos(p.zxy));}
vec3 D(vec3 p){float r=length(p);vec3 q=p*1.22+vec3(0.,uT*.16,0.);q+=.7*sin(q.yzx*1.1+uT*.5);float a=gy(q)+.34*gy(q*2.1+vec3(uT*.6,-uT*.45,uT*.3))+.75*sin(uT*.7+p.x*.5+p.y*.4);if(uB>.01)a=mix(a,4.,smoothstep(uB+.7,uB,r));return vec3(a,uB>.01?uB-r:-1.,-1.);}
vec3 tint(int k,vec3 p,float nv){if(k==1)return vec3(2.4,2.,1.3)*(1.+uB*.4);return 1.05*(.5+.5*cos(6.283*(vec3(0.,.33,.67)+nv*1.3+dot(p,vec3(.1,.16,.12))+uT*.05)));}`, 'glass=.62;gain=.8;haze=.085;', 'e+=vec3(.05,.03,.12)*exp(-abs(v.x)*5.)*.22+(v.y>0.?vec3(1.6,1.3,.9)*uB*.5:vec3(0.));');
    dots(st, low ? 260 : 460, 'float t=uT*(.7+h.x)+h.y*30.,f=fract(t);vec3 r=h33(vec3(h.x*91.,floor(t)*.31,h.z*57.));p=(r*2.-1.)*vec3(4.5,6.,4.5);s=.05+.2*f;c=.6+.6*cos(6.283*(vec3(0.,.33,.67)+r.x));a=pow(sin(3.1416*f),3.)*.8;', { soft: 3 });
    let grow = 0; st.act = () => { if (!grow) { grow = 1e-3; M.on?.('sprout'); } }; return dt => { if (grow) { grow += dt; uB.value = .06 + Math.pow(grow / 2.6, 3) * 7; if (grow > 2.6) { grow = 0; uB.value = 0; M.birth?.(); } } };
  }

  return [
    { ko: '분자', view: [.35, .12], e: -8.76, sub: '유전자의 한 칸입니다. 전자가 원자 사이를 오가며 둘을 붙잡고, 물 분자들이 손을 바꿔 잡습니다', act: '데우기', law: ['hbond'], make: molecule, bg: ['#1c4a66', '#0e2a48', '#04081a'], ray: 0, bok: '#80b8e8' },
    { ko: '원자', view: [1.55, .2], e: -9.34, sub: '탄소 하나. 전자는 도는 공이 아니라 확률의 구름이고, 반짝임은 전자를 만난 자리입니다', act: '빛알 쏘기', law: ['cloud', 'heisen'], make: atom, bg: ['#1c2a5a', '#0c1438', '#030412'], ray: 0, bok: '#6a8ae8' },
    { ko: '원자핵', view: [1.8, .15], e: -13.9, sub: '양성자 여섯과 중성자 여섯이 파이온을 주고받으며 서로 바뀝니다', act: '들뜨게 하기', law: ['strong'], make: nucleus, bg: ['#4a2410', '#2a1420', '#0a0408'], ray: 0, bok: '#ffb070' },
    { ko: '양성자', view: [2, .1], e: -14.6, sub: '쿼크 셋이 글루온의 끈에 묶여 색을 주고받습니다', act: '쿼크 당기기', law: ['mass'], make: proton, bg: ['#3a1450', '#1c0c38', '#060210'], ray: 0, bok: '#c090ff' },
    { ko: '쿼크', view: [2.2, .1], e: -20, sub: '아무리 다가가도 점입니다. 크기가 있다 해도 10<sup>-20</sup>미터보다 작습니다', act: '두드려 보기', law: ['vacuum'], make: point, bg: ['#241440', '#0c0a24', '#020208'], ray: 0, bok: '#b0a0ff' },
    { ko: '시공간의 거품', view: [2.4, .1], e: -34.8, sub: '이론이 그리는 상상입니다. 여기서는 공간 자체가 끓어오릅니다', act: '우주 틔우기', law: ['planck'], make: foam, bg: ['#241440', '#100c2a', '#040210'], ray: 0, bok: '#d0b0ff' },
  ];
};
