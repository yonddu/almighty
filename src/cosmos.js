// 큰 우주. 태양계에서 바깥으로 물러나며 이웃 별, 은하, 은하단, 우주의 그물, 그리고 다른 우주들까지 간다. 단계마다 스스로 움직이고 서로 끌어당긴다.
import * as THREE from 'three';
import { NOISE } from './gfx/glsl.js';
import { bakeNoise, makeFog } from './gfx/cloud.js';
import { bakeGalaxies, makeGalaxies, KINDS, HERO, SPIRAL } from './gfx/galaxy.js';
import { SOLAR } from './universe.js';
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

  // --- 단계 ---
  const L = [
    { ko: '태양계', e: 13.2, sub: '', view: [.3, .6] },
    { ko: '이웃 별', view: [.6, .3], e: 17.5, sub: '가장 가까운 별들의 실제 자리입니다. 별은 붙박이가 아니라 저마다 다른 쪽으로 흘러갑니다', act: '빛 보내기', make: near, R: 60, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '별의 요람', view: [.9, .28], e: 19.3, sub: '초신성 열다섯 개쯤이 불어 낸 거품입니다. 껍데기에서 별이 태어나고, 태양은 지금 그 속을 지나갑니다', act: '초신성 터뜨리기', make: cradle, R: 45, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '우리은하', view: [.5, .62], e: 21.35, sub: '별 천억 개 이상이 막대와 나선팔을 이루어 돕니다. 우리는 가장자리로 반쯤 나간 작은 팔에 있습니다', act: '블랙홀 깨우기', make: milky, off: V(1.356, 0, 0), R: 45, bg: ['#0a0c1c', '#05060f', '#020206'] },
    { ko: '국부은하군', view: [.5, 1.02], e: 22.7, sub: '우리은하와 안드로메다가 이끄는 작은 무리입니다. 둘은 서로에게 다가가고 있고, 하나가 될 확률은 절반쯤입니다', act: '안드로메다 당기기', make: group, off: gal(.712, 41.269, 2.52), R: 5.08, bg: ['#0a0c1c', '#05060f', '#020206'] },
  ];
  M.use(L, () => { }); M.prep = () => { let on = false; for (const i of L.keys()) { const s = M.live(i); if (s?.fogs && s.g.visible) on = true; } fog.draw(renderer, on); };
  return M;
}
