// 빛의 거인. 메시(몸) + 입자(살결과 폭포) + 가닥(빛줄기) 세 겹이 같은 뼈대로 움직인다.
import * as THREE from 'three';
import { NOISE } from './glsl.js';
import binUrl from '../assets/giant.bin?inline';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NB = 13;
// [부모, 관절 위치]
const J = [[-1, 0, .95, 0], [0, 0, 1.1, 0], [1, 0, 1.55, 0], [1, .2, 1.47, 0], [3, .47, 1.47, 0], [4, .745, 1.47, 0], [1, -.2, 1.47, 0], [6, -.47, 1.47, 0], [7, -.745, 1.47, 0],
  [0, .088, .88, 0], [9, .092, .487, 0], [0, -.088, .88, 0], [11, -.092, .487, 0]];

const SKIN = /* glsl */`uniform mat4 uB[13];uniform float uTime,uPow,uFlow;
mat4 sk(vec3 s){return uB[int(s.x+.5)]*s.z+uB[int(s.y+.5)]*(1.-s.z);}`;
const FLOW = SKIN + /* glsl */`
vec3 wig(vec3 p,float t){return vec3(sin(p.y*9.+t*1.1+p.z*7.)+.5*sin(p.y*21.-t*1.7+p.x*11.),sin(p.x*10.+t*.9)*.6+.4*sin(p.z*17.+t*1.3),sin(p.y*8.-t*1.2+p.x*9.)+.5*sin(p.x*19.+t*1.5));}
// a: 0(피부) -> 1(사라짐)
vec3 flow(vec3 p,vec3 n,float a,vec4 r,float fall){
 vec3 q=p+n*(.004+.13*a*r.x*r.x*uFlow);q+=wig(p*1.3,uTime*.6+r.y*6.)*a*(.018+.05*a)*uFlow;
 q.y+=fall>.5?-a*a*(.32+.75*r.z)*uFlow:a*(.05+.22*r.z*r.z)*uFlow;return q;}`;

