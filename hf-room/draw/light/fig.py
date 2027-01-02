# The stand-in girl, as smooth shapes. Writes meshes to npz.
import numpy as np
from skimage.measure import marching_cubes
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(P,c,r):
    q=[(P[i]-c[i])/r[i] for i in range(3)]; k0=np.sqrt(sum(x*x for x in q)); k1=np.sqrt(sum(((P[i]-c[i])/r[i]**2)**2 for i in range(3)))
    return k0*(k0-1)/np.maximum(k1,1e-9)
def cap(P,a,b,ra,rb):
    a=np.array(a);b=np.array(b);ba=b-a; t=np.clip(sum((P[i]-a[i])*ba[i] for i in range(3))/ba.dot(ba),0,1)
    return np.sqrt(sum((P[i]-a[i]-ba[i]*t)**2 for i in range(3)))-(ra+(rb-ra)*t)
def grid(lo,hi,s):
    ax=[np.arange(lo[i],hi[i],s,dtype=np.float32) for i in range(3)]; return np.meshgrid(*ax,indexing='ij')
def mesh(F,lo,s):
    v,f,_,_=marching_cubes(F.astype(np.float32),0,spacing=(s,)*3); return v+np.array(lo),f[:,::-1]
out={}
def head():
    lo,hi,s=(-.11,-.14,-.15),(.11,.14,.15),.0016; P=grid(lo,hi,s); X=np.abs(P[0]); Q=[X,P[1],P[2]]
    d=ell(P,(0,.014,.032),(.072,.091,.092))
    d=smin(d,ell(P,(0,-.026,-.022),(.0535,.058,.072)),.045)
    d=smin(d,ell(P,(0,-.064,-.080),(.0165,.0155,.0130)),.030)
    d=smin(d,ell(Q,(.036,-.054,-.016),(.022,.025,.024)),.028)
    d=smax(d,-ell(Q,(.0305,-.106,.0075),(.023,.021,.0135)),.020)
    d=smin(d,ell(Q,(.0305,-.0715,.0045),(.0195,.0170,.0135)),.005)
    d=smin(d,cap(P,(0,-.083,.020),(0,-.1010,-.0165),.0046,.0076),.013)
    d=smin(d,ell(Q,(.0080,-.0915,-.0195),(.0060,.0080,.0052)),.006)
    d=smin(d,ell(P,(0,-.0850,-.0415),(.0215,.0100,.0054)),.006)
    d=smin(d,ell(P,(0,-.0840,-.0505),(.0175,.0112,.0070)),.006)
    d=smax(d,-ell(P,(0,-.0985,-.0460),(.0205,.0065,.0011)),.003)
    d=smin(d,ell(Q,(.071,.020,-.002),(.007,.016,.026)),.008)
    d=smin(d,cap(P,(0,.022,-.03),(0,.026,-.11),.040,.040),.03)
    out['head']=mesh(d,lo,s)
    lo,hi,s=(-.12,-.13,-.16),(.12,.20,.17),.0018; P=grid(lo,hi,s); X=np.abs(P[0]); Q=[X,P[1],P[2]]
    ang=np.arctan2(P[2]+.01,P[1]-.125); 
    h=ell(P,(0,.018,.036),(.0790,.0975,.0985))
    face=ell(P,(0,-.128,-.042),(.0665,.094,.118)); edge=face; h=smax(h,-(face-.001),.009)
    h=smax(h,-(P[2]+.050+.35*(P[1]-.02)),.012)
    st=(.0010*np.sin(ang*40+X*120)+.0006*np.sin(ang*91+X*60))*np.clip((edge-.004)/.03,0,1)
    bun=ell(P,(0,.120,-.012),(.041,.035,.039)); bun=bun+.0016*np.sin(np.arctan2(P[2]+.012,P[0])*5+np.hypot(P[0],P[2]+.012)*190)
    h=smin(h,bun,.014)+st; out['hair']=mesh(h,lo,s)
