// 디딘 자리. 발자국이 남고, 마른 흙과 눈가루가 튀고, 물에는 파문이 번지고, 무거운 몸은 땅을 울린다.
// 공기가 없는 곳에서는 먼지가 떠다니지 않고 포물선을 그리며 떨어지고, 발자국도 지워지지 않는다
import * as THREE from 'three';

const { max, min, cos, sin, random } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PRINTS = 1500, GRAINS = 520, RINGS = 48, FAR = 44;

// soft: 자국이 패는 깊이, dust: 튀는 가루의 양, tint: 가루의 빛깔, g: 지구의 몇 배로 당기는가, air: 공기가 있는가, sea(): 물의 높이
export function makeSteps({ root, T, K, H, px, fog, soft, dust, tint, g, air, sea, eye }) {
  const S = { boom: 0 }, up = V(0, 1, 0), n = V(), p = V(), o = V(), s3 = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), add = (m, r) => { m.frustumCulled = false; m.renderOrder = r; root.add(m); return m; }, put = (a, i, v) => { a.array.set(v, i * a.itemSize); a.addUpdateRange(i * a.itemSize, a.itemSize); a.needsUpdate = true; };
  // 땅이나 물에 붙는 판 여럿. a.x 는 생긴 때
  const flat = (N, r, o) => { const b = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-1e4), 4).setUsage(THREE.DynamicDrawUsage); b.setAttribute('a', a); const m = add(new THREE.InstancedMesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...o }), N), r); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.array.fill(0); let i = 0; return (M, v) => { put(m.instanceMatrix, i, M.elements); put(a, i, v); i = (i + 1) % N; }; };
  // 발자국: 바닥의 빛깔에 곱해 팬 자국을 만든다. 해 쪽 벽은 그늘지고 맞은쪽 턱은 밝다
  const mark = soft > 0 && flat(PRINTS, 1, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -24, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, uniforms: { uT: T, uD: { value: K.lightD }, uK: { value: soft }, uLast: { value: air ? 70 : 1e6 }, uF: { value: fog }, uL: { value: K.lightC } },
    vertexShader: 'attribute vec4 a;varying vec2 vU;varying vec4 vA;varying vec3 vL;varying float vD;uniform vec3 uD;void main(){vU=position.xz;vA=a;mat3 r=mat3(instanceMatrix);vL=vec3(dot(uD,normalize(r[0])),0.,dot(uD,normalize(r[2])));vec4 v=viewMatrix*instanceMatrix*vec4(position,1.);vD=length(v.xyz);gl_Position=projectionMatrix*v;}',
    fragmentShader: `varying vec2 vU;varying vec4 vA;varying vec3 vL;varying float vD;uniform float uT,uK,uLast,uF;uniform vec3 uL;
float el(vec2 p,vec2 c,vec2 r){p=(p-c)/r;return length(p)-1.;}
float sole(vec2 p,float k){
 if(k<.5)return el(p,vec2(0.),vec2(.78,.8));
 if(k<1.5){vec2 q=vec2(abs(p.x)-.3-.08*p.y,p.y);return el(q,vec2(0.),vec2(.24-.08*q.y,.8));}
 if(k<2.5){float d=el(p,vec2(0.,-.24),vec2(.44,.4));for(int i=0;i<4;i++){float x=float(i)-1.5;d=min(d,el(p,vec2(x*.36,.42-.1*x*x),vec2(.17,.23)));}return d;}
 if(k<3.5)return min(el(p,vec2(0.,.28),vec2(.42,.55)),min(el(p,vec2(0.,-.58),vec2(.34,.34)),el(p,vec2(-.02,-.2),vec2(.3,.5))));
 float d=min(el(p,vec2(0.,-.3),vec2(.34,.36)),el(p,vec2(0.,.4),vec2(.19,.56)));vec2 q=vec2(abs(p.x)-.42,p.y-.2);q=mat2(.86,.5,-.5,.86)*q;return min(d,el(q,vec2(0.),vec2(.17,.52)));}
void main(){float age=uT-vA.x,k=uK*vA.y*smoothstep(uLast,uLast*.55,age)*smoothstep(0.,.05,age)*exp(-vD*vD*uF*uF)*smoothstep(${FAR}.,24.,vD);if(k<.01||age<0.)discard;
 float e=.07,d=sole(vU,vA.z),dx=sole(vU+vec2(e,0.),vA.z)-d,dy=sole(vU+vec2(0.,e),vA.z)-d;vec2 g=normalize(vec2(dx,dy)+1e-5);
 float pit=smoothstep(.12,-.1,d),rim=smoothstep(0.,.16,d)*smoothstep(.62,.2,d),wall=smoothstep(-.42,-.04,d)*pit,li=dot(g,vL.xz),day=min(1.,dot(uL,vec3(.33)));
 float f=1.-k*(.34*pit+.5*wall*max(li,0.)*day)+k*(.5*wall*max(-li,0.)+.3*rim*(.35+max(li,0.)))*day;gl_FragColor=vec4(vec3(f),1.);}` });
  // 물을 디디면 파문이 번진다. 멀리 갈수록 낮고 넓게 퍼진다
  const ring = sea && flat(RINGS, 4, { blending: THREE.AdditiveBlending, uniforms: { uT: T, uC: { value: K.hor }, uL: { value: K.lev }, uF: { value: fog } },
    vertexShader: 'attribute vec4 a;uniform float uT;varying vec2 vU;varying float vK,vD;void main(){vK=(uT-a.x)/a.z;vU=position.xz;vec4 v=viewMatrix*instanceMatrix*vec4(position*(.18+1.6*sqrt(max(vK,0.))),1.);vD=length(v.xyz);gl_Position=vK>1.?vec4(2.):projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 uC,uL;uniform float uF;varying vec2 vU;varying float vK,vD;void main(){float r=length(vU);if(r>1.||vK<0.)discard;float w=pow(max(sin(r*34.-vK*26.),0.),2.5)*smoothstep(1.,.86,r)*smoothstep(.3+.4*vK,.8,r);gl_FragColor=vec4((uC*.8+.2)*uL*w*(1.-vK)*(1.-vK)*.3*exp(-vD*vD*uF*uF),1.);}' });
  // 흙먼지와 눈가루, 물방울. 가루는 공기 속에서 곧 느려져 피어오르고, 물방울과 진공의 먼지는 던져진 그대로 날아가 떨어진다. b.w 가 음수면 물방울
  const G = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(GRAINS * 3), 3), W = new THREE.BufferAttribute(new Float32Array(GRAINS * 3), 3), B = new THREE.BufferAttribute(new Float32Array(GRAINS * 4).fill(-1e4), 4); for (const [k, a] of [['position', P], ['w', W], ['b', B]]) G.setAttribute(k, a.setUsage(THREE.DynamicDrawUsage));
  add(new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: T, uPx: px, uG: { value: 9.8 * g }, uAir: { value: air ? 1 : 0 }, uC: { value: tint }, uL: { value: K.lev }, uS: { value: K.lightC }, uFc: { value: K.fog }, uF: { value: fog } },
    vertexShader: 'attribute vec3 w;attribute vec4 b;uniform float uT,uPx,uG,uAir;varying float vA,vD,vB,vW;void main(){float t=uT-b.x,k=t/b.y;vW=step(b.w,0.);vB=max(1.-uAir,vW);vec3 p=vB<.5?position+w*(1.-exp(-4.*t))*.25+vec3(.25*t,min(.35*t,.3)-uG*.012*t*t,0.):position+w*t-vec3(0.,.5*uG*t*t,0.);vec4 v=viewMatrix*vec4(p,1.);vD=length(v.xyz);vA=t<0.||k>1.||(vB>.5&&p.y<position.y-.03)?0.:abs(b.w)*(vB<.5?(1.-k)*(1.-k):1.-k*k*k);gl_Position=projectionMatrix*v;gl_PointSize=vA<=0.?0.:clamp(b.z*(vB<.5?1.+3.2*k:mix(.24,.5,vW))*uPx/-v.z,1.,140.);}',
    fragmentShader: 'uniform vec3 uC,uL,uS,uFc;uniform float uF;varying float vA,vD,vB,vW;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(mix(mix(uC,vec3(.72,.84,.95),vW)*(uL*.5+uS*.55),uFc,1.-exp(-vD*vD*uF*uF)),mix(exp(-r*r*2.6)-.07,smoothstep(1.,.35,r),vB)*vA);}' })), 6);
  let j = 0; const grain = (x, y, z, a, b, c, life, size, k) => { put(P, j, [x, y, z]); put(W, j, [a, b, c]); put(B, j, [T.value, life, size, k]); j = (j + 1) % GRAINS; };
  // 물낯을 친 자리: 파문이 번지고 물방울이 튄다. w: 너비, v: 빠르기, fx fz: 쏠리는 쪽
  S.splash = (x, z, w, v, fx = 0, fz = 0, n = 6 + w * 20 + v * 5) => { const top = sea(); ring(m4.compose(s3.set(x, top + .012, z), q.identity(), o.setScalar(.35 + w * 3 + v * .25)), [T.value, 1, 1.5 + w * 2, 0]); for (let k = min(150, n) | 0; k--;) { const a = random() * 6.283, u = v * (.4 + random() * .6); grain(x + cos(a) * w, top, z + sin(a) * w, cos(a) * u * .7 + fx * v * .5, u * 1.5, sin(a) * u * .7 + fz * v * .5, 1.4, .03 + .05 * random() * random() + min(w, .4) * .05, -.62); } };
  // sole: [너비, 길이, 모양]. 모양은 0 둥근 발, 1 갈라진 굽, 2 발톱 달린 발, 3 사람의 신, 4 세 발가락. hard: 얼마나 세게 디뎠나
  S.land = (c, foot, hard) => {
    foot.getWorldPosition(p); if (p.distanceToSquared(eye()) > FAR * FAR) return; const s = c.s ?? 1, [w, l, kind] = c.sole, fx = sin(c.h), fz = cos(c.h), x = p.x + fx * l * .3 * s, z = p.z + fz * l * .3 * s, y = H(x, z), top = sea ? sea() : -1e9, v = .5 + hard * 1.5; if (p.y - y > l * 4 * s + .1) return;
    if (y < top - .02) return S.splash(x, z, w * s, v, fx, fz);
    if (mark) { const e = .35; q.setFromUnitVectors(up, n.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize()).multiply(q2.setFromAxisAngle(up, c.h)); mark(m4.compose(s3.set(x, y, z).addScaledVector(n, .025), q, o.set(w * s * 1.25, 1, l * s * 1.25)), [T.value, .8 + .2 * random(), kind, 0]); }
    if (dust * hard > .04) for (let k = min(air ? 10 : 22, 1 + dust * (3 + w * 14) * hard * (air ? 1 : 3)) | 0; k--;) { const a = random() * 6.283, u = random() * v, f = v * .8 * random(); grain(x + cos(a) * w * s, y + .03, z + sin(a) * w * s, cos(a) * u - fx * f, (.35 + .9 * random()) * v * (air ? 1 : 1.6), sin(a) * u - fz * f, air ? .7 + random() * .9 : 4 / g, (.07 + w * .6) * (.6 + .8 * random()) * (air ? 1 : .5), (air ? .5 : .8) * min(1, .3 + hard) * min(1, .35 + dust)); }
  };
  // 무거운 발이 땅을 울리는 세기. 멀수록 작다
  S.thud = (c, d, hard) => { if (c.r > 1.1) S.boom = max(S.boom, min(1, c.r * .5) * min(1.2, .4 + hard * .6) / (1 + (d / 10) ** 2)); };
  return S;
}
