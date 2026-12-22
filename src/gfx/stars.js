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
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uSky: { value: cube.texture }, ...WARP },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*10.,1.);gl_Position=p;}',
    fragmentShader: 'uniform samplerCube uSky;varying vec3 vD;' + REL + 'void main(){vec3 d=normalize(vD);float D=1.;if(uBeta>.001)d=aberr(d,-uBeta,D);gl_FragColor=vec4(doppler(textureCube(uSky,d).rgb,1./D),1.);}' }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  const n = 7000, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n), v = new THREE.Vector3(), N = new THREE.Vector3(.35, .86, -.36).normalize();
  const tint = [[.62, .74, 1], [.8, .88, 1], [1, .97, .92], [1, .84, .62], [1, .62, .42]];
  for (let i = 0; i < n; i++) {
    v.randomDirection(); if (i % 5 < 2) { v.addScaledVector(N, -v.dot(N) * (.75 + Math.random() * .25)).normalize(); }
    v.toArray(p, i * 3); const m = Math.pow(Math.random(), 7), t = tint[Math.floor(Math.pow(Math.random(), 1.3) * 5)];
    s[i] = 1.2 + m * 2.2; for (let k = 0; k < 3; k++) c[i * 3 + k] = t[k] * (.16 + m * 3.4 + Math.random() * .25);
  }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('color', new THREE.BufferAttribute(c, 3)); b.setAttribute('size', new THREE.BufferAttribute(s, 1));
  const pts = new THREE.Points(b, new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 }, ...WARP },
    vertexShader: 'attribute vec3 color;attribute float size;varying vec3 vC;uniform float uPx;' + REL + 'void main(){vec3 d=position;float D=1.;if(uBeta>.001)d=aberr(d,uBeta,D);vC=uBeta>.001?doppler(color,D):color;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d*10.,1.);gl_PointSize=size*uPx;}',
    fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-r*r*3.5)*step(r,1.),1.);}' }));
  pts.renderOrder = -9; pts.frustumCulled = false;
  g.add(dome, pts); g.userData = { cube, pts };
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
  g.add(ball, cor); g.userData = { u, ball };
  return g;
}
