// 휘어진 시공간을 눈에 보이게 그린 그물과, 바다가 얼지도 끓지도 않는 자리를 비추는 띠.
import * as THREE from 'three';

const N = 14, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function makeNet(scene, { low } = {}) {
  const U = { uM: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uN: { value: 0 }, uK: { value: 0 }, uH: { value: Array.from({ length: 40 }, () => new THREE.Vector2()) }, uS: { value: new THREE.Vector3() }, uG: { value: new THREE.Vector3(13, .11, 0) } }, seg = low ? 140 : 200;
  // 깊이는 중력 퍼텐셜, 물결은 지금 지나는 중력파의 세기다. 두 팔 나선으로 퍼져 나간다
  const net = new THREE.Mesh(new THREE.PlaneGeometry(176, 176, seg, seg).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec4 uM[${N}];uniform int uN;uniform vec2 uH[40];uniform vec3 uS,uG;varying vec2 vP;varying float vD,vH;void main(){vec2 p=position.xz;float d=0.,h=0.;for(int i=0;i<${N};i++){if(i>=uN)break;vec2 q=p-uM[i].xy;d+=uM[i].z/sqrt(dot(q,q)+uM[i].w*uM[i].w);}d=27.*(1.-exp(-d/27.));
 if(uG.z>.003){vec2 q=p-uS.xz;float r=length(q)+1e-3,s=r/(uG.x*uG.y);int i=int(s);if(i<39){vec2 a=uH[i],b=uH[i+1],m=mix(a,b,fract(s));h=m.y*cos(2.*(atan(q.y,q.x)-m.x))/(1.+r*.028)*smoothstep(1.,6.,r);}}
 vD=d;vH=h;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p.x,-4.4-d+h*5.,p.y,1.);}`,
    fragmentShader: `varying vec2 vP;varying float vD,vH;uniform float uK;void main(){vec2 c=vP*.25,w=fwidth(c),f=abs(fract(c-.5)-.5)/(w*1.15);float l=1.-min(min(f.x,f.y),1.);l*=smoothstep(1.1,.3,max(w.x,w.y));float r=length(vP);
 vec3 k=mix(vec3(.13,.3,.72),vec3(1.5,.62,.16),smoothstep(2.,17.,vD));k=k*(.27+.05*vD)*l*clamp(1.+vH*3.,.25,1.)+vec3(.42,.72,1.5)*(l*1.7+.12)*pow(max(vH,0.),1.25)*2.6;gl_FragColor=vec4(k*uK*smoothstep(88.,52.,r),1.);}` }));
  net.frustumCulled = false; net.renderOrder = 1; net.visible = false; scene.add(net);
  const B = { uA: { value: 11 }, uB: { value: 18 }, uK: { value: 0 } }, band = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: B, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying vec2 vP;uniform float uA,uB,uK;void main(){float r=length(vP),x=(r-uA)/(uB-uA),w=fwidth(r)*1.3+.03,e=exp(-pow((r-uA)/w,2.))+exp(-pow((r-uB)/w,2.));vec3 c=mix(vec3(1.3,.5,.12),vec3(.2,1.,.42),smoothstep(.0,.34,x));c=mix(c,vec3(.25,.62,1.5),smoothstep(.66,1.,x));float a=smoothstep(0.,.06,x)*smoothstep(1.,.94,x);gl_FragColor=vec4(c*(a*.17+e*.5)*uK,1.);}' }));
  band.renderOrder = 1; band.visible = false; band.position.y = -.08; scene.add(band);
  const S = { on: false, zone: null, net, band };
  S.update = (dt, W) => {
    const g = W.pair, ripple = g.on > .01 || g.pair, want = W.vis * (W.crunch ? 0 : S.on ? 1 : ripple ? .8 : 0); U.uK.value = damp(U.uK.value, want, want ? 1.8 : .9, dt); net.visible = U.uK.value > .008;
    if (net.visible) {
      let n = 0; const M = U.uM.value, put = (p, k, s) => { if (n < N && k) M[n++].set(p.x, p.z, k, s); }; put(W.star.pos, W.gm * .46, W.star.dead ? 1.5 : Math.max(2.4, W.sunR * .8)); for (const h of W.holes) if (!h.core) put(h.pos, h.gm * Math.min(1, h.rs / h.R) * (h.white ? .22 : .5), 1.1); for (const b of W.bodies) if (!b.d.small) put(b.pos, 2.6 * Math.pow(b.r, 1.7) * b.scale / b.r, .9 * b.r + .3); U.uN.value = n;
      U.uS.value.copy(g.src); U.uG.value.set(g.c, g.gap, g.on); g.list.forEach((o, i) => U.uH.value[i].copy(o));
    }
    if (S.zone) { B.uA.value = damp(B.uA.value, S.zone[0], 8, dt); B.uB.value = damp(B.uB.value, S.zone[1], 8, dt); band.scale.setScalar(S.zone[1] * 1.15); } B.uK.value = damp(B.uK.value, S.zone ? 1 : 0, S.zone ? 5 : 3, dt); band.visible = B.uK.value > .01;
  };
  S.aim = z => { if (z && !S.zone && B.uK.value < .05) { B.uA.value = z[0]; B.uB.value = z[1]; } S.zone = z; };
  return S;
}
