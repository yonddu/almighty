// 크기를 오르내리는 여행의 화면. 들어갈 자리를 고리와 이름으로 짚어 주고, 지나온 자리를 작은 그림으로 남긴다.
// 안으로 가는 여행(작은 세계)과 바깥으로 가는 여행(큰 우주, M.out)이 함께 쓴다
import * as THREE from 'three';
import { clamp, smooth } from './stages.js';
const { max, min, abs, floor, round, exp, tan, PI, pow } = Math, v = new THREE.Vector3(), eye = new THREE.Matrix4();

const UNIT = [[15.976, '광년'], [3, '킬로미터'], [0, '미터'], [-3, '밀리미터'], [-6, '마이크로미터'], [-9, '나노미터'], [-12, '피코미터'], [-15, '펨토미터']];
const count = n => { for (const [k, u] of [[1e12, '조'], [1e8, '억'], [1e4, '만']]) if (n >= k * .995) return `${n / k < 9.95 ? +(n / k).toFixed(1) : round(n / k).toLocaleString()}${u} `; return n >= 9.95 ? round(n).toLocaleString() : n.toFixed(1); };
export const sizeOf = e => { for (const [p, n] of UNIT) if (e >= p - .31) return count(pow(10, e - p)) + n; return `10<sup>${round(e)}</sup>미터`; };
const WORD = {
  in: { exit: '거인으로 돌아가기', hint: '고리가 짚은 자리로 들어갑니다. 고리를 누르거나 두 손가락으로 벌리세요. 오므리면 왔던 길로 나옵니다.' },
  out: { hint: '오므리면 더 멀리 물러나고, 벌리거나 고리를 누르면 방금 있던 고리 속으로 돌아갑니다.' },
};
const into = s => { const c = (s.charCodeAt(s.length - 1) - 0xac00) % 28; return s + (c > 0 && c !== 8 ? '으로' : '로'); };

