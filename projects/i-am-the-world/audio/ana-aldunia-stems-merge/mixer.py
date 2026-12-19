import sys; sys.path.insert(0,'../dunia/work')
from engine import *
import os
THROWR=float(os.environ.get('THROWR','-33')); THROWE=float(os.environ.get('THROWE','-3'))
def env_db(x,win):  # mono RMS envelope in dB, per-sample
    m=(x**2).mean(1) if x.ndim==2 else x**2
    k=int(win*SR); c=np.convolve(m,np.ones(k)/k,'same'); return 10*np.log10(c+1e-12)
def smooth(g,att,rel):
    out=np.empty_like(g); a=np.exp(-1/(att*SR)); r=np.exp(-1/(rel*SR)); y=g[0]
    # decimate for speed
    step=48; gd=g[::step]; od=np.empty_like(gd); y=gd[0]; a=np.exp(-step/(att*SR)); r=np.exp(-step/(rel*SR))
    for i,v in enumerate(gd):
        c=a if v<y else r; y=c*y+(1-c)*v; od[i]=y
    return np.interp(np.arange(len(g)),np.arange(len(gd))*step,od).astype(np.float32)
def band(x,lo,hi):
    sos=ss.butter(2,[lo,hi],'bp',fs=SR,output='sos'); return ss.sosfiltfilt(sos,x,axis=0).astype(np.float32)
def ms_width(x,w,lowmono=None):
    M=(x[:,0]+x[:,1])/2; S=(x[:,0]-x[:,1])/2
    if lowmono: S=S-ss.sosfiltfilt(ss.butter(4,lowmono,'lp',fs=SR,output='sos'),S).astype(np.float32)
    S=S*w; return np.stack([M+S,M-S],1).astype(np.float32)
def process(T,vocal_send_curve,report):
    W=curve(WIDTH)
    # --- vocals: HPF80, de-ess, 2 light comps, EQ, rider ---
    v=T['vocals']
    v=Pedalboard([HighpassFilter(80)])(v.T,SR).T
    hf=band(v,5000,10000); he=env_db(hf,0.005); act=env_db(v,0.3)>-45
    thr=np.median(he[act])+9; red=np.clip(he-thr,0,6)  # dB of de-essing only where it sticks out
    gd=10**(-smooth(red,0.002,0.06)/20); v=(v-hf)+hf*gd[:,None]
    report['deess_pct']=float((red>0.5).mean()*100)
    v=Pedalboard([Compressor(threshold_db=-24,ratio=2.0,attack_ms=8,release_ms=120),
                  Compressor(threshold_db=-16,ratio=2.5,attack_ms=2,release_ms=60),
                  PeakFilter(250,-1.5,1.0),PeakFilter(3200,2.0,0.9),HighShelfFilter(11000,1.0,0.7)])(v.T,SR).T
    r=env_db(v,0.4); act=r>-42; tgt=np.median(r[act])
    gr=np.where(act,np.clip(-(r-tgt)*0.5,-3,3),0.0); gr=smooth(gr.astype(np.float32),0.15,0.4)
    v=v*(10**(gr/20))[:,None]; report['rider_range_db']=[float(gr.min()),float(gr.max())]
    v=ms_width(v,0.8); T['vocals']=v.astype(np.float32)
    # --- throw on the last word before the interlude: quarter-note echo + long tail (the echo of the last note lands on the downbeat) ---
    a_=int(oA1(191.66)*SR); b_=int(oA1(192.085)*SR)
    src=np.zeros((N,2),np.float32); w_=T['vocals'][a_:b_].copy(); k_=int(0.04*SR); w_[:k_]*=np.linspace(0,1,k_,dtype=np.float32)[:,None]; src[a_:b_]=w_
    d_=int(round(0.8707*SR)); ech=np.zeros_like(src)
    for n_,g_ in ((1,0.30),(2,0.14),(3,0.06)): ech[n_*d_:]+=src[:-n_*d_]*g_
    ech=Pedalboard([HighpassFilter(350),LowpassFilter(3000)])(ech.T,SR).T
    lng=Pedalboard([Reverb(room_size=0.9,damping=0.4,wet_level=1.0,dry_level=0.0,width=1.0),HighpassFilter(300),LowpassFilter(7000)])((src+ech).T,SR).T
    lng*=10**(THROWR/20)/(np.sqrt(np.mean(lng[b_:b_+int(0.5*SR)]**2))+1e-9)
    throw=(ech*10**(THROWE/20)+lng).astype(np.float32); throw[int(oI(33.5)*SR):]=0
    k_=int(1.5*SR); e_=int(oI(33.5)*SR); throw[e_-k_:e_]*=np.linspace(1,0,k_,dtype=np.float32)[:,None]
    # vocal activity 0..1 for dynamic EQ
    va=np.clip((env_db(v,0.03)+45)/20,0,1); va=smooth(va.astype(np.float32),0.02,0.2)
    # --- kick envelope for 808 duck ---
    kick=ss.sosfilt(ss.butter(4,100,'lp',fs=SR,output='sos'),T['drums'].mean(1)); ke=np.abs(kick)
    ke=smooth((ke/ (np.percentile(ke,99.5)+1e-9)).clip(0,1).astype(np.float32),0.002,0.08)
    for st in STEMS:
        x=T[st]
        g=curve(G[st])+ (dipcurve(DIPDB[st]) if st in DIPDB else 0)
        x=x*(10**(g/20))[:,None]
        if st in ('drums',): x=ms_width(x,1.0,lowmono=120)
        if st=='bass':
            x=ms_width(x,0.7,lowmono=120); x=x*(10**(-1.5*ke/20))[:,None]
        if st=='backing_vocals': x=Pedalboard([HighpassFilter(120)])(x.T,SR).T; x=ms_width(x,W*1.1)
        if st in ('keyboard','strings'):
            b=band(x,2000,4000); x=x-b*(1-10**(-3*va/20))[:,None]
        if st in ('keyboard','strings','synth','guitar','brass','woodwinds','fx','percussion'): x=ms_width(x,W)
        T[st]=x.astype(np.float32)
    # --- one shared reverb bus for both songs ---
    send=np.zeros((N,2),np.float32)
    for st,db in SEND.items():
        k=10**(db/20)
        if st=='vocals': send+=T[st]*(k*10**(vocal_send_curve/20))[:,None]
        elif st in SENDC: send+=T[st]*(k*10**(curve(SENDC[st])/20))[:,None]
        else: send+=T[st]*k
    pd=int(0.03*SR); send=np.concatenate([np.zeros((pd,2),np.float32),send[:-pd]])
    rv=Pedalboard([Reverb(room_size=0.62,damping=0.45,wet_level=1.0,dry_level=0.0,width=0.9),HighpassFilter(250),LowpassFilter(8000)])(send.T,SR).T
    T['reverb_return']=(rv*10**(-2/20)).astype(np.float32)
    T['vocal_throw']=throw
    return T
