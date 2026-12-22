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

// 갓 태어난 별을 도는 먼지 원반. 안쪽이 빨리 도는 흐름을 두 겹의 위상으로 이어 붙이고, 행성이 자라는 자리마다 틈이 벌어진다
// 결은 극좌표 그림 한 장에 구워 두고 매 프레임에는 읽기만 한다
export function makeDisk(renderer) {
  const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: NOISE + /* glsl */`varying vec2 vU;float layer(float R,float a,float s){vec2 q=vec2(cos(a),sin(a))*R;float n=fbm(vec3(q*.11,s),4);return pow(fbm(vec3(q*.34+n*3.,n*2.+s),5),2.)*3.2+pow(1.-abs(vn(vec3(q*.6+n*5.,3.+s))*2.-1.),6.)*.5*n;}
void main(){float R=vU.y*62.,a=vU.x*6.2831853;gl_FragColor=vec4(layer(R,a,0.),layer(R,a,7.),.55+.7*vn(vec3(R*.9,1.,2.))+.4*vn(vec3(R*2.7,5.,2.)),1.);}` })); quad.frustumCulled = false;
  const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(quad, new THREE.Camera()); renderer.setRenderTarget(old); quad.geometry.dispose(); quad.material.dispose();
  const u = { uN: { value: rt.texture }, uT: { value: 0 }, uA: { value: 0 }, uGap: { value: 0 }, uG: { value: new Float32Array(9) }, uC: { value: new THREE.Color('#ffb060') } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).scale(62, 1, 62), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */`varying vec2 vP;uniform sampler2D uN;uniform float uT,uA,uGap,uG[9];uniform vec3 uC;
void main(){float R=length(vP);if(R>62.)discard;float a=atan(vP.y,vP.x),p=fract(uT*.06),q=fract(p+.5);
 float w=9.*pow(R/8.+.4,-1.5),k0=a+2.2*log(R+2.);vec3 A=texture2D(uN,vec2((k0+w*(p-.5))/6.2831853,R/62.)).rgb,B=texture2D(uN,vec2((k0+w*(q-.5))/6.2831853,R/62.)).rgb;float d=mix(A.r,B.g,abs(p*2.-1.))*A.b;
 float g=1.;for(int i=0;i<9;i++)if(uG[i]>0.){float z=(R-uG[i])/(.5+uG[i]*.03);g*=1.-uGap*.92*exp(-z*z);}
 float k=smoothstep(3.2,6.,R)*smoothstep(62.,30.,R);vec3 c=mix(uC*.85,vec3(.5,.13,.045),smoothstep(5.,22.,R));c=mix(c,vec3(.07,.075,.16),smoothstep(20.,52.,R));
 gl_FragColor=vec4(c*d*g*k*(.52+3.6/(R+3.))*uA*1.5,1.);}` }));
  m.renderOrder = 1; m.visible = false; m.frustumCulled = false; m.userData = { u };
  return m;
}
