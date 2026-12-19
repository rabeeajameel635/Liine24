import numpy as np, soundfile as sf, scipy.signal as ss, pyloudnorm as pyln, json, os, subprocess, glob
D='../dunia'; SR=48000; m=pyln.Meter(SR); OUT=f'{D}/out'
P=json.load(open(f'{OUT}/params.json')); J=P['J']
mix=np.load(f'{OUT}/premix.npy').astype(np.float64)
A=sf.read(f'{D}/src/A_mix.wav')[0]
# ---- gentle tonal match to the original A mix (1/3-oct LTAS, max +-2.5 dB) ----
def ltas(x):
    f,p=ss.welch(x.mean(1),SR,nperseg=8192); return f,10*np.log10(p+1e-20)
f,pa=ltas(A[int(41.74*SR):int(192.57*SR)]); _,pm=ltas(mix[:int(150.83*SR)])
la=m.integrated_loudness(A[int(41.74*SR):int(192.57*SR)]); lm=m.integrated_loudness(mix[:int(150.83*SR)])
diff=(pa-pm)-(la-lm)
cent=[25*2**(i/3) for i in range(30) if 25*2**(i/3)<20000]
cd=[]
for c in cent:
    k=(f>=c/2**(1/6))&(f<c*2**(1/6)); cd.append(np.mean(diff[k]) if k.any() else 0)
cd=np.clip(np.array(cd)-np.median(cd),-2.5,2.5); cd=np.convolve(cd,[0.25,0.5,0.25],'same')
cd[np.array(cent)<60]=np.minimum(cd[np.array(cent)<60],0)    # never boost sub
ff=np.linspace(0,SR/2,4097); mag=10**(np.interp(np.log10(np.maximum(ff,20)),np.log10(cent),cd)/20)
fir=ss.firwin2(8191,ff/(SR/2),mag); fir=fir/1.0
eq=np.stack([ss.fftconvolve(mix[:,c],fir,'same') for c in range(2)],1)
print('EQ match (Hz:dB):',' '.join(f'{int(c)}:{d:+.1f}' for c,d in zip(cent,cd)))
# ---- loudness to -14 LUFS, true-peak limiter (4x os), ceiling -1.2 dBTP ----
L0=m.integrated_loudness(eq); TGT=float(__import__("os").environ.get("TGT","-14"));g=10**((TGT-L0)/20); x=eq*g
def tp(x): 
    u=ss.resample_poly(x,4,1,axis=0); return 20*np.log10(np.abs(u).max())
def limit(x,ceil_db):
    u=ss.resample_poly(x,4,1,axis=0); c=10**(ceil_db/20); pk=np.abs(u).max(1)
    need=np.minimum(1.0,c/np.maximum(pk,1e-9)); la=int(0.0015*SR*4)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    gmin=minimum_filter1d(need,2*la+1,origin=0); gmin=np.concatenate([gmin[la:],np.ones(la)])  # lookahead
    gs=uniform_filter1d(gmin,la,origin=0); gs=np.minimum(gs,gmin)
    # release
    out=np.empty_like(gs); y=1.0; r=np.exp(-1/(0.08*SR*4))
    for i in range(0,len(gs),64):
        blk=gs[i:i+64]; v=blk.min()
        y=v if v<y else r**64*y+(1-r**64)*v; out[i:i+64]=np.minimum(blk,y)
    u=u*out[:,None]; y2=ss.resample_poly(u,1,4,axis=0)[:len(x)]
    return y2, out
pre_tp=tp(x); y,gr=limit(x,-1.4)
for k in range(3):
    t=tp(y)
    if t<=-1.05: break
    y=y*10**((-1.1-t)/20)
L1=m.integrated_loudness(y); grdb=20*np.log10(gr.min()); grpct=(gr<0.98).mean()*100
grd=20*np.log10(np.maximum(gr[::4],1e-9));print('GR>1dB %:',round((grd<-1).mean()*100,2),'GR>2dB %:',round((grd<-2).mean()*100,2),'GR>3dB %:',round((grd<-3).mean()*100,3));print(f'pre-limit TP {pre_tp:.2f} dBTP | after: {L1:.2f} LUFS, TP {tp(y):.2f} dBTP, max GR {grdb:.2f} dB, GR>0.2dB on {grpct:.2f}% of time')
# LRA-ish: short-term distribution
st=[m.integrated_loudness(y[i:i+3*SR]) for i in range(0,len(y)-3*SR,SR)]
st=np.array([s for s in st if s>-70]); print('short-term 10/95 pct:',np.percentile(st,10).round(1),np.percentile(st,95).round(1),'LRA~',(np.percentile(st,95)-np.percentile(st,10)).round(1))
# ---- export ----
os.makedirs(f'{OUT}/deliver/cuts',exist_ok=True); os.makedirs(f'{OUT}/deliver/stems',exist_ok=True)
rng=np.random.default_rng(1); dith=(rng.random(y.shape)-rng.random(y.shape))/(2**23)
end=len(y)
# trim trailing silence (keep reverb tail till -70 dBFS)
e=np.abs(y).max(1); nz=np.flatnonzero(e>10**(-70/20)); end=min(len(y),nz[-1]+int(0.3*SR))
yy=np.clip(y[:end]+dith[:end],-1,1)
sf.write(f'{OUT}/deliver/ana_aldunia_master_48k24.wav',yy,SR,subtype='PCM_24')
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{OUT}/deliver/ana_aldunia_master_48k24.wav','-codec:a','libmp3lame','-b:a','320k',f'{OUT}/deliver/ana_aldunia_master_320.mp3'],check=True)
cuts={'cut1_entry':(0,16),'cut2_bridge_to_interlude':(J['J2']-8,J['J2']+8),'cut3_interlude_to_ytdunia':(J['J3']-8,J['J3']+8),'cut4_to_symphony':(J['J4']-8,J['J4']+8)}
for n,(a,b) in cuts.items():
    sf.write(f'{OUT}/deliver/cuts/{n}.wav',yy[int(a*SR):int(b*SR)],SR,subtype='PCM_24')
# stems: same start, same length, sum = pre-master mix (before bus EQ/level/limiter)
peaks={}
for fpath in sorted(glob.glob(f'{OUT}/stem_*.npy')):
    s=np.load(fpath)[:end]; n=os.path.basename(fpath)[5:-4]; peaks[n]=float(np.abs(s).max())
    sf.write(f'{OUT}/deliver/stems/{n}.wav',s,SR,subtype='FLOAT')
json.dump(dict(L=L1,TP=tp(y),gain_db=20*np.log10(g),maxGR=grdb,len_s=end/SR,stem_peaks=peaks,eq=dict(zip([int(c) for c in cent],[round(float(d),2) for d in cd]))),open(f'{OUT}/master_report.json','w'),indent=1)
np.save(f'{OUT}/master.npy',y[:end].astype(np.float32))
print('len',end/SR,'stem peaks',{k:round(v,2) for k,v in peaks.items()})
