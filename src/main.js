import * as THREE from 'three';
import { LAWS, CREATURES } from './data.js';
import { SOLAR, makeUniverse } from './universe.js';
import { loadBakeAssets } from './gfx/bake.js';
import { planetTime, GLIGHT } from './gfx/planet.js';
import { makeSky, makeSun, WARP } from './gfx/stars.js';
import { makeGiant } from './gfx/giant.js';
import { makePost } from './gfx/post.js';
import { makeFx } from './gfx/fx.js';
import { makeNebula as nebulaMesh, makeDisk } from './gfx/nebula.js';
import { makeWorld } from './world.js';
import { TINT } from './gfx/moon.js';
import { makeNet } from './gfx/net.js';
import { makeLife, ENV } from './life.js';
import { skyFrom } from './heaven.js';
import { makeMicro } from './micro.js';
import { makeCosmos } from './cosmos.js';
import { makeTrip } from './trip.js';
import { makeAudio } from './audio.js';

const $ = id => document.getElementById(id), body = document.body;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const touch = matchMedia('(pointer:coarse)').matches, LOW = touch || (navigator.hardwareConcurrency ?? 8) < 6;

const ICON = {
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>', book: '<path d="M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"/>', cosmos: '<circle cx="12" cy="12" r="2.200" fill="currentColor"/><path d="M12 7V2.500M12 17v4.500M7 12H2.500M17 12h4.500M8.500 8.500L5.300 5.300M15.500 15.500l3.200 3.200M15.500 8.500l3.200-3.200M8.500 15.500l-3.200 3.200"/>', reset: '<path d="M4 5v5h5M4.6 10a8 8 0 111 6"/>', play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  comet: '<circle cx="7" cy="17" r="3.400" fill="currentColor"/><path d="M9.500 13.500L20 3M12 16l8-5.500M7.500 11.500L13 4"/>', net: '<circle cx="12" cy="6.500" r="2.800" fill="currentColor"/><path d="M2 7.500c6.500 0 5 7.500 10 7.500s3.500-7.500 10-7.500M2 13c5.500 0 5.500 7.500 10 7.500s4.500-7.500 10-7.500"/>', storm: '<circle cx="7" cy="12" r="4.200" fill="currentColor"/><path d="M13 5c4 3 4 11 0 14M16.500 3.500c5.500 4 5.500 13 0 17"/>', heavy: '<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2 2M17.400 17.400l2 2M19.400 4.600l-2 2M6.600 17.400l-2 2"/>', light: '<circle cx="12" cy="12" r="3"/><path d="M12 5.500v1.500M12 17v1.500M5.500 12h1.500M17 12h1.500"/>', nova: '<path d="M12 2l1.800 6.600L20 5.500l-3.300 5.700L23 13l-6.400 1.400L19 21l-5.600-4L12 23l-1.600-6L5 21l2.300-6.600L1 13l6.300-1.800L4 5.500l6.200 3.100z"/>', orb: '<ellipse cx="12" cy="12" rx="10" ry="4.500"/><circle cx="12" cy="12" r="1.600" fill="currentColor"/><circle cx="19.500" cy="9" r="2.600" fill="currentColor"/>',
  pull: '<circle cx="5.500" cy="12" r="3.500" fill="currentColor"/><path d="M21.500 12h-9M16 8l-4 4 4 4"/>', push: '<circle cx="5.500" cy="12" r="3.500" fill="currentColor"/><path d="M12 12h9M17.500 8l4 4-4 4"/>', cut: '<circle cx="6" cy="17" r="3.500" fill="currentColor"/><circle cx="18" cy="6" r="2.200" fill="currentColor"/><path d="M8 8.500C10 5 13 3.500 15 3.500M11 18.500c4 0 8-2.500 9.500-7M12 12.500l3.500-3.500"/>',
  crush: '<circle cx="12" cy="12" r="2.500" fill="currentColor"/><path d="M3 3l5 5M8 4v4H4M21 3l-5 5M16 4v4h4M3 21l5-5M4 16h4v4M21 21l-5-5M20 16h-4v4"/>',
  hand: '<path d="M8 12V6a1.5 1.5 0 013 0v5V4.500a1.500 1.500 0 013 0V11V6a1.500 1.500 0 013 0v8c0 4-2 7-6 7-3 0-4.500-2-6.500-6-.8-1.700 1-2.700 2-1.500z"/>', merge: '<circle cx="8.500" cy="12" r="5"/><circle cx="15.500" cy="12" r="5"/>', smash: '<path d="M12 3l2 6 6-2-4 5 5 4-6 .5L15 22l-4-5-5 3 1-6-5-3 6-1-1-5z"/>', moon: '<circle cx="10" cy="13" r="5"/><circle cx="19" cy="6" r="1.800"/><path d="M4 18C-1 22 8 19 14 14M17 11c4-4 5-7 1-5"/>', hole: '<circle cx="12" cy="12" r="4" fill="currentColor"/><ellipse cx="12" cy="12" rx="10" ry="4"/>', white: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>', warp: '<path d="M3 12h12M10 6l7 6-7 6M3 7h4M3 17h4M20 5v14"/>',
  far: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M15 9l6-6M21 3h-4.500M21 3v4.500M9 15l-6 6M3 21h4.500M3 21v-4.500M9 9L3 3M3 3h4.500M3 3v4.500M15 15l6 6M21 21h-4.500M21 21v-4.500"/>',
  deep: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.800" fill="currentColor"/>',
  water: '<path d="M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z"/>', air: '<path d="M3 9h11a3 3 0 10-3-3M3 13h15a3 3 0 11-3 3M3 17h7"/>', hot: '<path d="M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2 1-4 2-5 1 2 2 2 2 2 1-3 0-5 2-8z"/>', cold: '<path d="M12 2v20M4 7l16 10M20 7L4 17M9 4l3 2 3-2M9 20l3-2 3 2"/>', seed: '<path d="M12 21V11M12 13C6 13 4 9 4 5c5 0 8 3 8 8zM12 11c0-4 3-6 8-6 0 5-3 7-8 7"/>', body: '<circle cx="12" cy="6" r="3"/><path d="M6 21v-5c0-3 2-5 6-5s6 2 6 5v5"/>',
};
document.querySelectorAll('[data-i]').forEach(i => i.innerHTML = `<svg viewBox="0 0 24 24">${ICON[i.dataset.i]}</svg>`);
const icon = n => `<i><svg viewBox="0 0 24 24">${ICON[n]}</svg></i>`;

const audio = makeAudio();
let save = {}; try { save = JSON.parse(localStorage.getItem('almighty') || '{}'); } catch { }
const laws = new Set(save.laws ?? []), seeds = save.seeds ?? []; audio.music = save.music ?? true;
const store = () => { try { localStorage.setItem('almighty', JSON.stringify({ laws: [...laws], seeds, music: audio.music, far: save.far, net: save.net, tell: save.tell, seen: save.seen, sys: save.sys })); } catch { } }; save.seen ??= [];
// 조작 안내는 처음 한 번만 보인다
const once = k => { if (save.seen.includes(k)) return false; save.seen.push(k); store(); return true; };

// --- 화면 알림 ---
let toastT;
function toast(s, ms = 2600) { if (mode === 'bang' || mode === 'hop' || mode === 'dive') return; const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
// 법칙은 화면을 가리지 않게 조용히 모으고, 법칙 단추에 불씨 하나로 알린다
function law(k) { if (laws.has(k)) return; laws.add(k); store(); $('b-codex').classList.add('new'); }
// 장면에는 이름과 크기만 둔다. 이름을 누르면 설명 문장이 켜지고, 다시 누르면 꺼진다
const asks = document.querySelectorAll('.ask'), tell = on => { body.classList.toggle('tell', save.tell = on); for (const b of asks) b.setAttribute('aria-pressed', on); }; tell(!!save.tell);
for (const b of asks) b.onclick = () => { tell(!save.tell); store(); audio.play('tap'); };

// --- 무대 ---
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .05, 3000), ray = new THREE.Raycaster();
let hasten = false, slowmo = 0, open = 0, W, H, dpr = Math.min(devicePixelRatio || 1, LOW ? 1.5 : 1.75), dpr0 = 0, post, sky, sun, disk, giant, fx, world, net, life, micro, macro = null, ready = false;
let time = 0, shake = 0, flash = 0, playing = false, speed = 1 / 16, tool = 'hand', mode = 'title', sel = null, mergeA = null, seq = null, endT = 0, nebula = null;
const cam = { t: V(0, 14, 0), dist: 190, yaw: .3, pitch: .6, want: null, zoom: 1 }, G = { pos: V(0, -50, -58), s: 68, a: 1, fade: 1, key: '', hr: V(.42, 1.02, .42), hl: V(-.42, 1.08, .42), reach: 0, target: V(), pow: 1 };
const v1 = V(), v2 = V(), v3 = V(), plane = new THREE.Plane(V(0, 1, 0), 0), ndc = new THREE.Vector2();

let dh = 0; // 아래 단추줄의 높이
function resize() { W = innerWidth; H = innerHeight; dh = $('dock').offsetHeight; if (sel && mode === 'focus') { ph = $('panel').offsetHeight; pw = $('panel').offsetWidth; } renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); for (const c of [camera, life?.cam, micro?.cam, macro?.cam]) if (c) { c.aspect = W / H; c.updateProjectionMatrix(); } post?.size(W, H, dpr); const p = H * dpr; if (giant) { giant.userData.u.uPx.value = p; fx.px.value = p; sling.material.uniforms.uPx.value = clamp(p / 150, 5, 14); sky.userData.pts.material.uniforms.uPx.value = clamp(p / 800, 1, 2.4); life.px(p); micro?.px(p); macro?.px(p); if (macro) macro.zend = rim() * (W < H ? 11.5 : 9.5) / (sysDist() * .456); } }
const sysDist = () => clamp(41 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect), 128, 215);

const KO = (s, a, b) => { const c = s.charCodeAt(s.length - 1); return s + (c >= 0xac00 && (c - 0xac00) % 28 ? a : b); };
const star = () => world.uni.star + (world.era.core ? ' 블랙홀' : ''), end = () => world.uni.eras.length - 1;
const name = m => m.id ? m.ko : '위성'; let wasSel = null; // 방금 사라진, 보고 있던 천체
const on = (ev, a, b, c, d) => {
  if (!ready && ev !== 'era') return;
  if (ev === 'gone' && (a === sel || sel?.host === a)) { wasSel = a === sel ? { b: a, t: time } : null; unfocus(); }
  if (ev === 'boom') { shake = 1.6; flash = Math.max(flash, world.star.dead ? .12 : .5); slowmo = 1.1; audio.play('boom'); law('impact'); toast(`${KO(a.ko, '이', '가')} 부서졌습니다`); }
  if (ev === 'merge') { shake = 1; flash = .3; audio.play('merge'); law('momentum'); if (b.r > .3) toast(`${KO(a.ko, '이', '가')} 되었습니다`); if (sel === a) openPanel(a); }
  if (ev === 'smash') { shake = 1; slowmo = 1; }
  if (ev === 'reform') { audio.play('life'); law('accretion'); toast(`잔해가 뭉쳐 새 ${KO(a.ko, '과', '와')} 위성 ${b}개가 태어났습니다`, 3600); }
  if (ev === 'sun' && a.d.comet) return audio.play('flick');
  if (ev === 'sun') { audio.play('boom'); shake = .7; toast(`${KO(star(), '이', '가')} ${KO(a.ko, '을', '를')} 삼켰습니다`); }
  if (ev === 'escape' && a.d.comet) return;
  if (ev === 'escape') { law('escape'); if (world.star.m < .62) law('halfmass'); toast(`${KO(a.ko, '이', '가')} ${world.uni.solar ? '태양계를' : world.uni.star + '의 곁을'} 떠났습니다`); }
  if (ev === 'annihil') { flash = 1.6; shake = 1.6; slowmo = 1; audio.play('boom'); audio.play('white'); law('antimatter'); toast(`${KO(a.ko, '과', '와')} ${KO(b.ko, '이', '가')} 빛이 되어 사라졌습니다`, 3600); }
  if (ev === 'near') { law('spaghetti'); setTimeout(() => law('dilation'), 100); }
  if (ev === 'eaten') { audio.play('swallow'); law('horizon'); setTimeout(() => law('jet'), 900); if (a.d.comet) return; toast(`${KO(a.ko, '이', '가')} 사건의 지평선을 넘었습니다`); }
  if (ev === 'worm') { audio.play('white'); law('worm'); toast(`${KO(a.ko, '이', '가')} 화이트홀에서 튀어나왔습니다`); }
  if (ev === 'roche') { audio.play('boom'); law('roche'); if (b.id === 'phobos') law('sinking'); toast(`${KO(name(b), '이', '가')} 찢겨 ${a.ko}의 고리가 되었습니다`, 3400); if (sel === b) focus(a); }
  if (ev === 'capture') { toast(`${KO(a.ko, '이', '가')} ${b.id ? KO(b.ko, '을', '를') : '새 위성을'} 붙잡았습니다`); audio.play('moon'); if (wasSel?.t === time) focus(b); }
  if (ev === 'evap') { flash = .6; audio.play('white'); law('hawking'); if (a.core) setTimeout(() => law('inertia'), 1500); }
  if (ev === 'comet') { audio.play('impact'); shake = Math.max(shake, .4); flash = Math.max(flash, .1); law('icewater'); if (a.by || sel === b) toast(b.d.gas ? `혜성이 ${b.ko}의 구름 속으로 떨어졌습니다` : `혜성이 ${b.ko}에 물을 실어 왔습니다`); }
  if (ev === 'steal') { audio.play('moon'); law('hill'); toast(`${KO(b.ko, '이', '가')} ${a.ko}의 ${KO(name(c), '을', '를')} 빼앗았습니다`, 3400); }
  if (ev === 'strip' || ev === 'leave') { const [o, f] = ev === 'strip' ? [c, d] : [b, c]; audio.play('moon'); law('hill'); toast(`${KO(name(o), '이', '가')} ${a.ko}의 곁을 떠났습니다`); if (sel === o) focus(f); }
  if (ev === 'crash') { shake = Math.max(shake, .9); flash = Math.max(flash, .2); audio.play('boom'); law('impact'); toast(`${KO(name(c), '이', '가')} ${name(b)}에 부딪혀 한 덩이가 되었습니다`, 3600); if (sel === c) focus(b); }
  if (ev === 'thaw') { law('thaw'); if (sel === a || sel === b) toast(`${name(b)}의 얼음이 녹아 바다가 열렸습니다`, 3400); }
  if (ev === 'hush' && (sel === a || sel?.host === a)) toast(`박자가 깨져 ${b.ko}의 속이 식어 갑니다`, 3400);
  if (ev === 'assist') law('assist'); if (ev === 'climate') { law(b); if (sel === a) toast(b === 'albedo' ? `${KO(a.ko, '이', '가')} 얼음에 덮여 빛을 되비춥니다` : b === 'runaway' ? `${a.ko}의 바다가 끓어 남김없이 마릅니다` : `${a.ko}의 공기가 우주로 새어 나갑니다`); }
  if (ev === 'flare') { law('storm'); if (!b) law('magnet'); }
  if (ev === 'chirp') { audio.play('chirp'); try { navigator.vibrate?.([40, 120, 40, 90, 40, 60, 40, 40, 40, 25, 40, 15, 260]); } catch { } }
  if (ev === 'wed') { if (sel === b || sel === c) { sel = a; openPanel(a); } shake = 2; flash = .16; slowmo = .5; audio.play('boom'); law('gw'); setTimeout(() => law('area'), 1200); toast(`두 블랙홀이 하나가 되었습니다`); }
  if (ev === 'devour') { if (sel === world.star) unfocus(); shake = 1.8; flash = .3; audio.play('hole'); setTimeout(() => law('lastlight'), 2500); toast(`${KO(b.ko, '이', '가')} ${KO(world.uni.star, '을', '를')} 삼켰습니다`, 3600); }
  if (ev === 'alive') { audio.play('life'); law('habitable'); toast(`${a.ko}에 ${KO(CREATURES[world.creature(a)] ?? '생명', '이', '가')} 나타났습니다`); if (sel === a) openPanel(a); }
  if (ev === 'extinct') toast(`${a.ko}의 생명이 사라졌습니다`);
  if (ev === 'era') onEra(a, b, c);
};
let starK = 0;
// 별을 꺼뜨린 뒤에는 원래 오기로 되어 있던 시대가 오지 않는다
function eraName(E = world.era) { const s = world.star; $('era').textContent = s?.gone ? '별이 사라진 시대' : s?.dead ? '별이 꺼진 시대' : E.name; $('sub').textContent = s?.gone || s?.dead ? '별빛이 끊긴 세계를 거인의 몸에서 나오는 빛이 비춥니다' : E.sub; }
function onEra(E, prev, jump) {
  eraName(E); if (!ready) return;
  const e = world.byId('earth');
  if (E.ev === 'theia' && e && !e.moons.length) { world.theia = true; world.impact(e, .46, b => { b.shock = .4; shake = 1.4; flash = .3; audio.play('boom'); for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28; v1.set(Math.cos(a), 0, Math.sin(a)); fx.rock(v2.copy(b.pos).addScaledVector(v1, 1.2 + Math.random() * 1.6), V(-v1.z, 0, v1.x).multiplyScalar(1.4).add(b.vel), .05 + Math.random() * .06, 9); } setTimeout(() => { world.theia = false; world.syncMoon(true, true); }, 1500); }); }
  if (E.ev === 'kpg' && e && !jump) world.impact(e, .13, b => { b.shock = .22; shake = .9; flash = .25; audio.play('boom'); });
  const out = world.star.dead || world.star.gone; if (E.name === '적색거성' && !out) law('redgiant');
  world.core(!!E.core || world.star.dead);
  if (E.ev === 'nebula' && !out) { law('dwarf'); flash = 1; shake = 1; audio.play('white'); makeNebula(); }
  if (E.ev === 'supernova' && !out) nova(jump);
  if (E.ev === 'end') { playing = false; setPlay(); endT = 5; }
  if (E.name === '인류의 시대' && playing && !jump) { playing = false; setPlay(); toast('현재에 도착했습니다. 다시 누르면 태양계의 끝까지 갑니다', 4200); }
  if (sel?.d?.home) openPanel(sel);
}
function makeNebula(o) { dropNebula(); nebula = nebulaMesh(renderer, { size: LOW ? 192 : 256, steps: LOW ? 20 : 28, ...o }); nebula.p0 = world.idx; scene.add(nebula); }
// 무거운 별의 최후. 안쪽 행성은 부서지고 바깥 행성은 달아오른다
function nova(jump) {
  makeNebula({ shell: ['#3a6cff', '#ff8ad0'], core: '#ff7a3a', heart: '#c0d0ff' }); flash = jump ? 1.2 : 3; shake = jump ? 1 : 2.4; audio.play('boom'); law('supernova'); if (jump) return; audio.play('bang'); slowmo = 1.6; v1.set(0, 0, 0);
  fx.wave(v1, 150, [.4, .55, 1], 5); fx.wave(v1, 70, [.7, .45, .3], 3, false); fx.burst(v1, { n: 2600, speed: 46, life: 4.5, size: .5, col: [.8, 1.1, 1.8], mix: [1.7, .9, .4], r: 2 });
  for (const b of [...world.bodies]) { const R = b.pos.length(); setTimeout(() => { if (!b.alive || b.dying) return; b.shock = 1; if (R < 17) world.explode(b); }, 300 + R * 45); }
}
function dropNebula() { if (!nebula) return; scene.remove(nebula); nebula.userData.dispose(); nebula = null; }

