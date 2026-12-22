// 큰 우주. 태양계에서 바깥으로 물러나며 이웃 별, 은하, 은하단, 우주의 그물, 그리고 다른 우주들까지 간다. 단계마다 스스로 움직이고 서로 끌어당긴다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';
import { bakeNoise, makeFog } from './gfx/cloud.js';
import { bakeGalaxies, makeGalaxies, KINDS, HERO, SPIRAL } from './gfx/galaxy.js';
import { SOLAR, makeUniverse } from './universe.js';
import webUrl from './assets/web.png?inline';
import { makeStages, V, C, rnd, clamp, smooth } from './stages.js';
const { sin, cos, PI, max, min, abs, hypot, random, exp, floor, sqrt, pow } = Math;
const O = V(), Y = V(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), q1 = new THREE.Quaternion(), rad = PI / 180;

// 적경(시)과 적위(도)를 은하 좌표의 방향으로 바꾼다. x 는 은하 중심, y 는 은하 북극
const N1 = [-.0548755604, -.8734370902, -.4838350155], N2 = [.4941094279, -.44482963, .7469822445], N3 = [-.867666149, -.1980763734, .4559837762];
export const gal = (ra, dec, d = 1) => { const a = ra * 15 * rad, b = dec * rad, x = cos(b) * cos(a), y = cos(b) * sin(a), z = sin(b), m = n => n[0] * x + n[1] * y + n[2] * z; return V(m(N1), m(N3), -m(N2)).multiplyScalar(d); };
// 초은하 좌표. 가까운 은하들이 늘어선 판이 xz 평면이 된다
const SX = V(cos(137.37 * rad), 0, -sin(137.37 * rad)), SZ = V(cos(6.32 * rad) * cos(47.37 * rad), sin(6.32 * rad), -cos(6.32 * rad) * sin(47.37 * rad)), SY = V().crossVectors(SZ, SX);
export const sgal = (ra, dec, d = 1) => { const v = gal(ra, dec); return V(v.dot(SX), v.dot(SZ), -v.dot(SY)).multiplyScalar(d); };
export const SG = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(SX, SZ, V().copy(SY).negate()).transpose());

export function makeCosmos(renderer, { low } = {}) {
  const M = makeStages({ low, out: true }), { scene, cam, T, PX, kit: K } = M; M.uni = SOLAR; M.rng = k => { let s = M.uni.seed * 97 + k; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const noise = bakeNoise(renderer), atlas = bakeGalaxies(renderer, KINDS, 256, 4), fog = makeFog(scene, cam, low ? 2.4 : 2), uN = { value: noise.texture };
  K.noise = uN; K.atlas = atlas;
  // 부피 그림. 1번 층에 두어 낮은 해상도에서 따로 그린다. frag 에서 e(빛)와 a(가림)를 정한다
  K.fog = (st, r, { frag, pre = '', def = '', steps = 40, u = {}, flat = 1, p } = {}) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: T, uA: st.uA, uN, uR: { value: r * .985 }, ...u },
      vertexShader: 'varying vec3 vO,vD;void main(){vO=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vD=position-vO;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `precision highp sampler3D;varying vec3 vO,vD;uniform sampler3D uN;uniform float uT,uA,uR;${def}
void main(){vec3 rd=normalize(vD),S=vec3(1.,${(1 / flat).toFixed(3)},1.),ro=vO*S,r2=rd*S;float A=dot(r2,r2),b=dot(ro,r2)/A,q=b*b-(dot(ro,ro)-uR*uR)/A;if(q<0.)discard;q=sqrt(q);float t0=max(-b-q,0.),t1=-b+q,dt=(t1-t0)/${steps.toFixed(1)},t=t0+dt*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+fract(uT*7.3));vec4 o=vec4(0.);${pre}
for(int i=0;i<${steps};i++){vec3 p=vO+rd*t,e=vec3(0.);float a=0.;${frag}o.rgb+=(1.-o.a)*e*dt;o.a+=(1.-o.a)*(1.-exp(-a*dt));t+=dt;if(o.a>.98)break;}gl_FragColor=o*uA;}` }));
    m.frustumCulled = false; m.layers.set(1); (p ?? st.g).add(m); (st.fogs ??= []).push(m); return m;
  };
  // 별 하나. 뜨거운 표면과 일렁이는 코로나를 판 한 장에 그린다
  K.stars = (st, n, { gain = 1, spike = 1 } = {}) => {
    const g = new THREE.InstancedBufferGeometry(), at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; const P = at('ip', 4), H = at('ic', 4);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uA: st.uA, uG: { value: gain } }, vertexShader: 'attribute vec4 ip,ic;varying vec2 vP;varying vec4 vC;varying float vI;void main(){vP=position.xy*9.;vC=ic;vI=float(gl_InstanceID);vec4 v=modelViewMatrix*vec4(ip.xyz,1.);v.xy+=position.xy*ip.w*9.*length(modelMatrix[0].xyz);gl_Position=ic.a<=0.?vec4(9.,9.,9.,1.):projectionMatrix*v;}',
      fragmentShader: NOISE + `varying vec2 vP;varying vec4 vC;varying float vI;uniform float uT,uA,uG;void main(){float r=length(vP);if(r>9.)discard;vec2 q=vP/max(r,.001);float n=fbm(vec3(q*2.2+vI*3.,r*.5-uT*.16),4),x=max(r-.8,0.),fade=smoothstep(9.,3.,r);float core=smoothstep(1.,.72,r);
float gr=vn(vec3(vP*3.4+vI,uT*.4));vec3 hot=mix(vC.rgb,vec3(1.),.62),c=hot*core*(2.1+.9*gr-.8*r*r)+vC.rgb*(exp(-x*1.5)*(.35+1.3*n*n)*1.5+exp(-x*.55)*.2)*(1.-core)*fade;
float s=${spike.toFixed(2)};c+=hot*s*fade*(exp(-abs(vP.y)*9.)*exp(-abs(vP.x)*.55)+exp(-abs(vP.x)*9.)*exp(-abs(vP.y)*.55))*.7;gl_FragColor=vec4(c*vC.a*uG*uA,1.);}` })); m.frustumCulled = false; m.renderOrder = 5; st.g.add(m);
    return { m, set(i, p, r, c, a = 1) { P.setXYZW(i, p.x, p.y, p.z, r); H.setXYZW(i, c.r ?? c[0], c.g ?? c[1], c.b ?? c[2], a); }, flush() { P.needsUpdate = H.needsUpdate = true; } };
  };

  // 어느 단계에서나 뒤에 깔리는 아득히 먼 은하들
  const deep = { g: new THREE.Group(), uA: { value: 0 } }; scene.add(deep.g); {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uA: deep.uA }, vertexShader: 'varying vec3 vP;void main(){vP=position*.01;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOISE + 'varying vec3 vP;uniform float uA;void main(){float n=fbm(vP*1.3+4.,5),m=fbm(vP*2.1+n*1.4,5);gl_FragColor=vec4((vec3(.0018,.0022,.006)+mix(vec3(.001,.005,.016),vec3(.016,.004,.016),n)*pow(m,2.2)*2.2)*uA,1.);}' })); sky.renderOrder = -3; sky.frustumCulled = false; deep.g.add(sky);
    const n = low ? 190 : 340, F = makeGalaxies(deep, K, n, atlas, { steps: 3 }); F.m.renderOrder = -1; for (let i = 0; i < n; i++) { const z = pow(random(), 1.6), old = random() < .35; F.set(i, V().randomDirection().multiplyScalar(60 + 70 * z), .34 + 1.5 * pow(random(), 4) * (1 - z * .5), new THREE.Quaternion().random(), old ? 11 : floor(random() * 10), random() * 6, 1.1 - .6 * z, old ? [.9, .14, .8, 2.4] : [.35, .1, .7, 1.6], z > .6 ? [1.2, .7, .5] : old ? [1, .82, .62] : [.85, .95, 1.15]); } F.all();
    K.dots(deep, low ? 900 : 1600, 'p=normalize(h.xyz*2.-1.+1e-3)*(90.+40.*h.w);s=.14+.3*pow(h.w,7.);c=mix(vec3(1.2,.7,.45),vec3(.6,.8,1.3),h.x);a=1.1*(.3+h.y);', { soft: 3 }).renderOrder = -1;
  }

  // --- 이웃 별 ---
  // 이름, 적경, 적위, 거리(광년), 빛깔, 크기, 고유운동(초/년), 시선속도(km/s), 짝별, 행성 수
  const NEAR = [
    ['센타우루스자리 알파', 14.660, -60.834, 4.344, '#ffe0a8', .1, -3.679, .474, -22.3, '#ffb070', 0], ['프록시마 센타우리', 14.495, -62.679, 4.246, '#ff5a30', .034, -3.782, .769, -22.2, 0, 2], ['바너드별', 17.963, 4.693, 5.963, '#ff6a3a', .038, -.803, 10.362, -110.5, 0, 4], ['', 10.822, -53.319, 6.51, '#a03a4a', .026, -2.768, .359, 23, '#803050', 0], ['볼프 359', 10.941, 7.015, 7.856, '#ff4a28', .034, -3.866, -2.699, 19, 0, 0],
    ['랄랑드 21185', 11.056, 35.97, 8.304, '#ff7a48', .044, -.58, -4.776, -85, 0, 2], ['시리우스', 6.752, -16.716, 8.709, '#a8c8ff', .17, -.546, -1.223, -5.5, '#c8dcff', 0], ['', 1.65, -17.95, 8.77, '#ff4a28', .032, 3.3, .56, 29, '#ff4020', 0], ['', 18.83, -23.836, 9.706, '#ff5a34', .036, .639, -.194, -10.7, 0, 0], ['로스 248', 23.698, 44.175, 10.306, '#ff4a28', .034, .112, -1.592, -78, 0, 0],
    ['에리다누스자리 엡실론', 3.549, -9.458, 10.475, '#ffc080', .082, -.975, .02, 16.4, 0, 2], ['', 23.098, -35.853, 10.724, '#ff7a48', .044, 6.766, 1.33, 8.8, 0, 4], ['로스 128', 11.796, .805, 11.007, '#ff5a34', .036, .607, -1.223, -31, 0, 1], ['', 22.643, -15.3, 11.109, '#ff4a28', .032, 2.31, 2.29, -60, '#ff4020', 0], ['백조자리 61', 21.115, 38.75, 11.404, '#ffa868', .068, 4.16, 3.25, -65.7, '#ff8a50', 0],
    ['프로키온', 7.655, 5.225, 11.463, '#fff0d8', .13, -.715, -1.037, -3.2, '#c8dcff', 0], ['', 18.713, 59.63, 11.491, '#ff6a3a', .038, -1.31, 1.79, -1.1, '#ff5a34', 0], ['', .306, 44.023, 11.619, '#ff7040', .04, 2.89, .41, 11.6, '#ff4a28', 2], ['', 8.497, 26.777, 11.68, '#ff4020', .03, -1.1, -.61, 10, 0, 0], ['인디언자리 엡실론', 22.056, -56.786, 11.867, '#ffa868', .066, 3.967, -2.538, -40, '#803050', 1],
    ['고래자리 타우', 1.734, -15.938, 11.912, '#ffd898', .084, -1.721, .854, -16.7, 0, 4], ['', 3.6, -44.513, 11.984, '#ff4a28', .032, .745, -.373, 1.5, 0, 3], ['', 1.209, -17, 12.122, '#ff5030', .032, 1.21, .64, 28, 0, 3], ['루이텐의 별', 7.457, 5.226, 12.349, '#ff5a34', .036, .572, -3.694, 18.2, 0, 2], ['티가든의 별', 2.884, 16.881, 12.497, '#ff3a20', .03, 3.43, -3.81, 68, 0, 3], ['캅테인의 별', 5.195, -45.018, 12.831, '#ff7a48', .036, 6.491, -5.709, 245, 0, 0], ['', 21.288, -38.868, 12.947, '#ff7a48', .044, -3.259, -1.146, 20.6, 0, 0],
  ];
  function near(st) {
    const { dots } = K, ly = .3204, off = O, real = M.uni.solar, R = M.rng(11);
    // 은하 좌표의 자리와 속도(광년/만 년)
    const S = NEAR.map(([ko, ra, dec, d, c, r, pa, pd, rv, two, n], i) => {
      const u = gal(ra, dec), e = gal(ra + 1e-3, dec).sub(u).normalize(), m = gal(ra, dec + 1e-2).sub(u).normalize(), v = u.clone().multiplyScalar(rv).addScaledVector(e, 4.74 * pa * d / 3.2616).addScaledVector(m, 4.74 * pd * d / 3.2616).multiplyScalar(1 / 29.979);
      const o = { ko, d, p0: u.multiplyScalar(d * ly), v: v.multiplyScalar(ly), p: V(), c: C(c), r, two: two && C(two), n, dim: c < '#ff8' && c > '#ff3', fl: 0, hit: 0 }; if (!real) { o.ko = R() < .5 ? M.uni.call(i) : ''; o.p0.set(R() - .5, R() - .5, R() - .5).normalize().multiplyScalar((4 + 9.5 * R()) * ly); o.d = o.p0.length() / ly; o.v.set(R() - .5, R() - .5, R() - .5).multiplyScalar(ly * 2); } return o; });
    const sun = { ko: M.uni.star, d: 0, p0: V(), v: V(), p: V(), c: C(M.uni.eras[2].sc).lerp(C('#fff'), .35), r: .1, n: min(8, M.uni.planets.length), fl: 0, hit: 0, home: 1 }; S.push(sun);
    const stars = K.stars(st, S.length * 2, { spike: .8 }), W = S.filter(s => s.n);
    // 행성을 거느린 별: 궤도 고리와 그 위를 도는 행성을 판 한 장에 그린다
    const g = new THREE.InstancedBufferGeometry(), A = new THREE.InstancedBufferAttribute(new Float32Array(W.length * 4), 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('ip', A); g.instanceCount = W.length;
    const orb = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, side: 2, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uA: st.uA }, vertexShader: 'attribute vec4 ip;varying vec2 vP;varying float vN,vI;void main(){vP=position.xz;vI=float(gl_InstanceID)+1.;vN=ip.w;float a=sin(vI*7.)*.9,b=cos(vI*5.)*.7;vec3 q=position*(vN>7.?.5:.34);q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy;q.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.yz;gl_Position=projectionMatrix*modelViewMatrix*vec4(ip.xyz+q,1.);}',
      fragmentShader: 'varying vec2 vP;varying float vN,vI;uniform float uT,uA;void main(){float r=length(vP),w=fwidth(r),a=atan(vP.y,vP.x);vec3 c=vec3(0.);for(int i=0;i<8;i++){float k=float(i);if(k>=vN)break;float R=.2+.76*(k+.5)/max(vN,2.),t=uT*.7/pow(R,1.5)*.5+k*2.4+vI;c+=vec3(.4,.55,.8)*.075*smoothstep(w*1.3,0.,abs(r-R));vec2 q=vP-R*vec2(cos(t),sin(t));float tr=mod(t-a,6.2832);c+=vec3(.5,.7,1.)*smoothstep(w*1.5,0.,abs(r-R))*exp(-tr*1.6)*.4;c+=mix(vec3(.7,.9,1.4),vec3(1.3,.9,.6),fract(k*.37+vI*.21))*1.3*exp(-dot(q,q)/(w*w*2.2+.00006));}gl_FragColor=vec4(c*uA,1.);}' })); orb.frustumCulled = false; orb.renderOrder = 5; st.g.add(orb);
    // 태양계를 감싼 오르트 구름과, 태양이 지나가는 옅은 성간 구름
    dots(st, low ? 1300 : 2600, 'vec3 d=normalize(h.xyz*2.-1.+1e-3);float r=mix(.06,.52,pow(h.w,.6));float a=uT*.05/(r+.1);d.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*d.xz;p=d*r;s=.014;c=vec3(.6,.78,1.);a=.32*(1.-h.w*.5);', { soft: 3 });
    K.fog(st, 6.5, { steps: low ? 18 : 26, frag: 'vec4 n=texture(uN,p*.085+vec3(uT*.0035,0.,uT*.002)),m=texture(uN,p*.23+n.xyz*.3-vec3(uT*.004,0.,0.));float d=smoothstep(.6,1.,n.r*.55+m.g*.5)*smoothstep(6.4,3.,length(p));e=mix(vec3(.04,.09,.2),vec3(.17,.06,.12),smoothstep(.3,.8,n.b))*d*.3;a=d*.04;' });
    // 별에서 별로 퍼져 가는 빛
    const ring = { value: -1 }, wave = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ transparent: true, side: 2, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: st.uA, uK: { value: 0 } }, vertexShader: 'varying vec3 vN,vV;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=v.xyz;gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec3 vN,vV;uniform float uA,uK;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4((vec3(1.5,1.15,.6)*pow(f,7.)+vec3(.3,.24,.14)*pow(f,2.)*.35)*uK*uA,1.);}' })); wave.frustumCulled = false; wave.renderOrder = 6; wave.visible = false; st.g.add(wave);
    let go = -1, age = 0; st.act = () => { go = 0; for (const s of S) s.hit = 0; M.on?.('signal'); }; st.tags = S.filter(s => s.ko).map(s => ({ p: s.p, get ko() { return s.home ? (age > .15 ? `${s.ko}, ${Math.round(age * 10) / 10}만 년 뒤` : s.ko) : s.hit ? `${s.ko}, ${s.d.toFixed(1)}년 만에 닿음` : s.ko; }, home: s.home, big: s.r }));
    return (dt, t) => {
      if (go >= 0) { go += dt; if (go > 11) go = -1; age *= exp(-dt * 2); } else age = 2.2 * (1 - cos(max(0, st.t = (st.t ?? 0) + dt) * .16));
      const rad = max(go, 0) * 1.45 * ly; wave.visible = go > 0; wave.scale.setScalar(max(rad, .001)); wave.material.uniforms.uK.value = smooth(0, .4, go) * (1 - smooth(8, 11, go));
      S.forEach((s, i) => { s.p.copy(s.p0).addScaledVector(s.v, age); if (go > 0 && !s.hit && !s.home && rad > s.p.length()) { s.hit = 1; s.fl = 2.2; M.on?.('chime', i); } if (s.r < .05 && !s.home && random() < dt * .1) s.fl = max(s.fl, .7 + random()); s.fl *= exp(-dt * 1.6); const b = s.two ? .07 + s.r * .5 : 0, a = t * (.5 + (i % 5) * .12) + i; t1.set(cos(a) * b, sin(a * .5) * b * .3, sin(a) * b); stars.set(i * 2, t2.copy(s.p).addScaledVector(t1, .4), s.r * (1 + s.fl * .16), s.c, .85 + s.fl); stars.set(i * 2 + 1, t2.copy(s.p).addScaledVector(t1, -1), s.r * .62, s.two || s.c, s.two ? .75 : 0); }); stars.flush(); W.forEach((s, i) => A.setXYZW(i, s.p.x, s.p.y, s.p.z, s.n)); A.needsUpdate = true;
    };
  }

  // --- 별의 요람: 초신성들이 불어 낸 거품과 그 껍데기에서 태어나는 별 ---
  // 껍데기에 붙은 별 탄생 구역 일곱 곳. 거리는 광년
  const CRADLE = [['전갈자리의 뱀주인 구름', 16.45, -24.5, 455, '#ff7a4a'], ['황소자리 구름', 4.55, 27, 460, '#ffb070'], ['이리자리 구름', 16, -39, 510, '#ff6a7a'], ['카멜레온자리 구름', 11.5, -77, 620, '#7ab0ff'], ['남쪽왕관자리 구름', 19.03, -37, 490, '#6ad0ff'], ['파리자리 구름', 12.4, -71.5, 560, '#c080ff'], ['파이프 성운', 17.4, -27, 500, '#ff9a60']];
  function cradle(st) {
    const { dots } = K, k = 1 / 197, fx = st.fx = K.sparks(st, 1200), real = M.uni.solar, R = M.rng(23), P = CRADLE.map(([ko, ra, dec, d, c]) => ({ ko: real ? ko : '', p: real ? gal(ra, dec, d * k) : V(R() - .5, R() - .5, R() - .5).setLength(2.2 + R() * .7), c: C(c) })), uL = { value: P.map(o => new THREE.Vector4(o.p.x, o.p.y, o.p.z, 1)) }, uK = { value: P.map(o => o.c) }, uX = { value: new THREE.Vector4(0, 0, 0, -1) }, sh = { uL, uK, uX };
    K.fog(st, 4.6, { steps: low ? 38 : 56, u: sh, def: 'uniform vec4 uL[7],uX;uniform vec3 uK[7];', frag: `float r=length(p);vec3 d=p/max(r,.01);vec4 n=texture(uN,p*.075+.13),m=texture(uN,p*.19+n.xyz*.22),f=texture(uN,p*.52+m.xyz*.12),z=texture(uN,p*1.35+f.xyz*.1);
