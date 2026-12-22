// 별이 벗어 던진 겉옷. 방향별 결을 큐브맵에 한 번 구워 두고, 껍질을 지나는 시선을 따라 빛을 모은다.
import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { bakeCube, cubeTarget } from './bake.js';

const GRAIN = /* glsl */`void main(){vec3 d=faceDir(),w=vec3(fbm(d*2.3,4),fbm(d*2.3+5.,4),fbm(d*2.3+9.,4))-.5;
 float knots=pow(ridge(d*9.+w*3.,5),3.),spokes=pow(vn(d*26.+w*4.),2.);
 gl_FragColor=vec4(fbm(d*2.1+w,5),knots*(.55+.9*spokes),fbm(d*4.4+w*1.6+3.,5),fbm(d*13.+w*2.,4));}`;

export function makeNebula(renderer, { size = 256, steps = 26, shell = ['#ff3d1c', '#ff9468'], core = '#1fd0c2', heart = '#5a7cff' } = {}) {
  const rt = cubeTarget(size); bakeCube(renderer, rt, GRAIN, {}, 'nebula');
  const u = { uMap: { value: rt.texture }, uR: { value: 4 }, uA: { value: 1 }, uTime: { value: 0 }, uC: { value: new THREE.Vector3() }, uS0: { value: new THREE.Color(shell[0]) }, uS1: { value: new THREE.Color(shell[1]) }, uC0: { value: new THREE.Color(core) }, uC1: { value: new THREE.Color(heart) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { STEPS: steps },
    vertexShader: 'varying vec3 vW;uniform float uR;uniform vec3 uC;void main(){vec3 w=uC+position*uR*1.5;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: NOISE + /* glsl */`varying vec3 vW;uniform samplerCube uMap;uniform float uR,uA,uTime;uniform vec3 uC,uS0,uS1,uC0,uC1;
void main(){vec3 ro=(cameraPosition-uC)/uR,rd=normalize(vW-cameraPosition);float b=dot(ro,rd),c=dot(ro,ro)-1.96,h=b*b-c;if(h<0.)discard;h=sqrt(h);
 float t=max(-b-h,0.),end=-b+h,dt=(end-t)/float(STEPS);t+=dt*h21(gl_FragCoord.xy+fract(uTime)*7.);vec3 col=vec3(0.);
 for(int i=0;i<STEPS;i++){vec3 p=ro+rd*t;p.y*=.8;float waist=1.-.3*exp(-p.y*p.y*5.),r=length(p)/waist;vec4 g=textureCube(uMap,p);
  float R=.8+.34*(g.r-.5),s=(r-R)/.1;float sh=exp(-s*s)*(.1+3.4*g.g),halo=exp(-max(r-R,0.)*7.)*smoothstep(R-.05,R+.08,r)*.16*g.a;
  float in_=exp(-pow((r-.44-.2*(g.b-.5))/.2,2.))*(.12+1.3*g.b*g.b);
  col+=(mix(uS0,uS1,g.g)*sh+uS0*halo+uC0*in_*1.5+uC1*exp(-r*r*7.)*.6)*dt;t+=dt;}
 col*=smoothstep(1.4,1.15,length(cross(ro,rd)));gl_FragColor=vec4(col*uA*.62,1.);}` }));
  m.frustumCulled = false; m.renderOrder = 2; m.userData = { u, dispose() { rt.dispose(); m.geometry.dispose(); m.material.dispose(); } };
  return m;
}
