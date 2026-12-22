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

export function makeSun() {
  const g = new THREE.Group(), u = { uTime: { value: 0 }, uCol: { value: new THREE.Color(1, .55, .16) }, uHot: { value: new THREE.Color(1, .93, .74) }, uR: { value: 3.4 }, uPow: { value: 1 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'varying vec3 vD,vN,vW;void main(){vD=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*position);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + /* glsl */`varying vec3 vD,vN,vW;uniform float uTime,uPow;uniform vec3 uCol,uHot;
void main(){vec3 d=normalize(vD);float t=uTime*.05;vec3 w=vec3(vn(d*3.+t),vn(d*3.+7.-t),vn(d*3.+13.+t))-.5;
 float g=ridge(d*6.+w*2.2+vec3(0.,t*2.,0.),4),c=vn(d*26.+w*5.+t*4.),s=smoothstep(.7,.82,fbm(d*2.4+w*.6+3.,3));
 float mu=max(dot(normalize(vN),normalize(cameraPosition-vW)),0.),k=g*g*.95+c*.3;
 vec3 col=mix(uCol*.75,uHot*1.8,smoothstep(.25,1.05,k))*(.5+.75*pow(mu,.55));col=mix(col,uCol*.18,s*.8);
 col+=uCol*pow(1.-mu,2.5)*2.;gl_FragColor=vec4(col*uPow*1.55,1.);}` }));
  const cor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP;uniform float uR;void main(){vP=position.xy*7.;vec4 c=viewMatrix*vec4(modelMatrix[3].xyz,1.);c.xy+=position.xy*uR*7.;gl_Position=projectionMatrix*c;}',
    fragmentShader: NOISE + /* glsl */`varying vec2 vP;uniform float uTime,uPow;uniform vec3 uCol,uHot;
void main(){float r=length(vP);if(r>7.)discard;vec2 q=vP/r;float n=fbm(vec3(q*2.4,r*.32-uTime*.09),5),f=fbm(vec3(q*9.,r*.16-uTime*.05),4);
 float x=max(r-.96,0.);float a=exp(-x*2.4)*(.35+1.25*n*n)+exp(-x*.8)*.16*pow(f,1.6)*1.9+.022/(x*x+.16);
 a*=smoothstep(7.,2.5,r)*smoothstep(.9,1.02,r);
 float fl=exp(-abs(vP.y)*22.)*exp(-abs(vP.x)*.62)*.34;
 gl_FragColor=vec4((mix(uCol,uHot,exp(-x*1.6))*a*1.35+uHot*fl)*uPow,1.);}` }));
  cor.renderOrder = 3; cor.frustumCulled = false;
  const A = new THREE.Group(); A.add(ball, cor); g.add(A);
  // 쌍둥이 별의 짝: 같은 모양에 따로 노는 빛깔과 크기
  const u2 = { uTime: u.uTime, uCol: { value: new THREE.Color('#ff2a10') }, uHot: { value: new THREE.Color('#ff9a5a') }, uR: { value: 1.4 }, uPow: { value: 1 } }, B = new THREE.Group();
  const own = m => { const c = m.clone(); c.uniforms = u2; return c; }, ball2 = new THREE.Mesh(ball.geometry, own(ball.material)), cor2 = new THREE.Mesh(cor.geometry, own(cor.material)); cor2.renderOrder = 3; cor2.frustumCulled = false; B.add(ball2, cor2); B.visible = false; g.add(B);
  // 펄서의 두 줄기 전파 등대
  const bu = { uTime: u.uTime, uK: { value: 0 } }, beams = new THREE.Group(), cone = new THREE.CylinderGeometry(5.2, .12, 58, 40, 1, true).translate(0, 29, 0);
  for (const s of [1, -1]) { const m = new THREE.Mesh(cone, new THREE.ShaderMaterial({ uniforms: bu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-v.xyz;gl_Position=projectionMatrix*v;}', fragmentShader: NOISE + 'varying vec2 vU;varying vec3 vN,vV;uniform float uTime,uK;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6),n=vn(vec3(vU.x*18.,vU.y*7.-uTime*5.,1.));gl_FragColor=vec4(vec3(.35,.8,1.5)*f*(.45+.8*n)*pow(1.-vU.y,1.7)*uK,1.);}' })); m.rotation.z = s > 0 ? 0 : Math.PI; m.renderOrder = 3; beams.add(m); }
  beams.visible = false; g.add(beams); const ax = new THREE.Vector3(.35, 1, .2).normalize(), up = new THREE.Vector3(0, 1, 0), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(.8, .55, .2).normalize());
  const look = (t, W, sR) => {
    const two = W.uni.type === 'binary' && W.sunR < 6 && W.sunR > 1, one = W.uni.type === 'pulsar'; A.position.set(0, 0, 0); B.visible = two; beams.visible = one;
    if (two) { const a = t * .8, k = Math.min(1, W.glow) * (1 - W.crunch); A.position.set(Math.cos(a) * 2.5 * k, 0, Math.sin(a) * 2.5 * k); B.position.set(-Math.cos(a) * 5 * k, 0, -Math.sin(a) * 5 * k); const r = Math.max(1.5 * W.glow * (1 - W.crunch), .02); u2.uR.value = r; ball2.scale.setScalar(r); u2.uPow.value = u.uPow.value * .9; }
    if (one) { bu.uK.value = 1.1 * Math.min(1, W.glow) * (1 - W.crunch) * Math.min(1, W.sunPow) * (W.sunPow < .4 ? 0 : 1); beams.quaternion.copy(q0.setFromAxisAngle(ax, t * (W.p > W.uni.eras.length - 3 ? .5 : 2.4))).multiply(q1); }
    A.visible = !W.era?.core;
  };
  g.userData = { u, ball, look };
  return g;
}
