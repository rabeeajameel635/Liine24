import numpy as np, soundfile as sf, scipy.signal as ss, json, sys, pyloudnorm as pyln
from pedalboard import Pedalboard, Compressor, HighpassFilter, LowpassFilter, PeakFilter, Reverb, LowShelfFilter, HighShelfFilter
SR=48000; D='../dunia'
STEMS=['vocals','backing_vocals','drums','bass','guitar','keyboard','percussion','strings','synth','fx','brass','woodwinds']
RANGE={'A':(27.0,280.0),'B':(10.5,129.88),'E':(0.0,28.0)}
def load(song,st):
    a,b=RANGE[song]; x,sr=sf.read(f'{D}/src/{song}_{st}.wav',dtype='float32',start=int(a*SR),stop=int(b*SR)); return x
SRC={(s,st):load(s,st) for s in 'AB' for st in STEMS if st!='suno_bridge'}
SRC[('E','suno_bridge')]=sf.read(f'{D}/gen/ext_ef60.wav',dtype='float32')[0]
EGAIN=float(__import__('os').environ.get('EGAIN','-6'))
def seg(song,st,t0,t1):
    a=RANGE[song][0]; x=SRC[(song,st)]; i0=int(round((t0-a)*SR)); i1=int(round((t1-a)*SR))
    out=np.zeros((i1-i0,2),np.float32); j0=max(i0,0); j1=min(i1,len(x))
    if j1>j0: out[j0-i0:j1-i0]=x[j0:j1]
    return out
# ---------- click repair (FX / percussion only) ----------
def declick(song,st,times):
    a=RANGE[song][0]; x=SRC[(song,st)]; sos=ss.butter(4,2000,'hp',fs=SR,output='sos'); n=0
    for t in times:
        c=int((t-a)*SR)
        if c-2400<0 or c+2400>len(x): continue
        w=x[c-2400:c+2400].astype(np.float64); hp=ss.sosfiltfilt(sos,w,axis=0)
        ref=np.percentile(np.abs(hp[2400-1440:2400-288]),99,axis=0)+1e-6   # local HF peak level 6..30 ms before
        env=np.abs(hp)
        g=np.minimum(1.0,ref/(env+1e-9))
        from scipy.ndimage import minimum_filter1d
        g=minimum_filter1d(g,13,axis=0); k=np.hanning(25); k/=k.sum()
        g=np.stack([np.convolve(g[:,i],k,'same') for i in range(2)],1)
        mask=np.zeros(4800); mask[2400-240:2400+480]=1   # -5..+10 ms
        mask=np.convolve(mask,np.hanning(97)/np.hanning(97).sum(),'same')[:,None]
        g=1-(1-g)*mask
        w2=w-hp*(1-g)
        x[c-2400:c+2400]=w2.astype(np.float32); n+=1
    return n
tk=json.load(open(f'{D}/work/ticks.json'))
DC={('A','fx'):[t for t,*_ in tk['A_fx']]+[73.565],
    ('B','fx'):[t for t,*_ in tk['B_fx']]+[53.26,53.46,116.18,116.58,117.01],
    ('A','percussion'):[t for t,l,*_ in tk['A_percussion'] if l>-30]}
DCLOG={f'{k[0]}_{k[1]}':(declick(k[0],k[1],v),sorted(round(t,2) for t in v)) for k,v in DC.items()}
# ---------- onset finder for hard cuts ----------
def onset(song,t,st='drums'):
    x=seg(song,st,t-0.08,t+0.06).mean(1); n=len(x)//48
    e=20*np.log10(np.abs(x[:n*48]).reshape(n,48).max(1)+1e-9); d=np.diff(e)
    k=int(np.argmax(d))+1; return round(t-0.08+k/1000-0.003,4), float(d.max())
