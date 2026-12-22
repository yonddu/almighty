// 별을 다루는 손. 질량을 더하고 덜어 밝기와 궤도를 바꾸고, 폭풍을 일으키고, 눌러서 블랙홀로 만든다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';
import { SUN } from './gfx/planet.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = 6.283185, rnd = Math.random;
const v1 = new THREE.Vector3(), c1 = new THREE.Color(), PALE = [new THREE.Color('#e2ecff'), new THREE.Color('#ffffff')], BLUE = [new THREE.Color('#3c7cff'), new THREE.Color('#c4dbff')], RED = [new THREE.Color('#ff2a0c'), new THREE.Color('#ff8a50')], WIDE = .66;
export const LIMIT = 8; // 태양 질량의 여덟 배를 넘으면 제 무게를 이기지 못하고 터진다

export function makeStar({ W, scene, fx, on, sun }) {
  const S = { sun: true, id: 'star', d: { au: 0 }, pos: new THREE.Vector3(), vel: new THREE.Vector3(), alive: true, m: 1, L: 1, L0: 1, dead: false, gone: false, k: 1, press: 0, storms: [], get ko() { return W.uni.star; }, get r() { return W.sunR; }, get scale() { return W.sunR; }, get on() { return !S.dead && !S.gone && !W.era?.core && !S.press; } };
  let next = 30;
  S.reset = () => { Object.assign(S, { m: 1, L: 1, L0: 1, dead: false, gone: false, k: 1, press: 0 }); SUN.front.value = -99; W.gm = W.uni.gm; for (const o of S.storms.splice(0)) toss(o); next = 25 + 20 * rnd(); };
  // 반지름, 화면에서의 밝기, 빛깔. 무거운 별일수록 크고 푸르고, 밝기는 질량의 3.5제곱으로 는다
  S.size = () => S.dead || S.gone ? .01 : Math.pow(S.m, .5) * S.k; S.shine = () => S.dead || S.gone ? 0 : S.m > 1 ? Math.min(2.1, Math.pow(S.m, .42)) : Math.pow(S.m, .6);
  S.tint = su => { const k = Math.log2(Math.max(S.m, .01)); if (Math.abs(k) < .01) return; const go = ([a, b], w) => { su.uCol.value.lerp(a, w); su.uHot.value.lerp(b, w); }; // 달군 쇠의 빛깔처럼 붉은색, 주황, 흰색, 푸른색 차례로 변한다
    if (k > 0) { go(PALE, clamp(k)); if (k > 1) go(BLUE, clamp((k - 1) / 1.7)); } else go(RED, clamp(-k / 1.5)); };
  // 별빛이 닿는 데 시간이 걸린다. 꺼진 별의 마지막 빛은 안쪽 행성부터 차례로 지나간다
  S.lit = R => SUN.front.value > -50 && R > SUN.front.value ? S.L0 : S.L;
  S.add = f => { const m = S.m * f; if (m > LIMIT) return 'nova'; S.m = Math.max(m, .24); S.L = Math.pow(S.m, 3.5); W.gm = W.uni.gm * S.m; W.setTime(W.p); fx.burst(S.pos, { n: 700, speed: f > 1 ? -13 : 10, life: 1.5, size: .3, col: f > 1 ? [1.5, 1.1, .6] : [1.5, .6, .2], r: f > 1 ? 21 : W.sunR, flat: .5 }); fx.wave(S.pos, 24, f > 1 ? [1.2, 1, .8] : [1.3, .6, .25], 1.6); };
  // 별이 제 지평선 아래로 눌린다. 질량이 그대로라 행성들은 돌던 길을 그대로 돈다
  S.collapse = (R = 1.15) => { if (S.dead || S.gone) return; S.L0 = S.L; S.L = 0; S.dead = true; S.press = 0; S.k = 1; SUN.front.value = 0; W.setTime(W.p); W.core(true); const h = W.holes.find(x => x.core); if (h) { h.R = R; h.fed = .8; } return h; };
  S.crush = done => { if (!S.on) return; S.press = .001; S.done = done; };
  // 무거운 별은 터지며 겉을 모두 날린다. 남은 질량이 절반도 안 되면 행성을 더 붙잡지 못한다
  S.burst = () => { const m = S.m; S.collapse(1.3); S.m = Math.max(.36 * m, .36); W.gm = W.uni.gm * S.m; };
  // 별을 잃으면 끌어당기던 힘도 사라진다
  S.vanish = () => { S.gone = true; S.dead = false; S.m = 0; S.L = 0; W.gm = 0; W.setTime(W.p); };

  // --- 태양 폭풍 ---
  const geo = new THREE.SphereGeometry(1, 44, 30);
  const toss = o => { scene.remove(o.mesh); o.mesh.material.dispose(); };
  S.storm = (dir, k = 1) => {
    if (!S.on) return; const U = { uT: { value: 0 }, uK: { value: k }, uTime: { value: 0 }, uC: { value: W.byStar() } }, mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: NOISE + 'varying vec3 vN,vW,vD;uniform float uTime,uT;void main(){vD=position;vec3 p=position*(1.+.16*(vn(position*2.6+vec3(0.,0.,uTime*.5))-.5)*2.);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*position);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: NOISE + `varying vec3 vN,vW,vD;uniform float uTime,uT,uK;uniform vec3 uC;void main(){float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),n=fbm(vD*3.2+vec3(0.,uTime*.25,0.),4),s=pow(1.-abs(vn(vD*vec3(9.,9.,2.2)+n*3.)*2.-1.),7.),h=smoothstep(-1.,.55,vD.z);
 vec3 c=mix(uC*vec3(1.1,.62,.5),vec3(1.5,1.,.7),f*f)*(pow(f,3.2)*(.35+1.3*n)+s*.34*f+pow(max(vD.z,0.),8.)*.12*n)*h;gl_FragColor=vec4(c*uK*(1.-uT)*(1.-uT)*smoothstep(0.,.05,uT)*.85,1.);}` }));
    mesh.renderOrder = 7; mesh.frustumCulled = false; scene.add(mesh); const o = { mesh, dir: dir.clone().setY(0).normalize(), t: 0, k, hit: new Set() }; mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), o.dir); S.storms.push(o);
    for (let i = 0; i < 520 * k; i++) { const a = Math.atan2(o.dir.z, o.dir.x) + (rnd() - .5) * 1.25, s = 6 + 11 * rnd(), y = (rnd() - .5) * .8; fx.emit(v1.set(Math.cos(a) * W.sunR, y * W.sunR, Math.sin(a) * W.sunR), new THREE.Vector3(Math.cos(a) * s, y * s, Math.sin(a) * s), rnd() < .3 ? [1.6, 1.2, .8] : [1.6, .55, .2], 1.6 + 2 * rnd(), .1 + .28 * rnd(), rnd() * .5); } return o;
  };
  // 폭풍이 지금 떠나면 행성이 어디에 있을 때 만나는지 어림해 그쪽을 겨눈다
  S.aimAt = b => { const R = b.pos.length(), t = R / 7.6, w = (b.pos.x * b.vel.z - b.pos.z * b.vel.x) / (R * R), a = Math.atan2(b.pos.z, b.pos.x) + w * t; return new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); };
  const shielded = b => b.d.home || !!b.d.gas;
  function storms(dt, t) {
    for (const o of [...S.storms]) {
      o.t += dt; const R = W.sunR * .5 + 7.6 * o.t, k = o.t / 8.4; if (k >= 1 || W.crunch) { toss(o); S.storms.splice(S.storms.indexOf(o), 1); continue; } const r = R * WIDE / (1 + WIDE), d = R - r; o.mesh.position.copy(o.dir).multiplyScalar(d); o.mesh.scale.setScalar(r); const U = o.mesh.material.uniforms; U.uT.value = k; U.uTime.value = t;
      for (const b of W.bodies) { if (o.hit.has(b) || b.d.small) continue; const q = b.pos.length(); if (q > R) continue; o.hit.add(b); if (b.pos.dot(o.dir) / Math.max(q, .1) < .76) continue; const e = W.eco(b);
        // 자기장이 있는 행성은 오로라로 막아 내고, 없는 행성은 대기를 조금씩 빼앗긴다
        if (shielded(b)) { if (e.air > .15) { b.aur = Math.max(b.aur ?? 0, o.k); b.out = o.k > .8 ? 1 : 0; } } else if (e.air > .04) { b.mod.air = Math.max(-1, b.mod.air - .1 * o.k); v1.copy(b.pos).normalize(); fx.burst(b.pos, { n: 260, speed: .9 * b.r, life: 2.6, size: .09 * b.r, col: [.9, .6, .4], mix: [.6, .8, 1.3], r: b.r * 1.05, base: v1.multiplyScalar(4).add(b.vel) }); } on('flare', b, shielded(b) && e.air > .15, o.k); }
    }
  }
  S.update = (dt, sdt, t) => {
    if (SUN.front.value > -50 && SUN.front.value < 400) SUN.front.value += sdt * 13;
    if (S.press) { S.press += dt / 2.8; const k = clamp(S.press); S.k = 1 - .9 * k * k; W.setTime(W.p); fx.burst(S.pos, { n: 16, speed: -9, life: 1, size: .22, col: [1.5, .9, .4], mix: [.6, .8, 1.5], r: 13, flat: .4 }); if (k >= 1) { const f = S.done; S.done = null; const h = S.collapse(); fx.wave(S.pos, 60, [.5, .65, 1.3], 3); f?.(h); } }
    storms(sdt, t); for (const b of W.bodies) { const a = b.aur ?? 0; b.aur = a * Math.exp(-sdt / 13); b.out = Math.max(0, (b.out ?? 0) - sdt * .16); b.u.uAur.value = lerp(b.u.uAur.value, Math.min(1, b.aur * 1.3) * (b.aur > .01 ? 1 : 0), 1 - Math.exp(-dt * 1.6)); }
    // 가만히 두어도 별은 이따금 폭풍을 뿜는다
    if (S.on && W.vis >= 1 && !W.crunch && W.sunPow > .4 && (next -= sdt) < 0) { next = 42 + 50 * rnd(); const e = W.bodies.find(b => b.d.home); if (e && rnd() < .55) S.storm(S.aimAt(e), .6); else { const a = rnd() * TAU; S.storm(v1.set(Math.cos(a), 0, Math.sin(a)), .6); } }
  };
  W.hot = sun.userData.u.uHot.value; W.byStar = () => new THREE.Color().copy(sun.userData.u.uHot.value).lerp(c1.setRGB(1.2, .5, .25), .45);
  return S;
}