def body():
    lo,hi,s=(-.27,-.20,-.56),(.27,.16,.17),.0032; P=grid(lo,hi,s); X=np.abs(P[0]); Q=[X,P[1],P[2]]
    d=cap(P,(0,.024,.115),(0,.032,-.03),.0395,.0455)
    d=smin(d,cap(Q,(.0,.030,-.050),(.146,.030,-.070),.043,.039),.06)
    d=smin(d,ell(P,(0,.022,-.14),(.126,.080,.13)),.05)
    a=smin(cap(Q,(.160,.032,-.080),(.198,.040,-.300),.036,.029),cap(Q,(.198,.040,-.300),(.060,-.118,-.452),.029,.019),.02)
    a=smin(a,ell(Q,(.020,-.136,-.476),(.034,.019,.020)),.022)
    d=smin(d,a,.014); out['skin']=mesh(d,lo,s)
    # the top: boat neck, long sleeves, a little thickness
    t=d-.0042; t=smax(t,P[2]+.040-.10*X**1.0+.030*np.exp(-(X/.07)**2),.004); w=(P[1]+.088)*-1; t=smax(t,np.where(P[2]<-.36,w,-1),.004); out['top']=mesh(t,lo,s)
def gown(seated=False):
    # lathe with folds, top at the chest
    n,m=360,150; th=np.linspace(0,2*np.pi,n,endpoint=False); z=np.linspace(-.20,-1.475,m)
    key=np.array([[-.20,.096,.060],[-.25,.110,.078],[-.30,.108,.080],[-.38,.104,.078],[-.50,.150,.118],[-.62,.176,.146],[-.90,.235,.205],[-1.20,.330,.300],[-1.475,.450,.420]])
    rx=np.interp(z,key[::-1,0],key[::-1,1]); ry=np.interp(z,key[::-1,0],key[::-1,2])
    from numpy import convolve; ker=np.hanning(13);ker/=ker.sum(); rx=convolve(np.pad(rx,6,'edge'),ker,'valid'); ry=convolve(np.pad(ry,6,'edge'),ker,'valid')
    amp=np.clip((-z-.42)/1.05,0,1)**1.15*.17; V=[];
    for i in range(m):
        t=th; f=np.sin(t*11+1.3*np.sin(t*2+.5)+.9*z[i])*.6+np.sin(t*17+2+1.1*np.sin(t*3))*.3+np.sin(t*5+.4)*.35
        k=1+amp[i]*f; V.append(np.stack([rx[i]*k*np.cos(t),.022+ry[i]*k*np.sin(t)+.05*np.clip((-z[i]-.9)/.57,0,1)**2,np.full(n,z[i])],1))
    V=np.concatenate(V); F=[]
    for i in range(m-1):
        a=i*n+np.arange(n); b=i*n+(np.arange(n)+1)%n; F.append(np.stack([a,a+n,b+n,b],1))
    out['gown']=(V,np.concatenate(F))
head();body();gown()
v=out['head'][0]; X=np.abs(v[:,0]); P=[v[:,0],v[:,1],v[:,2]]
lip=np.clip(1-np.minimum(ell(P,(0,-.0850,-.0415),(.0215,.0104,.0052)),ell(P,(0,-.0840,-.0505),(.0178,.0116,.0068)))/.0022,0,1)*np.clip((-v[:,1]-.074)/.006,0,1)*np.clip((.0235-X)/.003,0,1)
blush=np.exp(-(((X-.044)/.018)**2+((v[:,2]+.014)/.016)**2+((v[:,1]+.066)/.03)**2))
tint=np.stack([lip,blush],1)
np.savez('girl.npz',tint=tint,**{k+s:x for k,(v,f) in out.items() for s,x in (('_v',v),('_f',f))})
print({k:(len(v),len(f)) for k,(v,f) in out.items()})