float R=2.62+(n.r-.5)*1.7+(n.b-.5)*.6,s=r-R;if(uX.w>0.){float x=length(p-uX.xyz);s+=.5*exp(-pow((x-uX.w)*2.2,2.))*step(r,R+.6);}
vec4 pl=texture(uN,d*.55+vec3(r*.035));float cl=n.g*.25+m.r*.48+f.r*.27+pl.g*.34+(z.g-.5)*.16;float w=smoothstep(-.5,.06,s)*exp(-max(s,0.)*1.5),q=smoothstep(.68,.98,cl)*w;
// 안쪽 벽은 뜨거운 별빛에 달아오르고 바깥은 어둡다
float face=exp(-max(s+.12,0.)*5.5);vec3 g=mix(vec3(1.,.34,.16),vec3(1.05,.72,.42),f.r)*face*1.15+vec3(.07,.045,.05);float gl=0.;for(int j=0;j<7;j++){vec3 v=p-uL[j].xyz;float b=dot(v,v);g+=uK[j]*.3/(b*3.2+.028);gl+=.0;e+=uK[j]*.05*exp(-b*7.)*(.3+f.r);}
e+=g*q*1.7;a=q*4.6;e+=mix(vec3(.02,.05,.13),vec3(.03,.13,.2),n.b)*smoothstep(.3,-1.2,s)*(.1+1.3*pow(m.r*f.r,1.5))*.55;if(uX.w>0.){float x=length(p-uX.xyz),v=x-uX.w+(m.r-.5)*.7*min(uX.w,1.);float k=exp(-uX.w*.3);e+=(vec3(.4,.85,1.8)*exp(-v*v*240.)*(.1+2.6*pow(f.g,3.)+1.2*pow(z.g,4.))+vec3(1.5,.5,.6)*exp(-pow((v+.2)*6.,2.))*pow(f.g,4.)*1.3+vec3(.7,.6,1.2)*smoothstep(0.,-.8,v)*.03)*k*2.2;}` });
    // 갓 태어난 별들. 붉게 켜져 푸르게 달아오르고, 이웃을 끌며 흩어진다
    dots(st, low ? 620 : 1100, `int j=int(h.x*7.);float t=uT*(.05+h.y*.05)+h.z*9.,f=fract(t),id=floor(t);vec3 r=h33(vec3(h.x*91.,id*.37,h.w*71.))*2.-1.;p=uL[j].xyz+r*r*sign(r)*(.12+.5*f);float on=smoothstep(.05,.09,f)*smoothstep(1.,.8,f);s=.05+.09*pow(h.w,5.)+.1*exp(-abs(f-.08)*60.);c=mix(vec3(1.7,.55,.25),mix(vec3(.75,.95,1.7),uK[j]*1.4,.25),smoothstep(.1,.35,f));a=on*(.55+.6*h.w)+exp(-abs(f-.08)*60.)*1.2;`, { u: sh, def: 'uniform vec4 uL[7],uX;uniform vec3 uK[7];', soft: 5 });
    dots(st, low ? 900 : 1800, 'p=(h.xyz*2.-1.)*vec3(7.,7.,7.);s=.022+.05*pow(h.w,9.);c=mix(vec3(1.,.75,.5),vec3(.65,.8,1.3),h.w);a=.55*(.8+.2*sin(uT*2.+h.x*60.));', { soft: 4 });
    const sun = K.stars(st, 2, { spike: 1 }); let x = -1; st.act = () => { x = 0; const p = V().randomDirection().multiplyScalar(1.1); uX.value.set(p.x, p.y, p.z, .001); fx.pop(p, 260, [1.4, 1.8, 3], 2.6, 2.4, .14); M.on?.('nova'); }; st.tags = [...P.filter(o => o.ko).map(o => ({ p: o.p, ko: o.ko, big: .05 })), { p: O.clone(), ko: M.uni.star, home: 1 }];
    return (dt, t) => {
      sun.set(0, V(), .045, [1.3, 1, .6], 1); if (x >= 0) { x += dt; const w = uX.value; w.w = 3.9 * (1 - exp(-x * .3)); sun.set(1, w, .13 * (1 + x * .3), [.8, 1, 1.7], 3 * exp(-x * .9)); for (const o of P) if (abs(o.p.distanceTo(w) - w.w) < .16 && random() < .5) fx.pop(o.p, 5, [1.7, 1.3, .8], .5, 1.6, .15); if (x < 6 && random() < .8) { t1.randomDirection().multiplyScalar(w.w).add(w); fx.emit(t1, O, [1.2, .8, 1.4], 1.1, .1); } if (x > 11) { x = -1; w.w = -1; } } else sun.set(1, O, .01, [0, 0, 0], 0); sun.flush();
    };
  }

  // --- 우리은하 ---
  function milky(st) {
    const { dots } = K, R = 2.54, off = L[st.i].off, map = bakeGalaxies(renderer, [M.shape ?? HERO], low ? 1024 : 1536), fx = st.fx = K.sparks(st, 500), q = q1.setFromAxisAngle(Y, 152 * rad).clone(), disk = makeGalaxies(st, K, 1, map, { steps: low ? 22 : 34, cols: 1, rows: 1 }), heart = { value: 0 }, age = { value: -1 }; st.free = () => map.dispose();
    disk.set(0, off, R, q, 0, 0, 1.15, [.85, .13, .62, .8]); disk.all(); const rot = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)), base = { uC: { value: off }, uQ: { value: rot }, uK: { value: new THREE.Vector4(...(M.shape ?? HERO).a) } }, def = 'uniform vec3 uC;uniform mat3 uQ;uniform vec4 uK;' + SPIRAL;
    // 원반의 별들. 안쪽은 팔을 앞질러 지나고 바깥쪽은 뒤처진다. 팔을 지날 때 밝아진다
    dots(st, low ? 15000 : 34000, `float r=min(-.24*log(1.-h.x*.985),1.05),w=.075/max(r,.06)-.15,a0=h.y*6.2832-w*uT;vec2 x=vec2(cos(a0),sin(a0))*r;vec2 k=spiral(x,uK.y);float P=arms(k.x,uK.x,uK.w,.5)*smoothstep(uK.z*.7,uK.z*1.2,r),z=(h.z-.5)*(h.z-.5)*(h.z-.5)*.24*(1.+r);p=uC+uQ*(vec3(x.x,z,-x.y)*${R});
