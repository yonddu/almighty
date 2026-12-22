import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { cubeTarget, bakeSky } from './bake.js';

// 광속에 가까워질 때의 광행차와 도플러 효과. uBeta = v/c, uVel = 진행 방향
export const WARP = { uBeta: { value: 0 }, uVel: { value: new THREE.Vector3(0, 0, -1) } };
const REL = /* glsl */`uniform float uBeta;uniform vec3 uVel;
vec3 aberr(vec3 d,float b,out float D){float c=dot(d,uVel);float c2=(c+b)/(1.+b*c);vec3 p=d-uVel*c;float l=length(p);D=sqrt(max(1.-b*b,1e-4))/(1.-b*c2);return normalize(uVel*c2+(l>1e-5?p/l:p)*sqrt(max(1.-c2*c2,0.)));}
vec3 doppler(vec3 c,float D){float k=clamp(log2(D),-2.5,2.5);return c*vec3(exp(-k*.5),1.,exp(k*.6))*clamp(pow(D,1.4),.02,6.);}`;

export function makeSky(renderer, size) {
  const cube = cubeTarget(size); bakeSky(renderer, cube);
  const g = new THREE.Group(), dim = { value: 1 };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uSky: { value: cube.texture }, uDim: dim, ...WARP },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*10.,1.);gl_Position=p;}',
    fragmentShader: 'uniform samplerCube uSky;uniform float uDim;varying vec3 vD;' + REL + 'void main(){vec3 d=normalize(vD);float D=1.;if(uBeta>.001)d=aberr(d,-uBeta,D);gl_FragColor=vec4(doppler(textureCube(uSky,d).rgb,1./D)*uDim*uDim,1.);}' }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  const n = 7000, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n), v = new THREE.Vector3(), N = new THREE.Vector3(.35, .86, -.36).normalize();
  const tint = [[.62, .74, 1], [.8, .88, 1], [1, .97, .92], [1, .84, .62], [1, .62, .42]];
  for (let i = 0; i < n; i++) {
    v.randomDirection(); if (i % 5 < 2) { v.addScaledVector(N, -v.dot(N) * (.75 + Math.random() * .25)).normalize(); }
    v.toArray(p, i * 3); const m = Math.pow(Math.random(), 7), t = tint[Math.floor(Math.pow(Math.random(), 1.3) * 5)];
    s[i] = 1.2 + m * 2.2; for (let k = 0; k < 3; k++) c[i * 3 + k] = t[k] * (.16 + m * 3.4 + Math.random() * .25);
  }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('color', new THREE.BufferAttribute(c, 3)); b.setAttribute('size', new THREE.BufferAttribute(s, 1));
  const pts = new THREE.Points(b, new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 }, uDim: dim, ...WARP },
    vertexShader: 'attribute vec3 color;attribute float size;varying vec3 vC;uniform float uPx,uDim;' + REL + 'void main(){vec3 d=position;float D=1.;if(uBeta>.001)d=aberr(d,uBeta,D);vC=uBeta>.001?doppler(color,D):color;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d*10.,1.);gl_PointSize=size*uPx;if(uDim<1.){float r=fract(size*91.7+color.x*37.)*.86;vC*=smoothstep(r,r+.04,uDim)*(1.+5.*exp(-pow((uDim-r-.05)*22.,2.)));}}',
    fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-r*r*3.5)*step(r,1.),1.);}' }));
  pts.renderOrder = -9; pts.frustumCulled = false;
  g.add(dome, pts); const p0 = p.slice(), q = new THREE.Quaternion();
  // 우주가 바뀌면 은하수의 결과 별자리를 함께 바꾼다
  const rebake = s => { bakeSky(renderer, cube, s); q.setFromUnitVectors(N, new THREE.Vector3(.35 + Math.sin(s.seed * 2) * .7, .86, -.36 + Math.sin(s.seed * 3.1) * .6).normalize()); for (let i = 0; i < n; i++) v.fromArray(p0, i * 3).applyQuaternion(q).toArray(p, i * 3); b.attributes.position.needsUpdate = true; };
  g.userData = { cube, pts, dim, rebake };
  return g;
}

