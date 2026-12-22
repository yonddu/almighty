import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { NOISE } from './glsl.js';

export function makePost(renderer, scene, camera, samples) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
  const comp = new EffectComposer(renderer, rt), rp = new RenderPass(scene, camera), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .26, .55, 1);
  const fin = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uWarp: { value: 0 }, uTunnel: { value: 0 }, uBang: { value: 0 }, uBT: { value: 0 }, uWhite: { value: 0 }, uFlash: { value: 0 }, uAsp: { value: 1 }, uExp: { value: 1 }, uFade: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uVeil: { value: new THREE.Vector4(0, 0, 0, 0) }, uRC: { value: new THREE.Color(1, 1, 1) }, uRing: { value: new THREE.Vector2(9, 0) }, uGW: { value: new THREE.Vector4() }, tPrev: { value: null }, uLens: { value: new THREE.Vector4(1, 1, 0, 0) }, uLc: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: NOISE + /* glsl */`varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uBang,uBT,uTime,uWarp,uTunnel,uWhite,uFlash,uAsp,uExp,uFade;uniform vec3 uTint,uRC;uniform vec4 uVeil,uGW;uniform vec2 uRing;uniform sampler2D tPrev;uniform vec4 uLens;uniform vec2 uLc;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
vec3 streaks(vec2 p,float k){vec3 c=vec3(0.);for(int l=0;l<3;l++){float fl=float(l),n=70.+50.*fl;float r=length(p),a=(atan(p.y,p.x)/6.2831853+.5)*n;float id=floor(a);float h=h21(vec2(id,fl+3.));
 float z=fract(h*17.+uTime*(1.1+h)*.9-.32*log(r+.02));float w=smoothstep(.5,.0,abs(fract(a)-.5)*(1.4+1.5*h));
 c+=mix(vec3(.5,.7,1.),vec3(1.,.9,.75),h)*w*smoothstep(.55,1.,z)*step(.35,h)*smoothstep(.04,.6,r);}return c*k;}
// 두 구멍을 잇는 다리. 잘록한 목을 지나는 동안 공간의 결이 벽을 따라 흐르고, 끝에 건너편 빛이 맺힌다
vec3 tunnel(vec2 p){p+=.05*vec2(sin(uTime*.7),cos(uTime*.53));float r=length(p)+1e-4,z=.42/r+.9*log(r+.03),f=uTime*2.3,a=atan(p.y,p.x)+.55*sin(z*.35-uTime*.5)+uTime*.16;vec3 q=vec3(cos(a)*1.5,sin(a)*1.5,z*.75+f*.75);
 float n=fbm(q*1.15,5),v=pow(1.-abs(vn(q*vec3(2.6,2.6,.6)+n*2.6)*2.-1.),8.),w=pow(1.-abs(vn(q*vec3(6.,6.,1.)+n*4.+9.)*2.-1.),15.);
 vec3 c=mix(vec3(.012,.02,.09),vec3(.42,.13,.05),smoothstep(.42,.8,n))*(.35+1.7*n*n)+vec3(.35,.6,1.5)*v*n*1.1+vec3(1.9,1.25,.6)*w*n*1.3;
 float px=.0022/r,m=abs(sin(a*14.))/(14.*px),k=(z+f)*2.2,l=abs(sin(k*3.1416))/(3.1416*2.2*max(.42/r,1.)*px+1e-4);c+=vec3(1.2,.8,.4)*(exp(-m*m*.5)*.32+exp(-l*l*.5)*.26)*smoothstep(.03,.2,r)*smoothstep(.95,.3,r);
 c*=smoothstep(.02,.34,r)*1.25;float R=mix(.012,.62,uWhite*uWhite);c+=mix(vec3(1.1,1.5,2.4),vec3(2.2,2.5,3.),uWhite)*(exp(-r*r/(R*R))*mix(.8,3.4,uWhite)+exp(-pow((r-R*1.5)/(R*.16+.004),2.))*.8+exp(-pow((r-R*1.95)/(R*.07+.003),2.))*.4);return c;}
vec3 plasma(float k){return vec3(.55,.05,.008)*smoothstep(.02,.4,k)+vec3(.8,.26,.03)*smoothstep(.3,.72,k)*.9+vec3(1.1,.8,.42)*smoothstep(.66,1.05,k)*1.3+vec3(.8,1.,1.7)*smoothstep(1.,1.45,k)*2.4;}
// 갓 태어난 우주. 공간이 늘어나는 만큼 무늬가 커지고 식으면서 흰빛에서 붉은빛으로, 마침내 어둠으로 간다
vec3 bang(vec2 p,float t){float r=length(p)+1e-4,R=2.6*(1.-exp(-t*2.6)),tt=t*.35;vec2 q=p/(1.+t*.5)*8.;
 vec2 w=vec2(fbm(vec3(q,tt),4),fbm(vec3(q+5.2,tt+3.),4))-.5;float n=fbm(vec3(q+w*3.4,tt*1.6+7.),6),f=1.-abs(vn(vec3(q*2.2+w*6.,tt*2.))*2.-1.);
 float k=mix(1.3,.3,1.-exp(-t*.62))+(n-.5)*mix(.9,1.3,smoothstep(.4,3.,t))+pow(f,5.)*.25*smoothstep(5.,1.5,t)+exp(-r*r*mix(14.,1.6,clamp(t*.35,0.,1.)))*.5*smoothstep(4.,0.,t);
 k=mix(k,(n-.38)*2.1,smoothstep(4.6,5.8,t)*.8)*(1.-smoothstep(5.8,8.3,t));vec3 c=plasma(k)*smoothstep(R,R-.4,r)+vec3(1.4,1.2,1.)*exp(-pow((r-R)*7.,2.))*3.*smoothstep(2.5,0.,t);
 vec2 d=p/r;c+=vec3(1.3,.9,.6)*pow(vn(vec3(d*11.,t*1.6)),3.)*exp(-t*.9)*2.4/(.35+r*2.)*smoothstep(0.,.3,r);return c;}
void main(){vec2 p=(vUv-.5)*vec2(uAsp,1.),c=vUv-.5;float r2=dot(c,c);vec3 col;vec2 off=vec2(0.);if(abs(uRing.y)>.004){float l=length(p)+1e-4,d=(l-uRing.x)*8.;off=-p/l/vec2(uAsp,1.)*d*exp(-d*d)*uRing.y*.075;}
 if(uGW.w>.004){vec2 g=p-uGW.xy;float l=length(g)+1e-4,x=l-uGW.z,q=sin(74.*x/(1.+2.4*abs(x)))*(x>0.?exp(-x*6.5):exp(x*24.))*(.55+.45*cos(2.*atan(g.y,g.x)+l*4.))*uGW.w*smoothstep(.0,.1,l);off+=g/l/vec2(uAsp,1.)*q*.0135;}
 if(uWarp>.01){col=vec3(0.);for(int i=0;i<7;i++){float s=1.-uWarp*.16*float(i)/7.;col+=texture2D(tDiffuse,.5+c*s).rgb;}col/=7.;col+=streaks(p,uWarp*1.6)+vec3(.6,.8,1.)*exp(-dot(p,p)*26.)*uWarp*uWarp*1.6;}
 else{vec2 ca=c*r2*.011;col=vec3(texture2D(tDiffuse,vUv+off+ca).r,texture2D(tDiffuse,vUv+off).g,texture2D(tDiffuse,vUv+off-ca).b);}
 // 두 장면을 잇는 창. 1: 앞 장면의 한 자리가 둥글게 열리며 다음 장면이 되고, 창 밖은 앞 장면이 그대로 커지며 밀려난다. 2: 두 장면의 빛을 겹친다. 3: 앞 장면이 통째로 작아지며 모서리가 둥글게 말려 제자리로 돌아간다(x 는 둥근 정도)
 if(uLens.w>.5){vec2 pl=p-uLc*vec2(uAsp,1.);float l=length(pl)*(1.+.05*(vn(vec3(normalize(pl+1e-4)*2.4,uTime*.5))-.5)),k=uLens.z*(1.-smoothstep(uLens.x*.74,uLens.x,l)),rim=(l/uLens.x-.9)*9.;if(uLens.w>2.5){float m=min(uAsp,1.)*.5*uLens.y,r=m*uLens.x,s=.3*r+.004*uLens.y;vec2 h=mix(vec2(uAsp,1.)*.5*uLens.y,vec2(m),uLens.x),e=abs(pl)-h+r;float d=length(max(e,0.))+min(max(e.x,e.y),0.)-r;k=uLens.z*(1.-smoothstep(-s,0.,d));rim=(d/s+.45)*2.6;}vec2 q=(c-uLc)/uLens.y,j=c*r2*.011/uLens.y;vec3 o=vec3(texture2D(tPrev,q+.5+j).r,texture2D(tPrev,q+.5).g,texture2D(tPrev,q+.5-j).b);
  if(uLens.w>1.5&&uLens.w<2.5)col+=o*uLens.z;else col=mix(col,o,uLens.w<2.?1.-k:k)+vec3(1.2,.8,.36)*exp(-rim*rim)*.16*uLens.z*(uLens.w>2.5?uLens.x:1.);}
 if(abs(uRing.y)>.004)col+=uRC*exp(-pow((length(p)-uRing.x)*13.,2.))*abs(uRing.y)*.3;
 if(uBang>.001)col=mix(col,bang(p,uBT),uBang);
 if(uTunnel>.001)col=mix(col,tunnel(p),uTunnel);
 if(uVeil.a>.001){float vk=fbm(vec3(p*2.2,uTime*.3),4);col=mix(col,uVeil.rgb*(1.9-r2*2.6)*(.45+1.1*vk),smoothstep(0.,1.,uVeil.a*1.9-(1.-vk)*.9));}
 col*=1.+uFlash*2.2;col+=uFlash*uFlash*vec3(1.1,1.02,.9)*2.2;
 col*=uTint*uExp*(1.-r2*.62);col=aces(col*1.35);
 col=mix(12.92*col,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
 col+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022;
 gl_FragColor=vec4(mix(col,vec3(0.),uFade),1.);}` }));
  comp.addPass(rp); comp.addPass(bloom);
  // 지금 장면 한 장을 떠 두는 자리
  const prev = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}', depthTest: false, depthWrite: false })), keep = new Pass(); fin.material.uniforms.tPrev.value = prev.texture;
  keep.enabled = false; keep.needsSwap = false; keep.setSize = (w, h) => prev.setSize(w, h); keep.render = (r, w, read) => { quad.material.uniforms.t.value = read.texture; r.setRenderTarget(prev); quad.render(r); }; comp.addPass(keep); comp.addPass(fin);
  const snap = (sc, cm, th) => { const o = [rp.scene, rp.camera, bloom.threshold]; rp.scene = sc; rp.camera = cm; bloom.threshold = th; keep.enabled = true; fin.enabled = false; comp.render(); keep.enabled = false; fin.enabled = true; [rp.scene, rp.camera, bloom.threshold] = o; };
  // 단계를 오가는 동안의 물결과 빅뱅을 화면에 옮긴다
  let burnt = false; const ride = m => { const u = fin.material.uniforms, f = m?.active ? m.fire : null; if (f?.k || burnt) { u.uBang.value = f?.k ?? 0; u.uBT.value = f?.t ?? 0; burnt = u.uBang.value > 0; } const l = m?.levels[Math.min(m.last, Math.max(1, Math.round(m.q)))]; u.uRing.value.set(m?.ring ?? 9, m?.active ? m.ringA : 0); if (l) u.uRC.value.set(l.bok); };
  return { comp, rp, bloom, ride, snap, u: fin.material.uniforms, size(w, h, dpr) { comp.setPixelRatio(dpr); comp.setSize(w, h); fin.material.uniforms.uAsp.value = w / h; } };
}