float hot=step(.72,h.w)*P;s=.016+.03*pow(h.w,14.)+hot*.012;c=mix(mix(vec3(1.,.72,.42),vec3(1.,.86,.7),h.z),vec3(.5,.7,1.35),clamp(hot*1.4,0.,1.));c=mix(c,vec3(1.5,.3,.45),step(.985,h.w)*step(.3,P));a=(.16+.7*P)*(.5+.9*h.w)*(1.-.35*r);`, { u: base, def, soft: 3 });
    // 헤일로를 도는 구상성단과, 찢기며 삼켜지는 궁수자리 왜소은하의 별 줄기
    dots(st, 130, `float r=.12+1.1*h.x*h.x;vec3 n=normalize(h33(vec3(h.y*77.,h.z*31.,2.))*2.-1.),u=normalize(cross(n,vec3(.3,1.,.2))),v=cross(n,u);float t=h.w*6.283+uT*.05/r;p=uC+(u*cos(t)+v*sin(t)*.8)*r*${R};s=.055;c=vec3(1.2,.85,.5);a=.75;`, { u: base, def, soft: 5 });
    dots(st, low ? 5000 : 9000, `float t=(h.x-.5)*7.4,r=(1.05+.42*cos(t*.93+.6))*${R};float d=(h.y+h.z-1.)*(.05+.05*abs(t));vec3 u=vec3(.94,.2,.27),v=vec3(-.16,.97,-.16);p=uC+(u*cos(t+uT*.02)+v*sin(t+uT*.02))*r+(h33(vec3(h.x*91.,h.y*57.,h.w*33.))-.5)*(.16+abs(t)*.09);s=.03;c=vec3(1.1,.72,.45);a=.13*exp(-t*t*.09);`, { u: base, def, soft: 3 });
    // 대마젤란은하와 소마젤란은하
    const cl = makeGalaxies(st, K, 2, atlas, { steps: 8 }), mc = [gal(5.39, -69.76, 8.27), gal(.878, -72.8, 10.2)]; cl.set(0, mc[0], .62, q1.setFromAxisAngle(t1.set(1, 0, .3).normalize(), .7), 12, 0, .9, [.25, .3, .5, 2.2]); cl.set(1, mc[1], .4, q1.setFromAxisAngle(t1.set(.2, 0, 1).normalize(), 1), 13, 0, .8, [.2, .34, .6, 3]); cl.all();
    dots(st, low ? 1200 : 2400, `float k=h.x;vec3 a0=uX[0],b0=uX[1];vec3 m=mix(a0,b0,.7);vec3 e=normalize(cross(m,vec3(.2,.5,1.)));p=mix(mix(a0,b0,min(k*3.,1.)),m+e*9.*(k-.3)+vec3(0.,-2.5,0.)*k*k*2.,smoothstep(.2,.5,k));p+=(h33(vec3(h.x*71.,h.y*37.,h.z*53.))-.5)*(.5+k);s=.03;c=vec3(.4,.6,1.);a=.16*(1.-k);`, { u: { uX: { value: mc } }, def: 'uniform vec3 uX[2];', soft: 2 });
    // 가운데의 블랙홀. 깨우면 제트를 뿜고 위아래로 거품이 부푼다
    const core = K.stars(st, 1, { spike: 1.4 });
    K.fog(st, 3.2, { steps: low ? 22 : 30, u: { uC: { value: off }, uG: age, uE: heart }, def: 'uniform vec3 uC;uniform float uG,uE;', pre: 'if(uG<0.)discard;', frag: `vec3 x=p-uC;float y=abs(x.y),H=2.5*(1.-exp(-uG*.24)),v=y/max(H,.01),w=H*.44*sqrt(max(v*(1.-v)*4.,0.))*(.55+.45*v)+.02,r=length(x.xz);float n=texture(uN,x*.42+vec3(0.,-sign(x.y)*uT*.05,0.)).r,d=(w-r)+(n-.5)*.16;float sh=exp(-pow(d*9.,2.))*step(v,1.05),in1=smoothstep(0.,.25,d)*step(v,1.);float k=exp(-max(uG-9.,0.)*.4);e=(mix(vec3(.9,.35,1.),vec3(.35,.6,1.5),v)*sh*1.5+vec3(.4,.25,.9)*in1*n*.55)*k;float j=exp(-r*r*900./(1.+y*3.))*exp(-y*1.1)*uE;e+=vec3(.9,1.1,2.2)*j*9.*(.6+.8*texture(uN,vec3(x.xz*2.,y*1.6-uT*1.4)).b);` });
    st.tags = [{ p: off, ko: '궁수자리 A*' }, { p: mc[0], ko: '대마젤란은하' }, { p: mc[1], ko: '소마젤란은하' }]; st.act = () => { age.value = 0; M.on?.('quasar'); };
    return (dt, t) => {
      if (age.value >= 0) { age.value += dt; if (age.value > 20) age.value = -1; } const g = age.value; heart.value = g >= 0 ? exp(-max(g - 5, 0) * .7) * smooth(0, .3, g) : 0; core.set(0, off, .035 + .05 * heart.value, [1.2 + .4 * heart.value, 1, .8 + heart.value * 1.4], .5 + 2.6 * heart.value + .08 * sin(t * 3)); core.flush();
      if (random() < dt * .7) { const r = .3 + .6 * random(), a = random() * 6.283; fx.emit(t1.set(cos(a) * r * R, 0, sin(a) * r * R).add(off), O, [2.6, 2.8, 3.4], .9, .16); }
    };
  }

  // --- 국부은하군: 두 거인과 그 둘레의 작은 은하들 ---
  const DWARF = [['', 5.39, -69.76, .37, 13, .13], ['', .878, -72.8, .46, 12, .08], ['', 2.666, -34.45, .46, 10, .05], ['', 1, -33.7, .3, 10, .04], ['', 10.14, 12.31, .82, 10, .04], ['', 11.22, 22.15, .76, 10, .035], ['NGC 6822', 19.749, -14.8, 1.63, 14, .07], ['IC 10', .34, 59.3, 2.2, 13, .08], ['', .649, 48.34, 2.05, 10, .055], ['', .553, 48.51, 2.53, 10, .055], ['IC 1613', 1.08, 2.12, 2.38, 12, .08], ['', .033, -15.46, 3.04, 12, .07], ['', 9.99, 30.75, 2.6, 14, .05], ['', 1.85, -44.44, 1.44, 10, .035], ['', 22.7, -64.42, 2.87, 10, .035], ['', .436, -11.04, 2.46, 10, .035], ['', 23.476, 14.74, 3, 14, .05], ['', 20.78, -12.85, 3.2, 14, .04], ['', 19.5, -17.68, 3.39, 14, .045], ['', .761, 38.04, 2.4, 10, .04], ['', 1.27, 33.42, 2.22, 10, .04], ['', .585, 36.5, 2.44, 10, .035], ['', 1.16, 47.63, 2.52, 10, .035], ['', 23.86, 50.58, 2.48, 10, .035]];
  function group(st) {
    const { dots } = K, mly = 2.02, real = M.uni.solar, R = M.rng(41), fx = st.fx = K.sparks(st, 1400), map = bakeGalaxies(renderer, [M.shape ?? HERO, real ? KINDS[1] : KINDS[2 + floor(R() * 6)], KINDS[2]], 512, 2); st.free = () => map.dispose();
    const pm = gal(.712, 41.269, 2.5 * mly), pt = gal(1.564, 30.66, 2.73 * mly), qm = new THREE.Quaternion().setFromUnitVectors(Y, real ? gal(12.5, 13) .lerp(pm.clone().normalize(), .2).normalize() : V(R() - .5, R(), R() - .5).normalize()), qt = new THREE.Quaternion().setFromUnitVectors(Y, V(.6, .5, .62).normalize());
    // p 는 은하의 중심, v0 은 별이 도는 빠르기, rt 는 암흑물질 헤일로의 크기
    const G = [{ p0: V(1.356 / 5.08, 0, 0), R: .5, q: q1.setFromAxisAngle(Y, 152 * rad).clone(), v0: .4, rt: 2.1, b: [.85, .13, .62, .8], ko: real ? '우리은하' : M.uni.star + ' 은하' }, { p0: pm, R: .8, q: qm, v0: .46, rt: 2.5, b: [1.1, .15, .75, .8], ko: real ? '안드로메다은하' : M.uni.call(61) + ' 은하' }, { p0: pt, R: .32, q: qt, v0: .2, rt: .5, b: [.2, .07, .8, 1.2], ko: real ? '삼각형자리은하' : '' }].map(g => ({ ...g, p: g.p0.clone(), v: V(), spin: 0 }));
    const big = makeGalaxies(st, K, 3, map, { steps: low ? 12 : 20, cols: 2, rows: 2 }), sm = makeGalaxies(st, K, DWARF.length + 2, atlas, { steps: 4 }), D = DWARF.map(([ko, ra, dec, d, kind, r], i) => { const p = real ? gal(ra, dec, d * mly) : V(R() - .5, R() - .5, R() - .5).normalize().multiplyScalar(.5 + 5 * R()); if (real && d < .5) p.multiplyScalar(1.5); const h = p.distanceTo(pm) < p.length() ? 1 : 0, c = p.clone().sub(G[h].p0), ax = V().randomDirection().cross(c).normalize(); return { ko: real ? ko : '', c, h, ax, w: .1 / max(sqrt(c.length()), .5), kind, r, q: new THREE.Quaternion().random(), p: V() }; });
    // 충돌이 시작되면 은하는 별 알갱이가 되어 저마다 두 헤일로의 중력을 따라 움직인다
    const N = low ? 13000 : 26000, P = new Float32Array(N * 3), W = new Float32Array(N * 3), own = new Uint8Array(N), geo = new THREE.BufferGeometry(), col = new Float32Array(N * 4), at = new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage), uK = { value: 0 }; geo.setAttribute('position', at); geo.setAttribute('col', new THREE.BufferAttribute(col, 4));
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uPx: PX, uA: st.uA, uK }, vertexShader: 'attribute vec4 col;varying vec3 vC;uniform float uPx,uA,uK;void main(){vec4 v=modelViewMatrix*vec4(position,1.);float z=-v.z;gl_PointSize=clamp(col.a*length(modelMatrix[0].xyz)*uPx/z,1.,uPx*.05);vC=col.rgb*uA*uK*smoothstep(.4,2.,z);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-r*r*3.)*step(r,1.),1.);}' })); pts.frustumCulled = false; pts.renderOrder = 4; pts.visible = false; st.g.add(pts);
    const share = [.38, .54, .08], glow = K.stars(st, 3, { spike: 0 }), acc = (x, y, z, o) => { let ax = 0, ay = 0, az = 0; for (const g of G) { if (g === o) continue; const dx = g.p.x - x, dy = g.p.y - y, dz = g.p.z - z, r2 = dx * dx + dy * dy + dz * dz + .004, r = sqrt(r2), k = g.v0 * g.v0 / r2 * (r < g.rt ? 1 : g.rt / r); ax += dx * k; ay += dy * k; az += dz * k; } t3.set(ax, ay, az); return t3; };
    const mu = .39, to = pm.clone().sub(G[0].p0).normalize(), side = V(-.75, .1, .65).cross(to).normalize();
    function scatter() {
      let i = 0; G.forEach((g, n) => { g.p.copy(g.p0); for (const e = n === 2 ? N : i + floor(N * share[n]); i < e; i++) { let r, a, k; do { r = min(-.3 * Math.log(1 - random() * .97), 1.05); a = random() * 6.283; const s = a - 1.578 - Math.log(max(r, .02) * 5) * 4; k = .22 + .78 * pow(.5 + .5 * cos(s * 2), 2.5); } while (random() > k); const z = rnd() * rnd() * .05, x = V(cos(a) * r, z, -sin(a) * r).applyQuaternion(g.q).multiplyScalar(g.R), v = V(-sin(a), 0, -cos(a)).multiplyScalar(-g.v0 * r * g.R / sqrt(r * r * g.R * g.R + .004) * (1 + rnd(.04))).applyQuaternion(g.q); P.set([x.x + g.p.x, x.y + g.p.y, x.z + g.p.z], i * 3); W.set([v.x, v.y, v.z], i * 3); own[i] = n;
        // 대부분은 가는 별빛, 일곱 가운데 하나는 별빛이 뭉개진 옅은 안개. 안개가 꼬리를 이어 준다
        const hot = r > .2 && random() < k * .55, w = random(), dim = (.1 + .9 * smooth(0, .55, r)) * (low ? 1.5 : 1); if (i % 7 === 0) { const b = .05 * dim; col.set(hot ? [.5 * b, .7 * b, 1.3 * b, .2 + .14 * w] : [1.2 * b, .82 * b, .55 * b, .22 + .16 * w], i * 4); } else { const b = (hot ? .62 : .4) * (.35 + w * w) * dim; col.set(hot ? [.5 * b, .72 * b, 1.35 * b, .018 + .03 * w ** 9] : [1.15 * b, .78 * b, .46 * b, .017 + .01 * w], i * 4); } } });
      const v = to.clone().multiplyScalar(-.5).addScaledVector(side, .2), drift = to.clone().multiplyScalar(-.045); G[0].v.copy(v).multiplyScalar(mu - 1).add(drift); G[1].v.copy(v).multiplyScalar(mu).add(drift); G[2].v.copy(G[1].v).add(t1.copy(G[2].p0).sub(G[1].p0).cross(side).normalize().multiplyScalar(.2)); for (let j = 0; j < N; j++) { const g = G[own[j]]; W[j * 3] += g.v.x; W[j * 3 + 1] += g.v.y; W[j * 3 + 2] += g.v.z; } geo.attributes.col.needsUpdate = true;
    }
    // 두 은하를 감싼 암흑물질 헤일로. 바깥 자락은 이미 서로 닿아 있다
    const uH = { value: G.map(g => new THREE.Vector4(g.p.x, g.p.y, g.p.z, g.R)) }, uB = { value: 0 };
    K.fog(st, 6.4, { steps: low ? 14 : 20, u: { uH, uB }, def: 'uniform vec4 uH[3];uniform float uB;', frag: 'float s=0.;for(int j=0;j<3;j++){vec3 v=p-uH[j].xyz;s+=uH[j].w*1.6/(dot(v,v)*1.3+.45);}float n=texture(uN,p*.07+vec3(uT*.002)).r,m=texture(uN,p*.2+n*.3).g;s=max(s*(.35+.9*n*m*1.6)-.09,0.)*smoothstep(6.4,4.,length(p));e=mix(vec3(.05,.07,.2),vec3(.16,.07,.2),smoothstep(.2,1.2,s))*s*(.34+uB);' });
    let go = -1, near = 9, met = 0; st.act = () => { if (go >= 0) return; scatter(); go = 0; met = 0; near = 9; M.on?.('fall'); }; st.tags = [{ p: G[0].p, ko: G[0].ko, home: 1 }, ...G.slice(1).filter(g => g.ko).map(g => ({ p: g.p, ko: g.ko, big: .3 })), ...D.filter(d => d.ko).map(d => ({ p: d.p, ko: d.ko, big: .02 }))];
    return (dt, t) => {
      if (go >= 0) {
        go += dt; const h = min(dt, .04) * 1.15; for (const g of G) { acc(g.p.x, g.p.y, g.p.z, g); g.a = t3.clone(); } const [A, B] = G; t1.copy(B.v).sub(A.v); const d = A.p.distanceTo(B.p), rub = .4 * smooth(1.6, .3, d); A.a.addScaledVector(t1, rub * (1 - mu)); B.a.addScaledVector(t1, -rub * mu); t1.copy(G[2].v).sub(B.v); G[2].a.addScaledVector(t1, -.12 * smooth(1.6, .3, G[2].p.distanceTo(B.p)));
        for (let i = 0, j = 0; i < N; i++, j += 3) { acc(P[j], P[j + 1], P[j + 2]); W[j] += t3.x * h; W[j + 1] += t3.y * h; W[j + 2] += t3.z * h; P[j] += W[j] * h; P[j + 1] += W[j + 1] * h; P[j + 2] += W[j + 2] * h; } at.needsUpdate = true; for (const g of G) { g.v.addScaledVector(g.a, h); g.p.addScaledVector(g.v, h); }
        // 처음 스친 순간과 하나가 된 순간
        if (!met && d > near + .02 && d < 2) { met = 1; M.on?.('tide'); } near = min(near, d); if (met === 1 && d < .2) { met = 2; M.on?.('wed'); fx.pop(A.p, 160, [1.6, 1.2, .8], 1.4, 2, .1); } uB.value += ((met ? .16 : 0) - uB.value) * min(1, dt);
        if (d < 1.2) for (let k = 0; k < 3; k++) if (random() < .5) { const j = floor(random() * N) * 3; t1.set(P[j], P[j + 1], P[j + 2]); if (t1.distanceTo(A.p) < .7 && t1.distanceTo(B.p) < .9) fx.emit(t1, O, random() < .5 ? [2, .5, .9] : [.7, 1.1, 2.4], .9, .11); }
        if (go > 40) go = -2.2;
      } else if (go < -1) { go = min(-1, go + dt); if (go === -1) { uB.value = 0; } for (const g of G) g.p.copy(g.p0); }
      const k = go >= 0 ? smooth(0, 1.4, go) * (1 - smooth(37.5, 40, go)) : 0; uK.value = k; pts.visible = k > .003; const calm = go >= 0 ? 1 - smooth(0, 1.2, go) : smooth(-2.2, -1, go);
      G.forEach((g, i) => { g.spin -= dt * .12 * (go >= 0 ? 0 : 1); big.set(i, go >= 0 ? g.p : g.p0, g.R, g.q, i, g.spin, 1.1 * calm, g.b); const m = i === 2 ? .4 : 1; glow.set(i, g.p, .03 * m, [1.3, .95, .62], k * m * (.3 + (met === 2 ? .12 : 0))); uH.value[i].set(g.p.x, g.p.y, g.p.z, g.R); }); big.all(); glow.flush();
      D.forEach((d, i) => { q1.setFromAxisAngle(d.ax, t * d.w); d.p.copy(d.c).applyQuaternion(q1).add(G[d.h].p); sm.set(i, d.p, d.r, d.q, d.kind, t * .05, d.kind === 10 ? .5 : .8, d.kind === 10 ? [.5, .3, .8, 2.5] : [.2, .3, .6, 3], d.kind === 10 ? [1, .92, .8] : [.9, 1, 1.1]); }); sm.all();
    };
  }

  // --- 처녀자리 은하단: 은하 천여 개가 뜨거운 가스 속에서 벌떼처럼 엇갈린다 ---
  // 이름, 적경, 적위, 거리(백만 광년), 본, 크기
  const VIRGO = [['M87', 12.514, 12.391, 53.5, 11, .6], ['M49', 12.496, 8, 55.9, 11, .5], ['M86', 12.436, 12.946, 52.5, 11, .42], ['M84', 12.418, 12.887, 58, 11, .32], ['M60', 12.728, 11.553, 56, 11, .36], ['M59', 12.701, 11.647, 50, 11, .24], ['M58', 12.629, 11.818, 62, 3, .3], ['M89', 12.594, 12.556, 50, 11, .22], ['M90', 12.614, 13.163, 58.7, 1, .34], ['M91', 12.591, 14.496, 60, 3, .26], ['M88', 12.533, 14.42, 50, 5, .3], ['M98', 12.23, 14.9, 46, 1, .3], ['M99', 12.314, 14.416, 49, 4, .28], ['M100', 12.382, 15.822, 55, 2, .34], ['M85', 12.423, 18.191, 60, 10, .3], ['M61', 12.365, 4.474, 52.5, 2, .28]];
  const OLD = [.95, .13, .85, 2.4], RED = [1, .84, .66], BLUE = [.88, .98, 1.15], ball = (r, R = random) => { const u = R() * 2 - 1, a = R() * 6.2832, k = sqrt(1 - u * u); return V(k * cos(a), u, k * sin(a)).multiplyScalar(r); };
  function cluster(st) {
    const { dots } = K, off = L[st.i].off, mly = .639, real = M.uni.solar, R = M.rng(57), fx = st.fx = K.sparks(st, 500), n = low ? 560 : 1000, nX = 14, N = VIRGO.length + n + nX, gal3 = makeGalaxies(st, K, N, atlas, { steps: low ? 5 : 8 });
    // 세 덩이의 암흑물질이 모두를 붙든다. v0 은 도는 빠르기, rt 는 덩이의 크기
    const G = [[0, .74, 3.4, 1], [1, .46, 1.7, .4], [2, .4, 1.3, .3]].map(([k, v0, rt, gas]) => { const [, ra, dec, d] = VIRGO[k]; return { p: real ? sgal(ra, dec, (54 + (d - 54) * .7) * mly) : k ? off.clone().add(ball(1.4 + R() * 1.2, R)) : off.clone(), v0, rt, gas }; });
    const A = []; const add = (o, i) => { o.i = i; o.q ??= new THREE.Quaternion().random(); o.s = random() * 6; o.w = rnd(.35); o.gas ??= 0; o.v ??= V(); A[i] = o; o.paint = () => { const old = o.kind > 9 && o.kind < 12, k = o.kind === 11 ? OLD : old ? [.7, .12, .7, 1.2] : [.3, .09, .7, 1.1]; gal3.set(i, o.p, o.r, o.q, o.kind, o.s, o.on === 0 ? 0 : old ? .55 : .95, k, old || o.dry ? RED : BLUE); }; o.paint(); return o; };
    const swirl = (g, r) => ball(g.v0 * .62 * sqrt(-2 * Math.log(1 - random() * .98)) * .7);
    VIRGO.forEach(([ko, ra, dec, d, kind, r], i) => { const p = real ? sgal(ra, dec, (54 + (d - 54) * .7) * mly) : i < 3 ? G[i].p.clone() : off.clone().add(ball(.8 + 3 * R(), R)); add({ ko: real ? ko : i < 3 ? M.uni.call(80 + i) : '', p, kind, r, fix: i < 3, v: i < 3 ? V() : swirl(G[0]), gas: kind < 10 ? 1 : 0 }, i); });
    for (let j = 0; j < n; j++) { const g = G[j % 10 < 6 ? 0 : j % 10 < 8 ? 1 : 2], r = .3 + g.rt * 1.35 * pow(random(), .8), core = random() < .82 - r * .22, kind = core ? 10 + (random() < .6 ? 1 : 0) : floor(random() * 10), big = pow(random(), 5); add({ p: g.p.clone().add(ball(r).multiply(t1.set(1, .82, 1.1))), kind: random() < .08 ? 12 + floor(random() * 3) : kind, r: .035 + .05 * random() + .15 * big, v: swirl(g), gas: core ? 0 : 1 }, VIRGO.length + j); }
    const wild = []; for (let j = 0; j < nX; j++) { wild.push(add({ p: off.clone(), kind: 4, r: .1, on: 0 }, VIRGO.length + n + j)); } gal3.all();
    // 은하 사이를 채운 수천만 도의 가스. 무거운 은하가 휘저어 소용돌이가 남는다
    const uG = { value: G.map(g => new THREE.Vector4(g.p.x, g.p.y, g.p.z, g.gas)) }, uX = { value: new THREE.Vector4(0, 0, 0, 0) }, uXv = { value: V(1, 0, 0) }, jet = V(.52, .62, -.58).normalize(), uJ = { value: jet }, mid = new THREE.Group(); mid.position.copy(off); st.g.add(mid);
    K.fog(st, 5.4, { p: mid, steps: low ? 24 : 36, u: { uG, uX, uXv, uJ, uO: { value: off } }, def: 'uniform vec4 uG[3],uX;uniform vec3 uJ,uO,uXv;', frag: `vec3 g=p+uO;vec4 w=texture(uN,p*.085+vec3(uT*.004,0.,-uT*.003)),m=texture(uN,p*.24+w.xyz*.4),f=texture(uN,p*.7+m.xyz*.2);float s=0.;for(int j=0;j<3;j++){vec3 v=g-uG[j].xyz+(w.xyz-.5)*(j==0?1.1:.7);float b=dot(v,v);s+=uG[j].w/pow(1.+b*(j==0?1.1:2.6),1.2);}