export function makeSun({ low } = {}) {
  const g = new THREE.Group(), u = { uTime: { value: 0 }, uCol: { value: new THREE.Color(1, .55, .16) }, uHot: { value: new THREE.Color(1, .93, .74) }, uR: { value: 3.4 }, uPow: { value: 1 }, uNear: { value: 0 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'varying vec3 vD,vN,vW;void main(){vD=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*position);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + /* glsl */`varying vec3 vD,vN,vW;uniform float uTime,uPow,uNear;uniform vec3 uCol,uHot;
void main(){vec3 d=normalize(vD);float t=uTime*.05;vec3 w=vec3(vn(d*3.+t),vn(d*3.+7.-t),vn(d*3.+13.+t))-.5;
 float g=ridge(d*6.+w*2.2+vec3(0.,t*2.,0.),4),c=vn(d*26.+w*5.+t*4.),s=smoothstep(.7,.82,fbm(d*2.4+w*.6+3.,3));
 float mu=max(dot(normalize(vN),normalize(cameraPosition-vW)),0.),k=g*g*.95+c*.3;
 vec3 col=mix(uCol*.75,uHot*1.8,smoothstep(.25,1.05,k))*(.5+.75*pow(mu,.55));col=mix(col,uCol*.18,s*.8);
 col+=uCol*pow(1.-mu,2.5)*2.;col*=1.55;
 // 가까이 보면 눈부심을 걷어 낸다. 끓어오르는 쌀알 무늬, 어두운 흑점과 그 둘레의 밝은 백반, 가장자리로 갈수록 붉고 어두운 면
 if(uNear>.01){float q=1.-abs(vn(d*52.+w*4.+t*5.)*2.-1.),sp=smoothstep(.66,.8,fbm(d*2.4+w*.6+3.,3)+.05*q),fa=smoothstep(.56,.68,fbm(d*2.4+w*.6+3.,3))*(1.-sp),h=g*g*.8+q*.24+fa*.5;
  vec3 c0=mix(uCol,uHot,.3*smoothstep(-.2,.5,uCol.b-uCol.r)),c1=pow(c0,vec3(1.5)),a=mix(c1*.62,c0*1.2,smoothstep(.12,.62,h));a=mix(a,mix(c0,uHot,.55)*2.3,smoothstep(.6,1.3,h));a=mix(a,c1*.12,sp*.92);
  a*=mix(pow(c0,vec3(.8))*.52,vec3(1.15),pow(mu,.55));a+=c1*1.3*pow(1.-mu,4.)*(.6+1.2*q);col=mix(col,a,uNear);}
 gl_FragColor=vec4(col*uPow,1.);}` }));
  const cor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP;uniform float uR;void main(){vP=position.xy*7.;vec4 c=viewMatrix*vec4(modelMatrix[3].xyz,1.);c.xy+=position.xy*uR*7.;gl_Position=projectionMatrix*c;}',
    fragmentShader: NOISE + /* glsl */`varying vec2 vP;uniform float uTime,uPow,uNear;uniform vec3 uCol,uHot;
void main(){float r=length(vP);if(r>7.)discard;vec2 q=vP/r;float n=fbm(vec3(q*2.4,r*.32-uTime*.09),5),f=fbm(vec3(q*9.,r*.16-uTime*.05),4);
 float x=max(r-.96,0.);float a=exp(-x*2.4)*(.35+1.25*n*n)+exp(-x*.8)*.16*pow(f,1.6)*1.9+.022/(x*x+.16);
 a*=smoothstep(7.,2.5,r)*smoothstep(.9,1.02,r);
 a*=1.-.62*uNear*exp(-x*1.1);
 float fl=(1.-.8*uNear)*exp(-abs(vP.y)*22.)*exp(-abs(vP.x)*.62)*.34;
 gl_FragColor=vec4((mix(uCol,uHot,exp(-x*1.6)*(1.-.7*uNear))*a*1.35+uHot*fl)*uPow,1.);}` }));
  cor.renderOrder = 3; cor.frustumCulled = false;
  // 홍염: 자기장의 고리를 따라 플라스마가 솟았다가 되돌아 흐른다. 고리 하나가 여러 가닥의 실로 되어 있다
  const AN = 9, AS = low ? 7 : 11, SG = low ? 22 : 30, lp = [], lq = [], ix = []; for (let n = 0; n < AN; n++) for (let s = 0; s < AS; s++) { const r1 = Math.random(), r2 = Math.random(), o = lp.length / 3; for (let i = 0; i <= SG; i++) { for (const e of [-1, 1]) { lp.push(i / SG, r1, e); lq.push(n, r2); } if (i < SG) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); ag.setAttribute('q', new THREE.Float32BufferAttribute(lq, 2)); ag.setIndex(ix);
  const loops = new THREE.Mesh(ag, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: NOISE + `attribute vec2 q;uniform float uTime,uR,uPow,uNear;uniform vec3 uCol,uHot;varying vec3 vC;varying vec4 vL;
vec3 B,S,C;float w,h;vec3 at(float a){float ang=(a-.5)*w*2.,up=sin(a*3.1416);up=pow(up,.72);vec3 d=normalize(B*cos(ang)+S*sin(ang)+C*(q.y-.5)*w*(.12+.5*up)*(1.+.5*sin(a*5.+q.y*9.)));return d*uR*(.995+h*up*(.62+.38*position.y));}
void main(){float n=q.x,T=13.+6.*h21(vec2(n,3.)),k=uTime/T+n*.37,id=floor(k),t=fract(k);B=normalize(h33(vec3(n,id,2.))*2.-1.+vec3(0.,.001,0.));B.y*=.7;B=normalize(B);S=normalize(cross(B,h33(vec3(id,n,7.))-.5));C=cross(B,S);
 w=.15+.24*h21(vec2(n,id));h=(.1+.3*h21(vec2(id,n+4.)))*(.35+.65*smoothstep(0.,.4,t))*(1.+.35*smoothstep(.7,1.,t));float a=position.x;vec4 p=modelViewMatrix*vec4(at(a),1.),r=modelViewMatrix*vec4(at(a+.02),1.);vec2 e=normalize(r.xy/r.z-p.xy/p.z+1e-6);
 p.xy+=vec2(-e.y,e.x)*position.z*uR*(.008+.017*q.y)*(.7+.6*uNear);gl_Position=projectionMatrix*p;vL=vec4(a,position.z,q.y*31.+n*7.,position.y);
 vC=mix(pow(uCol,vec3(2.))*1.6,mix(uCol,uHot,.35),position.y*position.y*.8)*uPow*smoothstep(0.,.16,t)*smoothstep(1.,.66,t)*(.55+.75*uNear);}`,
    fragmentShader: NOISE + 'varying vec3 vC;varying vec4 vL;uniform float uTime;void main(){float f=vn(vec3(vL.x*11.-uTime*(.5+vL.w),vL.z,uTime*.12)),g=vn(vec3(vL.x*34.-uTime*1.7,vL.z+9.,2.));gl_FragColor=vec4(vC*exp(-vL.y*vL.y*3.2)*(1.-vL.y*vL.y)*(.18+1.5*f*f+.5*g*f)*smoothstep(0.,.05,vL.x)*smoothstep(1.,.95,vL.x),1.);}' })); loops.frustumCulled = false; loops.renderOrder = 3;
  const A = new THREE.Group(); A.add(ball, cor, loops); g.add(A);
  // 쌍둥이 별의 짝: 같은 모양에 따로 노는 빛깔과 크기
  const u2 = { uTime: u.uTime, uCol: { value: new THREE.Color('#ff2a10') }, uHot: { value: new THREE.Color('#ff9a5a') }, uR: { value: 1.4 }, uPow: { value: 1 }, uNear: { value: 0 } }, B = new THREE.Group();
  const own = m => { const c = m.clone(); c.uniforms = u2; return c; }, ball2 = new THREE.Mesh(ball.geometry, own(ball.material)), cor2 = new THREE.Mesh(cor.geometry, own(cor.material)); cor2.renderOrder = 3; cor2.frustumCulled = false; B.add(ball2, cor2); B.visible = false; g.add(B);
  // 펄서의 두 줄기 전파 등대
  const bu = { uTime: u.uTime, uK: { value: 0 } }, beams = new THREE.Group(), cone = new THREE.CylinderGeometry(5.2, .12, 58, 40, 1, true).translate(0, 29, 0);
  for (const s of [1, -1]) { const m = new THREE.Mesh(cone, new THREE.ShaderMaterial({ uniforms: bu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-v.xyz;gl_Position=projectionMatrix*v;}', fragmentShader: NOISE + 'varying vec2 vU;varying vec3 vN,vV;uniform float uTime,uK;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6),n=vn(vec3(vU.x*18.,vU.y*7.-uTime*5.,1.));gl_FragColor=vec4(vec3(.35,.8,1.5)*f*(.45+.8*n)*pow(1.-vU.y,1.7)*uK,1.);}' })); m.rotation.z = s > 0 ? 0 : Math.PI; m.renderOrder = 3; beams.add(m); }
  beams.visible = false; g.add(beams); const ax = new THREE.Vector3(.35, 1, .2).normalize(), up = new THREE.Vector3(0, 1, 0), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(.8, .55, .2).normalize());
  const look = (t, W, sR) => {
    const off = W.star.dead || W.star.gone, two = W.uni.type === 'binary' && W.sunR < 9 && W.sunR > 1 && !off, one = W.uni.type === 'pulsar' && !off; A.position.set(0, 0, 0); B.visible = two; beams.visible = one;
    if (two) { const a = t * .8, k = Math.min(1, W.glow) * (1 - W.crunch); A.position.set(Math.cos(a) * 2.5 * k, 0, Math.sin(a) * 2.5 * k); B.position.set(-Math.cos(a) * 5 * k, 0, -Math.sin(a) * 5 * k); const r = Math.max(1.5 * W.glow * (1 - W.crunch), .02); u2.uR.value = r; ball2.scale.setScalar(r); u2.uPow.value = u.uPow.value * .9; }
    if (one) { bu.uK.value = 1.1 * Math.min(1, W.glow) * (1 - W.crunch) * Math.min(1, W.sunPow) * (W.sunPow < .4 ? 0 : 1); beams.quaternion.copy(q0.setFromAxisAngle(ax, t * (W.p > W.uni.eras.length - 3 ? .5 : 2.4))).multiply(q1); }
    A.visible = !W.era?.core && !W.star.dead && !W.star.gone; loops.visible = A.visible && !W.crunch;
  };
  g.userData = { u, ball, look };
  return g;
}
