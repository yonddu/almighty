import * as THREE from 'three';
import { NOISE, HEAT } from './glsl.js';
import { SUN } from './planet.js';
const v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), s = new THREE.Vector3(), e2 = new THREE.Vector3();
const R = (a = 1) => (Math.random() * 2 - 1) * a;

export function makeFx(scene, { sparks = 9000, rocks = 260 } = {}) {
  const T = { value: 0 }, px = { value: 1 };
  // 한 번 쏘면 GPU 가 알아서 움직이는 입자 풀
  const g = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(sparks * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const P = at('position', 3), V = at('vel', 3), C = at('col', 3), L = at('life', 3); let head = 0, lo = 1e9, hi = -1;
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTime: T, uPx: px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 vel,col,life;varying vec3 vC;uniform float uTime,uPx;void main(){float t=(uTime-life.x)/max(life.y,.01);if(t<0.||t>=1.||life.y<=0.){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}
 float d=1.-exp(-t*2.4);vec3 p=position+vel*d*life.y*.42;p+=vec3(sin(position.y*3.+t*7.+vel.x),cos(position.x*3.+t*6.+vel.z),sin(position.z*3.+t*5.))*length(vel)*.05*t;
 vec4 w=viewMatrix*vec4(p,1.);vC=col*pow(1.-t,1.6);gl_Position=projectionMatrix*w;gl_PointSize=clamp(life.z*uPx*(1.-t*.5)/-w.z,1.,uPx*.05);}`,
    fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*(exp(-r*r*4.)+exp(-r*r*30.)),1.)*step(r,1.);}' }));
  pts.frustumCulled = false; pts.renderOrder = 8; scene.add(pts);
  const emit = (p, vel, c, life, size, delay = 0) => { const i = head; head = (head + 1) % sparks; P.setXYZ(i, p.x, p.y, p.z); V.setXYZ(i, vel.x, vel.y, vel.z); C.setXYZ(i, c[0], c[1], c[2]); L.setXYZ(i, T.value + delay, life, size); lo = Math.min(lo, i); hi = Math.max(hi, i); };
  const burst = (p, { n = 200, speed = 4, life = 2, size = .1, col = [1, .6, .25], flat = 0, r = 0, base, mix } = {}) => {
    const o = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i < n; i++) { w.randomDirection(); w.y *= 1 - flat; o.copy(p).addScaledVector(w, r); w.multiplyScalar(speed * (.2 + Math.pow(Math.random(), 1.6))); if (base) w.add(base); const c = mix && Math.random() < .4 ? mix : col, k = .5 + Math.random(); emit(o, w, [c[0] * k, c[1] * k, c[2] * k], life * (.4 + .8 * Math.random()), size * (.4 + Math.random())); }
  };
  // 파편
  const rg = new THREE.IcosahedronGeometry(1, 1), rp = rg.attributes.position;
  for (let i = 0; i < rp.count; i++) { v.fromBufferAttribute(rp, i); const k = .62 + .55 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.7) * Math.cos(v.z * 4.3 + v.x * 2.)); rp.setXYZ(i, v.x * k, v.y * k * .8, v.z * k); }
  rg.computeVertexNormals(); const ht = new THREE.InstancedBufferAttribute(new Float32Array(rocks), 1); ht.setUsage(THREE.DynamicDrawUsage); rg.setAttribute('heatv', ht);
  const im = new THREE.InstancedMesh(rg, new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN.pos }, uSunCol: { value: SUN.col } },
    vertexShader: 'attribute float heatv;varying vec3 vN,vW,vP;varying float vH;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vP=position;vH=heatv;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + HEAT + 'varying vec3 vN,vW,vP;varying float vH;uniform vec3 uSun,uSunCol;void main(){float n=vn(vP*4.),c=pow(1.-abs(vn(vP*3.+4.)*2.-1.),4.);vec3 L=normalize(uSun-vW);vec3 a=vec3(.2,.16,.13)*(.5+n);gl_FragColor=vec4(a*(max(dot(normalize(vN),L),0.)*uSunCol+.03)+heat(clamp(vH*(.18+c*.75+n*.2),0.,.8))*vH*.6,1.);}' }), rocks);
  im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  const rk = Array.from({ length: rocks }, () => ({ on: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), a: R(3), b: R(3), s: 0, h: 0, l: 0 })); let rh = 0;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < rocks; i++) im.setMatrixAt(i, zero);
  const rock = (p, vel, size, life = 26, home = null) => { const o = rk[rh]; rh = (rh + 1) % rocks; o.on = 1; o.p.copy(p); o.v.copy(vel); o.s = size; o.h = 1; o.home = home; o.l = o.L = life * (.6 + Math.random() * .6); };
  // 충격파
  const waves = [];
  const wave = (p, size, col, dur = 1.6, ring = true) => {
    const u = { uT: { value: 0 }, uC: { value: new THREE.Color(...col) } };
    const w = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN,vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(position);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 vN,vW;uniform float uT;uniform vec3 uC;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),4.);gl_FragColor=vec4(uC*f*pow(1.-uT,2.)*1.4,1.);}' }));
    const r = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: NOISE + 'varying vec2 vP;uniform float uT;uniform vec3 uC;void main(){float r=length(vP);float n=fbm(vec3(normalize(vP+1e-4)*4.,uT*2.),4);float a=smoothstep(.6,.96,r)*smoothstep(1.,.965,r);gl_FragColor=vec4(uC*a*(.4+1.4*n)*pow(1.-uT,1.5)*2.2,1.);}' }));
    w.position.copy(p); r.position.copy(p); r.visible = ring; w.renderOrder = r.renderOrder = 8; scene.add(w, r); waves.push({ w, r, u, t: 0, dur, size });
  };
  // 손에서 뻗는 빛줄기
  const bn = 1100, bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bn * 3).map(Math.random), 3));
  const bu = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uK: { value: 0 }, uTime: T, uPx: px, uW: { value: 1 } };
  const beam = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: bu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec3 uA,uB;uniform float uK,uTime,uPx,uW;varying vec3 vC;void main(){float t=fract(position.x+uTime*(.45+.5*position.y));vec3 d=uB-uA;float l=length(d);vec3 s=normalize(cross(d,vec3(.2,1.,.1))),u=normalize(cross(s,d));
 float a=t*9.+position.z*6.283+uTime*2.5,w=(.02+.05*position.y)*sin(t*3.1416)*l*.55+uW*.25*(1.-t)*position.y;vec3 p=uA+d*t+(s*cos(a)+u*sin(a))*w+vec3(0.,sin(t*3.1416)*l*.09,0.);
 vec4 v=viewMatrix*vec4(p,1.);vC=mix(vec3(.45,.6,.9),vec3(1.2,.6,.18),smoothstep(.1,.5,position.z))*uK*(.2+.6*position.y)*smoothstep(0.,.05,t);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uW*.09*uPx/-v.z,1.,uPx*.006);}`,
    fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-r*r*3.),1.);}' }));
  beam.frustumCulled = false; beam.renderOrder = 8; beam.visible = false; scene.add(beam);
  let bk = 0;
  return { T, px, emit, burst, rock, wave, beam: (a, b, w = 1) => { bu.uA.value.copy(a); bu.uB.value.copy(b); bu.uW.value = w; bk = 1; },
    blast(p, r, vel, col, home) {
      for (let i = 0; i < 130; i++) { v.randomDirection(); const o = v.clone(); const sp = (1.2 + Math.random() * 3.4) * Math.sqrt(r); rock(o.clone().multiplyScalar(r * Math.random() * .8).add(p), v.multiplyScalar(sp).setY(v.y * .5).add(vel), r * (.03 + .16 * Math.pow(Math.random(), 3)), home ? 40 : 26, home); }
      burst(p, { n: 1500, speed: 9 * Math.sqrt(r), life: 3.4, size: .12 * r, col: [1.4, .55, .16], mix: [1.4, 1.1, .8], base: vel, r: r * .5 });
      burst(p, { n: 500, speed: 3 * Math.sqrt(r), life: 6, size: .3 * r, col: [.35, .12, .05], base: vel, r: r * .7 });
      burst(p, { n: 700, speed: 14 * Math.sqrt(r), life: 2.6, size: .1 * r, col: col ?? [.6, .8, 1.3], flat: .96, base: vel });
      wave(p, r * 13, [1.2, .75, .45], 2); wave(p, r * 6, [.7, .9, 1.4], 1.1, false);
    },
    update(t, dt, pull) {
      T.value = t;
      if (hi >= 0) { for (const a of [P, V, C, L]) { a.clearUpdateRanges(); a.addUpdateRange(lo * a.itemSize, (hi - lo + 1) * a.itemSize); a.needsUpdate = true; } lo = 1e9; hi = -1; }
      let any = false;
      for (let i = 0; i < rocks; i++) { const o = rk[i]; if (!o.on) continue; any = true; o.l -= dt; if (o.home) { const H = o.home; if (H.dead) o.home = null; else { v.copy(H.pos).sub(o.p); const d = v.length(); H.age > 1.2 && o.v.lerp(s.copy(H.vel).addScaledVector(v, Math.min(2.4, .5 + H.age * .22) / Math.max(d, .5) * Math.min(d + .4, 3)).add(e2.set(-v.z, 0, v.x).multiplyScalar(.5 / (d + .3))), 1 - Math.exp(-dt * Math.min(2.4, H.age * .3))); if (H.age > 2 && d < H.r * .95 + o.s) { H.eat(o); o.on = 0; im.setMatrixAt(i, zero); continue; } } } if (o.l <= 0 || pull(o.p, o.v, dt)) { o.on = 0; im.setMatrixAt(i, zero); continue; }
        o.p.addScaledVector(o.v, dt); o.p.y *= 1 - dt * .15; o.h *= Math.exp(-dt * .28); ht.setX(i, o.h); q.setFromEuler(e.set(o.a * t, o.b * t, 0)); im.setMatrixAt(i, m.compose(o.p, q, s.setScalar(o.s * Math.min(1, o.l * .4)))); }
      if (any) { im.instanceMatrix.needsUpdate = true; ht.needsUpdate = true; }
      for (let i = waves.length; i--;) { const w = waves[i]; w.t += dt / w.dur; if (w.t >= 1) { scene.remove(w.w, w.r); w.w.geometry.dispose(); w.w.material.dispose(); w.r.geometry.dispose(); w.r.material.dispose(); waves.splice(i, 1); continue; } const k = w.size * (1 - Math.pow(1 - w.t, 3)); w.w.scale.setScalar(k * .8 + .001); w.r.scale.setScalar(k + .001); w.u.uT.value = w.t; }
      bk *= Math.exp(-dt * 5); bu.uK.value = bk; beam.visible = bk > .02;
    } };
}