vec3 v=g-uG[0].xyz;float r=length(v),sp=.5+.5*cos(atan(v.z,v.x)+4.2*log(r+.12)-uT*.12+w.r*2.);s*=.3+.7*m.r+.35*f.g+.5*pow(sp,3.)*exp(-r*.8);s*=smoothstep(5.3,3.2,length(p));
e=mix(vec3(.05,.06,.3),mix(vec3(.36,.16,.9),vec3(.95,.62,1.2),smoothstep(.5,1.5,s)),smoothstep(.02,.6,s))*s*.21;
float al=dot(v,uJ),pr=length(v-uJ*al);float lo=exp(-pow((abs(al)-1.15-.25*sin(pr*9.+m.r*6.))*2.2,2.)-pr*pr*6.)*(.1+1.6*m.g*f.r);e+=vec3(1.2,.42,.13)*lo*.34;
if(uX.w>0.){vec3 q=g-uX.xyz;float x=length(q),bow=max(dot(q/max(x,.01),uXv),0.);e+=vec3(.4,.55,1.3)*exp(-pow((x-.52-.5*(1.-bow))*11.,2.))*pow(bow,2.5)*uX.w*(.3+m.g)*.8;}` });
    // 가스를 뚫고 달리는 은하 뒤로 벗겨진 가스가 해파리 다리처럼 길게 끌린다
    const nT = low ? 30 : 46, tail = K.lines(st, nT, '#ffffff', 1, { frag: 'float x=vU.x,k=vD.w*91.,sw=y+.22*sin(x*5.-uT*.8+k)*x,a1=vn(vec3(x*2.2-uT*.3,sw*4.5+k,k)),a2=vn(vec3(x*5.-uT*.6,sw*12.+k,k+4.));g=pow(1.-x,1.5)*smoothstep(0.,.05,x)*exp(-sw*sw*(3.4-2.*x))*(1.-y*y)*pow(a1*.65+a2*.5,2.6)*1.9;c*=mix(vec3(1.25,.42,.7),vec3(.3,.6,1.5),smoothstep(.05,.55,x+a2*.2));' });
    // 가운데 은하의 블랙홀이 뿜는 제트
    dots(st, low ? 420 : 760, 'float up=h.y<.86?1.:-1.,k=fract(h.x+uT*(.05+.05*h.w));vec3 n1=normalize(cross(uJ,vec3(.3,.1,1.))),n2=cross(uJ,n1);float w=(.012+.1*k*k)*sqrt(h.z);p=uO+uJ*up*(.03+k*1.25)+(n1*cos(h.w*40.+k*9.)+n2*sin(h.w*40.+k*9.))*w;s=.05+.05*k;c=mix(vec3(1.1,1.3,1.9),vec3(.45,.6,1.6),k);a=(up>0.?.75:.16)*exp(-k*2.6)*(.35+1.4*pow(.5+.5*sin(k*30.-uT*.5),6.));', { u: { uJ, uO: { value: G[0].p } }, def: 'uniform vec3 uJ,uO;' });
    st.tags = A.slice(0, VIRGO.length).filter(o => o.ko).map(o => ({ p: o.p, ko: o.ko, big: o.r }));
    let turn = 0; st.act = () => {
      const c = cos(M.yaw), z = sin(M.yaw), a = random() * 6.283, d = V(c * cos(a), sin(a) * .8, -z * cos(a)).normalize(); // 화면 가장자리에서
      for (let j = 0; j < 7; j++) { const o = wild[turn = (turn + 1) % nX]; o.on = 1; o.lead = j === 0; o.kind = j ? floor(random() * 9) : 4; o.dry = 0; o.gas = 1; o.r = j ? .07 + .07 * random() : .46; o.p.copy(off).addScaledVector(d, 5).add(j ? ball(.7) : t1.set(0, 0, 0)); o.v.copy(d).multiplyScalar(-1.15).add(ball(j ? .16 : .07)); o.q.setFromUnitVectors(Y, ball(1)); o.paint(); if (!j) st.dive = o; } gal3.all(); M.on?.('fling');
    };
    return (dt, t) => {
      const h = min(dt, .05); let far = 9, k9 = 0;
      for (const o of A) {
        if (o.on === 0) continue; o.s += o.w * dt; if (!o.fix) {
          let ax = 0, ay = 0, az = 0; for (const g of G) { const dx = g.p.x - o.p.x, dy = g.p.y - o.p.y, dz = g.p.z - o.p.z, r2 = dx * dx + dy * dy + dz * dz + .03, r = sqrt(r2), k = g.v0 * g.v0 / r2 * (r < g.rt ? 1 : g.rt / r) * 1.5; ax += dx * k; ay += dy * k; az += dz * k; } o.v.x += ax * h; o.v.y += ay * h; o.v.z += az * h; o.p.addScaledVector(o.v, h);
          // 가스가 짙은 곳을 빠르게 지날수록 꼬리가 길어진다. 가스를 다 잃으면 별 만들기를 멈추고 붉어진다
          if (o.gas > 0 && o.r > .1) { const r2 = o.p.distanceToSquared(G[0].p), sp = o.v.length(), ram = min(1, 2.2 / (1 + r2 * .55) * sp * sp); o.ram = (o.ram ?? 0) + (ram - (o.ram ?? 0)) * min(1, dt * 1.5); o.gas -= dt * o.ram * (o.lead ? .018 : .012); if (o.gas <= 0) { o.dry = 1; o.paint(); gal3.all(); } if (o.ram * o.r > .02 && k9 < nT) { const len = o.r * (1.5 + 7 * o.ram), b = o.ram * min(1, o.gas * 3) * (o.lead ? 1.5 : .95); t2.copy(o.v).normalize(); tail.set(k9++, t1.copy(o.p).addScaledVector(t2, o.r * .25), t3.copy(o.p).addScaledVector(t2, -len), b, b, b, o.r * (.55 + .4 * o.ram)); } }
        } gal3.pos.setXYZ(o.i, o.p.x, o.p.y, o.p.z); gal3.spin.setY(o.i, o.s);
      } gal3.flush(); while (k9 < nT) tail.set(k9++, O, O, 0, 0, 0, 0); tail.flush();
      const d = st.dive; if (d) { far = d.p.distanceTo(G[0].p); uXv.value.copy(d.v).normalize(); uX.value.set(d.p.x, d.p.y, d.p.z, smooth(3, .6, far) * smooth(.4, 1, d.v.length())); if (far < .8 && !d.met) { d.met = 1; M.on?.('pierce'); fx.pop(d.p, 46, [.5, .6, 1.4], 1.3, 1.6, .07); } if (far > 3) d.met = 0; }
    };
  }

  // --- 처녀자리 초은하단: 은하 무리들이 납작한 판 위에서 은하단 쪽으로 흘러간다 ---
  // 이름, 적경, 적위, 거리(백만 광년), 은하 수
  const LOCAL = [['처녀자리 은하단', 12.514, 12.391, 54, 150], ['화로자리 은하단', 3.64, -35.5, 62, 42], ['에리다누스자리 은하군', 3.6, -21.5, 75, 20], ['큰곰자리 은하단', 12, 49, 60, 34], ['센타우루스자리 A', 13.424, -43.02, 12.4, 9], ['조각가자리 은하군', .793, -25.29, 11.4, 8], ['M81 은하군', 9.926, 69.07, 11.8, 9], ['', 3.78, 68.1, 10.7, 6], ['', 2.605, 59.65, 10, 4], ['M83', 13.617, -29.87, 15, 6], ['', 12.848, 41.12, 16, 9], ['', 12.945, 21.68, 17, 4], ['', 12.316, 47.3, 23.5, 9], ['바람개비은하', 14.053, 54.35, 21, 6], ['소용돌이은하', 13.498, 47.2, 28, 7], ['사자자리 은하군', 10.78, 11.8, 35, 16], ['', 11.34, 13, 35, 7], ['', 2.67, 39.06, 30, 9], ['황새치자리 은하군', 4.28, -55.6, 60, 16]];
  function local(st) {
    const { dots } = K, off = L[st.i].off, mly = .0888, real = M.uni.solar, R = M.rng(71), G = LOCAL.map(([ko, ra, dec, d, n], i) => ({ ko: real ? ko : i < 6 ? M.uni.call(100 + i) + (i ? ' 은하군' : ' 은하단') : '', n, p: real ? sgal(ra, dec, d * mly) : i ? ball(1 + 5 * R(), R).multiply(t1.set(1, .22, 1)) : off.clone().multiplyScalar(1 / .55), r: .07 * pow(n, .36), a: random() * 6 }));
    G.unshift({ ko: '', n: 3, p: V(), r: .1, a: 0, home: 1 }); const vir = G[1].p;
    // 이름 없는 작은 무리들. 판을 따라, 그리고 은하단으로 이어지는 줄기를 따라 놓인다
    for (let i = 0; i < 46; i++) { const c = i < 24 ? G[2 + floor(random() * (LOCAL.length - 1))].p.clone().lerp(vir, random() * .9).add(ball(.35 * random())) : off.clone().add(ball(1.2 + 4.2 * sqrt(random())).multiply(t1.set(1, .13 + .35 * random() ** 3, 1))); G.push({ ko: '', n: 2 + floor(random() * 6), p: c, r: .09 + .05 * random(), a: random() * 6 }); }
    const S = []; G.forEach((g, k) => { for (let j = 0; j < (low ? Math.ceil(g.n * .7) : g.n); j++) { const cen = !j, r = cen ? 0 : g.r * (.35 + (g.n > 30 ? 2.6 : 1.7) * pow(random(), 1.4)), ax = ball(1), u = ball(1).cross(ax).normalize(); S.push({ g, u: u.multiplyScalar(r), v: ax.cross(u).normalize().multiplyScalar(r), w: (random() < .5 ? -1 : 1) * .16 / pow(r + .05, .7), a: random() * 6.283, kind: g.n > 30 && random() < .75 ? 10 + floor(random() * 2) : g.home ? 0 : floor(random() * 12), s: cen ? (g.n > 100 ? .2 : g.n > 15 ? .14 : .12) : .03 + .055 * random() ** 2, q: new THREE.Quaternion().random() }); } });
    for (let j = 0; j < (low ? 160 : 300); j++) S.push({ g: { p: off.clone().add(ball(5.6 * pow(random(), .45)).multiply(t1.set(1, .16 + .5 * random() ** 2, 1))) }, u: O, v: O, w: 0, a: 0, kind: floor(random() * 14), s: .028 + .05 * random() ** 2, q: new THREE.Quaternion().random() });
    const gal3 = makeGalaxies(st, K, S.length, atlas, { steps: low ? 4 : 6 }); S.forEach((o, i) => { const old = o.kind > 9 && o.kind < 12; gal3.set(i, o.g.p, o.s, o.q, o.kind, random() * 6, old ? .7 : 1.05, old ? OLD : [.3, .09, .7, 1.2], old ? RED : BLUE); }); gal3.all();
    // 무리와 무리를 잇는 암흑물질의 실. 눈에는 보이지 않지만 은하는 이 골짜기를 따라 흐른다
    const E = [[0, 1], [5, 0], [7, 0], [6, 0], [16, 1], [11, 1], [15, 4], [4, 1], [2, 3], [19, 2], [6, 2], [16, 0], [18, 7], [13, 4], [10, 5]].map(e => [...e, 1]); for (let i = 20; i < G.length; i++) { const d = G.map((g, k) => [k === i ? 9 : g.p.distanceTo(G[i].p) / (1 + g.r), k]).sort((x, y) => x[0] - y[0]); for (const [l, k] of d.slice(0, 2)) if (l < 2.4) E.push([i, k, .45]); }
    const N = 18, TH = []; for (const [a, b, w] of E) { const A = G[a].p.clone(), B = G[b].p.clone(), len = A.distanceTo(B), b1 = ball(len * .09), b2 = ball(len * .05); for (let j = 0, m = w === 1 ? 7 : 3; j < m; j++) { const o1 = b1.clone().add(ball(len * .02 * (j + 1) * random())), o2 = b2.clone().add(ball(len * .035)), o3 = ball(len * .02), ea = ball(G[a].r * .7), eb = ball(G[b].r * .7), S = Array.from({ length: N + 1 }, (_, i) => { const k = i / N; return A.clone().add(ea).lerp(t1.copy(B).add(eb), k).addScaledVector(o1, sin(PI * k)).addScaledVector(o2, sin(2 * PI * k)).addScaledVector(o3, sin(4 * PI * k)); }); TH.push({ S, w, glow: j === 0, k: random() }); } }
    const web = K.lines(st, TH.length * N, '#ffffff', .11, { seg: N, frag: 'float q=fract(vG*1.3-uT*.11+vD.w*31.);c*=.55+.5*vn(vec3(vG*9.,vD.w*40.,uT*.2))+2.6*pow(q,12.)*step(vD.w,.5);g*=.8;' });
    const uM = { value: G.slice(0, 20).map(g => new THREE.Vector4(g.p.x, g.p.y, g.p.z, g.r * g.r * 1.5)) }, uB = { value: 0 }, mid = new THREE.Group(); mid.position.copy(off); st.g.add(mid);
    K.fog(st, 6.4, { p: mid, steps: low ? 20 : 30, u: { uM, uB, uO: { value: off } }, def: 'uniform vec4 uM[20];uniform float uB;uniform vec3 uO;', frag: `vec3 g=p+uO;vec4 w=texture(uN,g*.13),m=texture(uN,g*.42+w.xyz*.3);vec3 x=g+(w.xyz-.5)*vec3(.7,.4,.7);float s=0.;for(int j=0;j<20;j++){vec3 v=x-uM[j].xyz;s+=uM[j].w/(dot(v,v)*2.2+.05);}float pl=exp(-pow((p.y+(w.b-.5)*1.4)*1.1,2.))*smoothstep(6.,1.,length(p));s=s*(.35+.9*m.r)+pl*.2*m.r*w.g;s*=smoothstep(6.3,4.4,length(p));