export function makeTrip($, { audio, law, once, buzz }) {
  const names = $('m-tags'), sub = $('m-sub'), foot = sub.parentNode, rail = $('m-rail'), mark = $('m-mark'), ring = mark.firstElementChild, [said, says] = mark.querySelectorAll('b,span'), from = $('m-from'), pic = from.querySelector('canvas'), pc = pic.getContext('2d');
  let M = null, stage = -1, arrive = 0, railT = 0, hold = 0, way = 1, W = 1, H = 1, calm = 0, clock = 0, need = null, shown = -1, note = null, tagged = null, sift = 0, told = false, verb = null; const shots = [], K = { a: 0, to: -1, text: '', x: 0, y: 0, r: 0, w: 0, dx: 0 };
  const T = {
    get hit() { return K.a > .4 ? K : null; },
    open(m) { M = m; stage = shown = K.to = -1; K.a = hold = calm = 0; note = null; shots.length = 0; { const w = WORD[M.out ? 'out' : 'in'], b = M.levels.map((l, i) => `<button data-q="${i}">${l.tab ?? l.ko}</button>`); rail.innerHTML = (M.out ? b.reverse() : b).join(''); $('m-exit').textContent = M.out ? `${into(M.levels[0].ko)} 돌아가기` : w.exit; $('m-hint').textContent = w.hint; $('micro').classList.toggle('far', !!M.out); } document.body.classList.add('deep'); $('micro').hidden = false; $('micro').classList.remove('bare'); from.classList.remove('on'); $('m-hint').hidden = !once(M.out ? 'out' : 'in'); $('m-hint').style.opacity = 1; setTimeout(() => $('m-hint').style.opacity = 0, 9000); },
    // 다른 우주로 건너가면 단계의 이름이 모두 바뀐다
    names() { for (const b of rail.children) { const l = M.levels[b.dataset.q]; b.textContent = l.tab ?? l.ko; } $('m-exit').textContent = `${into(M.levels[0].ko)} 돌아가기`; stage = -1; shots.length = 0; },
    // 단계 표에 없는 자리를 짚는다(행성에서 땅으로 내려갈 때). 이름을 비우면 거둔다
    spot(name, text, cls = 'in') { $('micro').hidden = !name; $('micro').classList.toggle('bare', !!name); mark.style.opacity = 0; if (name) { said.textContent = name; says.textContent = text; mark.className = cls; K.text = ''; K.to = -1; } },
    ring(x, y, r, a, w, h) { W = w; H = h; place(x, y, r, a); },
    close() { M = null; hold = 0; untag(); document.body.classList.remove('deep'); $('micro').hidden = true; mark.style.opacity = 0; },
    hold(dt) { if (hold && (hold += dt) > .28) M.run = way; },
    // spot: 장면이 따로 그려질 때(땅으로 내려가는 길) 들어갈 자리를 바로 받는다
    tick(dt, w, h, spot) {
      W = w; H = h; clock += dt; const q = M.q, i = M.level(), L = M.levels, l = L[i];
      if (i !== stage) { stage = i; arrive = 1.2; $('m-name').textContent = l.ko; $('m-sub').innerHTML = l.sub; $('m-act').textContent = verb = l.act; $('m-act').hidden = !l.act; note = null; sub.classList.remove('now'); $('m-in').disabled = !M.out && i >= M.last; $('m-out').disabled = M.out && i >= M.last; for (const b of rail.children) b.setAttribute('aria-current', +b.dataset.q === i); }
      if (arrive > 0 && !M.heading && (arrive -= dt) <= 0) (l.law ?? []).forEach(law);
      { const say = M.live(i)?.verb ?? l.act; if (say !== verb) $('m-act').textContent = verb = say; } $('m-size').innerHTML = l.far && abs(q - i) < .2 ? l.far : `화면 높이 ${sizeOf(M.size())}${M.out && !M.heading && M.live(i)?.when?.() || ''}`; if (railT > 0) railT -= dt; else rail.scrollTop = (M.out ? M.last - q : q) * 34; calm = M.heading ? 0 : calm + dt; point(dt, spot); inset(q, i); if (M.out) { tell(M.live(i)); tag(dt, M.live(i), abs(q - i)); }
    },
    // 그린 화면에서 들어갈 자리의 둘레를 오려 둔다. 도착하면 '방금 화면의 이 자리'로 보여 준다
    shot(cv) {
      if (!need || clock - need.t > .2) { need = null; return; } const n = need, k = cv.width / W, s = min(W, H) * (need.r ? .74 : .96), x = clamp(n.x - s / 2, 0, W - s), y = clamp(n.y - s / 2, 0, H - s), c = document.createElement('canvas'), g = c.getContext('2d'); need = null; c.width = c.height = 184; g.drawImage(cv, x * k, y * k, s * k, s * k, 0, 0, 184, 184);
      if (!n.r) { shots[n.i] = { c, t: clock }; return; } const f = 184 / s, r = max(n.r * f, 13); g.strokeStyle = '#ffe2a8'; g.lineWidth = 4; g.shadowColor = '#ff9a2a'; g.shadowBlur = 12; g.beginPath(); g.arc((n.x - x) * f, (n.y - y) * f, r, 0, 7); g.stroke(); shots[n.i] = { c, t: clock };
    },
  };
  function place(x, y, r, a) { const R = max(r, 16); mark.style.opacity = a.toFixed(3); if (a < .01) return; mark.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; mark.style.setProperty('--d', `${(R * 2).toFixed(1)}px`); mark.style.setProperty('--l', `${max(18, min(R + 14, y - 150)).toFixed(1)}px`); K.dx = clamp(x, 96, M?.out && y > 190 && y < H * .7 ? W - 118 - K.w / 2 : W - 96) - x; mark.style.setProperty('--x', `${K.dx}px`); }
  // 지금 벌어지는 일을 크게 적는다(우주가 자라는 동안의 시각과 크기). 세로줄 뒤의 말은 설명이어서 켜 두었을 때만 보인다
  function tell(st) { const n = !M.heading && st?.note?.() || null; if (n === note) return; note = n; sub.classList.toggle('now', !!n); if (n) { const [a, b] = n.split('|'); sub.innerHTML = b ? `${a}<small>${b}</small>` : a; } else sub.innerHTML = M.levels[stage].sub; }
  // 별과 은하의 이름. 단추와 고리의 글을 피하고, 서로 겹치면 작은 것이 비켜선다
  const untag = () => { for (const t of tagged ?? []) t.el = null; names.textContent = ''; tagged = null; };
  function tag(dt, st, far) {
    if (st?.tags !== tagged) { untag(); tagged = st?.tags ?? null; sift = 0; } if (!tagged) return; const a = st.uA.value * (1 - smooth(.06, .3, far)), k = H / 2 / tan(M.cam.fov * PI / 360); M.cam.updateMatrixWorld(); eye.copy(M.cam.matrixWorldInverse); names.style.opacity = a.toFixed(3); if (a < .01) return;
    for (const t of st.tags) { const s = t.ko; if (!t.el) { t.el = names.appendChild(document.createElement('span')); if (t.home) t.el.className = 'home'; t.on = 0; } if (t.text !== s || !t.w) { t.text = t.el.textContent = s; t.w = t.el.offsetWidth; } v.copy(t.p).multiplyScalar(st.s).applyQuaternion(st.g.quaternion).add(st.g.position).applyMatrix4(eye); const z = -v.z; t.x = W / 2 + v.x * k / z; t.y = H / 2 - v.y * k / z; t.z = z; t.el.style.transform = `translate(${(t.x - t.w / 2).toFixed(1)}px,${(t.y + 8).toFixed(1)}px)`; }
    if ((sift -= dt) > 0) return; sift = .2; const box = [[0, 0, W * .62, 96], [W - 190, 0, W, 72], [W - 128, 170, W, H * .55], [0, foot.getBoundingClientRect().top - 8, W, H]]; if (K.a > .3) { const t = K.y - max(18, min(max(K.r, 16) + 14, K.y - 150)); box.push([K.x + K.dx - K.w / 2, t - 50, K.x + K.dx + K.w / 2, t]); } if (from.classList.contains('on')) box.push([0, 90, 210, 210]);
    for (const t of [...st.tags].sort((a, b) => (b.home ? 9 : b.big ?? 0) + (b.on ? .04 : 0) - (a.home ? 9 : a.big ?? 0) - (a.on ? .04 : 0))) { const g = t.on ? 0 : 4, b = [t.x - t.w / 2 - g, t.y + 8 - g, t.x + t.w / 2 + g, t.y + 26 + g], ok = t.text && t.z > .6 && !(t.home && K.a > .3) && b[0] > 2 && b[2] < W - 2 && b[1] > 0 && !box.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]); if (ok) box.push(b); t.on = ok ? 1 : 0; t.el.style.opacity = t.on; }
  }
  function point(dt, spot) {
    const m = M.mark, L = M.levels, g = L[m.to]?.gate, story = !M.heading && !!M.live(stage)?.playing?.(); if (story !== told) $('micro').classList.toggle('story', told = story); let on = !!g && m.on && !story, x = 0, y = 0, r = 0;
    if (spot) { ({ x, y, r } = spot); on = true; } else if (on) { v.copy(m.p).applyMatrix4(M.cam.matrixWorldInverse); const z = -v.z, k = H / 2 / tan(M.cam.fov * PI / 360) / z; on = z > .5; x = W / 2 + v.x * k; y = H / 2 - v.y * k; r = m.r * k; }
    if (m.to !== K.to) { K.to = m.to; K.a = 0; } const state = !on ? '' : m.back ? 'back' : M.heading > 0 ? 'in' : 'rest', want = on && (state !== 'rest' || calm > .9) ? 1 : 0; K.a += (want - K.a) * (1 - exp(-dt * (want ? 4.5 : 9)));
    if (on) { Object.assign(K, { x, y, r }); const text = state + m.to; if (text !== K.text) { K.text = text; said.textContent = m.back ? L[m.to].ko : g.ko; says.textContent = m.back ? '여기서 나왔습니다' : state === 'in' ? `${into(L[m.to].ko)} 들어갑니다` : ''; mark.className = state; K.w = said.parentNode.offsetWidth; } }
    if (M.out && M.heading < 0) { const i = floor(M.q + 1e-6), f = M.q - i; if (f > .015 && f < .3 && !(clock - shots[i]?.t < 6)) need = { i, x: W / 2, y: H / 2, r: 0, t: clock }; }
    const big = min(W, H), a = K.a * (1 - smooth(big * .3, big * .56, K.r)); place(K.x, K.y, K.r, a); if (a < .01) return;
    if (!M.out && M.heading > 0) { const i = floor(M.q + 1e-6), f = M.q - i; if (f > .03 && f < .3 && !(clock - shots[i]?.t < 6)) need = { i, x: K.x, y: K.y, r: K.r, t: clock }; }
  }
  function inset(q, i) { const s = shots[i - 1], on = !!s && !M.heading && abs(q - i) < .02; if (on && shown !== s) { shown = s; pc.drawImage(s.c, 0, 0); from.lastElementChild.textContent = M.out ? `고리 속의\n${M.levels[i - 1].ko}` : `${M.levels[i - 1].ko}의\n이 자리`; } from.classList.toggle('on', on && calm > .35); }
  for (const [id, d] of [['m-in', 1], ['m-out', -1]]) { const b = $(id), to = () => M?.out ? -d : d, off = tap => { if (!M) return; if (M.run) M.release(); else if (hold && tap) M.leap(to()); hold = 0; }; b.onpointerdown = e => { hold = 1e-4; way = to(); try { b.setPointerCapture(e.pointerId); } catch { } }; b.onpointerup = () => off(1); b.onpointercancel = () => off(0); b.onclick = e => { if (!e.detail) M?.leap(to()); }; }
  let slid = 0, ry = 0; rail.addEventListener('pointerdown', e => { railT = 60; slid = 0; ry = e.clientY; }); rail.addEventListener('pointermove', e => { slid = max(slid, abs(e.clientY - ry)); }); for (const n of ['pointerup', 'pointercancel', 'wheel']) rail.addEventListener(n, () => railT = 1.6); rail.onclick = e => { const b = e.target.closest('button'); if (b && slid < 8) { railT = 0; M.goto(+b.dataset.q); } };
  $('m-act').onclick = () => { if (M?.act()) audio.play('tap'); }; from.onclick = () => M?.leap(-1);
  return T;
}
