export const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 RM=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p,int n){float a=.5,s=0.,w=0.;for(int i=0;i<n;i++){s+=a*vn(p);w+=a;p=RM*p*2.03+7.1;a*=.5;}return s/w;}
float ridge(vec3 p,int n){float a=.5,s=0.,w=0.;for(int i=0;i<n;i++){s+=a*(1.-abs(vn(p)*2.-1.));w+=a;p=RM*p*2.07+3.7;a*=.5;}return s/w;}
`;
// 별을 가리는 천체들이 드리우는 그늘. 별에도 크기가 있어 가장자리는 부옇게 번진다. uFront 는 별이 꺼진 뒤 마지막 빛이 지나가는 자리
export const SHADE = /* glsl */`uniform vec4 uOcc[4];uniform float uSunR,uFront;
float ecl(vec3 p,vec3 s){vec3 q=s-p;float D=length(q),k=1.;q/=D;for(int i=0;i<4;i++){vec4 o=uOcc[i];vec3 v=o.xyz-p;float t=dot(v,q);if(o.w<=0.||t<=0.||t>D)continue;float a=o.w/t,b=uSunR/D;k*=1.-min(1.,a*a/(b*b))*(1.-smoothstep(abs(a-b),a+b,length(v-q*t)/t));}return k;}
float last(vec3 p,vec3 s){return smoothstep(uFront-1.2,uFront+1.2,length(s-p));}`;
export const HEAT = /* glsl */`vec3 heat(float t){return vec3(1.,.16,.02)*smoothstep(0.,.45,t)*1.6+vec3(1.4,.62,.1)*smoothstep(.35,.8,t)*2.+vec3(1.,.9,.7)*smoothstep(.75,1.,t)*3.;}`;