float d=max(s-.05,0.);e=mix(vec3(.06,.07,.32),vec3(.8,.4,1.),smoothstep(.1,1.4,d))*d*(.2+.5*uB);` });
    // 줄기를 따라 은하단으로 흘러드는 물질
    const EE = E.slice(0, 15), uE0 = { value: EE.map(e => G[e[0]].p) }, uE1 = { value: EE.map(e => G[e[1]].p) };
    dots(st, low ? 1300 : 2400, `int j=int(h.x*${EE.length}.);float k=fract(h.y+uT*(.02+.03*h.w));vec3 a0=uE0[j],b0=uE1[j];vec3 r=h33(vec3(h.x*917.,h.z*53.,h.w*31.))-.5;p=mix(a0,b0,k)+r*(.5*k*(1.-k)*4.+.16)*(.3+h.z);s=.017+.016*h.w;c=mix(vec3(.55,.6,1.5),vec3(1.4,.8,1.),k);a=(.3+.7*uB)*smoothstep(0.,.1,k)*smoothstep(1.,.86,k);`, { u: { uE0, uE1, uB }, def: `uniform vec3 uE0[${EE.length}],uE1[${EE.length}];uniform float uB;` });
    // 불을 켜면 우리은하에서부터 물결처럼 드러난다
    let on = 0, wave = 99, fade = 0; const weave = () => { let i = 0; for (const s of TH) for (let j = 0; j < N; j++) { const d = s.S[j].length(), seen = on ? smooth(-.1, .7, wave - d) : 0, front = on ? exp(-(((wave - d) * 2.6) ** 2)) : 0, b = (.13 + .75 * max(seen, fade) + 1.6 * front) * s.w * (s.glow ? .34 : 1), n = d / 6; web.set(i++, s.S[j], s.S[j + 1], b * (.55 + .5 * n + front), b * (.42 + .1 * n + front * .8), b * (1.15 + front * .4), s.glow ? 1 : .1 + .09 * s.k); } web.flush(); }; weave();
    st.act = () => { on = on ? 0 : 1; if (on) { wave = 0; fade = 0; } else fade = 1; M.on?.(on ? 'dark' : 'melt'); };
    st.tags = [{ p: V(), ko: real ? '우리은하와 안드로메다' : M.uni.star + ' 은하', home: 1 }, ...G.filter(g => g.ko).map(g => ({ p: g.p, ko: g.ko, big: g.r }))];
    return (dt, t) => {
      if (on && wave < 14) { wave += dt * 2.8; weave(); } else if (!on && fade > 0) { fade = max(0, fade - dt * 1.2); weave(); } uB.value += (on - uB.value) * min(1, dt * .9);
      S.forEach((o, i) => { if (!o.w) return; const a = o.a + t * o.w, c = cos(a), s = sin(a), p = o.g.p; gal3.pos.setXYZ(i, p.x + o.u.x * c + o.v.x * s, p.y + o.u.y * c + o.v.y * s, p.z + o.u.z * c + o.v.z * s); }); gal3.flush();
    };
  }

  // --- 라니아케아: 십만 은하가 한 골짜기로 흘러든다 ---
  // 이름, 적경, 적위, 거리(백만 광년), 끄는 힘, 물길을 나눌 갈래(0 은 우리가 속한 골짜기)
  const BASIN = [['거대 인력체', 16.254, -60.87, 222, 1.5, 0], ['센타우루스자리 은하단', 12.8, -41.3, 170, .8, 0], ['바다뱀자리 은하단', 10.6, -27.5, 190, .5, 0], ['', 10.5, -35.3, 130, .22, 0], ['공작자리·인디언자리', 18.78, -63.3, 215, .5, 0], ['처녀자리 은하단', 12.514, 12.391, 54, .34, 0], ['', 3.64, -35.5, 62, .16, 0], ['땅꾼자리 은하단', 17.2, -23.4, 370, .5, 0], ['페르세우스자리·물고기자리', 3.33, 41.51, 240, 1.25, 1], ['', 1.12, 32.4, 220, .7, 1], ['머리털자리 은하단', 12.997, 27.98, 321, 1.1, 2], ['', 11.74, 19.8, 300, .6, 2], ['섀플리 초은하단', 13.47, -31.5, 650, 3.4, 3], ['헤르쿨레스자리 초은하단', 16.08, 17.7, 500, 1.5, 4]];
  function basin(st) {
    const { dots } = K, off = L[st.i].off, mly = 1 / 49.6, real = M.uni.solar, R = M.rng(83), Q = BASIN.map(([ko, ra, dec, d, m, b], i) => ({ ko: real ? ko : ko && i !== 5 ? M.uni.call(130 + i) + (b === 0 && i ? ' 은하단' : ' 초은하단') : '', m, b, p: real ? sgal(ra, dec, d * mly) : b ? ball(5.5 + 3 * R(), R) : off.clone().add(ball(i ? .8 + 2.2 * R() : .6, R)) })), VOID = [[22.4, 37, 330, 1.7], [5.5, 10, 160, .5], [9, 40, 200, .5]].map(([ra, dec, d, m]) => ({ p: real ? sgal(ra, dec, d * mly) : ball(5 + 2 * R(), R), m }));
    // 물질을 끄는 힘과 빈 곳이 미는 힘을 더해 흐름을 만들고, 씨앗에서 그 흐름을 따라 간다
    const flow = (p, o) => { o.set(0, 0, 0); for (const q of Q) { t3.copy(q.p).sub(p); const r2 = t3.lengthSq(); o.addScaledVector(t3, q.m / pow(r2 + .16, 1.36)); } for (const q of VOID) { t3.copy(q.p).sub(p); const r2 = t3.lengthSq(); o.addScaledVector(t3, -q.m / pow(r2 + .5, 1.36)); } return o; };
    const nS = low ? 230 : 360, seg = 30, LN = K.lines(st, nS * seg, '#ffffff', .012, { seg, frag: 'float q=fract(vG*1.6-uT*.16+vD.w*7.);c=mix(c*vec3(.35,.75,1.7),c,smoothstep(.1,.75,vG));c*=.17+.16*vG+1.15*pow(q,9.)*smoothstep(1.,.96,q);g*=smoothstep(0.,.12,vG)*smoothstep(1.02,.9,vG)*1.2;' }), uB = { value: 0 }, ends = [];
    const COL = [[1.5, .95, .42], [.42, .62, 1.5], [.95, .5, 1.4], [1.3, .4, .5], [.4, 1.1, 1]]; let k = 0;
    for (let i = 0, tries = 0; i < nS && tries < 4000; tries++) {
      const own = i < nS * .68, p = own ? off.clone().add(ball(4.3 * pow(random(), .4)).multiply(t1.set(1, .72, 1))) : off.clone().add(ball(3.5 + 4.5 * random())), P = [p.clone()]; const len = own ? .2 : .13; let hit = -1;
      for (let j = 0; j < 170; j++) { flow(p, t2); p.addScaledVector(t2.normalize(), .045); if (j % 3 === 2) P.push(p.clone()); hit = Q.findIndex(q => q.p.distanceTo(p) < .11 + q.m * .03); if (hit >= 0) break; }
      if (P.length < 7) continue; let b = hit >= 0 ? Q[hit].b : -1; if (b < 0) { let d = 1e9; for (const q of Q) { const e = q.p.distanceTo(p) / sqrt(q.m); if (e < d) { d = e; b = q.b; } } } if (own && b) { if (random() < .7) continue; } const c = COL[b], w = .5 + .9 * random(), dim = b ? .42 : 1; // 우리 골짜기의 물길은 금빛, 남의 골짜기는 푸르고 붉다
      const curve = new THREE.CatmullRomCurve3(P), S = curve.getPoints(seg); for (let j = 0; j < seg; j++) LN.set(k++, S[j], S[j + 1], c[0] * dim, c[1] * dim, c[2] * dim, w * (1 + .8 * j / seg)); ends.push({ curve, b }); i++;
    } while (k < nS * seg) LN.set(k++, O, O, 0, 0, 0, 0); LN.flush();
    // 물길을 따라 떠내려가는 은하들
    const nG = low ? 340 : 620, gal3 = makeGalaxies(st, K, nG, atlas, { steps: 4 }), F = Array.from({ length: nG }, (_, i) => { const e = ends[floor(random() * ends.length)], old = random() < .4; return { e, k: random(), w: .012 + .02 * random(), o: ball(.16 * random()), i, old, r: .022 + .04 * random() ** 3 }; }); F.forEach(o => gal3.set(o.i, O, o.r, new THREE.Quaternion().random(), o.old ? 11 : floor(random() * 10), random() * 6, 1.1, o.old ? OLD : [.35, .1, .7, 1.4], o.old ? RED : BLUE)); gal3.all();
    const knots = K.stars(st, Q.length, { spike: 0, gain: .2 }), uQ = { value: Q.map(q => new THREE.Vector4(q.p.x, q.p.y, q.p.z, q.m)) };
    dots(st, low ? 5200 : 10000, `int j=int(h.x*${Q.length}.);vec4 q=uQ[j];vec3 d=normalize(h33(vec3(h.y*811.,h.z*97.,h.w*53.))*2.-1.);float r=pow(h.w,2.2)*(.35+.75*sqrt(q.w));d.y*=.7;float t=uT*.06/(r+.12);d.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*d.xz;p=q.xyz+d*r;s=.016+.012*h.y;c=mix(vec3(1.3,.85,.5),vec3(.6,.75,1.4),h.z);a=.55*exp(-r*1.2);`, { u: { uQ }, def: `uniform vec4 uQ[${Q.length}];` });
    dots(st, low ? 4200 : 8000, 'p=uO+(h.xyz*2.-1.)*vec3(8.,8.,8.);float n=vn(p*1.1+3.)*.6+vn(p*2.3)*.4;s=.014+.012*h.w;c=mix(vec3(.5,.6,1.2),vec3(1.1,.8,.6),h.w);a=.75*smoothstep(.52,.68,n)*smoothstep(8.,5.,length(p-uO));', { u: { uO: { value: off } }, def: 'uniform vec3 uO;' });
    // 우리 골짜기의 테두리. 물이 양쪽으로 갈라지는 능선
    const mid = new THREE.Group(), uZ = { value: 1 }; mid.position.copy(off); st.g.add(mid);
    K.fog(st, 7.2, { p: mid, steps: low ? 22 : 32, u: { uQ, uZ, uO: { value: off } }, def: `uniform vec4 uQ[${Q.length}];uniform vec3 uO;uniform float uZ;`, frag: `vec3 g=p+uO;vec4 w=texture(uN,p*.05/uZ+.37),m=texture(uN,p*.21/uZ+w.xyz*.3);float s=0.;for(int j=0;j<8;j++){vec3 v=g-uQ[j].xyz+(m.xyz-.5)*.5;s+=uQ[j].w/(dot(v,v)*6.+.35);}e=mix(vec3(.5,.16,.05),vec3(1.2,.66,.3),smoothstep(.2,2.2,s))*max(s*(.3+m.r)-.12,0.)*.075;float oth=0.;for(int j=8;j<${Q.length};j++){vec3 v=g-uQ[j].xyz+(m.xyz-.5)*.6;oth+=uQ[j].w/(dot(v,v)*5.+.5);}e+=vec3(.16,.2,.75)*max(oth*(.3+m.r)-.1,0.)*.06;