// 새총을 당길 때 보이는 예상 궤도
const sling = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(220 * 3), 3)).setAttribute('k', new THREE.BufferAttribute(new Float32Array(220).map((_, i) => i / 220), 1)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uPx: { value: 6 } }, vertexShader: 'attribute float k;varying float vA;uniform float uT,uPx;void main(){vA=(1.-k)*(.45+.55*step(.5,fract(k*24.-uT*1.6)));gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_PointSize=uPx*(1.4-k);}', fragmentShader: 'varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.5,1.05,.45)*vA*exp(-r*r*2.5),1.);}' }));
sling.frustumCulled = false; sling.visible = false; sling.renderOrder = 9; scene.add(sling);

// --- 도구 ---
const TOOLS = [['hand', '튕기기', '행성을 뒤로 당겼다 놓으면 날아갑니다. 한 번 누르면 다가가고 두 번 누르면 광속으로 갑니다'], ['warp', '광속이동', '가고 싶은 행성을 누르세요'], ['crush', '압축', '블랙홀로 눌러 버릴 행성을 누르세요'], ['hole', '블랙홀', '빈 우주를 누르면 블랙홀이 열립니다'], ['white', '화이트홀', '빈 우주를 누르면 화이트홀이 열립니다'], ['merge', '합체', '합칠 두 행성을 차례로 누르세요'], ['smash', '파괴', '부술 행성을 누르세요'], ['moon', '위성', '위성을 달아 줄 행성을 누르세요'], ['comet', '혜성', '행성을 누르면 그리로 떨어지고, 빈 곳에서 당겼다 놓으면 날아갑니다']];
$('tools').innerHTML = TOOLS.map(([k, n]) => `<button data-t="${k}" aria-pressed="${k === 'hand'}">${icon(k)}<span>${n}</span></button>`).join('');
$('tools').onclick = e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.t, true); };
function setTool(k, tell) { tool = k; mergeA = null; world.bodies.forEach(b => b.mark = 0); for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.t === k); if (tell) { audio.play('tap'); toast(TOOLS.find(t => t[0] === k)[2], 3200); } }
function setPlay() { $('b-play').innerHTML = icon(playing ? 'pause' : 'play'); }
$('b-play').onclick = () => { if (world.p >= end() - .001) world.setTime(0, true); playing = !playing; setPlay(); audio.play('tap'); };
function buildTime() { $('t').max = end(); $('t').value = world.p; $('t').style.setProperty('--bar', world.uni.bar); $('ticks').innerHTML = world.uni.eras.map((_, i) => `<i style="left:${i / end() * 100}%"></i>`).join(''); }
$('t').oninput = e => { let p = +e.target.value; const r = Math.round(p); if (Math.abs(p - r) < .09) p = r; world.setTime(p, true); endT = p >= end() ? 5 : 0; };
$('b-music').onclick = () => { audio.music = !audio.music; audio.start(); sync(); store(); };
$('b-net').onclick = () => { net.on = save.net = !net.on; store(); audio.play('tap'); if (net.on) law('curve'); sync(); };
$('b-reset').onclick = () => { unfocus(); world.reset(); world.lost.clear(); flash = .7; audio.play('white'); toast(`${KO(world.uni.solar ? '태양계' : world.uni.ko, '을', '를')} 처음 모습으로 되돌렸습니다`); };
$('b-codex').onclick = () => { $('b-codex').classList.remove('new'); const k = Object.keys(LAWS); $('c-n').textContent = `${k.length}개 가운데 ${k.filter(x => laws.has(x)).length}개를 찾았습니다`; $('c-list').innerHTML = k.map(x => laws.has(x) ? `<li><b>${LAWS[x][0]}</b><p>${LAWS[x][1]}</p></li>` : `<li class="no"><b>${LAWS[x][0]}</b><p>아직 일으키지 못했습니다</p></li>`).join(''); $('codex').hidden = false; };
$('c-close').onclick = () => $('codex').hidden = true; $('codex').onclick = e => { if (e.target.id === 'codex') $('codex').hidden = true; };
function sync() { $('b-music').setAttribute('aria-pressed', audio.music); $('b-net').setAttribute('aria-pressed', !!save.net); } sync();

// --- 행성에 다가가기 ---
let since = 0; // 지금 보는 천체에 다가간 때
function focus(b) { sel = b; mode = 'focus'; since = time; const M = world.moons, h = b.host; $('toast').classList.remove('on'); body.classList.add('focus'); if (b === world.small.boss) law('lagrange'); M.sel = b.hole || b.sun ? null : b; if (!b.hole && !b.sun) world.detail(h ?? b); M.detail(h ? b : null); cam.yaw = b.hole ? 1.05 : .86; cam.pitch = .2; cam.zoom = 1; G.fade = 0; openPanel(b);
  // 위성은 뒤로 제 행성이 걸리는 쪽에서 본다. 그쪽이 밤이면 볕이 드는 쪽으로 돌아선다. 달은 늘 보던 앞면부터 보인다
  if (h) { v1.copy(b.pos).sub(h.pos).normalize(); const w = a => Math.atan2(Math.sin(a), Math.cos(a)), f = b.luna ? -1 : 1, a = w(Math.atan2(v1.x * f, v1.z * f) - Math.atan2(-b.pos.x, -b.pos.z)); cam.yaw = clamp(a - Math.sign(a) * (b.luna ? .5 : Math.asin(Math.min(.9, h.r / b.d)) * .85), b.luna ? -1.2 : -1.75, b.luna ? 1.2 : 1.75); cam.pitch = clamp(Math.asin(clamp(v1.y, -1)) + .14, -.45, .9); } }
