import numpy as np, soundfile as sf, scipy.signal as ss, pyloudnorm as pyln, json
D='../dunia'; SR=48000; m=pyln.Meter(SR); OUT=f'{D}/out'
P=json.load(open(f'{OUT}/params.json')); J=P['J']
y=np.load(f'{OUT}/master.npy').astype(np.float64)
oA1=lambda t:t-41.74; oI=lambda t:t+122.82; oA4=lambda t:t-79.90; oB=lambda t:t+181.55
L=lambda x,a,b: m.integrated_loudness(x[int(a*SR):int(b*SR)])
# 1) discontinuity: HP>6k 1ms peak at each edit point vs its +-50ms neighbourhood
sos=ss.butter(4,6000,'hp',fs=SR,output='sos')
edits={'entry breath':oA1(45.02)-0.28,'drums in (bar13)':oA1(P['cuts']['c0']),'J2 drums out':oA1(P['cuts']['c1']),'J2 vocal out':oA1(192.03),'J2 interlude end':oI(45.60),
       'J3 vocal in':oA4(247.76),'J3 drums in':oA4(P['cuts']['c3']),'J4 vocal out':oA4(272.11),'J4 drums out':oA4(P['cuts']['c4']),'J4 B in':oB(11.15)}
print('edit-point HF spike check (peak dB within +-3ms vs median of 1ms peaks in +-80ms):')
for n,t in edits.items():
    i=int(t*SR); w=ss.sosfiltfilt(sos,y[i-int(0.1*SR):i+int(0.1*SR)].mean(1)); e=np.abs(w)
    fr=20*np.log10(e[:len(e)//48*48].reshape(-1,48).max(1)+1e-9); c=len(fr)//2
    print(f'  {n:18s} t={t:7.2f}  local {fr[c-3:c+4].max():6.1f}  median {np.median(fr[c-80:c+80]):6.1f}  -> {fr[c-3:c+4].max()-np.median(fr[c-80:c+80]):+.1f} dB')
# 2) mono compatibility per section
secs={'verse1':(oA1(45.54),oA1(59.56)),'chorus1':(oA1(73.59),oA1(101.62)),'bridge':(oA1(175.14),oA1(192.57)),'interlude':(oI(28.01),oI(45.54)),
      'sec4':(oA4(248.26),oA4(272.6)),'B intro':(oB(11.15),oB(49.98)),'coda':(oB(49.98),oB(124))}
print('mono check: corr, side/mid dB, loudness drop stereo->mono')
for n,(a,b) in secs.items():
    s=y[int(a*SR):int(b*SR)]; M=(s[:,0]+s[:,1])/2; S=(s[:,0]-s[:,1])/2
    corr=np.corrcoef(s[:,0],s[:,1])[0,1]; sm=10*np.log10((S**2).mean()/(M**2).mean())
    drop=m.integrated_loudness(np.stack([M,M],1))-m.integrated_loudness(s)
    print(f'  {n:10s} corr {corr:.2f}  S/M {sm:6.1f} dB  mono-fold {drop:+.2f} LU')
# 3) vocal vs music, new vs original stems
V=np.load(f'{OUT}/stem_vocals.npy').astype(np.float64); pre=np.load(f'{OUT}/premix.npy').astype(np.float64)
Av=sf.read(f'{D}/src/A_vocals.wav')[0]; Am=sf.read(f'{D}/src/A_mix.wav')[0]; Bv=sf.read(f'{D}/src/B_vocals.wav')[0]; Bm=sf.read(f'{D}/src/B_mix.wav')[0]
print('vocal-to-music ratio (LU): original vs new')
for n,src,v,mx,a,b,f in [('verse1','A',Av,Am,45.54,59.56,oA1),('chorus1','A',Av,Am,73.59,101.62,oA1),('chorus2','A',Av,Am,150.67,171.68,oA1),('bridge','A',Av,Am,175.14,191.9,oA1),
                         ('sec4','A',Av,Am,248.26,272.1,oA4),('coda','B',Bv,Bm,49.98,124,oB)]:
    i0,i1=int(a*SR),int(b*SR); ro=m.integrated_loudness(v[i0:i1]*0.816)-m.integrated_loudness(mx[i0:i1]-v[i0:i1]*0.816)
    j0,j1=int(f(a)*SR),int(f(b)*SR); rn=m.integrated_loudness(V[j0:j1])-m.integrated_loudness(pre[j0:j1]-V[j0:j1])
    print(f'  {n:8s} orig {ro:+.1f}  new {rn:+.1f}')