float r=length(p*vec3(1.,1.3,1.))/uZ,R=4.5+(w.r-.5)*3.4,k=(r-R)*1.9;e+=vec3(1.1,.36,.1)*exp(-k*k)*.022*(.25+1.5*m.r*m.r);` });
    let ex = -1; st.act = () => { if (ex < 0) { ex = 0; M.on?.('stretch'); } }; st.tags = [{ p: V(), ko: real ? '우리은하' : M.uni.star + ' 은하', home: 1 }, ...Q.filter(q => q.ko).map(q => ({ p: q.p.clone(), p0: q.p, ko: q.ko, big: q.m }))];
    return (dt, t) => {
      if (ex >= 0) { ex += dt; if (ex > 9) ex = -1; } const z = 1 + 1.15 * (ex < 0 ? 0 : smooth(0, 5.5, ex) * (1 - smooth(7.4, 9, ex))); uB.value = z - 1; st.zoom = z;
      Q.forEach((q, i) => { t1.copy(q.p).sub(off).multiplyScalar(z).add(off); uQ.value[i].set(t1.x, t1.y, t1.z, q.m); knots.set(i, t1, .07 + .05 * sqrt(q.m), q.b ? [1, .75, .7] : [1.3, .95, .6], .5 + .1 * sin(t * 1.3 + i)); st.tags.find(o => o.p0 === q.p)?.p.copy(t1); }); knots.flush(); LN.m.scale.setScalar(z); LN.m.material.uniforms.uW.value = .012 / pow(z, 1.3); LN.m.position.copy(off).multiplyScalar(1 - z); uZ.value = z; st.tags[0].p.copy(off).multiplyScalar(1 - z);
      for (const o of F) { o.k += o.w * dt * (2 - z * .8); if (o.k > 1) { o.k = 0; o.e = ends[floor(random() * ends.length)]; } o.e.curve.getPoint(o.k, t1).addScaledVector(o.o, 1 - o.k * .7).sub(off).multiplyScalar(z).add(off); gal3.pos.setXYZ(o.i, t1.x, t1.y, t1.z); } gal3.flush();
    };
  }

  // --- 우주 거대 구조: 직접 계산한 입자 26만 개의 중력 붕괴 ---
  // 그림 한 장에 입자마다 처음 자리에서 옮겨 간 거리가 적혀 있다(상자 한 변 11억 광년). 옮겨 간 만큼을 줄이면 옛 우주가 된다
  const SIM = { n: 64, amp: 2 * 24.369 / 240, tex: { value: null }, den: { value: null }, off: { value: V() }, peaks: [], ok: false }; {
    const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'), n = SIM.n, k = n * n * n; c.width = c.height = 512; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, 512, 512).data, t = new THREE.DataTexture(new Uint8Array(D.buffer), 512, 512); t.needsUpdate = true; SIM.tex.value = t;
      const rho = new Float32Array(k), w = v => (v % n + n) % n; for (let ix = 0; ix < n; ix++) for (let iy = 0; iy < n; iy++) for (let iz = 0; iz < n; iz++) { const o = 4 * ((iy + (ix >> 3) * n) * 512 + iz + (ix & 7) * n), a = [ix, iy, iz].map((q, j) => q + (D[o + j] / 255 - .5) * SIM.amp * n), f = a.map(floor), g = a.map((q, j) => q - f[j]); for (let b = 0; b < 8; b++) { const i = b & 1, j = b >> 1 & 1, l = b >> 2; rho[w(f[0] + i) + n * (w(f[1] + j) + n * w(f[2] + l))] += (i ? g[0] : 1 - g[0]) * (j ? g[1] : 1 - g[1]) * (l ? g[2] : 1 - g[2]); } }
      const u8 = new Uint8Array(k); for (let i = 0; i < k; i++) u8[i] = 255 * min(1, pow(rho[i] / 40, .4)); const v = new THREE.Data3DTexture(u8, n, n, n); v.format = THREE.RedFormat; v.type = THREE.UnsignedByteType; v.minFilter = v.magFilter = THREE.LinearFilter; v.wrapS = v.wrapT = v.wrapR = THREE.RepeatWrapping; v.unpackAlignment = 1; v.needsUpdate = true; SIM.den.value = v;
      // 가장 빽빽한 곳들. 은하단이 되는 매듭이다
      const P = []; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) { const r = rho[q + n * (y + n * z)]; if (r > 14) P.push([r, (q + .5) / n, (y + .5) / n, (z + .5) / n]); } P.sort((a, b) => b[0] - a[0]); const near = (a, b) => hypot(...[1, 2, 3].map(j => { const d = abs(a[j] - b[j]); return min(d, 1 - d); })), pick = []; for (const a of P) { if (pick.every(b => near(a, b) > .07)) pick.push(a); if (pick.length > 90) break; } SIM.peaks = pick;
      let best = pick[0], bs = -1; for (const a of pick.slice(0, 14)) { const v2 = pick.reduce((v3, b) => v3 + (near(a, b) < .24 ? sqrt(b[0]) : 0), 0); if (v2 > bs) { bs = v2; best = a; } } SIM.off.value.set(.5 - best[1], .5 - best[2], .5 - best[3]); SIM.rho = (x, y, z) => { const f = [x, y, z].map((q, j) => floor(((q - SIM.off.value.getComponent(j)) % 1 + 1) % 1 * n)); return rho[f[0] + n * (f[1] + n * f[2])]; }; SIM.ok = true;
    }; im.src = webUrl;
  }
  // 점 번호에서 지금 자리를 구한다. 처음에 고르게 퍼진 자리를 잡고, 둘레 여덟 입자가 옮겨 간 거리를 섞어 막과 실이 끊기지 않게 한다. g 는 구조가 자란 정도(0 처음, 1 지금)
  const PART = /* glsl */`precision highp sampler3D;precision highp sampler2D;uniform sampler2D uQ;uniform sampler3D uDen;uniform vec3 uOf;const float AMP=${SIM.amp.toFixed(6)};
