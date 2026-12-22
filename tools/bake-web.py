"""우주 거대 구조를 만드는 입자-격자 중력 계산. 입자 210만 개를 우주 나이 1억 4천만 년 무렵부터 지금까지 굴린 뒤,
여덟 개씩 묶어 26만 개가 처음 자리에서 옮겨 간 거리만 그림 한 장(src/assets/web.png)에 적는다. 2분 30초쯤 걸린다.
쓰는 법: python3 tools/bake-web.py [상자 한 변, 기본 240] [씨앗, 기본 7]
마지막에 찍히는 '가장 멀리 옮겨 간 거리'가 달라지면 src/cosmos.js 의 SIM.amp 도 고친다."""
import numpy as np, sys, time
from PIL import Image
from scipy import fft as F
N=128; M=256; L=float(sys.argv[1]) if len(sys.argv)>1 else 240.; seed=int(sys.argv[2]) if len(sys.argv)>2 else 7
Om=.31; OL=.69; h=.68; ns=.965; s8=.81; W=4
rng=np.random.default_rng(seed)
def T(k):  # 아이젠스타인과 후의 전이 함수(흔들림 없는 꼴)
    Ob=.049; th=2.7255/2.7; om=Om*h*h; ob=Ob*h*h; s=44.5*np.log(9.83/om)/np.sqrt(1+10*ob**.75); a=1-.328*np.log(431*om)*Ob/Om+.38*np.log(22.3*om)*(Ob/Om)**2
    G=Om*h*(a+(1-a)/(1+(.43*k*h*s)**4)); q=k*th**2/G; L0=np.log(2*np.e+1.8*q); C0=14.2+731/(1+62.5*q); return L0/(L0+C0*q*q)
P=lambda k:k**ns*T(k)**2
kk=np.logspace(-4,2,4000); x=kk*8; w=3*(np.sin(x)-x*np.cos(x))/x**3; A=s8**2/np.trapezoid(P(kk)*w*w*kk**2/(2*np.pi**2),kk)
E=lambda a:np.sqrt(Om/a**3+OL)
def D(a):
    x=np.linspace(1e-4,a,4000); return E(a)*np.trapezoid(1/(x*E(x))**3,x)
D1=D(1.); 
kf=2*np.pi/L; kx=np.fft.fftfreq(N,1/N)*kf; kz=np.fft.rfftfreq(N,1/N)*kf; KX,KY,KZ=np.meshgrid(kx,kx,kz,indexing='ij'); K2=KX**2+KY**2+KZ**2; K2[0,0,0]=1
g=F.rfftn(rng.standard_normal((N,N,N)).astype(np.float32),workers=W); d=g*np.sqrt(A*P(np.sqrt(K2))*(N/L)**3).astype(np.float32); d[0,0,0]=0
psi=np.stack([F.irfftn(1j*k/K2*d,s=(N,N,N),workers=W) for k in (KX,KY,KZ)],-1).astype(np.float32)
q=(np.stack(np.meshgrid(*[np.arange(N)]*3,indexing='ij'),-1).astype(np.float32)+.5)*(L/N)
a=.04; Da=D(a)/D1; f=lambda a:(Om/a**3/E(a)**2)**.55
disp=(psi*Da).reshape(-1,3); q=q.reshape(-1,3); mom=disp*f(a)*a*a*E(a)   # p = a^2 dx/dt (H0=1)
mx=np.fft.fftfreq(M,1/M)*kf; mz=np.fft.rfftfreq(M,1/M)*kf; MX,MY,MZ=[v.astype(np.float32) for v in np.meshgrid(mx,mx,mz,indexing='ij')]; MK=MX**2+MY**2+MZ**2; MK[0,0,0]=1
def cic(x):
    y=x*(M/L); i=np.floor(y).astype(np.int32); f=y-i; return i%M,f
def rho(x):
    i,f=cic(x); r=np.zeros(M**3,np.float32)
    for a_ in (0,1):
        for b in (0,1):
            for c in (0,1):
                w=(f[:,0] if a_ else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2]); idx=((i[:,0]+a_)%M*M+(i[:,1]+b)%M)*M+(i[:,2]+c)%M; r+=np.bincount(idx,w,M**3).astype(np.float32)
    return r.reshape(M,M,M)*(M/N)**3-1,i,f
def acc(x):
    r,i,f=rho(x); dk=F.rfftn(r,workers=W); dk/=-MK; dk[0,0,0]=0; o=np.empty_like(x)
    for n,k in enumerate((MX,MY,MZ)):
        g=F.irfftn(-1j*k*dk,s=(M,M,M),workers=W).ravel(); s=0
        for a_ in (0,1):
            for b in (0,1):
                for c in (0,1):
                    w=(f[:,0] if a_ else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2]); s=s+w*g[((i[:,0]+a_)%M*M+(i[:,1]+b)%M)*M+(i[:,2]+c)%M]
        o[:,n]=s
    return o*1.5*Om
S=48; As=np.exp(np.linspace(np.log(a),0,S+1)); t0=time.time(); G=acc(q+disp)
integ=lambda a0,a1,p:(lambda x:np.trapezoid(1/(x**p*E(x)),x))(np.linspace(a0,a1,40))
for n in range(S):
    a0,a1=As[n],As[n+1]; am=np.sqrt(a0*a1); mom+=G*integ(a0,am,2); disp+=mom*integ(a0,a1,3); G=acc(q+disp); mom+=G*integ(am,a1,2)
    if n%8==0: print(n,round(a1,3),round(time.time()-t0,1),flush=True)
# 여덟 입자씩 평균 내고, 64장의 얇은 판을 8x8 로 펼친다. x 는 판 번호, y 는 세로, z 는 가로
n=N//2; d=disp.reshape(n,2,n,2,n,2,3).mean((1,3,5)); R=np.abs(d).max(); u=np.round((d/R*.5+.5)*255).astype(np.uint8); im=np.zeros((512,512,3),np.uint8)
for x in range(n): im[(x//8)*n:(x//8+1)*n,(x%8)*n:(x%8+1)*n]=u[x]
Image.fromarray(im).save('src/assets/web.png',optimize=True); print('가장 멀리 옮겨 간 거리',round(float(R),3),'/ 상자',L)