function unfocus() { if (mode !== 'focus') { sel = null; return; } sel = null; mode = 'sys'; body.classList.remove('focus'); $('panel').hidden = true; world.detail(null); world.moons.sel = null; world.moons.detail(null); cam.yaw = .3 + time * .01; cam.pitch = .6; cam.zoom = 1; G.fade = 0; }
// 위성에서 물러나면 먼저 제 행성으로 돌아간다
const retreat = () => sel?.host?.alive && !sel.off ? focus(sel.host) : unfocus(); $('p-close').onclick = retreat;
// 지금 재어 본 값 한 줄. 거리와 한 해의 길이는 튕기거나 별의 무게가 바뀌면 함께 바뀐다
const ways = x => { const c = Math.round(x * 10); return x >= 10 ? `${Math.round(x).toLocaleString()}억` : c >= 10 ? `${Math.floor(c / 10)}억${c % 10 ? ` ${c % 10}천만` : ''}` : `${(Math.round(x * 100) * 100).toLocaleString()}만`; };
const span = y => y < 2 ? `${Math.round(y * 365.25)}일` : `${y < 20 ? y.toFixed(1) : Math.round(y).toLocaleString()}년`, times = x => x >= 100 ? (Math.round(x / 10) * 10).toLocaleString() : x >= 10 ? Math.round(x) : +x.toFixed(x < .1 ? 3 : x < 1 ? 2 : 1);
const HOT = { blue: 20000, yellow: 5500, orange: 4500, red: 2900, binary: 5800, pulsar: 600000 };
const far = x => x >= 10 ? `${Math.round(x).toLocaleString()}만` : x >= 1 ? `${x.toFixed(1)}만` : (Math.round(x * 100) * 100).toLocaleString(), days = d => d < 1 ? `${(d * 24).toFixed(1)}시간` : `${d < 100 ? +d.toFixed(1) : Math.round(d)}일`;
function facts(b) {
  if (b.host) { const M = world.moons, h = b.host; return `${h.ko}에서 ${far(M.km(h, b.d))} km, ${b.dir * ((h.d.spin ?? 1) < 0 ? -1 : 1) < 0 ? '거꾸로 ' : ''}한 바퀴 ${days(M.period(h, b))}`; }
  if (b.sun) { const T = Math.round((HOT[world.uni.type] ?? 5500) * Math.pow(b.m, .55) / 100) * 100; return `질량 ${times(b.m)}배, 밝기 ${times(b.L)}배${world.sunR > 6 * b.size() || (world.sunR < 1 && world.uni.type !== 'pulsar') ? '' : `, 표면 ${T.toLocaleString()}도`}`; }
  const o = world.orbit(b); const hr = world.moons.hours(b); return `${star()}에서 ${ways(o.au * 1.496)} km, ${o.year ? `한 해 ${span(o.year)}` : '떠나는 중'}${hr ? `, 하루 ${Math.round(hr)}시간` : ''}`;
}
const act = (k, ic, n, c = '') => `<button data-a="${k}" class="${c}">${icon(ic)}<span>${n}</span></button>`;
let thudT = 0; // 마지막으로 땅이 울린 때
let ph = 0, pw = 0, owed = 0, gauge = null; // 판이 화면을 가리는 높이와 너비, 눈금을 보여 주고 있는 행성
function openPanel(b) { fillPanel(b); $('panel').scrollTop = 0; ph = $('panel').offsetHeight; pw = $('panel').offsetWidth; body.style.setProperty('--ph', ph + 'px'); }
const meters = (b, L) => { if (gauge !== b) $('p-meters').innerHTML = L.map(([k, n, c]) => `<div>${n}<em data-e="${k}"></em><b data-m="${k}" style="--c:${c}"></b></div>`).join(''); gauge = b; }, kin = b => b.moons?.map(m => m.ko).join() ?? '';
function fillPanel(b) {
  $('panel').hidden = false; $('p-name').textContent = b.ko; $('p-meters').hidden = !!b.hole || !!b.sun; $('p-meters').classList.toggle('m3', !!b.host); sel._k = kin(b);
  // 거느린 위성들. 누르면 그리로 다가간다
  $('p-moons').hidden = !b.moons?.length; $('p-moons').innerHTML = (b.moons ?? []).map((m, i) => `<button data-i="${i}" style="--c:${TINT[m.face]}">${m.ko}</button>`).join('');
  if (b.host) { $('p-tag').textContent = facts(b); meters(b, [['heat', '온도', '#ff8a3a'], ['core', '속의 열', '#ff5a2a'], ['pull', '중력', '#9fc0ff']]); $('p-acts').innerHTML = act('pull', 'pull', '당기기') + act('push', 'push', '밀기') + act('cut', 'cut', '떼어 내기') + act('break', 'smash', '부수기', 'bad'); gaugeMoon(b); return; }
  if (b.sun) { $('p-tag').textContent = facts(b); $('p-acts').innerHTML = act('storm', 'storm', '폭풍 일으키기', 'main') + act('birth', 'orb', '행성 빚기', 'wide') + act('heavy', 'heavy', '질량 더하기', 'wide') + act('light', 'light', '질량 덜기', 'wide') + act('squash', 'crush', '블랙홀로 누르기', 'wide bad') + act('nova', 'nova', '초신성으로 터뜨리기', 'wide bad'); return; }
  if (b.hole) { $('p-tag').textContent = b.white ? '들어갈 수는 없고 나올 수만 있는 하늘의 샘' : `지금까지 ${b.ate}개의 천체를 삼켰습니다`; $('p-acts').innerHTML = b.white ? act('ride', 'white', '분출을 타고 날아가기', 'main') + act('knock', 'hole', '들어가 보기', 'wide') + act('pour', 'hot', '빛을 부어 무너뜨리기', 'wide') + act('close', 'close', '화이트홀 닫기', 'wide') : act('dive', 'hole', '뛰어들기', 'main') + act('evap', 'hot', '증발시키기', 'wide'); return; }
  $('p-tag').textContent = facts(b); meters(b, [['water', '물', '#4da3ff'], ['air', '대기', '#bfe0ff'], ['heat', '온도', '#ff8a3a'], ['life', '생명', '#8be05a']]);
  const c = world.creature(b); $('p-acts').innerHTML = act('water', 'water', '물 붓기') + act('air', 'air', '대기 불기') + act('hot', 'hot', '데우기') + act('cold', 'cold', '식히기') + (c ? `<div id="p-life" role="group" aria-label="변신할 생물">${world.species(b).map(x => `<button data-a="body" data-sp="${x}"><img alt="" ${life.drawn(x) ? `src="${life.drawn(x)}"` : `data-p="${x}"`}><span>${CREATURES[x]}</span></button>`).join('')}</div>` : `<button class="none" data-a="body" aria-disabled="true">${icon('body')}<span>생명이 자라면 그 생물로 변신할 수 있습니다</span></button>`) + (c ? act('deep', 'deep', '원자 속까지 들어가기', 'full') : '') + act('seed', 'seed', '생명 심기') + act('moon', 'moon', '위성 달기') + act('crush', 'crush', '압축하기', 'bad') + act('smash', 'smash', '파괴하기', 'bad'); sel._c = c; owed = document.querySelectorAll('#p-life img[data-p]').length;
}
const gaugeSet = (k, v, t) => { const m = $('p-meters'); m.querySelector(`[data-m=${k}]`)?.style.setProperty('--v', clamp(v).toFixed(3)); if (t !== undefined) m.querySelector(`[data-e=${k}]`).textContent = t; };
function gaugeMoon(m) { const T = (m.T ?? 100) - 273, g = (m.s?.g ?? .69 * m.r) * (m.r / (m.s?.r ?? m.r)); gaugeSet('heat', (T + 273) / 900, `${Math.round(T).toLocaleString()}°`); gaugeSet('core', .5 * Math.pow(m.q + (m.hurt ?? 0) * 6, .3)); gaugeSet('pull', Math.sqrt(g) * 1.1, `지구의 ${g < .01 ? (g * 100).toFixed(2) : Math.round(g * 100)}%`); }
$('p-moons').onclick = e => { const m = sel?.moons?.[e.target.closest('button')?.dataset.i]; if (m) { audio.start(); audio.play('tap'); focus(m); } };
// 위성을 당기고 민다. 행성 뒤의 거인이 빛줄기로 붙잡는다
function tug(m, k) {
  const h = m.host, M = world.moons; if (k === 'cut') { const p = M.cut(m); audio.play('flick'); law('hill'); toast(`${KO(name(m), '이', '가')} ${h.ko}의 곁을 떠났습니다`); return focus(p); }
  if (k === 'break') { const p = M.cut(m, 0); focus(h); world.explode(p); p.dying = .7; audio.play('hole'); return; }
  const near = k === 'pull', r = M.shift(m, near ? .75 : 1 / .75); audio.play(near ? 'grab' : 'flick'); v1.copy(m.pos).sub(h.pos).normalize(); fx.beam(v2.copy(h.pos).addScaledVector(v1, h.r * 1.02), m.pos, m.r * 1.6); fx.burst(m.pos, { n: 90, speed: 1.4 * m.r, life: 1.3, size: .07 * m.r, col: [1.4, .9, .4], r: m.r * 1.2, base: m.vel });
  if (r === 'roche') toast(`${KO(name(m), '이', '가')} 로슈 한계 안으로 끌려 들어갑니다`);
}
$('p-acts').onclick = e => {
  const q = e.target.closest('button'), k = q?.dataset.a, b = sel; if (!k || !b) return; audio.start(); if (b.host) return tug(b, k);
  if (b.hole) { if (k === 'dive') dive(b); if (k === 'ride') rideOut(b); if (k === 'knock') knock(b); if (k === 'pour') { const h = world.turn(b); flash = 1.4; shake = 1; slowmo = .6; audio.play('burst'); audio.play('hole'); law('eardley'); focus(h); toast('화이트홀이 블랙홀로 무너졌습니다'); } if (k === 'evap' || k === 'close') { world.evaporate(b); unfocus(); } return; }
  if (b.sun) {
    if (k === 'storm') { const e = world.bodies.find(x => x.d.home) ?? world.bodies.find(x => !x.d.small); world.star.storm(e ? world.star.aimAt(e) : v1.set(1, 0, 0)); audio.play('storm'); shake = .5; }
    if (k === 'birth') birth();
    if (k === 'heavy' || k === 'light') { if (world.star.add(k === 'heavy' ? 1.3 : 1 / 1.3) === 'nova') { unfocus(); setTimeout(novaStar, 500); return; } audio.play(k === 'heavy' ? 'merge' : 'flick'); law('massl'); G.reach = 1; }
    if (k === 'squash') { unfocus(); setTimeout(crushStar, 700); return; } if (k === 'nova') { unfocus(); setTimeout(novaStar, 700); return; }
    $('p-tag').textContent = facts(b); return;
  }
  G.reach = 1; const m = b.mod, r = b.r, near = (col, o) => fx.burst(b.pos, { n: 320, speed: 1.6 * r, life: 2.2, size: .05 * r, col, r: r * 1.25, base: b.vel, ...o });
  if (k === 'water') { m.water += .24; m.cloud += .12; near([.3, .7, 1.5]); audio.play('moon'); if (world.eco(b).heat > .88) toast('너무 뜨거워 물이 바로 증발합니다'); }
  if (k === 'air') { m.air = Math.min(m.air + .28, 1.6); m.cloud = Math.min(m.cloud + .16, 1.2); if (!b.d.gas) law('greenhouse'); near([.9, 1, 1.3], { flat: .5 }); audio.play('flick'); }
  if (k === 'hot') { m.heat += .13; near([1.5, .6, .15]); audio.play('flick'); }
  if (k === 'cold') { m.heat -= .13; b.shock *= .3; near([.6, .9, 1.5]); audio.play('flick'); }
  if (k === 'seed') { const bad = world.viable(b); near([.5, 1.4, .4]); if (bad) toast(`${bad}. 환경을 먼저 바꿔 주세요`); else if (b.d.home && !b.seeded && b.life > .5) toast('이미 생명으로 가득합니다'); else { b.seeded = true; audio.play('life'); toast('생명의 씨앗이 자라기 시작합니다'); } }
  if (k === 'moon') { const x = world.addMoon(b); audio.play('moon'); if (x === 'roche') toast('위성이 로슈 한계 안으로 끌려 들어갑니다'); else openPanel(b); }
  if (k === 'smash') { const t = b; unfocus(); setTimeout(() => smash(t), 900); }
  if (k === 'crush') { const t = b; unfocus(); setTimeout(() => crush(t), 900); }
  if (k === 'deep') return descend(b);
  if (k === 'body') { const c = q.dataset.sp; if (c) become(b, c); else toast('생명을 먼저 심어 주세요'); }
  for (const q of ['water', 'air', 'heat', 'cloud']) m[q] = clamp(m[q], -1, 1.2);
};
function smash(b) { if (b.sun) return novaStar(); if (!b.alive || b.dying) return; world.explode(b); G.target.copy(b.pos); G.tb = b; G.reach = 1.6; audio.play('hole'); }

// 별은 터지면 중심만 블랙홀로 남고, 누르면 통째로 블랙홀이 된다
function novaStar() { if (!world.star.on) return; world.star.burst(); nova(false); G.reach = 2; G.tb = world.star; setTimeout(() => law('halfmass'), 3000); toast(`${KO(world.uni.star, '이', '가')} 터졌습니다`); }
function crushStar() { const s = world.star; if (!s.on) return; G.tb = s; G.reach = 3.2; audio.play('crush'); toast(`${KO(s.ko, '을', '를')} 움켜쥡니다`); s.crush(() => { slowmo = .5; shake = 1.6; flash = .12; audio.play('hole'); law('schwarz'); setTimeout(() => law('sameorbit'), 1800); setTimeout(() => law('lastlight'), 4200); toast(`${KO(s.ko, '이', '가')} 블랙홀이 되었습니다`, 3400); }); }
// 별 둘레의 빈 궤도에 새 행성을 빚는다
function birth() { if (world.bodies.filter(b => !b.d.small).length > 12) return toast('더 놓을 궤도가 없습니다'); const L = born().planets.filter(p => !p.home), b = world.place({ ...L[Math.random() * L.length | 0] }); if (!b) return toast('빈 궤도가 없습니다'); audio.play('merge'); audio.play('life'); law('accretion'); G.reach = 1.4; G.tb = b; toast(`새 행성 ${KO(b.ko, '이', '가')} 태어났습니다`); }

function crush(b) { if (b.sun) return crushStar(); if (!b.alive || b.dying || b.crush) return; G.tb = b; G.reach = 3; audio.play('crush'); toast(`${KO(b.ko, '을', '를')} 움켜쥡니다`); world.crush(b, h => { slowmo = 1.2; shake = 1.5; flash = .3; audio.play('hole'); law('schwarz'); setTimeout(() => law('lens'), 200); if (mode === 'sys') { setTool('white'); toast('블랙홀이 되었습니다. 이제 화이트홀을 열 곳을 누르세요', 5200); } }); }