vec3 mv(ivec3 i){i&=63;return texelFetch(uQ,ivec2(i.z+(i.x%8)*64,i.y+(i.x/8)*64),0).rgb-.5;}
vec3 lag(int id,out vec3 dq){vec3 q=vec3(uvec3(uint(id)+1u)*uvec3(3518319153u,2882110345u,2360945575u))/4294967296.*64.,f=fract(q);ivec3 i=ivec3(q);ivec2 e=ivec2(0,1);dq=AMP*mix(mix(mix(mv(i),mv(i+e.xxy),f.z),mix(mv(i+e.xyx),mv(i+e.xyy),f.z),f.y),mix(mix(mv(i+e.yxx),mv(i+e.yxy),f.z),mix(mv(i+e.yyx),mv(i+e.yyy),f.z),f.y),f.x);return (q+.5)/64.+uOf;}
vec3 part(int id,float g){vec3 d,q=lag(id,d);return fract(q+d*g);}
float dens(vec3 x){return texture(uDen,x+.5-uOf).r;}`;
  const simU = { uQ: SIM.tex, uDen: SIM.den, uOf: SIM.off };
  // 우주의 나이(억 년)와 크기(지금이 1)
  const ageOf = a => 116 * Math.asinh(1.492 * pow(a, 1.5)), num = x => x >= 100 ? Math.round(x / 10) * 10 + '' : x >= 10 ? Math.round(x) + '' : x >= 1 ? (Math.round(x * 10) / 10) + '' : '', old = y => y >= 1 ? `${num(y)}억 년` : y >= .1 ? `${Math.round(y * 10)}천만 년` : `${Math.round(y * 100)}백만 년`;
  function weave(st) {
    const { dots } = K, S = 11.3, uS = { value: S }, uG = { value: 1 }, ready = { value: SIM.ok ? 1 : 0 }, u = { ...simU, uS, uG, uOn: ready };
    const n = low ? 150000 : 300000, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(n), 1)); geo.boundingSphere = new THREE.Sphere(V(), 1e3);
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uPx: PX, uA: st.uA, ...u }, vertexShader: NOISE + PART + `uniform float uT,uPx,uA,uS,uG,uOn;varying vec3 vC;void main(){vec3 x=part(gl_VertexID,uG)-.5;float d=mix(.24,dens(x),smoothstep(.15,.95,uG)),r=length(x)*2.,tw=fract(float(gl_VertexID)*.61803);
vec3 c=mix(vec3(.09,.13,.55),vec3(.5,.26,1.05),smoothstep(.1,.36,d));c=mix(c,vec3(1.35,.62,.42),smoothstep(.36,.62,d));c=mix(c,vec3(1.7,1.3,.95),smoothstep(.62,.95,d));float a=(.03+3.6*pow(d,1.9)*mix(1.,.22,smoothstep(.42,.85,d)))*smoothstep(1.,.74,r)*uOn*uA;a*=1.+.35*sin(uT*(1.+3.*tw)+tw*90.)*step(.9,tw);
vec4 v=modelViewMatrix*vec4(x*uS,1.);float z=-v.z;gl_PointSize=clamp((.011+.022*d)*(1.+step(.985,tw)*1.6)*length(modelMatrix[0].xyz)*uPx/z,1.,uPx*.04);float sl=(z-length(modelViewMatrix[3].xyz))/(2.6*length(modelMatrix[0].xyz));vC=c*a*smoothstep(.4,3.,z)*(.16+1.1*exp(-sl*sl))*${low ? '1.2' : '.75'};gl_Position=a<.002?vec4(9.,9.,9.,1.):projectionMatrix*v;}`, fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-r*r*2.2)*step(r,1.),1.);}' })); pts.frustumCulled = false; pts.renderOrder = 4; st.g.add(pts);
    K.fog(st, 5.6, { steps: low ? 30 : 46, u, def: 'uniform sampler3D uDen;uniform vec3 uOf;uniform float uS,uG,uOn;', frag: `vec3 x=p/uS+.5-uOf;float d=texture(uDen,x).r,m=texture(uN,p*.36+vec3(uT*.004)).r;d=mix(.2,d*(.8+.4*m),smoothstep(.1,1.,uG));float r=length(p)/5.6;d*=smoothstep(1.,.7,r);e=(mix(vec3(.05,.07,.4),vec3(.42,.16,.85),smoothstep(.2,.46,d))*pow(d,2.4)*1.1+vec3(1.3,.55,.3)*pow(max(d-.42,0.)*1.6,2.)*2.4)*uOn*.5;` });
    // 필라멘트를 따라 매듭으로 흘러드는 은하
    dots(st, low ? 2200 : 4200, 'float f=fract(uT*(.035+.05*h.y)+h.z);vec3 x=part(int(h.x*9e6),uG*(.52+.48*f))-.5;p=x*uS;float d=dens(x);s=.03+.035*h.w;c=mix(vec3(.8,.85,1.5),vec3(1.6,1.05,.6),f);a=sin(f*3.14159)*.85*smoothstep(.2,.5,d)*smoothstep(1.,.75,length(x)*2.)*uOn;', { u, def: PART + 'uniform float uS,uG,uOn;', soft: 4 });
    const nN = 60, node = K.stars(st, nN, { spike: 0, gain: .34 }), fx = st.fx = K.sparks(st, 500); let N = null; const tag = (ko, x) => ({ p: x, ko, big: .3 }); st.tags = [];
    const find = () => { // 이름표를 붙일 곳을 찾는다. 매듭, 매듭을 잇는 줄기, 텅 빈 곳
      const o = SIM.off.value, wrap = v => v.set(...v.toArray().map(q => ((q % 1) + 1) % 1 - .5)); N = SIM.peaks.map(([r, x, y, z]) => ({ r, p: wrap(V(x, y, z).add(o)) })).filter(q => q.p.length() < .46).slice(0, nN); const A = N.find(q => q.p.length() < .2) ?? N[0], f = SIM.rho; let fil = null, fs = 0, wall = null, ws = 0, hole = null, hs = 1e9;
      for (let i = 0; i < 5000; i++) { const x = ball(.42 * pow(random(), .5)), d = f(x.x + .5, x.y + .5, x.z + .5); if (d > 3 && d < 9 && x.distanceTo(A.p) > .1) { const near = N.reduce((m, q) => min(m, q.p.distanceTo(x)), 9), v = d * smooth(.05, .1, near) * (1 - x.length()); if (v > fs) { fs = v; fil = x; } } }
      for (let i = 0; i < 700; i++) { const x = ball(.36 * pow(random(), .5)); let v = 0, w = 0; for (let j = 0; j < 24; j++) { t1.copy(x).add(ball(.075)); v += min(6, f(t1.x + .5, t1.y + .5, t1.z + .5)); } w = v; if (v < hs) { hs = v; hole = x; } if (w > ws && (!fil || x.distanceTo(fil) > .16) && x.distanceTo(A.p) > .16) { ws = w; wall = x; } }
      st.tags = [tag('은하단이 모인 매듭', A.p.clone().multiplyScalar(S)), fil && tag('필라멘트', fil.multiplyScalar(S)), wall && tag('장성', wall.multiplyScalar(S)), hole && tag('보이드', hole.multiplyScalar(S))].filter(Boolean);
    };
    let go = -1, seen = false; const LEN = 9; st.act = () => { go = 0; M.on?.('seed'); };
    st.note = () => { if (go < 0) return null; const g = uG.value, a = g * (.78 + .22 * g ** 3); return go < LEN ? `빅뱅 뒤 ${old(ageOf(max(a, .035)))}` : '빅뱅 뒤 138억 년, 지금'; };
    return (dt, t, a) => {
      if (SIM.ok && !N) find(); ready.value += ((SIM.ok ? 1 : 0) - ready.value) * min(1, dt * 3); if (go >= 0) { go += dt; if (go > LEN + 2.5) go = -1; } const k = go < 0 ? 1 : clamp((go - .5) / (LEN - .5)); uG.value = go < 0 ? 1 : .03 + .97 * pow(k, 1.35);
      if (N) { N.forEach((q, i) => node.set(i, t1.copy(q.p).multiplyScalar(S), .05 + .03 * pow(q.r / 40, .3), i % 3 ? [1.3, .85, .55] : [1.1, 1, 1.2], smooth(.45, 1, uG.value) * (.6 + .15 * sin(t * 1.4 + i * 2)) * smooth(.47, .36, q.p.length()))); node.flush(); if (uG.value > .6 && random() < dt * 2.4) { const q = N[floor(random() * N.length)]; fx.emit(t1.copy(q.p).multiplyScalar(S).add(ball(.12)), O, random() < .5 ? [1.6, 1.8, 3] : [2.6, 1.7, .9], .9, .16); } }
    };
  }

  // --- 관측 가능한 우주: 멀수록 옛날이다. 그리고 빅뱅에서 먼 미래까지 공간이 늘어난다 ---
  function whole(st) {
    const { dots } = K, B = 2.3, bg = new THREE.Group(), uK = { value: 1 }, uW = { value: new THREE.Vector4(1, 0, 0, 1) }, uH = { value: new THREE.Vector4(0, 0, 0, 0) }, uOn = { value: 0 }, u = { ...simU, uK, uW, uH, uOn }, D0 = 'uniform vec4 uW,uH;uniform float uK,uOn;'; st.g.add(bg);
    // uW: 구조가 자란 정도, 첫 별, 먼 미래, 빛의 옛 모습(1 이면 멀수록 옛날) / uH: 플라스마의 밝기, 식은 정도, 새어 나온 빛의 반지름, 그 밝기
    K.fog(st, B * 1.12, { p: bg, steps: low ? 34 : 52, u, def: 'uniform sampler3D uDen;uniform vec3 uOf;' + D0, frag: `float r=length(p)/${B};vec3 n=p/max(length(p),.01);vec4 w=texture(uN,p*.3+.2),m=texture(uN,p*.95+w.xyz*.3);float front=smoothstep(-.1,.55,dot(n,normalize(vO)));