c0,_=onset('A',45.54); c1,_=onset('A',192.57); c3,_=onset('A',248.26); c4,_=onset('A',272.60)
oA1=lambda t:t-41.74; oI=lambda t:t+122.82; oA4=lambda t:t-79.90; oB=lambda t:t+181.55
TOTAL=oB(129.88)+3.0; N=int(TOTAL*SR)
J={'J1_entry':oA1(45.04),'J2':oA1(192.57),'J3':oA4(248.26),'J4':oA4(272.60)}
def fade(n,k,kind,rev=False):
    k=max(1,min(k,n)); t=np.linspace(0,1,k)
    f=np.sin(t*np.pi/2) if kind=='eqp' else (0.5-0.5*np.cos(np.pi*t) if kind=='cos' else t)
    return f[::-1] if rev else f
PIECES=[]
def P(st,song,s0,s1,mapf=None,fin=0.01,fout=0.01,fik='cos',fok='cos',gain=0.0,out=None,src=None,arr=None):
    PIECES.append(dict(st=st,song=song,s0=s0,s1=s1,o0=(out if out is not None else mapf(s0)),fin=fin,fout=fout,fik=fik,fok=fok,gain=gain,src=src or st,arr=arr))
# vocals
P('vocals','A',44.98,192.080,oA1,0.02,0.016,'lin','cos')
P('vocals','A',62.52,62.80,None,0.03,0.02,out=oA1(45.02)-0.28,gain=-3.0)   # borrowed natural inhale for the entry
P('vocals','A',247.60,272.11,oA4,0.07,0.05)
P('vocals','B',11.15,129.88,oB,0.01,1.5)
P('backing_vocals','A',41.74,192.57,oA1,0.01,0.05)
P('backing_vocals','A',248.26,272.30,oA4,0.03,0.2)
P('backing_vocals','B',11.15,129.88,oB,0.01,1.5)
for st in ['drums','bass','percussion','fx']:
    P(st,'A',c0,c1,oA1,0.004,0.005); P(st,'A',c3,c4,oA4,0.004,0.005); P(st,'B',11.15,129.88,oB,0.01,1.5)
for st in ['keyboard','strings']:
    P(st,'A',41.80 if st=='keyboard' else 45.50,196.06,oA1,0.22 if st=='keyboard' else 0.04,196.06-192.57,'cos','eqp')
    P(st,'A',28.00,45.60,oI,0.03,0.06,'cos','cos')
    P(st,'A',248.11,276.07,oA4,0.15,276.07-272.60,'cos','eqp')
    P(st,'B',11.15,129.88,oB,14.68-11.15,1.5,'eqp','cos')
for st in ['synth','guitar','brass','woodwinds']:
    P(st,'A',45.50,192.58,oA1,0.04,0.03)
    P(st,'A',28.00,45.60,oI,0.03,0.06,'cos','cos')
    P(st,'A',248.11,272.62,oA4,0.15,0.03)
    P(st,'B',11.15,129.88,oB,(14.68-11.15) if st=='synth' else 0.01,1.5,'eqp' if st=='synth' else 'cos','cos')
for st in ['woodwinds','synth']:   # interlude melody carried under the first line of section 4, fading out
    P(st,'A',28.01,35.02,None,0.15,35.02-28.01-0.15,'cos','eqp',gain=-2.0,out=oA4(248.26))
BEDG=float(__import__('os').environ.get('BEDG','-4'))
STEMS=STEMS+['bed']
def wet(x,room=0.9,damp=0.5,hp=200,lp=5000,tail=4.0):
    y=np.concatenate([x,np.zeros((int(tail*SR),2),np.float32)])
    return Pedalboard([Reverb(room_size=room,damping=damp,wet_level=1.0,dry_level=0.0,width=1.0),HighpassFilter(hp),LowpassFilter(lp)])(y.T,SR).T.astype(np.float32)
BED0=oA1(185.59)+(227.20-227.38)       # bar 65 of the source sits on bar 53 of the bridge
for s_ in ['synth','keyboard']:
    P('bed','A',227.20,234.33,None,2.6,0.45,'cos','cos',gain=BEDG,out=BED0,src=s_)
