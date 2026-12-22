// 크기를 오르내리는 여행의 화면. 들어갈 자리를 고리와 이름으로 짚어 주고, 지나온 자리를 작은 그림으로 남긴다.
import * as THREE from 'three';
import { clamp, smooth } from './stages.js';
const { max, min, abs, floor, round, exp, tan, PI, pow } = Math, v = new THREE.Vector3();

const UNIT = [[15.976, '광년'], [3, '킬로미터'], [0, '미터'], [-3, '밀리미터'], [-6, '마이크로미터'], [-9, '나노미터'], [-12, '피코미터'], [-15, '펨토미터']];
const count = n => { for (const [k, u] of [[1e12, '조'], [1e8, '억'], [1e4, '만']]) if (n >= k * .995) return `${n / k < 9.95 ? +(n / k).toFixed(1) : round(n / k).toLocaleString()}${u} `; return n >= 9.95 ? round(n).toLocaleString() : n.toFixed(1); };
export const sizeOf = e => { for (const [p, n] of UNIT) if (e >= p - .31) return count(pow(10, e - p)) + n; return `10<sup>${round(e)}</sup>미터`; };
const into = s => { const c = (s.charCodeAt(s.length - 1) - 0xac00) % 28; return s + (c > 0 && c !== 8 ? '으로' : '로'); };