float d=texture(uDen,p/2.4-uOf+(m.xyz-.5)*.03).r,g=mix(uW.x,1.-smoothstep(.25,.8,r),uW.w),q=mix(.23,d,g);vec3 col=mix(vec3(.1,.14,.7),vec3(.62,.28,1.15),smoothstep(.18,.42,q));col=mix(col,vec3(1.5,.8,.42),smoothstep(.42,.72,q));col=mix(col,vec3(1.1,.2,.08),uW.w*smoothstep(.35,.8,r)*.85);
float in1=smoothstep(1.,.96,r),dark=mix(1.,smoothstep(.93,.62,r),uW.w);float sl=dot(p,normalize(vO));e+=col*(pow(q,3.)*3.4)*smoothstep(.02,.7,g)*(.2+exp(-sl*sl*1.1))*in1*dark*(1.-uW.z)*smoothstep(.02,.35,g+uW.y*.6)*uOn;
// 우주 배경 복사. 볼 수 있는 가장 먼 빛의 벽
float sh=exp(-pow((r-.985)*34.,2.));vec3 cmb=mix(vec3(.1,.26,1.1),vec3(1.5,.46,.1),smoothstep(.4,.6,texture(uN,n*1.7+.4).r*.55+texture(uN,n*4.3).r*.45));float lim=1.-abs(dot(n,normalize(vD)));e+=cmb*sh*uW.w*(1.-front)*(.1+1.1*lim*lim);
// 갓 태어난 우주의 뜨거운 플라스마와, 식은 뒤의 어두운 안개
float pl=uH.x*in1;if(pl>.001){vec4 z1=texture(uN,p*.55+m.xyz*.5+vec3(0.,uT*.16,uT*.07));vec4 z2=texture(uN,p*1.7+z1.xyz*.45-vec3(uT*.12,0.,uT*.2));float ve=pow(z2.g,3.),k=smoothstep(.42,1.05,z1.b*.6+z2.b*.55)+ve*.7;vec3 hot=mix(vec3(.55,.05,.01),vec3(1.4,.4,.07),smoothstep(0.,.42,k));hot=mix(hot,vec3(1.7,1.25,.72),smoothstep(.42,1.15,k-uH.y*.3));hot=mix(hot,hot.bgr*1.25+vec3(.05),smoothstep(1.05,1.45,uH.x)*.75);e+=hot*pl*(.16+2.1*k*k)*mix(1.,.3,uH.y);a+=pl*mix(3.6,1.1,uH.y);}
e+=vec3(.05,.08,.3)*(1.-uW.w)*(1.-uH.x)*in1*(.05+.5*m.r*m.r*w.r)*(1.-uW.x)*.3;if(uH.w>0.){float x=length(p)-uH.z;e+=vec3(1.6,.7,.25)*exp(-x*x*60.)*uH.w;}` });
    // 은하 하나하나. 계산해 둔 상자를 이어 붙여 공을 채운다
    const n = low ? 130000 : 240000, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(n), 1)); geo.boundingSphere = new THREE.Sphere(V(), 1e3);
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uPx: PX, uA: st.uA, ...u }, vertexShader: NOISE + PART + `uniform float uT,uPx,uA;${D0}varying vec3 vC;void main(){vec3 h=h33(vec3(float(gl_VertexID)*.137,3.1,7.7)),c0=floor(h*2.)-1.,dq,q0=lag(gl_VertexID,dq);float tw=fract(float(gl_VertexID)*.61803);float r0=length((fract(q0)+c0)*2.4)/${B},g=mix(uW.x,1.-smoothstep(.2,.8,r0),uW.w);vec3 x=(fract(q0+dq*g)+c0)*2.4;float r=length(x)/${B};
float d=mix(.25,texture(uDen,x/2.4-uOf).r,smoothstep(.1,.9,g));vec3 c=mix(vec3(.35,.4,1.2),vec3(1.4,.95,.62),smoothstep(.2,.6,d));c=mix(c,vec3(1.5,.3,.1),uW.w*smoothstep(.3,.8,r)*.9);float a=(.012+3.6*pow(max(d-.1,0.)*1.12,1.9)*mix(1.,.3,smoothstep(.42,.85,d)))*mix(.18,1.,smoothstep(.05,.7,g))*smoothstep(1.,.97,r)*uOn*uA;a*=mix(smoothstep(.02,.4,uW.x),smoothstep(.9,.6,r),uW.w);
// 첫 별은 푸르게 하나씩 켜지고, 먼 미래에는 은하가 붉어지며 하나씩 보이지 않게 된다
float ig=exp(-pow((uW.y-fract(h.y*57.3+h.z*13.7))*7.,2.))*step(.0001,uW.y)*step(.9,tw);c=mix(c,vec3(.7,1.1,2.4),clamp(ig,0.,1.));a+=ig*1.1*uA*step(r,.98);float lost=smoothstep(tw*.75,tw*.75+.22,uW.z);c=mix(c,vec3(1.3,.12,.03),min(1.,uW.z*1.6));a*=1.-lost*step(.06,r);
vec4 v=modelViewMatrix*vec4(x,1.);float z=-v.z;float sl=(z-length(modelViewMatrix[3].xyz))/(1.15*length(modelMatrix[0].xyz));gl_PointSize=clamp((.012+.016*d+.02*ig)*uPx/z,1.,uPx*.03);vC=c*a*(.2+exp(-sl*sl))*${low ? '1.25' : '.75'}*smoothstep(.3,2.,z);gl_Position=a<.002?vec4(9.,9.,9.,1.):projectionMatrix*v;}`, fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-r*r*2.2)*step(r,1.),1.);}' })); pts.frustumCulled = false; pts.renderOrder = 4; bg.add(pts);
    // 공간에 그은 눈금. 은하는 눈금 위에 가만히 있고 눈금 사이가 벌어진다
    const M1 = 3, GL = []; for (let a = 0; a < 3; a++) for (let i = -M1; i <= M1; i++) for (let j = -M1; j <= M1; j++) { const y = i / M1 * .92, z = j / M1 * .92, w = 1 - y * y - z * z; if (w <= .02) continue; const x = sqrt(w), P = V(), Q = V(); P.setComponent(a, -x * B).setComponent((a + 1) % 3, y * B).setComponent((a + 2) % 3, z * B); Q.copy(P).setComponent(a, x * B); GL.push([P, Q]); }
    const net = K.lines(st, GL.length, '#ffc873', .007, { p: bg }), rim = K.lines(st, 96 * 2, '#ffd9a0', .012, { p: bg }); GL.forEach(([P, Q], i) => net.set(i, P, Q)); net.flush();
    // 멀리서 오는 빛. 오는 동안 공간이 늘어나 물결이 길어지고 붉어진다
    const nR = 9, per = low ? 260 : 420, RAY = Array.from({ length: nR }, (_, i) => ball(1).multiply(t1.set(1, .9, 1)).normalize()); dots(st, nR * per, `int j=gl_VertexID/${per};float s0=float(gl_VertexID%${per})/${per}.,k=fract(uT*.075+float(j)*.37),y=k-s0*.3;vec3 d=uD[j],n1=normalize(cross(d,vec3(.2,1.,.3)));float R=(1.-y)*.93,ph=-34.*log(.09+y);p=d*R*${B}+n1*sin(ph)*(.045+.06*y);s=.026;c=mix(vec3(.5,.7,2.),vec3(1.7,.35,.12),smoothstep(.05,.95,y));a=step(0.,y)*smoothstep(0.,.1,s0)*smoothstep(1.,.8,s0)*smoothstep(1.,.93,k)*.95*uL;`, { u: { uD: { value: RAY }, uL: { value: 1 } }, def: `uniform vec3 uD[${nR}];uniform float uL;`, p: bg });
    // 지평선 너머. 볼 수 없을 뿐 우주는 이어진다
    dots(st, low ? 1500 : 3000, `vec3 d=normalize(h.xyz*2.-1.+1e-3);float r=1.04+1.5*h.w;p=d*r*${B};float n=vn(p*1.9)*.6+vn(p*4.1)*.4;s=.026+.02*h.y;c=vec3(.5,.45,1.);a=1.1*smoothstep(.5,.66,n)*smoothstep(2.4,1.2,r)*uW.w;`, { u, def: D0 });
    const core = K.stars(st, 2, { spike: 1.6, gain: 1 }), fx = st.fx = K.sparks(st, 900);
    // 줄거리: [초, 화면에 그리는 크기, 구조, 첫 별, 먼 미래, 옛 모습, 플라스마, 식은 정도]
    const KEY = [[0, 1, 1, 0, 0, 1, 0, 0], [1, .26, .4, 0, 0, .1, 0, 0], [1.5, .03, 0, 0, 0, 0, 1, 0], [1.9, .2, 0, 0, 0, 0, 1.2, 0], [4.4, .5, 0, 0, 0, 0, .5, 1], [6, .56, 0, 0, 0, 0, 0, 1], [6.6, .58, .03, .02, 0, 0, 0, 1], [8.4, .7, .2, .75, 0, 0, 0, 1], [9.6, .78, .45, 1.2, 0, 0, 0, 1], [12.6, 1, 1, 1.4, 0, 0, 0, 1], [14, 1.03, 1, 1.4, 0, 0, 0, 1], [17.4, 1.75, 1, 1.4, .5, 0, 0, 1], [20, 4.2, 1, 1.4, 1, 0, 0, 1], [21.4, 5.4, 1, 1.4, 1.05, 0, 0, 1], [22.4, 1, 1, 0, 0, .7, 0, 0], [23, 1, 1, 0, 0, 1, 0, 0]], END = 23; M.fire = { k: 0, t: 0 };
    const at = x => { let i = 0; while (i < KEY.length - 2 && x > KEY[i + 1][0]) i++; const a = KEY[i], b = KEY[i + 1], k = smooth(0, 1, (x - a[0]) / (b[0] - a[0])) * .45 + clamp((x - a[0]) / (b[0] - a[0])) * .55; return a.map((v, j) => j === 1 ? v * pow(b[1] / v, k) : v + (b[j] - v) * k); };
    // 라벨에 적을 진짜 크기와 시각
    const say = x => x < 1.5 ? '시간을 거슬러 갑니다' : x < 2.4 ? '빅뱅, 온 우주가 한 점보다 뜨겁습니다' : x < 3.4 ? '빅뱅 뒤 3분, 첫 원자핵이 만들어집니다' : x < 5.1 ? '빅뱅 뒤 38만 년, 지금의 1100분의 1. 빛이 풀려납니다' : x < 6.9 ? '빅뱅 뒤 1억 년까지, 별 하나 없는 어둠' : x < 12.6 ? (() => { const a = .052 * pow(1 / .052, clamp((x - 6.9) / 5.7)); return `빅뱅 뒤 ${old(ageOf(a))}, 지금의 ${a < .1 ? Math.round(1 / a) + '분의 1' : (Math.round(a * 10) / 10) + '배'}`; })() : x < 14 ? '빅뱅 뒤 138억 년, 지금' : x < 21.6 ? (() => { const y = 138 + pow(clamp((x - 14) / 6.4), 1.6) * 1360, a = pow(Math.sinh(y / 116) / 1.492, 2 / 3); return `${num(y - 138) || '1'}억 년 뒤, ${a > 100 ? Math.round(a / 100) * 100 + '배' : a.toFixed(a < 10 ? 1 : 0) + '배'}로 늘어납니다`; })() : '다시 지금으로';
    let go = -1, first = true, bang = 0, idle = 0; st.act = () => { go = 0; bang = 0; M.on?.('rewind'); }; st.note = () => go < 0 ? null : say(go); st.long = END; st.playing = () => go >= 0;
    st.tags = [{ p: V(), ko: real0() + ', 바로 여기', home: 1 }, { p: V(0, B * 1.02, 0), get ko() { return go < 0 ? '볼 수 있는 가장 먼 빛, 465억 광년' : ''; }, big: 1 }];
    return (dt, t, a) => {
      if (a > .9 && first && !M.busy) { idle += dt; if (idle > 1.6) { first = false; st.act(); } } if (go >= 0) { const g0 = go; go += dt; if (!bang && go > 1.5) { bang = 1; M.on?.('bang'); M.jolt(1.3); fx.pop(O, 420, [1.5, 1.1, .7], 3.4, 1.8, .035); } if (g0 < 4.7 && go >= 4.7) M.on?.('cmb'); if (g0 < 7.6 && go >= 7.6) M.on?.('firststar'); if (g0 < 12.6 && go >= 12.6) M.on?.('now'); if (g0 < 14.6 && go >= 14.6) M.on?.('rip'); if (go > END) { go = -1; M.on?.('back'); } }
      const [, k, g, s, f, lc, pl, cool] = go < 0 ? KEY[0] : at(go); uOn.value += ((SIM.ok ? 1 : 0) - uOn.value) * min(1, dt * 3); uK.value = k; bg.scale.setScalar(k); uW.value.set(g, s, f, lc); const out = go > 4.5 && go < 6.4 ? (go - 4.5) * 2.6 : 0; uH.value.set(pl, cool, .4 * B + out, out ? smooth(6.4, 5, go) * .5 : 0);
      const gr = go < 0 ? .012 : (.012 + .035 * smooth(3, 6, go)) * (1 - smooth(20.4, 21.4, go) * .7); net.m.material.uniforms.uC.value.setRGB(1, .62, .28).multiplyScalar(gr); net.m.material.uniforms.uW.value = .018 / k;
      const fl = go < 0 ? 0 : exp(-(((go - 1.55) / .16) ** 2)); M.fire.k = a > .3 && go > 1.55 && go < 5.6 ? 1 - smooth(4.5, 5.6, go) : 0; M.fire.t = max(0, go - 1.55) * 2.25; M.lens = go < 0 || a < .5 ? 0 : -16 * smooth(0, 1.4, go) * (1 - smooth(1.5, 1.7, go)) - 24 * smooth(3, 3.2, go) * (1 - smooth(4.4, 8.6, go)) + 14 * smooth(15, 20, go) * (1 - smooth(21.2, 22.4, go)); core.set(0, O, .03 + .5 * fl, [1.5, 1.2, .8], (go < 0 || go > 9 ? .55 : 0) + 3 * fl); core.set(1, O, .2, [1.4, 1, .6], go > 1.2 && go < 3 ? .8 * smooth(3, 1.6, go) : 0); core.flush();
      for (let i = 0; i < 96; i++) { const x = i / 96 * 6.2832, y = (i + 1) / 96 * 6.2832, q = lc * .26; t1.set(cos(x), sin(x), 0).applyQuaternion(cam.quaternion).applyQuaternion(q1.copy(st.g.quaternion).invert()).multiplyScalar(B); t2.set(cos(y), sin(y), 0).applyQuaternion(cam.quaternion).applyQuaternion(q1).multiplyScalar(B); rim.set(i, t1, t2, q, q, q); rim.set(96 + i, O, O, 0, 0, 0, 0); } rim.flush();
    };
  }
  const real0 = () => M.uni.solar ? '우리은하' : M.uni.star + ' 은하';

  // --- 단계 ---
  const L = [
    { ko: '태양계', e: 13.2, sub: '', view: [.3, .6] },
    { ko: '이웃 별', view: [.6, .3], e: 17.5, sub: '가장 가까운 별들의 실제 자리입니다. 별은 붙박이가 아니라 저마다 다른 쪽으로 흘러갑니다', act: '빛 보내기', make: near, R: 60, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '별의 요람', view: [.9, .28], e: 19.3, sub: '초신성 열다섯 개쯤이 불어 낸 거품입니다. 껍데기에서 별이 태어나고, 태양은 지금 그 속을 지나갑니다', act: '초신성 터뜨리기', make: cradle, R: 45, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '우리은하', view: [.5, .62], e: 21.35, sub: '별 천억 개 이상이 막대와 나선팔을 이루어 돕니다. 우리는 가장자리로 반쯤 나간 작은 팔에 있습니다', act: '블랙홀 깨우기', make: milky, off: V(1.356, 0, 0), R: 45, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '국부은하군', view: [.5, 1.02], e: 22.7, sub: '우리은하와 안드로메다가 이끄는 작은 무리입니다. 둘은 서로에게 다가가고 있고, 하나가 될 확률은 절반쯤입니다', act: '안드로메다 당기기', make: group, off: gal(.712, 41.269, 2.52), R: 5.08, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '처녀자리 은하단', view: [.225, .041], e: 23.2, sub: '은하 천삼백 개쯤이 서로의 중력에 묶여 벌떼처럼 엇갈립니다. 은하들 사이는 수천만 도의 가스로 차 있습니다', act: '은하 던져 넣기', make: cluster, off: sgal(12.514, 12.391, 34.5), rot: SG, R: 3.16, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '처녀자리 초은하단', view: [.9, .5], e: 24.06, sub: '은하군과 은하단 백여 개가 납작하게 모였습니다. 무리마다 저희끼리 돌면서 가장 무거운 은하단 쪽으로 흐릅니다', act: '암흑물질 비추기', make: local, off: sgal(12.514, 12.391, 54 * .0888 * .55), rot: SG, R: 7.2, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '라니아케아 초은하단', view: [2.4, .42], e: 24.7, sub: '하와이 말로 헤아릴 수 없는 하늘입니다. 은하 십만 개가 한 골짜기로 흘러들고, 우리은하도 그 물길 위에 있습니다', act: '우주 팽창 더하기', make: basin, off: sgal(15.4, -52, 150 / 49.6), rot: SG, R: 4.4, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '우주 거대 구조', view: [.6, .3], e: 25.02, sub: '은하단은 매듭이고 필라멘트가 그 사이를 잇습니다. 납작하게 모인 곳은 장성, 텅 빈 곳은 보이드입니다', act: '처음부터 자라게 하기', make: weave, R: 2, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '관측 가능한 우주', view: [.4, .24], e: 27.31, sub: '멀리 볼수록 옛날입니다. 맨 끝에는 빅뱅 뒤 38만 년에 풀려난 빛이 벽처럼 둘러 있습니다', act: '우주 팽창 보기', make: whole, R: 50, bg: ['#0a0c1c', '#05060f', '#020206'] },
  ];
  M.use(L, (A, B, k, q) => { deep.uA.value = smooth(2.5, 3.1, q) * (1 - smooth(8.4, 9.1, q)); deep.g.visible = deep.uA.value > .004; }); M.prep = () => { let on = false; for (const i of L.keys()) { const s = M.live(i); if (s?.fogs && s.g.visible) on = true; } fog.draw(renderer, on); };
  return M;
}
