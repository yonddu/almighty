// 큰 우주의 가스와 먼지. 삼차원 노이즈를 텍스처에 한 번만 구워 두고, 부피는 낮은 해상도에서 걸어 그린 뒤 부드럽게 얹는다.
import * as THREE from 'three';

const PER = /* glsl */`float hp(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h3p(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float pn(vec3 p,float n){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
#define H(a) hp(mod(i+a,n)+n*7.)
return mix(mix(mix(H(vec3(0)),H(vec3(1,0,0)),f.x),mix(H(vec3(0,1,0)),H(vec3(1,1,0)),f.x),f.y),mix(mix(H(vec3(0,0,1)),H(vec3(1,0,1)),f.x),mix(H(vec3(0,1,1)),H(vec3(1,1,1)),f.x),f.y),f.z);}
float wo(vec3 p,float n){vec3 i=floor(p),f=fract(p);float d=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),o=g+h3p(mod(i+g,n)+n)-f;d=min(d,dot(o,o));}return sqrt(d);}
float pf(vec3 p,float n){float a=.5,s=0.,w=0.;for(int i=0;i<5;i++){s+=a*pn(p*n+float(i)*5.3*0.,n);w+=a;a*=.5;n*=2.;}return s/w;}
float pr(vec3 p,float n){float a=.5,s=0.,w=0.;for(int i=0;i<5;i++){s+=a*(1.-abs(pn(p*n,n)*2.-1.));w+=a;a*=.5;n*=2.;}return s/w;}`;

// 이어 붙여도 티가 나지 않는 노이즈. r 구름, g 능선, b 뭉게, a 잔결
export function bakeNoise(renderer, n = 64) {
  const rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }); const t = rt.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const m = new THREE.ShaderMaterial({ uniforms: { z: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: PER + 'varying vec2 vUv;uniform float z;void main(){vec3 p=vec3(vUv,z);float w=0.,a=.5,k=5.;for(int i=0;i<3;i++){w+=a*(1.-min(wo(p*k,k),1.));a*=.5;k*=2.;}gl_FragColor=vec4(smoothstep(.2,.8,pf(p,4.)),smoothstep(.45,.95,pr(p,3.)),smoothstep(.15,.75,w/.875),pf(p+.31,16.));}' });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), c = new THREE.Camera(), old = renderer.getRenderTarget(); q.frustumCulled = false; for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + .5) / n; renderer.setRenderTarget(rt, i); renderer.render(q, c); } renderer.setRenderTarget(old); m.dispose(); q.geometry.dispose(); return rt;
}

// 부피만 따로 작게 그려 두는 판. 1번 층에 놓인 물체를 그린다
export function makeFog(scene, cam, scale) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), px = { value: new THREE.Vector2() }, size = new THREE.Vector2(), clear = new THREE.Color();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: rt.texture }, px }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec2 a=px*.7;gl_FragColor=texture2D(t,vUv)*.2+.2*(texture2D(t,vUv+a)+texture2D(t,vUv-a)+texture2D(t,vUv+vec2(a.x,-a.y))+texture2D(t,vUv+vec2(-a.x,a.y)));}' })); quad.frustumCulled = false; quad.renderOrder = 2; quad.visible = false; scene.add(quad);
  return { quad, rt, draw(renderer, on) {
    quad.visible = on; if (!on) return; renderer.getDrawingBufferSize(size); const w = Math.ceil(size.x / scale), h = Math.ceil(size.y / scale); if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); px.value.set(1 / w, 1 / h); }
    renderer.getClearColor(clear); const a = renderer.getClearAlpha(), old = renderer.getRenderTarget(); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); cam.layers.set(1); renderer.render(scene, cam); cam.layers.set(0); renderer.setRenderTarget(old); renderer.setClearColor(clear, a);
  } };
}