_w=wet(seg('A','strings',227.20,234.33)); _w=_w[:int((234.33-227.20+0.45)*SR)]
_w*=10**(-34/20)/(np.sqrt(np.mean(_w[int(2*SR):]**2))+1e-9)
P('bed','A',227.20,234.33,None,2.6,0.45,'cos','cos',gain=0.0,out=BED0,arr=_w)
# ---------- automation ----------
def bp(points,ramp=0.08):
    """points: list of (t_out,dB) step changes -> breakpoint list with short ramps"""
    out=[]
    for i,(t,db) in enumerate(points):
        if i==0: out.append((0.0,db)); continue
        out.append((t-ramp/2,out[-1][1])); out.append((t+ramp/2,db))
    return out
SEC=[42.04,45.54,59.56,73.59,101.62,105.12,136.66,143.66,150.67,171.68]  # A seg1 section starts
def secs(vals): return [(oA1(t),v) for t,v in zip(SEC,vals)]
PADL=float(__import__('os').environ.get('PADL','3'))
AUTO={st:[(0,0.0)] for st in STEMS}
AUTO['drums']=secs([0,-8,-6,0,0,-6,0,-2,0,-11])
AUTO['percussion']=secs([0,-6,-3,0,0,-5,0,-2,0,-10])
AUTO['bass']=secs([0,-3,0,0,0,-2,0,0,0,0])+[(oA1(189.08),-60)]
AUTO['keyboard']=secs([9,2,1,0,0,2,0,0,0,2.5])
AUTO['strings']=secs([0,0,1.5,0,0,0,0,1.5,0,0])
AUTO['synth']=secs([0,0,0,0,0,0,0,0,0,-10])
AUTO['backing_vocals']=secs([0,0,0,-1,0,0,0,0,-1,0])+[(oA1(189.08),-60)]
AUTO['fx']=[(0,0.0),(oA1(189.08),-60)]
for st in STEMS:   # back to neutral at interlude, then section-4 / coda moves
    AUTO[st]=AUTO[st]+[(oI(28.01),PADL if st in ('strings','synth') else 0.0)]
AUTO['strings']+=[(oB(11.15),0.0),(oB(49.98),1.0)]
AUTO['backing_vocals']+=[(oB(49.98),-1.0)]
AUTO['vocals']=secs([0,0,1.5,4,2,0,0,2,4,-1.0])+[(oA4(247.52),3.5),(oB(11.0),0.5),(oB(49.5),4.5)]
G={st:bp(v) for st,v in AUTO.items()}
for st in ('strings','synth'): G[st]+=[(oI(31.3),PADL),(oI(32.6),0.0)]
G['bed']=[(0,-2.5),(oA1(186.0),-2.5),(oA1(189.08),0.0),(oA1(192.3),2.5),(TOTAL,2.5)]
# pre-chorus ramp for drums (pre 1): -6 -> 0 across bars 17-20
G['drums']=[(t,d) for t,d in G['drums'] if not (oA1(59.6)<t<oA1(73.5))]+[(oA1(59.6),-6),(oA1(70.08),0.0)]
G['drums']=[(t,d) for t,d in G['drums'] if not (oA4(248.0)<t<oA4(273))]+[(oA4(c3)-0.01,-6.0),(oA4(255.21),-3.0),(oA4(262.16),0.0),(oA4(269.12),0.0),(oA4(272.57),-9.0),(oA4(272.6),0.0)]
G['drums'].sort()
# section 4: strings grow under the voice
G['strings']=[(t,d) for t,d in G['strings'] if not (oA4(248.0)<t<oB(11.0))]+[(oA4(248.26),-2.0),(oA4(272.6),4.0),(oA4(272.62),0.0)]
G['strings'].sort()
# half-bar gaps before big entrances
DIPS=[(oA1(71.84),oA1(73.59)),(oA1(148.92),oA1(150.67)),(oI(43.79),oI(45.54)),(oB(48.22),oB(49.98))]
DIPDB={'drums':-10,'bass':-10,'percussion':-10,'keyboard':-6,'strings':-6,'synth':-6,'guitar':-6,'brass':-6,'woodwinds':-6,'fx':-6}
def curve(points):
    t=np.arange(N)/SR; p=sorted(points); return np.interp(t,[a for a,_ in p],[b for _,b in p]).astype(np.float32)