export function makeTrip($, { audio, law, buzz }) {
  const rail = $('m-rail'), mark = $('m-mark'), ring = mark.firstElementChild, [said, says] = mark.querySelectorAll('b,span'), from = $('m-from'), pic = from.querySelector('canvas'), pc = pic.getContext('2d');
  let M = null, stage = -1, arrive = 0, railT = 0, hold = 0, way = 1, W = 1, H = 1, calm = 0, clock = 0, need = null, shown = -1; const shots = [], K = { a: 0, to: -1, text: '', x: 0, y: 0, r: 0 };
  const T = {
    get hit() { return K.a > .4 ? K : null; },
    open(m) { M = m; stage = shown = K.to = -1; K.a = hold = calm = 0; shots.length = 0; rail.innerHTML = M.levels.map((l, i) => `<button data-q="${i}">${l.ko}</button>`).join(''); document.body.classList.add('deep'); $('micro').hidden = false; $('micro').classList.remove('bare'); from.classList.remove('on'); $('m-hint').style.opacity = 1; setTimeout(() => $('m-hint').style.opacity = 0, 9000); },
    // 단계 표에 없는 자리를 짚는다(행성에서 땅으로 내려갈 때). 이름을 비우면 거둔다
    spot(name, text, cls = 'in') { $('micro').hidden = !name; $('micro').classList.toggle('bare', !!name); mark.style.opacity = 0; if (name) { said.textContent = name; says.textContent = text; mark.className = cls; K.text = ''; K.to = -1; } },
    ring(x, y, r, a, w, h) { W = w; H = h; place(x, y, r, a); },
    close() { M = null; hold = 0; document.body.classList.remove('deep'); $('micro').hidden = true; mark.style.opacity = 0; },
    hold(dt) { if (hold && (hold += dt) > .28) M.run = way; },
    // spot: 장면이 따로 그려질 때(땅으로 내려가는 길) 들어갈 자리를 바로 받는다
    tick(dt, w, h, spot) {
      W = w; H = h; clock += dt; const q = M.q, i = M.level(), L = M.levels, l = L[i];
      if (i !== stage) { stage = i; arrive = 1.2; $('m-name').textContent = l.ko; $('m-sub').innerHTML = l.sub; $('m-act').textContent = l.act; $('m-act').hidden = !l.act; $('m-in').disabled = i >= M.last; for (const b of rail.children) b.setAttribute('aria-current', +b.dataset.q === i); }
      if (arrive > 0 && !M.heading && (arrive -= dt) <= 0) (l.law ?? []).forEach(law);
      $('m-size').innerHTML = `화면 높이 ${sizeOf(M.size())}`; if (railT > 0) railT -= dt; else rail.scrollTop = q * 34; calm = M.heading ? 0 : calm + dt; point(dt, spot); inset(q, i);
    },
    // 그린 화면에서 들어갈 자리의 둘레를 오려 둔다. 도착하면 '방금 화면의 이 자리'로 보여 준다
    shot(cv) {
      if (!need) return; const n = need, k = cv.width / W, s = min(W, H) * .74, x = clamp(n.x - s / 2, 0, W - s), y = clamp(n.y - s / 2, 0, H - s), c = document.createElement('canvas'), g = c.getContext('2d'); need = null; c.width = c.height = 184; g.drawImage(cv, x * k, y * k, s * k, s * k, 0, 0, 184, 184);
      const f = 184 / s, r = max(n.r * f, 13); g.strokeStyle = '#ffe2a8'; g.lineWidth = 4; g.shadowColor = '#ff9a2a'; g.shadowBlur = 12; g.beginPath(); g.arc((n.x - x) * f, (n.y - y) * f, r, 0, 7); g.stroke(); shots[n.i] = { c, t: clock };
    },
  };
  function place(x, y, r, a) { const R = max(r, 16); mark.style.opacity = a.toFixed(3); if (a < .01) return; mark.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; mark.style.setProperty('--d', `${(R * 2).toFixed(1)}px`); mark.style.setProperty('--l', `${max(18, min(R + 14, y - 150)).toFixed(1)}px`); mark.style.setProperty('--x', `${clamp(x, 96, W - 96) - x}px`); }
  function point(dt, spot) {
    const m = M.mark, L = M.levels, g = L[m.to]?.gate; let on = !!g && m.on, x = 0, y = 0, r = 0;
    if (spot) { ({ x, y, r } = spot); on = true; } else if (on) { v.copy(m.p).applyMatrix4(M.cam.matrixWorldInverse); const z = -v.z, k = H / 2 / tan(M.cam.fov * PI / 360) / z; on = z > .5; x = W / 2 + v.x * k; y = H / 2 - v.y * k; r = m.r * k; }
    if (m.to !== K.to) { K.to = m.to; K.a = 0; } const state = !on ? '' : m.back ? 'back' : M.heading > 0 ? 'in' : 'rest', want = on && (state !== 'rest' || calm > .9) ? 1 : 0; K.a += (want - K.a) * (1 - exp(-dt * (want ? 4.5 : 9)));
    if (on) { Object.assign(K, { x, y, r }); const text = state + m.to; if (text !== K.text) { K.text = text; said.textContent = m.back ? L[m.to].ko : g.ko; says.textContent = m.back ? '여기서 나왔습니다' : state === 'in' ? `${into(L[m.to].ko)} 들어갑니다` : ''; mark.className = state; } }
    const big = min(W, H), a = K.a * (1 - smooth(big * .3, big * .56, K.r)); place(K.x, K.y, K.r, a); if (a < .01) return;
    if (!M.out && M.heading > 0) { const i = floor(M.q + 1e-6), f = M.q - i; if (f > .03 && f < .3 && !(clock - shots[i]?.t < 6)) need = { i, x: K.x, y: K.y, r: K.r }; }
  }
  function inset(q, i) { const s = M.out ? null : shots[i - 1], on = !!s && !M.heading && abs(q - i) < .02; if (on && shown !== s) { shown = s; pc.drawImage(s.c, 0, 0); from.lastElementChild.textContent = `${M.levels[i - 1].ko}의\n이 자리`; } from.classList.toggle('on', on && calm > .35); }
  for (const [id, d] of [['m-in', 1], ['m-out', -1]]) { const b = $(id), off = tap => { if (!M) return; if (M.run) M.release(); else if (hold && tap) M.leap(d); hold = 0; }; b.onpointerdown = e => { hold = 1e-4; way = d; try { b.setPointerCapture(e.pointerId); } catch { } }; b.onpointerup = () => off(1); b.onpointercancel = () => off(0); b.onclick = e => { if (!e.detail) M?.leap(d); }; }
  let slid = 0, ry = 0; rail.addEventListener('pointerdown', e => { railT = 60; slid = 0; ry = e.clientY; }); rail.addEventListener('pointermove', e => { slid = max(slid, abs(e.clientY - ry)); }); for (const n of ['pointerup', 'pointercancel', 'wheel']) rail.addEventListener(n, () => railT = 1.6); rail.onclick = e => { const b = e.target.closest('button'); if (b && slid < 8) { railT = 0; M.goto(+b.dataset.q); } };
  $('m-act').onclick = () => { if (M?.act()) audio.play('tap'); }; from.onclick = () => M?.leap(-1);
  return T;
}