// --- 연출: 광속이동, 웜홀, 변신 ---
const play = (dur, step, end) => { seq = { t: 0, dur, step, end }; };
function warpTo(b, silent) {
  const from = sel && !sel.hole ? sel : null, au = Math.abs((from?.d.au ?? 0) - (b.d.au ?? 1)) || .5, min = au * 8.317, g = 70.7; if (mode === 'focus') { body.classList.remove('focus'); $('panel').hidden = true; }
  body.classList.add('quiet'); $('warp').hidden = false; audio.play('warp'); let done = false; mode = 'warp'; const dir = v3.copy(b.pos).sub(camera.position).normalize().clone();
  const mm = min >= 60 ? `${Math.floor(min / 60)}시간 ${Math.round(min % 60)}분` : `${Math.floor(min)}분 ${Math.round(min % 1 * 60)}초`, own = min * 60 / g; const os = own >= 60 ? `${Math.floor(own / 60)}분 ${Math.round(own % 60)}초` : `${own.toFixed(1)}초`;
  play(4.4, (k, t) => { const s = clamp(t / 1.9), o = clamp((t - 2.5) / 1.2), x = s * s * (1 - o); WARP.uBeta.value = .97 * x; WARP.uVel.value.copy(camera.getWorldDirection(v1)); post.u.uWarp.value = Math.pow(x, 1.6); camera.fov = 50 + 48 * x; camera.updateProjectionMatrix();
    if (t < 2.4) { cam.look = dir; $('w-beta').textContent = `광속의 ${(99.99 * (1 - Math.pow(1 - s, 3))).toFixed(2)}%`; $('w-text').textContent = '별빛이 앞으로 몰려듭니다'; $('w-text').classList.remove('now'); } else if (!done) { done = true; flash = .9; cam.look = null; if (b.alive !== false) { focus(b); body.classList.add('focus'); } else { mode = 'sys'; } camSnap(); $('w-text').textContent = `행성의 시계로 ${mm}, 거인의 시계로 ${os}`; $('w-text').classList.add('now'); law('doppler'); } },
    () => { WARP.uBeta.value = 0; post.u.uWarp.value = 0; camera.fov = 50; camera.updateProjectionMatrix(); $('warp').hidden = true; body.classList.remove('quiet'); law('gamma'); });
}
// 시간과 값의 짝을 되돌아가지 않는 매끄러운 곡선으로 잇는다
const curve = K => { const n = K.length - 1, d = [], m = []; for (let i = 0; i < n; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0])); for (let i = 0; i <= n; i++) m.push(!i ? d[0] : i === n ? d[n - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); return t => { let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], x = clamp((t - K[i][0]) / h), y = 1 - x; return K[i][1] * (1 + 2 * x) * y * y + h * m[i] * x * y * y + K[i + 1][1] * x * x * (3 - 2 * x) - h * m[i + 1] * x * x * y; }; }, ln = Math.log, sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// 지평선 안에서 어둠의 가장자리가 놓이는 각. 빛의 고리를 스치는 빛이 이 각으로 들어온다
const brink = r => { let a = Math.PI / 2, b = Math.PI; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (2.598 * (1 + Math.cos(m) / Math.sqrt(r)) / r > Math.sin(m)) a = m; else b = m; } return a; };
const rest = () => { camera.up.set(0, 1, 0); cam.look = null; camera.fov = 50; camera.updateProjectionMatrix(); };
// 구멍 둘레의 눈: 거리는 지평선 반지름의 배수, tilt 는 중심에서 하늘 쪽으로 고개를 든 각, turn 은 바깥에서 중심 쪽으로 돌아선 각
function eye(h, r, { t0, k = 1, tilt = 0, turn = -1, fov = 50, fall = 0, full = 1, mem = 0 }) {
  const U = h.u, c = Math.cos(cam.p), e = v1.set(Math.sin(cam.yaw) * c, Math.sin(cam.p), Math.cos(cam.yaw) * c), up = v2.set(0, 1, 0).addScaledVector(e, -e.y).normalize(); cam.t.copy(t0 ?? h.pos).lerp(h.pos, k); cam.dist = r * h.rs;
  if (tilt > .001) { cam.look = (cam.look ?? V()).copy(e).multiplyScalar(-Math.cos(tilt)).addScaledVector(up, Math.sin(tilt)); camera.up.copy(up).multiplyScalar(Math.cos(tilt)).addScaledVector(e, Math.sin(tilt)); }
  else { camera.up.set(0, 1, 0); if (turn >= 0 && turn < 3.14) { const s = v3.set(0, 1, 0).cross(e).normalize(); cam.look = (cam.look ?? V()).copy(e).multiplyScalar(Math.cos(turn)).addScaledVector(s, Math.sin(turn)); } else cam.look = null; }
  camera.fov = 50 + (fov - 50) * (camera.aspect > 1 ? .72 : 1); camera.updateProjectionMatrix(); U.uFall.value = fall; U.uDive.value = full; U.uMem.value = mem; U.uEdge.value = r < 1 ? brink(r) : 1.6; U.uSun.value.set(-h.pos.x, -h.pos.y, -h.pos.z, 0).normalize().w = h.core ? 0 : full * clamp(world.sunPow * world.glow); h.g.renderOrder = full > .01 ? 60 : 9; h.g.material.depthTest = full < .01;
}
const hush = () => { body.classList.add('quiet'); body.classList.remove('focus'); $('panel').hidden = true; $('toast').classList.remove('on'); $('warp').hidden = false; hasten = false; mode = 'dive'; world.pin = 1; }, surface = o => { world.pin = 0; rest(); $('warp').hidden = true; body.classList.remove('quiet'); focus(o); if (o.hole && !world.holes.includes(o)) unfocus(); camSnap(); };
const steps = (L, t, s) => { while (s.n < L.length && t >= L[s.n][0]) L[s.n++][1](); }, IN = 12.1, OUT = 14.3;
// 블랙홀로 떨어져 지평선을 넘고, 다리를 지나 화이트홀로 나온다
let dives = 0;
function dive(h) {
  let w; const at = { n: 0 }, far = camera.aspect < 1 ? 1.55 * 17 : 1.55 * 11, drop = camera.aspect < 1 ? 1.55 * 1.6 : 0, t0 = cam.t.clone(), end = V(), y0 = cam.yaw; let yaw = y0;
  hush(); audio.play('fall'); law('horizon'); dives++ ? say(h.ko, '화면을 누르고 있으면 빨라집니다', 1) : say(h.ko, '별빛이 휘어 고리가 됩니다');
  const R = curve([[0, ln(cam.dist / h.rs)], [1.5, ln(10)], [3.2, ln(4.4)], [5, ln(2.3)], [6.7, ln(1.35)], [7.9, 0], [9.1, ln(.6)], [10.3, ln(.22)], [11.3, ln(.05)], [IN, ln(.006)]]), P = curve([[0, cam.p], [1.8, .33], [4.2, .12], [6.4, .2], [8, .3], [IN, .3]]), T = curve([[0, 0], [6.6, 0], [7.9, .5], [9.2, 1.2], [10.4, 1.571], [IN, 1.571]]), F = curve([[0, 50], [2.5, 60], [5, 82], [7.9, 100], [IN, 106]]);
  const R2 = curve([[OUT, ln(.3)], [15.4, 0], [16.5, ln(1.9)], [17.7, ln(5)], [19.6, ln(far)]]), F2 = curve([[OUT, 108], [15.4, 102], [17, 74], [18.9, 50], [20, 50]]), TT = curve([[OUT, 0], [16.1, 0], [17.9, 3.1416], [20, 3.1416]]);
  const L = [[IN + .5, () => { h.g.visible = false; }], [4.25, () => say('안정된 궤도의 끝', '여기서부터는 나선을 그리며 떨어집니다')], [6.2, () => say('빛의 고리', '빛조차 원을 그리며 맴도는 거리입니다')], [7.8, () => { say('사건의 지평선', '넘었습니다. 이제 빛도 돌아갈 수 없습니다'); audio.play('cross'); audio.muffle(1); navigator.vibrate?.([30, 70, 120]); }], [9.7, () => say('지평선 안쪽', '모든 길이 중심으로만 납니다. 하늘이 한 줄의 빛으로 눌립니다')], [11.7, () => audio.play('burst')],
    [IN - .12, () => { flash = 3; say('안쪽 지평선', '바깥에서 흐를 모든 시간이 한순간에 쏟아집니다'); w = world.holes.find(x => x.white && !x.evap); if (!w) { const a = Math.atan2(h.pos.z, h.pos.x) + 2.4; w = world.addHole(V(Math.cos(a) * 32, 0, Math.sin(a) * 32), true); } w.stay = 1; }],
    [IN + .9, () => { say('아인슈타인-로젠 다리', '방정식 속에만 있는 길을 지납니다'); law('worm'); }], [OUT, () => { h.g.visible = true; eye(h, 20, { full: 0 }); audio.muffle(0); audio.play('gush'); say('화이트홀 안', '여기서는 모든 길이 바깥으로만 납니다'); }], [15.6, () => { flash = .8; audio.play('white'); navigator.vibrate?.(60); say('화이트홀의 지평선', '새 하늘이 한 점에서 활짝 열립니다'); law('white'); }], [18, () => say('화이트홀', '한 번 나오면 다시 들어갈 수 없습니다')]].sort((a, b) => a[0] - b[0]);
  play(20, (k, t, dt) => {
    steps(L, t, at); const u = post.u; u.uTunnel.value = sm(IN - .02, IN + .3, t) * (1 - sm(OUT, OUT + .5, t)); u.uWhite.value = sm(IN + .7, OUT + .1, t);
    if (t < IN + .4) { const r = Math.exp(R(t)); yaw += dt * (.05 + 1.05 * Math.exp(-(((ln(r) - ln(2.6)) / .75) ** 2))); cam.yaw = yaw; cam.p = P(t); eye(h, r, { t0, k: sm(0, 1.4, t), tilt: T(t), fov: F(t), fall: sm(.3, 2.8, t), full: sm(0, 1.2, t), mem: sm(3.6, 6.8, t) }); if (t > 11.7 && t < IN) flash = Math.max(flash, 1.6 * ((t - 11.7) / .4) ** 3); }
    else if (t >= OUT && w) { const r = Math.exp(R2(t)), g = sm(17.9, 19.5, t); cam.yaw = 1.05; cam.p = cam.pitch = .2; end.copy(w.pos).setY(w.pos.y - drop * w.rs); eye(w, r, { t0: end, k: 1 - g, turn: TT(t), fov: F2(t), fall: -(1 - sm(16.6, 18.7, t)), full: 1 - sm(17.9, 19.4, t) }); }
  }, () => { w.stay = 0; post.u.uTunnel.value = post.u.uWhite.value = 0; eye(h, 20, { full: 0 }); eye(w, far, { full: 0 }); surface(w); });
}
// 화이트홀로는 들어갈 수 없다. 다가갈수록 빛이 푸르고 거세지다가 되밀려 난다
function knock(h) {
  const at = { n: 0 }, r0 = cam.dist / h.rs, t0 = cam.t.clone(); hush(); audio.play('fall'); say('화이트홀로', '다가갈수록 쏟아지는 빛이 푸르고 거세집니다');
  const R = curve([[0, ln(r0)], [2.2, ln(7)], [4.2, ln(3)], [5.6, ln(2.35)], [6.3, ln(2.2)], [6.9, ln(5)], [8.6, ln(r0)]]), F = curve([[0, 50], [4.2, 84], [6.3, 96], [7.2, 70], [8.4, 50], [9, 50]]), L = [[6.25, () => { flash = 2.2; shake = 1.5; audio.play('boom'); audio.play('white'); navigator.vibrate?.([40, 40, 160]); say('들어갈 수 없습니다', '지평선이 빛의 빠르기로 밀려 나옵니다'); law('white'); }]];
  play(8.7, (k, t, dt) => { steps(L, t, at); cam.yaw += dt * .12; flash = Math.max(flash, .5 * sm(3.4, 6.2, t) * (t < 6.3 ? 1 : 0)); eye(h, Math.exp(R(t)), { t0, k: sm(0, 1.4, t) * (1 - sm(7, 8.5, t)), fov: F(t), fall: .6 * sm(.4, 3, t) * (1 - sm(6.2, 7.4, t)), full: sm(0, 1.2, t) * (1 - sm(7.2, 8.5, t)) }); }, () => { eye(h, r0, { full: 0 }); surface(h); });
}
function rideOut(h) { const c = world.bodies.filter(b => !b.d.small && !b.dying), b = c[Math.random() * c.length | 0]; if (!b) return toast('날아갈 행성이 남아 있지 않습니다'); audio.play('white'); fx.wave(h.pos, 20, [.7, .9, 1.5]); toast(`${KO(b.ko, '을', '를')} 향해 뿜어져 나갑니다`); warpTo(b); }
// 행성에서 땅으로. 내려앉을 자리를 먼저 고리로 짚고, 그 자리로 다가가면 그 자리가 둥글게 열리며 땅이 된다. 돌아올 때는 땅이 그 자리로 작아진다
let lifeBody, spotAt = null, chase = null, fall = 0, opening = 0; const NEAR = .62, RATE = 1.36, OPEN = 1.7, spotN = V(), spotQ = new THREE.Quaternion(), wrap = a => a - Math.round(a / 6.283185) * 6.283185, glide = x => x * x * (2 - x);
const spotUp = b => spotN.copy(spotAt.d).applyQuaternion(b.ball.getWorldQuaternion(spotQ)).normalize();
// e: 그 자리 바로 위로 옮겨 간 정도, g: 다가간 정도. 행성이 움직인 다음에 불러야 자리가 어긋나지 않는다
function over({ b, from, e, g }) { const n = spotUp(b), y = Math.atan2(n.x, n.z), p = Math.asin(clamp(n.y, -1, 1)); cam.t.copy(from.t).multiplyScalar(1 - e).add(b.pos); cam.yaw = cam.y = from.y + wrap(y - from.y) * e; cam.pitch = cam.p = from.p + (p - from.p) * e; cam.dist = b.scale * (1 + Math.exp(mix(from.l, Math.log(NEAR), g))); }
// 고리와 창이 놓일 화면 자리. 지켜보는 동안 행성은 거의 멈춰 서서 햇빛이 드는 쪽을 보인다
function mark({ b, a }) { b.still = 1; slowmo = .1; v1.copy(b.pos).addScaledVector(spotUp(b), b.scale).project(camera); const x = v1.x * .5, y = v1.y * .5; post.u.uLc.value.set(x, y); trip.ring((x + .5) * W, (.5 - y) * H, Math.min(W, H) * .07, a, W, H); }
function land(b, sea, says, load, arrive) {
  if (seq) return;
  body.classList.add('quiet'); $('toast').classList.remove('on'); audio.play('aim'); mode = 'land'; lifeBody = b; let ready = false;
  spotAt = world.spot(b, v1.copy(camera.position).sub(b.pos), sea); const from = { t: cam.t.clone().sub(b.pos), y: cam.y, p: cam.p, l: Math.log(Math.max(.3, cam.dist / b.scale - 1)) }; trip.spot(spotAt.ko, says);
  chase = { b, from, e: 0, g: 0, a: 0 }; play(3.2, (k, t, dt) => { chase.e = smooth(clamp(t / 1.2)); chase.g = glide(clamp((t - 1.1) / 2.1)); chase.a = damp(chase.a, t > 2.7 ? 0 : 1, 5, dt); if (t > 1.05 && !ready) { ready = true; load(); resize(); renderer.compileAsync?.(life.scene, life.cam)?.catch?.(() => { }); } },
    () => { chase = null; moveCam(0); post.snap(scene, camera, 1); post.u.uLc.value.set(0, 0); trip.spot(); fall = 1; opening = 0; arrive(); });
}
// 창이 열리는 동안. 하늘에서 본 자리는 그대로 커지며 밀려나고, 그 안에서 땅이 다가온다
function openUp(dt) { opening += dt; fall = clamp(1 - opening / OPEN); post.u.uLens.value.set(.03 * Math.exp(2.5 * opening), Math.exp(RATE * opening), clamp(opening / .22), fall > 0 ? 1 : 0); return fall * fall * (3 - 2 * fall); }
const stood = new Set(); // 내려가 본 행성. 처음 내린 곳에서는 곧 달이 해를 가린다
function become(b, c) {
  land(b, ENV[c].mode === 'swim', `${CREATURES[c]}의 몸으로 내려갑니다`, () => { life.enter(c, giant, { low: LOW, sky, info: skyFrom(world, b, !stood.has(b.id)) }); stood.add(b.id); }, () => {
    post.rp.scene = life.scene; post.rp.camera = life.cam; post.bloom.threshold = 1.1; mode = 'life'; audio.play('life'); $('life').hidden = false; $('l-name').textContent = CREATURES[c]; /* 긴 이름이 단추를 덮지 않게 */ { const n = Math.max(...CREATURES[c].split(' ').map(w => w.length)); $('l-name').style.fontSize = n > 7 ? `${189 / n | 0}px` : ''; } $('l-where').textContent = b.d.home ? `${b.ko}, ${world.uni.text(world.y)}${Math.abs(world.eco(b).heat - world.e.heat) > .03 ? `, ${world.temp(b)}°` : ''}` : world.uni.solar ? b.ko : `${world.uni.ko}, ${b.ko}`; $('l-act').textContent = life.actName(); $('l-eye').setAttribute('aria-pressed', false); $('l-eye').textContent = '눈으로 보기'; $('l-sun').hidden = ENV[c].mode === 'swim'; $('l-hint').hidden = !once('sky'); $('l-hint').style.opacity = 1; setTimeout(() => $('l-hint').style.opacity = 0, 7000);
  });
}
$('l-exit').onclick = () => { if (mode === 'life') ascend(); }; $('m-exit').onclick = () => { if (mode === 'micro') ascend(); else if (mode === 'macro') homeward(); };
// 하늘로. 땅을 보고 있었으면 그 땅이 행성의 제자리로 작아지고, 더 깊은 곳이었으면 어두워졌다가 돌아온다
function ascend(then) {
  if (seq) return; const near = !then && (mode === 'life' || micro.q < LAND) && lifeBody.alive; if (near) { post.u.uLens.value.w = 0; post.snap(life.scene, life.cam, 1.1); }
  const home = () => {
    life.exit(); if (mode === 'micro') { micro.exit(); trip.close(); audio.glide = 0; post.ride(null); if (dpr0 > dpr) dpr = dpr0; resize(); } fall = 0; post.u.uLens.value.w = 0; G.key = ''; G.fade = 0; post.rp.scene = scene; post.rp.camera = camera; post.bloom.threshold = 1; $('life').hidden = true; mode = 'sys';
    if (lifeBody.alive) { focus(lifeBody); camSnap(); } else { sel = null; body.classList.remove('focus'); $('panel').hidden = true; }
  };
  if (!near) { if (then) { home(); body.classList.remove('quiet'); return; } let ok = false; mode === 'micro' && (micro.run = 0); return play(1.1, (k, t) => { post.u.uFade.value = t < .45 ? t / .45 : 1 - (t - .45) / .65; if (t >= .45 && !ok) { ok = true; home(); } }, () => { post.u.uFade.value = 0; body.classList.remove('quiet'); }); }
  home(); body.classList.add('quiet'); const b = lifeBody, from = { t: cam.t.clone().sub(b.pos), y: cam.yaw = wrap(cam.y), p: cam.p, l: Math.log(Math.max(.3, cam.dist / b.scale - 1)) }, yaw = 1.05, pit = .2; mode = 'rise'; audio.play('rise'); trip.spot(spotAt.ko, '여기서 올라왔습니다', 'back');
  chase = { b, from, e: 1, g: 1, a: 0 }; play(2.7, (k, t) => { chase.g = glide(clamp(1 - t / 2.1)); chase.e = smooth(clamp(1 - (t - .5) / 2.1)); chase.a = clamp((t - .7) * 3) * clamp((2.7 - t) * 3); post.u.uLens.value.set(smooth(clamp(t / .5)), Math.exp(-RATE * t), clamp((1.9 - t) / .7), t < 1.9 ? 3 : 0); },
    () => { chase = null; post.u.uLens.value.w = 0; post.u.uLc.value.set(0, 0); trip.spot(); body.classList.remove('quiet'); mode = 'focus'; if (sel) { cam.yaw = yaw; cam.pitch = pit; } else unfocus(); });
}
$('l-act').onclick = () => { const a = life.act(); if (a) audio.play({ roar: 'roar', flash: 'white', air: 'life', song: 'song', split: 'moon', pray: 'tap' }[a] ?? 'dash'); };
$('l-sun').onclick = () => { life.sky?.skip(); audio.play('rise'); };
$('l-eye').onclick = () => { life.eye = !life.eye; $('l-eye').setAttribute('aria-pressed', life.eye); $('l-eye').textContent = life.eye ? '뒤에서 보기' : '눈으로 보기'; audio.play('tap'); };

// --- 작은 세계로 ---
// 땅으로 내려가는 길은 LAND 까지다. 그다음은 내려다보던 땅의 한 자리가 둥글게 열리며 풀숲이 된다
const LAND = .62, FALL = 7.5, trip = makeTrip($, { audio, law, once, buzz: ms => { try { navigator.vibrate?.(ms); } catch { } } });
const HEAR = { photon: ['white', 'leap'], emit: ['moon'], hoyle: ['merge', 'hoyle'], gamma: ['flick'], pull: ['grab'], snap: ['boom', 'confine'], probe: ['flick'], sprout: ['crunch'], gust: ['dash'], plop: ['plop'], bloop: ['bloop'], atp: ['life'], spike: ['flick', 'spike'], mutate: ['crunch'], fold: ['answer'], scrap: ['flick'], hop: ['bloop'], gammaray: ['white'], pair: ['moon', 'pair'], annihilate: ['flick', 'annihil'], probe2: ['merge'], melt: ['spring'], freeze: ['land'], pluck: ['pluck'], aim: ['aim'], rise: ['rise'], reach: ['reach'],
  signal: ['answer', 'starlight'], chime: ['chime'], nova: ['boom', 'feedback'], quasar: ['gush', 'quasar'], fall: ['grab'], tide: ['swallow'], wed: ['merge', 'merger'], fling: ['flick'], pierce: ['merge', 'cluster'], dark: ['worm', 'darkmatter'], stretch: ['worm', 'hubble'], seed: ['life', 'web'], rewind: ['rewind'], bang: ['bang'], cmb: ['white', 'cmb'], firststar: ['life'], now: ['reach'], rip: ['cross', 'darkenergy'], back: ['rise'], cast: ['flick'], spawn: ['bang'], choose: ['tap'], fly: ['worm'] }; let first = 0, snapped = false;