def dipcurve(db):
    t=np.arange(N)/SR; c=np.zeros(N,np.float32)
    for a,b in DIPS:
        c+=np.interp(t,[a,a+0.12,b-0.03,b],[0,db,db,0],left=0,right=0).astype(np.float32)
    return c
WIDTH=[(0,0.7),(oA1(59.56),0.9),(oA1(73.59),1.15),(oA1(101.62),1.0),(oA1(105.12),0.75),(oA1(136.66),0.8),(oA1(143.66),0.9),
       (oA1(150.67),1.15),(oA1(171.68),0.7),(oI(28.01),1.0),(oA4(248.26),0.85),(oB(11.15),1.0),(oB(49.98),1.35)]
SEND={'vocals':-13,'backing_vocals':-10,'keyboard':-16,'strings':-14,'woodwinds':-14,'synth':-18,'guitar':-18,'brass':-16}
def build(boffB=0.0,ioff=0.0):
    T={}
    for st in STEMS:
        tr=np.zeros((N,2),np.float32)
        for p in [q for q in PIECES if q['st']==st]:
            x=(p['arr'] if p['arr'] is not None else seg(p['song'],p['src'],p['s0'],p['s1'])); n=len(x)
            e=np.ones(n,np.float32); ki=int(p['fin']*SR); ko=int(p['fout']*SR)
            e[:min(ki,n)]*=fade(n,ki,p['fik']); e[n-min(ko,n):]*=fade(n,ko,p['fok'],True)
            g=p['gain']+(boffB if p['song']=='B' else 0)+(ioff if (p['song']=='A' and p['s0']<46 and p['o0']>100) else 0)
            o=int(round(p['o0']*SR)); m=min(n,N-o)
            tr[o:o+m]+=x[:m]*e[:m,None]*np.float32(10**(g/20))
        T[st]=tr
    return T

def ramp_into(st,pts,lo,hi):
    G[st]=sorted([(t,d) for t,d in G[st] if not (lo<t<hi)]+pts)
ramp_into('bass',[(oA4(c3)-0.01,-3.0),(oA4(255.21),0.0),(oA4(269.12),0.0),(oA4(272.57),-7.0),(oA4(272.6),0.0)],oA4(248.0),oA4(273))
ramp_into('percussion',[(oA4(c3)-0.01,0.0),(oA4(269.12),0.0),(oA4(272.57),-9.0),(oA4(272.6),0.0)],oA4(248.0),oA4(273))
for st,l_ in (('keyboard',6.0),('synth',3.0)):
    ramp_into(st,[(oB(11.15)-0.01,0.0),(oB(11.15),l_),(oB(14.0),l_),(oB(18.20),l_/2),(oB(21.73),0.0)],oB(11.0),oB(22))
# extra send so reverb tails ring over the 4->5 cut
SENDC={'strings':[(0,0),(oA4(268.9),0),(oA4(269.12),6),(oA4(272.6),6),(oA4(272.8),0)],
       'keyboard':[(0,0),(oA4(268.9),0),(oA4(269.12),6),(oA4(272.6),6),(oA4(272.8),0)],
       'backing_vocals':[(0,0),(oA4(268.9),0),(oA4(269.12),6),(oA4(272.6),6),(oA4(272.8),0)],
       'drums':[(0,-80),(oA4(268.9),-80),(oA4(269.12),-6),(oA4(272.6),-6),(oA4(272.65),-80)]}
SEND['drums']=-14
SEND['bed']=-10
for st in ('woodwinds','synth'): SENDC[st]=[(0,0),(oI(41.8),0),(oI(42.04),6),(oI(45.6),6),(oI(45.8),0)]
SENDC['strings']=sorted(SENDC['strings'][:1]+[(oI(41.8),0),(oI(42.04),6),(oI(45.6),6),(oI(45.8),0)]+SENDC['strings'][1:])