export async function makeGiant({ points = 42000, strands = 9000 } = {}) {
  const raw = atob(binUrl.slice(binUrl.indexOf(',') + 1)), buf = new ArrayBuffer(raw.length), by = new Uint8Array(buf); for (let i = 0; i < raw.length; i++) by[i] = raw.charCodeAt(i);
  const dv = new DataView(buf), nv = dv.getUint32(0, true), ni = dv.getUint32(4, true);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), sk = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { const o = 8 + i * 12; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = dv.getInt16(o + k * 2, true) / 16000; nor[i * 3 + k] = dv.getInt8(o + 6 + k) / 127; } sk[i * 3] = dv.getUint8(o + 9); sk[i * 3 + 1] = dv.getUint8(o + 10); sk[i * 3 + 2] = dv.getUint8(o + 11) / 255; }
  const idx = new Uint16Array(buf.slice(8 + nv * 12, 8 + nv * 12 + ni * 2));
  const u = { uB: { value: Array.from({ length: NB }, () => new THREE.Matrix4()) }, uTime: { value: 0 }, uPow: { value: 1 }, uFlow: { value: 1 }, uPx: { value: 1 }, uScale: { value: 1 }, uAlpha: { value: 1 }, uFogA: { value: 0 }, uFogC: { value: new THREE.Color() } };
  const g = new THREE.Group();
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('sk', new THREE.BufferAttribute(sk, 3)); mg.setIndex(new THREE.BufferAttribute(idx, 1));
  const vs = 'attribute vec3 sk;varying vec3 vP,vN,vW;' + SKIN + 'void main(){mat4 b=sk_(sk);vec4 w=modelMatrix*b*vec4(position,1.);vP=position;vW=w.xyz;vN=mat3(modelMatrix)*mat3(b)*normal;gl_Position=projectionMatrix*viewMatrix*w;}'.replace('sk_', 'sk0');
  const VSM = vs.replace('mat4 sk(vec3 s)', 'mat4 sk0(vec3 s)');
  const pre = new THREE.Mesh(mg, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VSM, fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', colorWrite: false, side: THREE.DoubleSide }));
  const body = new THREE.Mesh(mg, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VSM, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: NOISE + /* glsl */`varying vec3 vP,vN,vW;uniform float uTime,uPow,uAlpha,uFogA;uniform vec3 uFogC;
void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float mu=abs(dot(N,V)),f=pow(1.-mu,2.4);
 vec3 q=vec3(vP.x*7.,vP.y*3.6+uTime*.32,vP.z*7.);vec3 w=vec3(vn(q),vn(q+5.),vn(q+9.))-.5;
 float s=1.-abs(vn(vec3(vP.x*17.,vP.y*7.+uTime*.7,vP.z*17.)+w*4.)*2.-1.);float vein=pow(s,22.);
 float s2=1.-abs(vn(vec3(vP.x*38.,vP.y*13.+uTime*1.3,vP.z*38.)+w*7.)*2.-1.);vein+=pow(s2,20.)*.6;float s3=1.-abs(vn(vec3(vP.x*85.,vP.y*30.+uTime*2.,vP.z*85.)+w*9.)*2.-1.);vein+=pow(s3,16.)*.3;
 float cloud=fbm(q*1.6+w*2.,3);
 float heart=exp(-pow(length((vP-vec3(0.,1.32,.05))*vec3(1.,.8,1.))*4.6,2.));
 float eyes=exp(-pow(length((vP-vec3(sign(vP.x)*.03,1.692,.078))*vec3(.75,1.5,1.))*82.,2.));
 vec3 warm=vec3(1.,.74,.4),cool=vec3(.42,.72,1.),white=vec3(1.,.96,.9);
 float up=smoothstep(.1,1.5,vP.y);
 vec3 c=mix(cool,mix(white,warm,.18),up)*(f*.95+pow(1.-mu,7.)*1.2);c+=mix(vec3(.12,.2,.4),vec3(1.,.55,.16),up)*(.1+.16*pow(mu,3.)*up);
 c+=mix(vec3(.03,.1,.26),vec3(1.,.5,.16),smoothstep(.42,.75,cloud)*up)*(.03+.2*cloud*cloud*cloud);
 c+=mix(vec3(.5,.8,1.),vec3(1.,.72,.36),up)*vein*(1.05+.7*f);
 c+=warm*heart*heart*(.2+.07*sin(uTime*1.4))+white*eyes*1.4;
 c+=mix(cool,white,.6)*pow(max(dot(N,normalize(vec3(.25,.85,.35))),0.),2.)*.11;
 float legs=smoothstep(-.12,.62,vP.y);
 c*=(.35+.65*legs)*uPow;c=mix(c,uFogC,uFogA);
 gl_FragColor=vec4(c*uAlpha,(.86*legs+.06)*uAlpha);}` }));
  // 불꽃 껍질: 몸을 살짝 부풀리고 위로 끌어올린 메시에 타오르는 노이즈를 입힌다
  const FIRE = /* glsl */`vec3 fire(float k){return vec3(1.5,.34,.03)*smoothstep(0.,.4,k)+vec3(1.3,.86,.16)*smoothstep(.3,.75,k)+vec3(1.1,1.1,.9)*smoothstep(.7,1.,k);}`;
  const flame = new THREE.Mesh(mg, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: NOISE + VSM.replace('varying vec3 vP', 'varying float vL;varying vec3 vP').replace('vec4 w=modelMatrix*b*vec4(position,1.);', `vec3 q=vec3(position.x*23.,position.y*11.-uTime*1.5,position.z*20.);float n=vn(q),up=smoothstep(.55,1.45,position.y);vL=n;
 vec4 bp=b*vec4(position,1.);vec3 bn=mat3(b)*normal;float l=(.006+.075*n*n)*(.25+.75*up)*mix(1.,.22,smoothstep(.55,.74,abs(position.x)));bp.xyz+=bn*l+vec3(sin(uTime*2.+position.y*20.)*.012,l*1.5+.02*n,0.)*up;vec4 w=modelMatrix*bp;`),
    fragmentShader: NOISE + FIRE + /* glsl */`varying float vL;varying vec3 vP,vN,vW;uniform float uTime,uPow,uAlpha;
void main(){vec3 V=normalize(cameraPosition-vW);float mu=abs(dot(normalize(vN),V)),up=smoothstep(.35,1.45,vP.y);
 vec3 q=vec3(vP.x*22.,vP.y*11.-uTime*2.6,vP.z*22.);float w=vn(q*.6);float n=fbm(q+w*2.2,3);
 float k=smoothstep(.42,.86,n+vL*.22)*(.35+.65*pow(1.-mu,1.2))*(.18+.82*up);
 if(vP.y>1.56)k*=.3;k*=mix(1.,.45,smoothstep(.6,.74,abs(vP.x)));gl_FragColor=vec4(fire(k)*vec3(1.,.8,.5)*k*.62*uPow*uAlpha,1.);}` }));
  // 머리 위에 떠 있는 불의 광륜: 하얗게 달아오른 고리와 그 위로 솟는 불꽃 벽
  const hu = { ...u, uHead: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uHM: { value: new THREE.Matrix4() } };
  const HV = 'varying vec2 vU;varying vec3 vP;uniform mat4 uHM;void main(){vU=uv;vP=position;gl_Position=projectionMatrix*viewMatrix*uHM*vec4(position,1.);}';
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.142, .0085, 12, 120).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: hu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: HV,
    fragmentShader: NOISE + 'varying vec3 vP;uniform float uTime,uPow,uAlpha;void main(){float n=vn(vec3(vP.xz*40.,uTime*1.4));gl_FragColor=vec4(mix(vec3(1.6,.9,.25),vec3(1.9,1.7,1.2),n)*.8*uPow*uAlpha,1.);}' }));
  const crown = new THREE.Group();
  for (const [r0, r1, h, k, y] of [[.142, .17, .15, 1, 0], [.146, .2, .085, .8, -.004], [.139, .1, .06, .7, 0], [.143, .16, -.05, .6, 0]]) {
    const q = new THREE.CylinderGeometry(r1, r0, Math.abs(h), 96, 8, true).translate(0, Math.abs(h) / 2, 0); if (h < 0) q.scale(1, -1, 1); q.translate(0, y, 0);
    crown.add(new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { ...hu, uK: { value: k } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: HV,
      fragmentShader: NOISE + FIRE + 'varying vec2 vU;varying vec3 vP;uniform float uTime,uPow,uAlpha,uK;void main(){vec3 d=normalize(vec3(vP.x,0.,vP.z));float w=vn(d*4.+uTime*.7)-.5;float n=fbm(vec3(d.x*7.+w,vU.y*1.5-uTime*1.5,d.z*7.),4),s=vn(vec3(d.x*30.,vU.y*2.-uTime*2.2,d.z*30.));float k=smoothstep(.28,.8,n+s*.22+.42-vU.y*.85)*smoothstep(1.,.75,vU.y);gl_FragColor=vec4(fire(k)*vec3(1.,.82,.45)*k*uK*.42*uPow*uAlpha,1.);}' })));
  }
  // 몸 전체를 감싸는 후광. 몸보다 먼저 그려 실루엣이 그 앞에 또렷이 남는다
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: hu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP;uniform vec3 uHead,uMid;uniform float uScale;void main(){vP=position.xy*1.75;vec4 c=viewMatrix*vec4(uMid,1.);vec2 up=(viewMatrix*vec4(uHead-uMid,0.)).xy;up=length(up)>1e-4?normalize(up):vec2(0.,1.);c.xy+=(up*position.y+vec2(up.y,-up.x)*position.x)*uScale*1.75;gl_Position=projectionMatrix*c;}',
    fragmentShader: NOISE + FIRE + /* glsl */`varying vec2 vP;uniform float uTime,uPow,uAlpha;
void main(){vec2 p=vP;float ty=clamp(p.y,-.62,.5);vec2 q=p-vec2(0.,ty);float w=mix(.16,.3,smoothstep(-.6,.25,ty))*(1.-.45*smoothstep(.25,.5,ty));
 float d=max(length(q)-w,0.);vec2 c=p-vec2(0.,.12);float a=atan(c.x,c.y),R=length(c);
 vec2 dir=c/max(R,1e-3);float n=fbm(vec3(dir*2.6,R*1.6-uTime*.55),4);
 float ray=pow(vn(vec3(dir*15.,uTime*.22)),2.)*.8+pow(vn(vec3(dir*38.,uTime*.3+4.)),3.)*.6;
 float core=exp(-d*7.5),wide=exp(-d*2.3);
 float lick=smoothstep(.34,.85,fbm(vec3(p.x*3.4,p.y*2.1-uTime*.85,uTime*.16)+n*.8,4)+.4-d*1.25);
 float edge=smoothstep(1.75,.75,length(vP*vec2(1.,.94)))*mix(.3,1.,smoothstep(-.95,-.1,p.y));
 vec3 col=vec3(1.3,.72,.22)*core*(.05+.2*n*n)+vec3(1.3,.5,.08)*wide*(.012+.24*ray*n)+fire(lick)*vec3(1.,.66,.26)*lick*lick*wide*.16;
 gl_FragColor=vec4(col*edge*uPow*uAlpha,1.);}` }));
  halo.renderOrder = 4.5; flame.renderOrder = 7; ring.renderOrder = 8; crown.children.forEach(c => { c.renderOrder = 8; c.frustumCulled = false; });
  pre.renderOrder = 5; body.renderOrder = 6;
  // 표면에서 입자 뽑기
  const area = new Float32Array(ni / 3); let tot = 0; const A = V3(), B = V3(), C = V3();
  for (let i = 0; i < ni; i += 3) { A.fromArray(pos, idx[i] * 3); B.fromArray(pos, idx[i + 1] * 3); C.fromArray(pos, idx[i + 2] * 3); tot += B.sub(A).cross(C.sub(A)).length() * (A.y > 1.55 || Math.abs(A.x) > .72 ? 1.5 : 1); area[i / 3] = tot; }
  const sample = (n, dup) => {
    const P = new Float32Array(n * dup * 3), N = new Float32Array(n * dup * 3), S = new Float32Array(n * dup * 3), R = new Float32Array(n * dup * 4), E = new Float32Array(n * dup);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * tot; let lo = 0, hi = area.length - 1; while (lo < hi) { const m = lo + hi >> 1; area[m] < x ? lo = m + 1 : hi = m; }
      let a = Math.random(), b = Math.random(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const c = 1 - a - b, t = [idx[lo * 3], idx[lo * 3 + 1], idx[lo * 3 + 2]], r = [Math.random(), Math.random(), Math.random(), Math.random()];
      for (let d = 0; d < dup; d++) { const o = i * dup + d; for (let k = 0; k < 3; k++) { P[o * 3 + k] = pos[t[0] * 3 + k] * a + pos[t[1] * 3 + k] * b + pos[t[2] * 3 + k] * c; N[o * 3 + k] = nor[t[0] * 3 + k]; S[o * 3 + k] = sk[t[0] * 3 + k]; } R.set(r, o * 4); E[o] = d; }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setAttribute('sk', new THREE.BufferAttribute(S, 3)); q.setAttribute('rnd', new THREE.BufferAttribute(R, 4)); q.setAttribute('end', new THREE.BufferAttribute(E, 1));
    return q;
  };
  const LIFE = /* glsl */`attribute vec3 sk;attribute vec4 rnd;varying vec4 vC;uniform float uPx,uScale,uAlpha;
vec3 tone(float a,float y,float k){vec3 c=mix(vec3(.3,.6,1.),vec3(1.,.93,.82),smoothstep(.2,1.4,y));vec3 ember=mix(vec3(1.3,.82,.22),vec3(1.2,.26,.04),a);return mix(c,k>mix(.8,.22,smoothstep(.5,1.4,y))?ember:vec3(.45,.72,1.),min(a*1.6+.25,.95));}`;
  const FL = FLOW.replace('mat4 sk(vec3 s)', 'mat4 sk0(vec3 s)');
  const pts = new THREE.Points(sample(points, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: LIFE + FL + /* glsl */`void main(){mat4 b=sk0(sk);vec3 p=(b*vec4(position,1.)).xyz,n=mat3(b)*normal;
 float skin=step(rnd.w,.5),a=fract(uTime*(.07+.13*rnd.y)+rnd.x*7.);float fall=step(.45,rnd.z*.6+(1.-position.y/1.8)*.7);
 vec3 q=skin>.5?p+n*(.002+.012*rnd.x*(.5+.5*sin(uTime*2.+rnd.y*40.))):flow(p,n,a,rnd,fall);
 vec4 w=modelMatrix*vec4(q,1.),v=viewMatrix*w;gl_Position=projectionMatrix*v;
 float tw=.6+.4*sin(uTime*(2.+rnd.z*4.)+rnd.x*50.),legs=skin>.5?smoothstep(-.1,.5,position.y):1.;
 float al=skin>.5?.2*tw*legs:(1.-a)*smoothstep(0.,.08,a)*.62*tw;
 vC=vec4(tone(skin>.5?0.:a,position.y,rnd.z)*al*uPow*uAlpha,1.);
 gl_PointSize=clamp((skin>.5?.0052:.0045+.006*rnd.x*rnd.x)*uScale*uPx/-v.z,1.,uPx*.0075);}`,
    fragmentShader: 'varying vec4 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC.rgb*exp(-r*r*3.),1.);}' }));
  const lines = new THREE.LineSegments(sample(strands, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: LIFE + FL + /* glsl */`attribute float end;void main(){mat4 b=sk0(sk);vec3 p=(b*vec4(position,1.)).xyz,n=mat3(b)*normal;
 float a=fract(uTime*(.05+.09*rnd.y)+rnd.x*7.);float e=max(a-end*(.05+.12*rnd.w),0.);float fall=step(.38,rnd.z*.6+(1.-position.y/1.8)*.7);
 vec3 q=flow(p,n,e,rnd,fall);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(q,1.);
 vC=vec4(tone(e,position.y,rnd.z)*(1.-a)*smoothstep(0.,.1,a)*(end>.5?.0:.7)*uPow*uAlpha,1.);}`,
    fragmentShader: 'varying vec4 vC;void main(){gl_FragColor=vec4(vC.rgb,1.);}' }));
  pts.renderOrder = lines.renderOrder = 7;
  for (const o of [pre, body, flame, halo, ring, crown, pts, lines]) { o.frustumCulled = false; g.add(o); }

  // 뼈대
  const bones = J.map(([p, x, y, z]) => { const b = new THREE.Object3D(); b.position.set(x, y, z); if (p >= 0) b.position.sub(V3(...J[p].slice(1))); return b; });
  J.forEach(([p], i) => p >= 0 && bones[p].add(bones[i]));
  const inv = J.map(([, x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z));
  const pose = { bend: 0, headX: 0, headY: 0, twist: 0, handR: V3(.55, 1.2, .5), handL: V3(-.55, 1.2, .5), palmR: 0, palmL: 0, legs: .15 };
  const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), m = new THREE.Matrix4(), t1 = V3(), t2 = V3(), t3 = V3(), X = V3(), Y = V3(), Z = V3();
  // 두 마디 팔 IK. target 은 거인 로컬 좌표.
  function arm(up, lo, ha, side, target, palm) {
    const chest = bones[1]; chest.updateWorldMatrix(true, false);
    m.copy(root.matrixWorld).invert().multiply(chest.matrixWorld);
    const sh = t1.copy(bones[up].position).applyMatrix4(m), d = t2.copy(target).sub(sh); const a = .27, b = .275, l = Math.min(Math.max(d.length(), .12), a + b - .004); d.normalize();
    const pole = t3.set(side * .9, -.75, -.35); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const ca = (a * a + l * l - b * b) / (2 * a * l), sa = Math.sqrt(1 - ca * ca);
    const el = d.clone().multiplyScalar(a * ca).addScaledVector(pole, a * sa), wr = d.clone().multiplyScalar(l);
    qi.setFromRotationMatrix(m).invert();
    const orient = (dir, ref, out) => { X.copy(dir).normalize().multiplyScalar(side); Z.copy(ref).addScaledVector(X, -ref.dot(X)).normalize(); Y.crossVectors(Z, X); m2.makeBasis(X, Y, Z); return out.setFromRotationMatrix(m2); };
    const ref = pole.clone().multiplyScalar(-1).cross(d).multiplyScalar(side); // 손바닥 방향 기준
    const q1 = orient(el, ref, new THREE.Quaternion()), q2 = orient(wr.clone().sub(el), ref, new THREE.Quaternion());
    bones[up].quaternion.copy(qi).multiply(q1); bones[lo].quaternion.copy(q1).invert().multiply(q2);
    bones[ha].rotation.set(palm, 0, side * -.12);
  }
  const eu = new THREE.Euler(), m2 = new THREE.Matrix4(), root = new THREE.Object3D(); root.add(bones[0]);
  g.userData = { u, pose, bones, root, handWorld: (s, out) => out.set(s > 0 ? .8 : -.8, 1.46, 0).applyMatrix4(u.uB.value[s > 0 ? 5 : 8]).applyMatrix4(g.matrixWorld),
    update(t) {
      g.updateWorldMatrix(true, false); const br = Math.sin(t * .9), s = Math.sin(t * .37);
      bones[0].rotation.set(pose.bend * .4, pose.twist * .3, s * .02);
      bones[1].rotation.set(pose.bend * .6 + br * .012, pose.twist * .7, s * .02); bones[1].scale.setScalar(1 + br * .006);
      bones[2].rotation.set(pose.headX, pose.headY, s * .03);
      bones[9].rotation.set(-pose.legs * 1.1 + s * .03, 0, .05); bones[10].rotation.set(pose.legs * 1.9 + br * .03, 0, 0);
      bones[11].rotation.set(-pose.legs * .3 - s * .03, 0, -.05); bones[12].rotation.set(pose.legs * 1.2 - br * .03, 0, 0);
      root.updateMatrixWorld(true);
      arm(3, 4, 5, 1, pose.handR, pose.palmR); arm(6, 7, 8, -1, pose.handL, pose.palmL);
      root.updateMatrixWorld(true);
      bones.forEach((b, i) => u.uB.value[i].multiplyMatrices(b.matrixWorld, inv[i]));
      u.uTime.value = t; hu.uHead.value.set(0, 1.695, -.01).applyMatrix4(u.uB.value[2]).applyMatrix4(g.matrixWorld); hu.uMid.value.set(0, 1.12, -.05).applyMatrix4(u.uB.value[0]).applyMatrix4(g.matrixWorld);
      hu.uHM.value.multiplyMatrices(g.matrixWorld, u.uB.value[2]).multiply(m.makeTranslation(0, 1.965 + Math.sin(t * .8) * .006, -.02)).multiply(m2.makeRotationFromEuler(eu.set(.2, t * .12, 0)));
    } };
  return g;
}