function descend(b) {
  if (seq || !b || b.hole) return; const c = world.species(b); if (!c.length) return toast('생명이 자라면 그 속까지 들어갈 수 있습니다'); if (world.uni.solar && b.d.home && world.y < -18) return toast('아직 단순한 세포뿐인 시대입니다. 시간을 더 흘려 보세요', 3600);
  const shore = x => ENV[x].mode === 'walk' && ENV[x].water, sp = c.filter(x => x !== 'human').find(shore) ?? c.find(shore) ?? c.find(x => ENV[x].mode === 'walk') ?? c[0]; 
  land(b, ENV[sp].mode === 'swim', `${b.ko}의 ${ENV[sp].mode === 'swim' ? '물속으로' : ENV[sp].mode === 'fly' && !ENV[sp].land ? '하늘로' : '땅으로'} 내려갑니다`, () => {
    dpr0 = dpr; life.enter(sp, giant, { low: LOW, sky, fly: 1 }); if (!micro) { micro = makeMicro({ low: LOW }); micro.on = hear; micro.edge = d => { if (d < 0) ascend(); }; micro.built = warm(micro); micro.birth = () => { ascend(true); unfocus(); bigbang(born(), true); }; }
    const v = ENV[sp], old = ['tetrapod', 'dragonfly', 'sauropod', 'trex', 'ptero', 'purga'].includes(sp) && world.uni.solar; micro.env = { kind: b.d.home && world.uni.solar ? v.grass ? old ? 'old' : 'land' : 'wet' : v.mode === 'swim' ? 'wet' : 'far', fc: v.fc, hor: v.hor };
  }, () => { micro.enter(0); trip.open(micro); first = 1.2; snapped = false; mode = 'micro'; view(); });
}
// 여정에서 일어나는 일을 소리와 법칙으로 옮기고, 새 장면의 셰이더는 화면을 멈추지 않고 미리 굽는다
function hear(e, x) { const [a, l] = HEAR[e] ?? []; if (a) audio.play(a); if (l) law(l); if (e === 'reach') audio.tone(x); }
const warm = m => st => { const t = renderer.getRenderTarget(); renderer.setRenderTarget(post.comp.renderTarget1); const p = renderer.compileAsync(st.g, m.cam, m.scene); renderer.setRenderTarget(t); return p; };
function view() { const w = micro.q < LAND; post.rp.scene = w ? life.scene : micro.scene; post.rp.camera = w ? life.cam : micro.cam; post.bloom.threshold = w ? 1.1 : 1; return w; }
function deepTick(dt) {
  const drop = fall > 0 ? openUp(dt) : 0; if (first > 0 && !fall && (micro.busy ? first = 0 : (first -= dt) <= 0)) micro.leap(1); trip.hold(dt); micro.update(dt); if (mode !== 'micro') return;
  const q = micro.q, land = view(), lens = post.u.uLens.value; if (q < 1) { life.fly.k = Math.min(1, q / LAND) - .16 * drop; if (land || !snapped) { life.update(land ? dt : .001, { x: 0, y: 0 }); showGiant(); } }
  if (!land && q < 1) { if (!snapped) { snapped = true; post.snap(life.scene, life.cam, 1.1); } const k = Math.exp(FALL * (q - 1)); lens.set((Math.hypot(W / H, 1) * .5 + .3) * k, Math.exp(FALL * (q - LAND)), clamp((q - LAND) / .07), 1); } else { if (!drop) lens.w = 0; if (land || q > 1.2) snapped = false; }
  post.ride(micro); trip.tick(dt, W, H, drop ? { x: 0, y: 0, r: 1e4 } : q < 1 ? { x: W / 2, y: H / 2, r: H * .46 * Math.exp(FALL * (q - 1)) } : null); audio.glide = Math.abs(micro.vel); audio.depth = q / micro.last;
}

// --- 큰 우주로 ---
// 태양계에서 그대로 물러나는 길. 첫 구간은 이 태양계를 정말로 멀리서 보는 것이고, 둘레에 이웃 별이 돋아나는 동안 두 장면의 빛을 겹쳐 넘긴다
let was = false, hinted = save.far ? 0 : 25; const lead = { l: 0, t: V() }, SEAM = [.42, .78], rim = () => Math.max(...world.uni.planets.map(p => p.R)), tone = new THREE.Color();
function cosmos() { if (macro) return macro; macro = makeCosmos(renderer, { low: LOW }); macro.uni = world.uni; macro.built = warm(macro); macro.on = (e, x) => hear(e, e === 'reach' ? macro.last - x : x); macro.edge = d => { if (d > 0) toast('여기서부터는 상상도 길을 잃습니다', 3600); }; macro.mine = () => seeds; macro.newborn = u => { if (!seeds.includes(u.seed)) { seeds.unshift(u.seed); seeds.splice(12); store(); } }; macro.adopt = settleIn; macro.star = { c: tone, r: 1 }; resize(); return macro; }
function depart(pinched) {
  if (seq || mode !== 'sys') return; if (grab) drop(true); cosmos(); if (macro.uni !== world.uni) { macro.exit(-1); macro.uni = world.uni; } macro.dress(); hinted = 0; if (!save.far) { save.far = 1; store(); }
  const q = clamp(Math.log(cam.zoom) / Math.log(macro.zend), 0, .5); lead.l = Math.log(cam.dist / (sysDist() * Math.pow(macro.zend, q))); lead.t.copy(cam.t).sub(v1.set(0, lookUp(q), 0));
  macro.enter(0); macro.levels[0].view = [cam.y, cam.p]; macro.q = macro.to = q; macro.yaw = cam.y; macro.pitch = cam.p; macro.home = []; was = playing; playing = false; setPlay(); dpr0 = dpr; body.classList.add('quiet'); $('toast').classList.remove('on'); mode = 'macro'; trip.open(macro); if (pinched) macro.zoom(1.0001); else macro.leap(1);
}
const lookUp = q => (camera.aspect < 1 ? 16 : 26) * (1 - sm(0, .36, q));
// 멀리서 볼 때도 행성들은 지금 있는 자리에 있다
function feed() {
  const R = rim(), k = .9125 / R, H = macro.home; let n = 0; for (const b of world.bodies) { if (n > 9 || b.dying || b.d.small || b.pos.length() > R * 1.05) continue; const h = H[n] ??= { c: new THREE.Color() }; h.x = b.pos.x * k; h.z = b.pos.z * k; h.s = .006 + b.r * .006; h.w = b.pos.z * b.vel.x - b.pos.x * b.vel.z > 0 ? 1 : -1; h.c.set(b.d.c?.[2] ?? '#fff'); n++; } H.length = n;
  const u = sun.userData.u; tone.copy(u.uCol.value).lerp(u.uHot.value, .55); macro.star.r = clamp(.55 + .13 * world.sunR, .5, 1.5) * (world.era.core || world.star.dead || world.star.gone ? .3 : 1);
}
// 우주 끝까지 물러나면, 그 우주를 두 손에 든 거인이 나타난다. 우주가 자라는 만큼 손이 벌어진다
function holdAll(dt) {
  const st = macro.q > 8.3 && macro.live(9), b = macro.ball, far = giant.parent === macro.scene, put = (to, d) => { to.add(giant); giant.traverse(o => { if (!o.isGroup) o.renderOrder += d; }); G.fade = 0; G.key = ''; }; if (!st) { if (far) { put(scene, 20); giant.visible = false; } return; } if (!far) put(macro.scene, -20);
  const u = giant.userData.u, P = giant.userData.pose, k = st.s, S = 4.8 * k, dx = -Math.sin(macro.yaw), dz = -Math.cos(macro.yaw), w = clamp((b.r + .12) / 4.8, .045, .5); G.fade = damp(G.fade, b.k > 1.25 ? 0 : 1, b.k > 1.25 ? 1.6 : 2.4, dt);
  giant.position.set(dx * 2.55 * k, (-6.4 + .04 * Math.sin(time * .6)) * k, dz * 2.55 * k); giant.scale.setScalar(S); giant.rotation.set(0, Math.atan2(-dx, -dz), 0); P.bend = .06; P.headX = damp(P.headX, .34, 2, dt); P.headY = damp(P.headY, 0, 2, dt); P.twist = damp(P.twist, 0, 2, dt); P.legs = .2;
  P.handR.copy(G.hr.lerp(v1.set(w, 1.37 - .32 * w + .006 * Math.sin(time * .9), .6 - .2 * w), 1 - Math.exp(-9 * dt))); P.handL.copy(G.hl.lerp(v2.set(-w, 1.37 - .32 * w + .006 * Math.sin(time * .9 + .5), .6 - .2 * w), 1 - Math.exp(-9 * dt)));
  u.uAlpha.value = G.fade * (1 - sm(.04, .5, st.d)) * (st.d < 0 ? sm(0, .4, 1 + st.d) : 1); u.uFlow.value = 1 + (1 - G.fade) * 4; u.uPow.value = G.pow = damp(G.pow, .52 - .24 * Math.min(1, b.hot), 3, dt); u.uScale.value = S; giant.visible = u.uAlpha.value > .02; giant.userData.update(time);
}
// 다른 우주로 건너왔다. 안쪽 단계를 모두 새 우주의 것으로 바꾸고, 태양계 자리에는 그 우주의 별과 행성을 앉힌다
function settleIn(u) { macro.uni = u; macro.dress(); macro.only(10); swap(u); const i = u.eras.findIndex(e => e.life >= .7); world.setTime(u.solar ? 12 : Math.max(i, 1), true); was = true; trip.names(); macro.levels[0].view = [cam.y, .6]; law(u.solar ? 'multiverse' : { red: 'reddwarf', binary: 'binary', pulsar: 'pulsar' }[u.type] ?? 'multiverse'); }
// 다른 우주의 거인들은 이 거인을 따로 그린 그림 한 장을 나눠 쓴다. 그림은 한 장 걸러 새로 그린다. 두 손을 벌리고 서서 카메라를 보는 모습이다
let holoRT = null, holoCam = null; const holoAt = V(0, 1.333, .531);
function holo() {
  const h = macro.holo; if (!h.ask || macro.q < 9 || (holoRT && (h.rest = !h.rest))) return; if (!holoRT) { holoRT = new THREE.WebGLRenderTarget(LOW ? 288 : 384, LOW ? 480 : 640, { type: THREE.HalfFloatType }); holoCam = new THREE.PerspectiveCamera(8.578, .6, 10, 40); h.tex.value = holoRT.texture; }
  const u = giant.userData.u, P = giant.userData.pose, was = { p: giant.position.clone(), s: giant.scale.x, r: giant.rotation.y, v: giant.visible, a: u.uAlpha.value, k: u.uScale.value, x: u.uPx.value, w: u.uPow.value, f: u.uFlow.value, R: P.handR.clone(), L: P.handL.clone() }, rt = renderer.getRenderTarget();
  giant.position.set(0, 0, 0); giant.scale.setScalar(1); giant.rotation.set(0, 0, 0); giant.visible = true; u.uAlpha.value = u.uScale.value = u.uFlow.value = 1; u.uPow.value = .52; u.uPx.value = holoRT.height / (2 * Math.tan(holoCam.fov * Math.PI / 360)); P.handR.set(.431, 1.232, .514); P.handL.set(-.431, 1.232, .514); giant.userData.update(time);
  holoCam.position.set(0, Math.sin(macro.pitch), Math.cos(macro.pitch)).multiplyScalar(20).add(holoAt); holoCam.lookAt(holoAt); renderer.setRenderTarget(holoRT); renderer.clear(); renderer.render(giant, holoCam); renderer.setRenderTarget(rt);
  giant.position.copy(was.p); giant.scale.setScalar(was.s); giant.rotation.set(0, was.r, 0); giant.visible = was.v; u.uAlpha.value = was.a; u.uScale.value = was.k; u.uPx.value = was.x; u.uPow.value = was.w; u.uFlow.value = was.f; P.handR.copy(was.R); P.handL.copy(was.L); if (was.v) giant.userData.update(time);
}
// 태양계 장면이 아직 보이면 false. 그때는 태양계도 함께 움직인다
function outTick(dt) {
  if (macro.q < 1.3) feed(); trip.hold(dt); macro.update(dt); const q = macro.q; if (q < .0015 && macro.heading >= 0) { dock(); return false; }
  sky.userData.dim.value = 1 - sm(.1, .5, q); post.ride(macro); trip.tick(dt, W, H); audio.glide = Math.abs(macro.vel); audio.depth = -.1; holdAll(dt); return q >= 1.2;
}
function dock() { holdAll(0); macro.exit(1); trip.close(); post.ride(null); post.rp.scene = scene; post.rp.camera = camera; post.u.uLens.value.w = 0; audio.glide = 0; sky.userData.dim.value = 1; if (dpr0 > dpr) { dpr = dpr0; resize(); } mode = 'sys'; cam.zoom = 1; cam.pitch = clamp(cam.p, .16, 1.45); body.classList.remove('quiet'); playing = was; setPlay(); }
// 지나온 길을 거꾸로 빠르게 되짚어 태양계로 간다
function homeward() { if (macro.heading > 0 && macro.to === 0) return macro.leap(-1); macro.goto(0, 2.2); }
$('b-far').onclick = () => { audio.start(); depart(false); };

// --- 빅뱅과 다른 우주 ---
let dust = 0;
const BANG = 4.6, born = () => makeUniverse(1 + Math.floor(Math.random() * 999999)), smooth = x => x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;
// 단계의 이름과 설명 한 줄. 설명은 켜 두었을 때만 보이고, now 인 줄(조작 안내와 읽은 값)은 늘 보인다
const say = (a, b, now) => { $('w-beta').textContent = a; $('w-text').textContent = b; $('w-text').classList.toggle('now', !!now); for (const e of $('warp').children) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } };
function setDisk() { const u = world.uni, D = disk.userData.u; D.uG.value.fill(0).set(u.planets.slice(0, 9).map(d => d.R)); D.uC.value.set(u.eras[0].sh).lerp(new THREE.Color('#ff9a4a'), .5); }
function swap(u) { dropNebula(); world.crunch = dust = 0; world.load(u); setDisk(); sky.userData.rebake(u.sky); buildTime(); }
function clear() { unfocus(); if (grab) drop(true); setTool('hand'); playing = false; setPlay(); endT = 0; $('cosmos').hidden = $('end').hidden = true; $('toast').classList.remove('on'); body.classList.add('quiet'); }
function bigbang(u, now) {
  if (seq || (mode !== 'sys' && mode !== 'focus')) return; clear(); mode = 'bang'; const port = camera.aspect < 1, t0 = cam.t.clone(), d0 = cam.dist, p0 = cam.p, far = sysDist(); cam.yaw = cam.y; let yaw = cam.y, n = 0; $('warp').hidden = false; if (!now) audio.play('crunch'); shake = .4;
  const cue = [[0, () => say('대수축', '거인이 이 우주의 빛을 모두 거두어들입니다')], [2.5, () => say('한 점', '별도 행성도 시간도 손안에 모였습니다')], [4, () => { say('', ''); world.vis = world.glow = 0; swap(u); world.vis = world.glow = 0; }],
    [BANG, () => { flash = 3.2; shake = 2.6; audio.play('bang'); say('빅뱅', '시간과 공간이 열립니다'); }], [BANG + 1.7, () => say('급팽창', '1초보다 훨씬 짧은 순간에 우주가 부풀어 오릅니다')], [BANG + 3.4, () => say('처음 몇 분', '식어 가는 빛 속에서 수소와 헬륨의 핵이 맺힙니다')], [BANG + 5.2, () => say('38만 년', '안개가 걷히고 빛이 풀려납니다')], [BANG + 7.3, () => say('어둠의 시대', '아직 별이 하나도 없습니다')], [BANG + 9, () => say('첫 별', '어둠 속에서 별들이 하나씩 켜집니다')],
    [BANG + 11, () => { audio.play('white'); say(u.star, `${u.starKo ?? '노란 별'}. ${u.twist.ko ?? '우리 우주'}`, 1); }]];
  play(BANG + 15, (k, t, dt) => {
    while (n < cue.length && t >= cue[n][0]) cue[n++][1](); const x = t - BANG, D = sky.userData.dim;
    if (x < 0) {
      const e = smooth(clamp(t / 2.8)); world.crunch = t < 4 ? clamp(.03 + .97 * Math.pow(t / 3.4, 2)) : 0; if (t < 4) world.glow = 1 - smooth(clamp((t - 3.4) / .55)) * .97; D.value = 1 - .985 * smooth(clamp((t - .5) / 2.7)); G.pow = 1 + 1.4 * clamp(t / 3) * clamp((3.9 - t) * 3);
      cam.t.lerpVectors(t0, v1.set(0, port ? 5 : 3, 0), e); cam.dist = Math.exp(mix(Math.log(d0), Math.log(port ? 96 : 82), e)); cam.p = cam.pitch = mix(p0, .1, e); cam.yaw = yaw + .5 * e;
      if (t < 3.2) fx.burst(v1.set(0, 0, 0), { n: 26, speed: -90, life: 1.5, size: .34, col: [1.5, 1, .5], mix: [.6, .85, 1.6], r: 46 + 26 * Math.random(), flat: .3 });
    } else {
      post.u.uBT.value = x; post.u.uBang.value = 1 - clamp((x - 7.7) / 1.3); D.value = clamp((x - 8.6) / 4); world.crunch = 0; const g = clamp((x - 11) / 1.5); world.glow = g < 1 ? 1.25 * Math.sin(g * 2.2) / Math.sin(1.35 + .85 * g) * Math.min(1, g * 1.4) : 1; world.vis = smooth(clamp((x - 11.4) / 2.8)); world.flare = x > 11 ? Math.exp((11 - x) * 1.3) : 0; dust = clamp((x - 8.8) / 2.4);
      const e = smooth(clamp((x - 7.5) / 7)); cam.t.set(0, mix(0, port ? 16 : 26, e), 0); cam.dist = far * mix(.36, 1, e); cam.p = cam.pitch = mix(.22, .6, e); cam.yaw = yaw + .5 + .04 * x;
      if (x > 8.6 && x < 13.6) for (let i = dt * (LOW ? 500 : 900); i > 0; i--) { const a = Math.random() * 6.28, r = 4 + 50 * Math.random(), w = Math.sqrt(u.gm / r), h = Math.exp(-r / 26); v1.set(Math.cos(a) * r, (Math.random() - .5) * r * .05, Math.sin(a) * r); fx.emit(v1, v2.set(-Math.sin(a) * w, 0, Math.cos(a) * w), [.25 + .9 * h, .2 + .45 * h, .5 - .25 * h], 2.4, .3 + .3 * Math.random()); }
    }
  }, () => { settle(); if (!u.solar && !seeds.includes(u.seed)) { seeds.unshift(u.seed); seeds.splice(12); store(); } ['inflation', 'nucleo', 'cmb', 'crunch'].forEach(l => laws.add(l)); law('bigbang'); const l = { red: 'reddwarf', binary: 'binary', pulsar: 'pulsar' }[u.type]; if (l) law(l); store(); });
  if (now) { seq.t = 3.95; world.crunch = 1; flash = 2; }
}
// 가운데 장면을 건너뛴다
function skip() { if (seq && seq.t > BANG + .6 && seq.t < BANG + 10.9) { seq.t = BANG + 10.9; } }
function settle() { post.u.uBang.value = post.u.uTunnel.value = post.u.uWhite.value = 0; sky.userData.dim.value = world.vis = world.glow = 1; world.crunch = world.flare = 0; mode = 'sys'; cam.zoom = 1; body.classList.remove('quiet'); $('warp').hidden = true; playing = true; setPlay(); if (save.tell && world.uni.twist.sub) toast(`${world.uni.twist.ko}. ${world.uni.twist.sub}`, 6000); }
// 이미 다녀온 우주로는 벌레구멍을 지나 간다
function hop(u) {
  if (seq || (mode !== 'sys' && mode !== 'focus')) return; clear(); mode = 'hop'; audio.play('worm'); let n = 0; cam.yaw = cam.y;
  play(4.2, (k, t) => { post.u.uTunnel.value = clamp(t / .7) * clamp((4.1 - t) / .5); post.u.uWhite.value = clamp((t - 2.2) / 1.2); if (t > 1.2 && n < 1) { n = 1; swap(u); cam.pitch = .6; mode = 'sys'; camSnap(); mode = 'hop'; } if (t > 3.5 && n < 2) { n = 2; flash = 1.5; audio.play('white'); } }, settle);
}
const dot = u => `<i style="--a:${u.solar ? '#ffedbd' : u.eras[2].sh};--b:${u.solar ? '#ff8c29' : u.eras[2].sc}"></i>`;
$('b-cosmos').onclick = () => {
  const u = world.uni; $('u-name').textContent = u.ko; $('u-sub').textContent = u.sub; $('u-twist').innerHTML = u.twist.ko ? `<b>${u.twist.ko}</b> ${u.twist.sub}` : '';
  const L = [SOLAR, ...seeds.map(makeUniverse)].filter(x => x.seed !== u.seed); $('u-past').hidden = !L.length; $('u-list').innerHTML = L.map(x => `<li><button data-s="${x.seed}">${dot(x)}<b>${x.ko}</b><span>${x.solar ? '태양과 여덟 행성' : `${x.starKo}, ${x.twist.ko}`}</span></button></li>`).join(''); $('cosmos').hidden = false; audio.play('tap');
};
$('u-list').onclick = e => { const b = e.target.closest('button'); if (b) hop(+b.dataset.s ? makeUniverse(+b.dataset.s) : SOLAR); };
$('u-bang').onclick = () => bigbang(born()); $('u-close').onclick = () => $('cosmos').hidden = true; $('cosmos').onclick = e => { if (e.target.id === 'cosmos') $('cosmos').hidden = true; };

// --- 입력 ---
const ptr = new Map(); let grab = null, seed = null, moved = 0, downT = 0, pinch = 0, stick = null, skyId = null; const joy = { x: 0, y: 0 }, keys = {};
const aim = (x, y, out) => { ndc.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, out); };
function pick(x, y) { let best = null, bd = 1e9; const k = room.s * H / (2 * Math.tan(camera.fov * Math.PI / 360)); for (const o of [...world.bodies, ...world.holes, ...(world.star.on ? [world.star] : []), ...near()]) { if (o.dying) continue; v1.copy(o.pos); const d = v1.distanceTo(camera.position); v1.project(camera); if (v1.z > 1) continue; const s = Math.hypot((v1.x * .5 + .5) * W - x, (-v1.y * .5 + .5) * H - y), r = Math.max(o.hole ? 30 : 27, (o.hole ? o.rs * 4 : o.r) * k / d * 1.15); if (s < r && s / r < bd) { bd = s / r; best = o; } } return best; }
// 다가간 행성의 위성들. 행성 뒤로 숨은 것은 뺀다
const near = () => { const h = mode === 'focus' && !sel.sun && !sel.hole && (sel.host ?? sel); if (!h?.moons?.length) return []; const c = camera.position; return h.moons.filter(m => { if (m.fall) return false; v2.copy(m.pos).sub(c); const l = v2.length(); v2.divideScalar(l); v3.copy(h.pos).sub(c); const t = v3.dot(v2); return t > l || t < 0 || v3.addScaledVector(v2, -t).length() > h.scale * .97; }); };
canvas.addEventListener('pointerdown', e => {
  if (!ready) return; audio.start(); if (mode === 'bang') return skip(); if (mode === 'dive') { hasten = true; return; } try { canvas.setPointerCapture(e.pointerId); } catch { } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; downT = performance.now();
  if (mode === 'life') { if (ptr.size > 1 && skyId !== null) { life.sky?.drop(); skyId = null; } if (ptr.size === 2 && !stick) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; } if (ptr.size === 1 && life.sky?.grab(e.clientX, e.clientY, W, H, life.cam)) { skyId = e.pointerId; audio.play('grab'); return; } if (!stick && e.clientX < W * .5 && e.pointerType !== 'mouse') { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.style.opacity = 1; s.firstChild.style.transform = ''; } return; }
  if (ptr.size === 2) { drop(true); seed = null; const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (mode === 'sys' && tool === 'hand') { const o = pick(e.clientX, e.clientY); if (o && !o.hole && !o.sun) { const p = aim(e.clientX, e.clientY, V()); if (p) { grab = { b: o, v: V(), from: p, v0: o.vel.clone(), live: false }; } } }
  seed = null; if (mode === 'sys' && tool === 'comet' && !pick(e.clientX, e.clientY)) { const p = aim(e.clientX, e.clientY, V()); if (p && p.length() < 95 && p.length() > world.sunR + 1.5) seed = p; }
});
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (mode === 'life') { if (skyId === e.pointerId) return life.sky?.drag(e.clientX, e.clientY, W, H, life.cam); if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoom(pinch / d); pinch = d; return; } if (stick?.id === e.pointerId) { let x = e.clientX - stick.x, y = e.clientY - stick.y; const l = Math.hypot(x, y) || 1, m = Math.min(l, 46); x = x / l * m; y = y / l * m; joy.x = x / 46; joy.y = -y / 46; $('stick').firstChild.style.transform = `translate(${x}px,${y}px)`; } else life.look(dx, dy); return; }
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(pinch / d); pinch = d; return; }
  if (seed) { if (moved < 10) return; const b = world.comet(seed, V()); b.by = b.held = true; grab = { b, v: V(), from: seed, v0: V(), live: true }; seed = null; audio.play('grab'); }
  if (grab) { if (!grab.live && moved > 9) { grab.live = true; grab.was = grab.b.loose; grab.b.held = grab.b.loose = true; audio.play('grab'); } if (grab.live && aim(e.clientX, e.clientY, v1)) grab.v.copy(grab.from).sub(v1).multiplyScalar(.62).clampLength(0, 17); return; }
  if (mode === 'macro') return macro.look(dx, dy);
  if (mode === 'micro') { micro.look(dx, dy); if (life.fly) { life.fly.yaw -= dx * .005; life.fly.tilt = clamp(life.fly.tilt + dy * .003, -.5, .6); } return; }
  if (mode === 'sys' || mode === 'focus' || mode === 'title') { cam.yaw -= dx * .006; cam.pitch = clamp(cam.pitch + dy * .005, mode === 'focus' ? -.5 : .16, mode === 'focus' ? .95 : 1.45); }
});
function drop(cancel) {
  if (!grab) return; const g = grab; grab = null; const b = g.b; if (!g.live) return; b.held = false; if (!b.alive) return;
  sling.visible = false; const s = g.v.length(); b.ti = 0; if (b.d.comet && (cancel || s < 1)) return world.coast(b); if (cancel) { b.vel.copy(g.v0); b.loose = g.was; return; }
  if (s < 1) { const R = b.pos.length(), v = Math.sqrt(world.gm / Math.max(R, 1)), d = Math.sign(b.pos.x * g.v0.z - b.pos.z * g.v0.x) || 1; b.vel.set(-b.pos.z / R, 0, b.pos.x / R).multiplyScalar(v * d); toast(`${KO(b.ko, '을', '를')} 새 궤도에 놓았습니다`); law('kepler'); }
  else { b.vel.copy(g.v); audio.play('flick'); fx.burst(b.pos, { n: 260, speed: 3, life: 1.4, size: .1 * Math.sqrt(b.r), col: [1.4, .9, .4], r: b.r, base: b.vel.clone().multiplyScalar(-.4) }); fx.wave(b.pos, 3 + b.r * 2, [1.2, .8, .4], .8); setTimeout(() => law('kepler'), 1800); }
}
const up = e => {
  hasten = false;   if (!ptr.delete(e.pointerId)) return; if (pinch && mode === 'micro') micro.lift(); if (pinch && mode === 'macro') macro.lift(); pinch = 0; if (stick?.id === e.pointerId) { stick = null; joy.x = joy.y = 0; $('stick').style.opacity = 0; }
  const tap = moved < 10 && performance.now() - downT < 450; if (skyId === e.pointerId) { skyId = null; const o = life.sky?.drop(); if (o?.sun && tap && mode === 'life') { life.sky.flare(); audio.play('storm'); flash = .12; toast('태양 폭풍입니다. 오늘 밤 오로라가 켜집니다', 3200); } return; } if (grab?.live) { drop(); return; } grab = null; if (tap && (mode === 'micro' || mode === 'macro') && e.type === 'pointerup') { const h = trip.hit, sea = mode === 'macro' && macro.q > 9.98, got = sea && macro.live(10)?.pick(e.clientX, e.clientY, W, H); if (got !== true && (got === 'me' || h && Math.hypot(e.clientX - h.x, e.clientY - h.y) < Math.max(h.r, sea ? 26 : 40))) (mode === 'micro' ? micro : macro).into(); return; } if (tap && mode === 'life' && e.type === 'pointerup') { const c = life.pick(e.clientX, e.clientY, W, H); if (c) { life.setHero(c); flash = .5; audio.play('life'); } return; } if (!tap || e.type === 'pointercancel' || (mode !== 'sys' && mode !== 'focus')) return; tapAt(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
// 단계 목록 위에 얹힌 손가락도 벌리고 오므리는 데 함께 쓴다. 혼자면 목록을 민다
{ const r = $('m-rail'); r.addEventListener('pointerdown', e => { ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } }); r.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(pinch / d); pinch = d; moved = 99; } else r.scrollTop -= dy; }); r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up); }
let pull = 0, tapB, tapT; const dive2 = o => { focus(o); if (o.white) return; camSnap(); dive(o); };
function tapAt(x, y) {
  const o = pick(x, y); if (mode === 'focus') { if (o && o !== sel) { focus(o); audio.play('tap'); } return; }
  if (tool === 'comet') { audio.play('flick'); if (o?.hole) return focus(o); if (o?.sun) { world.visit(1).by = true; return; } if (o) { if (!o.d.comet) world.summon(o).by = true; return; } if (seed) { const b = world.comet(seed, V()); b.by = true; world.coast(b); seed = null; } return; }
  if (tool === 'hole' || tool === 'white') { if (o?.hole) return focus(o); if (o && !o.sun) return toast('행성이 없는 빈 곳을 눌러 주세요'); if (!aim(x, y, v1) || v1.length() > 85) return; if (v1.length() < world.sunR + 4) return toast('별에서 조금 더 떨어진 곳을 눌러 주세요'); const w = tool === 'white', h = world.addHole(v1.clone(), w); G.reach = 1.6; G.tb = h; shake = .5; audio.play(w ? 'white' : 'hole'); law(w ? 'white' : 'lens'); setTool('hand'); toast(w ? '화이트홀이 열렸습니다. 블랙홀에 빠진 것이 이리로 나옵니다' : '블랙홀이 열렸습니다. 누르면 가까이 갈 수 있습니다', 3600); return; }
  if (!o) return; audio.play('tap');
  if (tool === 'hand' || o.hole) { if (tapB === o) { clearTimeout(tapT); tapB = null; return o.hole ? dive2(o) : warpTo(o); } tapB = o; clearTimeout(tapT); tapT = setTimeout(() => { tapB = null; if (mode === 'sys' && !seq && o.alive !== false) focus(o); }, 270); return; } if (tool === 'warp') { setTool('hand'); return warpTo(o); } if (tool === 'smash') return smash(o); if (tool === 'crush') { setTool('hand'); return crush(o); }
  if (o.sun && tool === 'moon') return birth(); if (o.sun && tool === 'merge') { if (mergeA?.alive) { G.reach = 2; G.tb = mergeA; mergeA.vel.multiplyScalar(.04); mergeA.mark = 0; mergeA = null; setTool('hand'); audio.play('hole'); } else toast('먼저 별에 떨어뜨릴 행성을 누르세요'); return; }
  if (tool === 'moon') { G.reach = 1.2; G.tb = o; const r = world.addMoon(o); audio.play('moon'); return toast(r === 'roche' ? '위성이 로슈 한계 안으로 끌려 들어갑니다' : `${o.ko}에 새 위성이 생겼습니다`); }
  if (tool === 'merge') { if (!mergeA?.alive) { mergeA = o; o.mark = 1; toast(`${KO(o.ko, '과', '와')} 합칠 행성을 누르세요`, 4000); } else if (mergeA !== o) { const [s, b] = mergeA.mass < o.mass ? [mergeA, o] : [o, mergeA]; s.pulling = b; G.reach = 2; G.tb = s; mergeA.mark = o.mark = 0; mergeA = null; setTool('hand'); audio.play('hole'); } }
}
function zoom(k) { if (mode === 'land' || mode === 'rise') return; if (mode === 'micro') return micro.zoom(k); if (mode === 'macro') return macro.live(10)?.playing() || macro.zoom(k); if (mode === 'sys' && k > 1 && cam.zoom * k > 1.45) return depart(true); if (mode === 'focus' && k < 1 && cam.zoom <= .43 && !sel.hole && !sel.sun && !sel.host && (pull += 1 - k) > .22) { pull = 0; return descend(sel); } if (mode === 'life') { if (life.zoom(k)) $('l-exit').click(); return; } cam.zoom = clamp(cam.zoom * k, mode === 'focus' ? .42 : .3, mode === 'focus' ? 2.2 : 1.9); if (mode === 'focus' && cam.zoom >= 2.2) retreat(); }
canvas.addEventListener('wheel', e => { e.preventDefault(); if (ready) zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
addEventListener('keydown', e => { keys[e.code] = 1; if (e.code === 'Escape') { if (!$('codex').hidden) $('codex').hidden = true; else if (!$('cosmos').hidden) $('cosmos').hidden = true; else if (mode === 'life') $('l-exit').click(); else if (mode === 'micro') ascend(); else if (mode === 'macro') homeward(); else if (mode === 'focus') retreat(); } if ((mode === 'micro' || mode === 'macro') && !e.repeat) { const m = mode === 'micro' ? micro : macro, k = m.out ? -1 : 1; if (['ArrowUp', 'Equal', 'NumpadAdd', 'KeyW'].includes(e.code)) m.leap(k); if (['ArrowDown', 'Minus', 'NumpadSubtract', 'KeyS'].includes(e.code)) m.leap(-k); if (e.code === 'Space' && e.target.tagName !== 'BUTTON') m.act(); } if (e.code === 'Space' && mode === 'dive') hasten = true; if (e.code === 'Space' && mode === 'sys' && e.target === body) $('b-play').click(); if (e.code === 'Space' && mode === 'life' && !e.repeat) $('l-act').click(); });
addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'Space') hasten = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; }); canvas.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', resize);

// --- 카메라와 거인 ---
function camGoal() { if (mode === 'focus' && sel) { const r = sel.hole ? sel.rs * 1.55 : sel.scale * (sel.ring ? 1.25 : 1); const port = camera.aspect < 1; return { t: v2.copy(sel.pos).setY(sel.pos.y + (sel.hole ? -r * (port ? 1.6 : 0) : sel.host ? 0 : r * (port ? .15 : .95))), d: r * (sel.hole ? (port ? 17 : 11) : port ? 10.4 : 8) * cam.zoom, yaw: cam.yaw + (sel.hole ? 0 : Math.atan2(-sel.pos.x, -sel.pos.z)) }; } return { t: v2.set(0, camera.aspect < 1 ? 16 : 26, 0), d: sysDist() * cam.zoom, yaw: cam.yaw }; }
function camSnap() { const g = camGoal(); cam.t.copy(g.t); cam.dist = g.d; cam.y = g.yaw; cam.p = cam.pitch; }
function moveCam(dt) {
  frame(dt);
  if (mode === 'macro') { const q = macro.q, e = Math.exp(-3 * dt); lead.l *= e; lead.t.multiplyScalar(e); cam.t.set(0, lookUp(q), 0).add(lead.t); cam.dist = sysDist() * Math.pow(macro.zend, q) * Math.exp(lead.l); cam.y = cam.yaw = macro.yaw; cam.p = cam.pitch = macro.pitch; camera.quaternion.copy(macro.inner).invert().multiply(macro.cam.quaternion); camera.position.set(0, 0, cam.dist).applyQuaternion(camera.quaternion).add(cam.t); camera.updateMatrixWorld(); return; }
  if (mode === 'title') cam.yaw += dt * .035;
  if (['sys', 'focus', 'title'].includes(mode)) { const g = camGoal(), k = mode === 'focus' ? 3.2 : 2.4; if (mode === 'focus') cam.t.addScaledVector(sel.vel ?? v3.set(0, 0, 0), dt * world.slow); cam.t.lerp(g.t, 1 - Math.exp(-k * dt)); cam.dist = Math.exp(damp(Math.log(cam.dist), Math.log(g.d), k, dt)); const d = ((g.yaw - cam.y + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; cam.y += d * (1 - Math.exp(-5 * dt)); cam.p = damp(cam.p, cam.pitch, 6, dt); }
  else if (mode === 'dive' || mode === 'bang' || mode === 'land' || mode === 'rise') cam.y = cam.yaw;
  else if (mode === 'open') { open += dt; const k = clamp((open - 1.6) / 5.2), e = k * k * k * (k * (k * 6 - 15) + 10); cam.yaw += dt * .02; cam.y = cam.yaw; const g = camGoal(), hx = -Math.sin(cam.y) * 47, hz = -Math.cos(cam.y) * 47; v3.set(hx, 55, hz); cam.t.copy(v3).lerp(g.t, e); cam.dist = Math.exp(Math.log(44) + (Math.log(g.d) - Math.log(44)) * e); cam.p = cam.pitch = .1 + .5 * e; post.u.uFade.value = clamp(1 - open / 1.6); if (open > 6.9) { mode = 'sys'; body.classList.remove('quiet'); playing = !back; setPlay(); toast(back ? '떠났던 때로 돌아왔습니다' : '행성을 뒤로 당겼다 놓아 보세요', back ? 2600 : 4600); } }
  const c = Math.cos(cam.p); camera.position.set(cam.t.x + Math.sin(cam.y) * c * cam.dist, cam.t.y + Math.sin(cam.p) * cam.dist, cam.t.z + Math.cos(cam.y) * c * cam.dist);
  if (cam.look) camera.lookAt(v1.copy(camera.position).add(cam.look)); else camera.lookAt(cam.t); if (shake > .002) { const s = shake * cam.dist * .0045; camera.position.x += Math.sin(time * 71) * s; camera.position.y += Math.sin(time * 83 + 1) * s; shake *= Math.exp(-dt * 2.6); } camera.updateMatrixWorld();
}
// 판이 가린 만큼 그림을 비켜 놓는다. 카메라는 그대로 두고 찍힌 그림만 줄이고 옮긴다
const room = { s: 1, x: 0, on: false };
function frame(dt) {
  const f = mode === 'focus', side = W >= 800 || (H <= 480 && W >= 560); room.s = damp(room.s, f ? side ? 1 : clamp((1 - ph / H) / .6, .5, 1) : mode === 'sys' || mode === 'open' ? clamp((1 - dh / H) / .77, .6, 1) : 1, 3.2, dt); room.x = damp(room.x, f && side ? (pw + 16) / W : 0, 3.2, dt);
  const on = room.s < .999 || room.x > .001; if (!on && !room.on) return; room.on = on; camera.updateProjectionMatrix(); if (!on) return;
  const e = camera.projectionMatrix.elements; e[0] *= room.s; e[5] *= room.s; e[8] = room.x; e[9] = room.s - 1; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
let lone = 1; // 별이 사라지면 거인이 하나 남은 빛이 된다
function moveGiant(dt) {
  const u = giant.userData.u, P = giant.userData.pose, f = mode === 'focus' && sel && !sel.host, bt = mode === 'bang' && seq ? seq.t : -1, key = f ? 'f' + (sel.id ?? sel.ko) : bt >= 0 && bt < BANG ? 'b' : 's', hid = ['dive', 'warp', 'land', 'rise', 'hop'].includes(mode) || (mode === 'focus' && !!sel.host) || (mode === 'macro' && macro.q > .3) || (bt > BANG - .75 && bt < BANG + 12.4);
  G.fade = hid ? damp(G.fade, 0, 5, dt) : G.key === key ? damp(G.fade, 1, key === 'b' ? 3.4 : 1.7, dt) : damp(G.fade, 0, 9, dt); if (G.key !== key && G.fade < .06) { G.key = key; G.snap = true; }
  u.uAlpha.value = G.fade; u.uFlow.value = 1 + (1 - G.fade) * 4; giant.visible = G.fade > .02; const dx = -Math.sin(cam.y), dz = -Math.cos(cam.y); let s, hr, hl;
  if (G.key === 's') { s = 58; giant.position.set(dx * 54, -40 + Math.sin(time * .5) * 1.2, dz * 54); P.bend = damp(P.bend, .42, 2, dt); P.headX = damp(P.headX, .3, 2, dt); P.legs = .5; hr = v1.set(.44 + Math.sin(time * .4) * .03, 1.03 + Math.sin(time * .7) * .04, .42); hl = v2.set(-.44, 1.07 + Math.sin(time * .6 + 1) * .04, .42 + Math.sin(time * .5) * .03); }
  else if (G.key === 'b') { const q = clamp(bt / 3.4), w = .34 - .262 * q * q * (3 - 2 * q); s = 58; giant.position.set(dx * .43 * s, -1.33 * s, dz * .43 * s); P.bend = damp(P.bend, .08, 4, dt); P.headX = damp(P.headX, .4, 4, dt); P.legs = .3; hr = v1.set(w, 1.27 + .008 * Math.sin(time * 9) * q, .42); hl = v2.set(-w, 1.27 + .008 * Math.sin(time * 9 + 2) * q, .42); }
  else if (f) { const r = sel.hole ? sel.rs * 2.6 : sel.scale * (sel.ring ? 1.75 : 1); s = r * 5; const port = camera.aspect < 1; giant.position.copy(sel.pos); giant.position.x += dx * r * (sel.hole ? 6 : 2.1); giant.position.z += dz * r * (sel.hole ? 6 : 2.1); giant.position.y += -r * 5.35 + Math.sin(time * .6) * r * .04; P.bend = .06; P.headX = damp(P.headX, .28, 2, dt); P.legs = .15; const w = sel.hole ? .36 : .25; hr = v1.set(w, 1.05 + Math.sin(time * .9) * .008, .36); hl = v2.set(-w, 1.05 + Math.sin(time * .9 + .5) * .008, .36); }
  else return void giant.userData.update(time);
  if (G.snap) { G.snap = false; G.hr.copy(hr); G.hl.copy(hl); } giant.scale.setScalar(s); giant.rotation.set(0, Math.atan2(-dx, -dz), 0); giant.updateMatrixWorld(true);
  const tb = grab?.live ? grab.b : G.reach > 0 ? G.tb : null; G.reach = Math.max(0, G.reach - dt); if (G.reach <= 0) G.tb = null;
  let kR = 4, kL = 4; if (tb && G.key === 's') { giant.worldToLocal(v3.copy(tb.pos)); const right = v3.x > 0; v3.sub(right ? V(.2, 1.35, .15) : V(-.2, 1.35, .15)).clampLength(0, .53).add(right ? V(.2, 1.35, .15) : V(-.2, 1.35, .15)); (right ? hr : hl).copy(v3); right ? kR = 9 : kL = 9; giant.userData.handWorld(right ? 1 : -1, v3); if (G.fade > .5) fx.beam(v3, tb.pos, 6); P.headY = damp(P.headY, clamp((right ? 1 : -1) * .35, -.4, .4), 3, dt); P.twist = damp(P.twist, (right ? 1 : -1) * -.12, 2, dt); } else { P.headY = damp(P.headY, 0, 2, dt); P.twist = damp(P.twist, 0, 2, dt); }
  G.hr.lerp(hr, 1 - Math.exp(-kR * dt)); G.hl.lerp(hl, 1 - Math.exp(-kL * dt)); P.handR.copy(G.hr); P.handL.copy(G.hl); G.pow = damp(G.pow, 1, 1.2, dt); u.uPow.value = G.pow * (f ? .66 : 1); u.uScale.value = s; giant.userData.update(time);
  GLIGHT.pos.copy(giant.position).setY(giant.position.y + s * 1.4); lone = damp(lone, world.star.dead || world.star.gone ? 7 : 1, .7, dt); GLIGHT.col.setRGB(.11, .085, .055).multiplyScalar(G.fade * G.pow * (f ? 1.3 : .55) * (f && lone > 1 ? 1 + (lone - 1) * .3 : lone));
}
// --- 이름표 ---
// 지금 놓으면 어떤 길을 돌게 될지
function fate(b) { if (grab.v.length() < 1) return b.ko; const w = world.fate(b, grab.v); return `${b.ko}, ${w.year < 0 ? '떠나갑니다' : w.year ? `한 해 ${span(w.year)}` : '별로 떨어집니다'}`; }
// 행성 곁의 위성 이름. 행성 뒤로 숨거나 화면을 벗어나면 지운다
const kids = new Map(); function sideTags() {
  const L = mode === 'focus' && !seq && time - since > .9 ? near().filter(m => m !== sel) : []; for (const [m, e] of kids) if (!L.includes(m)) { e.remove(); kids.delete(m); }
  for (const m of L) { let e = kids.get(m); if (!e) { e = document.createElement('span'); e.className = 'kid'; e.textContent = m.ko; $('labels').append(e); kids.set(m, e); } v1.copy(m.pos); const d = v1.distanceTo(camera.position); v1.project(camera); const r = m.scale * room.s * H / (2 * Math.tan(camera.fov * Math.PI / 360)) / d, x = (v1.x * .5 + .5) * W, y = (-v1.y * .5 + .5) * H; e.hidden = v1.z > 1 || x < 8 || x > W - (W < 800 && y < H * .46 ? 76 : 8) || y < 90 || y > H - ph + 30 && W < 800; e.style.transform = `translate(${x.toFixed(1)}px,${(y + r + 4).toFixed(1)}px) translateX(-50%)`; }
}
// 위성 곁에 머무는 동안 눈앞에 벌어지는 일을 법칙으로 모은다
function beside() {
  const M = world.moons, m = sel.host ? sel : null, b = m?.host ?? sel, t = time - since; if (m && t > 5) law('locked'); if (m && (m.q > .3 && m.plume?.visible || m.q > 2) && t > 2.5) law('tideheat'); if (m && m.d < b.r * 3.2 && t > 11) law('shine'); if (!world.uni.solar) return;
  if (M.beat && b.id === 'jupiter' && t > 5) law('laplace'); if (b.id === 'uranus' && b.moons.length && t > 2.5) law('equator'); if (b.id === 'saturn' && M.gap && t > 4) law('division'); if (m ? m.luna && t > 9 : b.id === 'earth' && Math.abs(M.hours(b) - 24) > 1 && t > 3) law('recede');
  const k = m && { triton: 'backward', phobos: 'sinking', enceladus: 'snow', titan: 'haze' }[m.id]; if (k && t > 3) law(k);
}
const tags = new Map(), spots = []; let zoneA = null; // 생명 가능 지대의 이름은 다른 이름표를 피해 앉는다
function labels() { const show = mode === 'sys' && !seq; sideTags(); for (const [o, e] of tags) if (!show || o.alive === false || (o.hole && !world.holes.includes(o)) || (o.sun && !o.on)) { e.remove(); tags.delete(o); } if (!show) { $('zone').hidden = true; return; } spots.length = 0; const dark = [];
  for (const o of [...world.bodies, ...world.holes, ...(world.star.on ? [world.star] : [])]) { if (o.d?.small && !o.d.comet) continue; let e = tags.get(o); if (!e) { e = document.createElement('span'); $('labels').append(e); tags.set(o, e); } const tx = grab?.live && grab.b === o ? fate(o) : o.ko; if (e.textContent !== tx) e.textContent = tx; e.style.color = o.mark ? 'var(--fire)' : ''; v1.copy(o.pos); const d = v1.distanceTo(camera.position); v1.project(camera); const r = (o.hole ? o.rs * 3 : o.r) * room.s * H / (2 * Math.tan(camera.fov * Math.PI / 360)) / d; const x = (v1.x * .5 + .5) * W, y = (-v1.y * .5 + .5) * H; if (o.hole) { if (dark.some(p => Math.abs(p[0] - x) < 46 && Math.abs(p[1] - y - r) < 17)) e.textContent = ''; dark.push([x, y + r]); } spots.push([x, y + r + 12, tx.length * 7 + 6], [x, y, r + 6]); e.style.transform = `translate(${x.toFixed(1)}px,${(y + r + 4).toFixed(1)}px) translateX(-50%)`; }
  const zone = net?.zone, z = $('zone'); if (!zone) { z.hidden = true; zoneA = null; return; } const at = a => { v1.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(zone[1] * 1.04).project(camera); const x = (v1.x * .5 + .5) * W, y = (-v1.y * .5 + .5) * H, o = clamp((x - W / 2) / 60, -1, 1) * 46; return [x + o, y + (Math.abs(o) < 40 ? (v1.y < 0 ? 9 : -9) : 0)]; };
  if (zoneA === null) { let best = 1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, [x, y] = at(a); let c = Math.max(0, 54 - x) * 3 + Math.max(0, x + 54 - W) * 3 + (x > W - 130 && y < H * .62 ? 60 : 0); for (const [u, w, s] of spots) { const dx = Math.max(0, s + 46 - Math.abs(u - x)), dy = Math.max(0, 20 - Math.abs(w - y)); c += dx * dy * .1; } if (c < best) { best = c; zoneA = a; } } }
  const [x, y] = at(zoneA); z.hidden = false; z.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; }

// --- 반복 ---
let last = 0, slowF = 0, frames = 0, ui = 0;
// 땅에서 겪은 하늘의 일을 법칙으로 모으고, 단추에 다음 때를 적는다
function above() { const s = life.sky; if (!s || s.hold) return; if (s.tot > .9) law('eclipse'); if (s.au > .3) law('storm'); if (s.night > .5) law('spin'); if (s.low) law('dusk'); if (life.air > .7) law('thermal'); if (life.fast > .4) law('energy'); if (life.sprung) law('gravity'); if (life.bare > 4) law('airless'); if (life.boom > .03 && time - thudT > .12) { audio.thud(life.boom * life.boom); thudT = time; life.boom = 0; } if (s.seen.has('meteor')) law('meteor'); if (s.held && !s.held.sun) law('phase'); if (Math.abs(s.tide) > .7 && life.shore) law('tide'); const t = s.dusky ? '아침으로' : '밤으로'; if ($('l-sun').textContent !== t) $('l-sun').textContent = t; }
function showGiant() { const u = giant.userData.u, P = giant.userData.pose; u.uScale.value = giant.scale.x; P.handR.set(.5, 1.25 + Math.sin(time * .5) * .05, .3); P.handL.set(-.5, 1.25 + Math.sin(time * .5 + 1) * .05, .3); P.headX = .25; u.uAlpha.value = life.alpha; giant.visible = true; giant.userData.update(time); }
export function tick(dt) {
  time += dt; planetTime.value = time; $('title').hidden || 0;
  if (seq) { seq.t += dt * (mode === 'dive' && hasten ? 3 : 1); const s = seq; s.step(s.t / s.dur, s.t, dt); if (s.t >= s.dur) { if (seq === s) seq = null; s.end?.(); } }
  if (mode === 'life') { life.drop = fall > 0 ? openUp(dt) : 0; const j = { x: joy.x, y: joy.y }; j.x += (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); j.y += (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); life.update(dt, j); showGiant(); above(); }
  else if (mode === 'micro') deepTick(dt);
  else if (mode === 'macro' && outTick(dt)) { /* 태양계가 점 하나로 보일 만큼 멀다 */ }
  else {
    if (playing && mode !== 'title') { world.setTime(world.p + dt * speed); }
    if (mode === 'sys' && hinted > 0 && !grab && !seq && (hinted -= dt) <= 0) toast(touch ? '두 손가락을 오므리면 태양계 밖으로 끝없이 물러납니다' : '바퀴를 아래로 굴리면 태양계 밖으로 끝없이 물러납니다', 4200);
    if (grab?.live) { grab.b.vel.set(0, 0, 0); const P = world.predict(grab.b, grab.v), a = sling.geometry.attributes.position; a.array.set(P); a.needsUpdate = true; sling.geometry.setDrawRange(0, P.length / 3); sling.visible = grab.v.length() > 1; sling.material.uniforms.uT.value = time; }
    slowmo = Math.max(0, slowmo - dt); world.slow = damp(world.slow, slowmo > 0 ? .16 : grab?.live ? .3 : mode === 'focus' && sel.host ? clamp(Math.PI * 2 / Math.abs(world.moons.speed(sel.host, sel)) / 40, .1) : 1, slowmo > 0 ? 14 : 4, dt); // 위성 곁에서는 한 바퀴가 40초쯤 걸리게 늦춘다
    { const D = disk.userData.u, w = clamp(1.15 - world.p * 1.15); if (mode !== 'bang') dust = w; D.uA.value = dust; D.uGap.value = clamp(world.p * 1.6 + (mode === 'bang' ? world.vis : 1) * .55); D.uT.value = time; disk.visible = dust > .01; }
    world.shade = damp(world.shade ?? 0, sel?.sun && mode === 'focus' ? 1 : 0, 2.6, dt);
    net.aim(grab?.live && !grab.b.d.small ? world.zone(grab.b) : null); net.update(dt, world);
    if (nebula) { const N = nebula.userData.u, d = world.p - nebula.p0; N.uR.value = world.crunch ? N.uR.value * Math.exp(-dt * 2.4 * world.crunch) : damp(N.uR.value, 62, .16, dt); N.uA.value = clamp(1.25 - d * 1.3); N.uTime.value = time; if (d < -.4 || d > 1.1) dropNebula(); }
    world.update(dt, time); if (chase) over(chase); moveCam(dt); if (chase) mark(chase); for (const b of world.bodies) b.u.uSel.value = damp(b.u.uSel.value, b.mark ? .9 : grab?.b === b && grab.live ? .5 : 0, 8, dt);
    if (!life.active) moveGiant(dt); fx.update(time, dt, world.pull); labels();
    if (endT > 0 && (endT -= dt) <= 0 && world.p > end() - .1 && mode === 'sys') { $('e-text').textContent = `${world.uni.solar ? '백억 년을 함께한 태양계가 끝났습니다' : `${world.uni.star}의 시간이 끝났습니다`}. 거인의 손에는 아직 빛이 남아 있습니다. 모두 모아 터뜨리면 새 우주가 태어납니다.`; $('end').hidden = false; body.classList.add('quiet'); }
    if (mode === 'sys' && (kept -= dt) < 0) { kept = 5; keep(); }
    if ((ui -= dt) < 0) { ui = .15; const s = world.star, k = s.gone ? 2 : s.dead ? 1 : 0; if (k !== starK) { starK = k; eraName(); } $('year').textContent = world.uni.text(world.y); if (document.activeElement !== $('t') || playing) $('t').value = world.p; for (const b of world.bodies) { if (!b.d.small && world.stray(b) > .7) law('flux'); if (b.active > .5) law('tail'); } if (world.small.lost > 7) law('belt'); if (sel?.ecl && mode === 'focus') law('eclipse'); if (sel?.tide > .008 && mode === 'focus' && G.fade > .9) law('tide'); if (sel?.sun && !sel.on) unfocus(); if (sel?.off) sel.host?.alive ? focus(sel.host) : unfocus(); if (sel && !sel.hole && mode === 'focus') $('p-tag').textContent = facts(sel); if (sel && !sel.hole && !sel.sun && mode === 'focus') { beside(); if (sel.host) gaugeMoon(sel); else { const e = world.eco(sel); e.life = sel.life; for (const k in e) gaugeSet(k, e[k]); gaugeSet('heat', e.heat, `${world.temp(sel).toLocaleString()}°`); if (sel._k !== kin(sel)) openPanel(sel); if (sel._c !== world.creature(sel)) openPanel(sel); if (sel.id === 'earth') world.detail(sel); } } }
  }
  { const g = world.pair, w = mode === 'sys' || mode === 'focus' ? g.wake : 0, r = post.u.uGW.value; r.w = w ? g.power : 0; if (w) { v2.copy(g.src); const d = v2.distanceTo(camera.position); v2.project(camera); r.set(v2.x * .5 * W / H, v2.y * .5, w / (2 * Math.tan(camera.fov * Math.PI / 360) * d), g.power); } }
  if (owed && !seq) { const i = document.querySelector('#p-life img[data-p]'), u = i && life.sketch(i.dataset.p); if (u) { i.src = u; i.removeAttribute('data-p'); } if (u || !i) owed = i ? owed - 1 : 0; } // 생물 그림은 하나씩, 화면이 멎지 않게 나누어 그린다
  audio.here = mode === 'life' && life.active ? life.hum() : null; audio.update(); flash *= Math.exp(-dt * 4.2); post.u.uTime.value = time % 1000; post.u.uFlash.value = flash; post.u.uExp.value = mode === 'life' || (mode === 'micro' && micro.q < LAND) ? .92 : 1;
}
export function draw() {
  if (mode === 'macro') { const q = macro.q, own = q > SEAM[0], L = post.u.uLens.value; post.rp.scene = own ? macro.scene : scene; post.rp.camera = own ? macro.cam : camera; L.w = 0; if (own) { macro.prep(); holo(); } if (own && q < SEAM[1]) { post.snap(scene, camera, 1); L.set(1, 1, 1 - sm(.48, SEAM[1], q), 2); } }
  post.comp.render(); trip.shot(canvas);
}
function loop(now) {
  requestAnimationFrame(loop); const raw = Math.max(0, (now - last) / 1000); last = now; if (document.hidden || !ready) return; const dt = Math.min(raw, .05); tick(dt); draw();
  // 느린 기기에서는 해상도를 낮춰 부드러움을 지킨다
  if (raw < .25) { frames++; slowF += raw; if (frames >= 50) { const a = slowF / frames; if (a > 1 / 34 && dpr > .75) { dpr = Math.max(.75, dpr * .85); resize(); } frames = slowF = 0; } }
}
$('again').onclick = () => bigbang(born());
$('replay').onclick = () => { $('end').hidden = true; body.classList.remove('quiet'); dropNebula(); world.reset(); world.lost.clear(); world.setTime(0, true); flash = 2.4; audio.play('white'); playing = true; setPlay(); };
// 하던 우주를 이따금 적어 두었다가 다음에 열 때 그대로 편다
let kept = 4, back = false;
function keep() { if (!ready || seq || !['sys', 'focus', 'life', 'micro', 'macro'].includes(mode) || world.crunch || world.star.press || grab?.live) return; try { save.sys = world.pack(); store(); } catch (e) { console.warn(e); } }
addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => document.hidden && keep());
function resume() { const o = save.sys; if (o?.v !== 1 || !o.b?.length) return; try { if (o.u) swap(makeUniverse(o.u)); world.unpack(o); back = true; } catch (e) { console.warn(e); save.sys = null; back = false; if (o.u) swap(SOLAR); else { world.reset(); world.lost.clear(); world.setTime(0, true); } } }
$('anew').onclick = () => { back = false; save.sys = null; if (!world.uni.solar) swap(SOLAR); else { world.reset(); world.lost.clear(); world.setTime(0, true); buildTime(); } $('go').onclick(); };
$('go').onclick = () => { audio.start(); audio.play('life'); $('title').style.opacity = 0; $('title').style.pointerEvents = 'none'; setTimeout(() => $('title').hidden = true, 1000); mode = 'open'; open = 0; G.fade = 0; G.pow = 0; };

async function boot() {
  body.classList.add('quiet'); if (!renderer.getContext()) throw 0; await loadBakeAssets(); sky = makeSky(renderer, LOW ? 512 : 768); sun = makeSun({ low: LOW }); disk = makeDisk(renderer); giant = await makeGiant(LOW ? { points: 26000, strands: 7000 } : {}); scene.add(sky, sun, disk, giant);
  fx = makeFx(scene, LOW ? { sparks: 7000, rocks: 200 } : {}); life = makeLife(renderer); life.onpray = () => { audio.play('answer'); flash = .15; toast('거인이 기도를 들었습니다'); };
  world = makeWorld({ renderer, scene, fx, sun, sky, on, low: LOW ? 128 : 192, hi: LOW ? 640 : 896, steps: LOW ? 60 : 84 }); world.eye = camera.position; world.reset(); world.setTime(0, true); net = makeNet(scene, { low: LOW }); net.on = !!save.net;
  post = makePost(renderer, scene, camera, LOW ? 2 : 4); buildTime(); setDisk(); resize(); camSnap(); cam.dist = sysDist() * 1.5; resume(); buildTime(); ready = true; tick(.016); draw(); $('go').disabled = false; $('go').textContent = back ? '이어서 하기' : '우주를 열기'; $('anew').hidden = !back; last = performance.now(); if (!new URLSearchParams(location.search).has('manual')) requestAnimationFrame(loop);
}
export const dev = { bigbang, makeUniverse, hop, swap, SOLAR, sky: () => sky, post: () => post, get seq() { return seq; }, get world() { return world; }, get net() { return net; }, crushStar, novaStar, birth, get mode() { return mode; }, get sel() { return sel; }, life: () => life, micro: () => micro, macro: () => macro, cosmos, depart, homeward, descend, ascend, zoom, focus, unfocus, become, warpTo, dive, knock, smash, tapAt, setTool, tick, draw, cam, audio, laws, camSnap, setPlaying: v => { playing = v; setPlay(); }, renderer, G, camera };
if (new URLSearchParams(location.search).has('manual')) window.dev = dev;
boot().catch(e => { console.error(e); $('go').textContent = '이 브라우저에서는 WebGL을 켤 수 없습니다'; });
