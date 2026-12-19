import numpy as np, soundfile as sf, scipy.signal as ss, json
D='../dunia'; SR=48000; OUT=f'{D}/out'; H=24
y=np.load(f'{OUT}/master.npy').mean(1).astype(np.float64)
fxs=np.load(f'{OUT}/stem_fx.npy').mean(1).astype(np.float64)
sos=ss.butter(4,3000,'hp',fs=SR,output='sos')
def ticks(x,a,b,thr=-40):
    w=ss.sosfiltfilt(sos,x[int(a*SR):int(b*SR)]); e=np.abs(w); n=len(e)//H
    f=20*np.log10(e[:n*H].reshape(n,H).max(1)+1e-9); out=[]
    for i in range(20,n-20):
        if f[i]<thr or f[i]!=f[i-4:i+5].max(): continue
        if f[i]-f[i-20:i-4].mean()>14 and f[i]-f[i+6:i+14].mean()>14: out.append(round(a+i*H/SR,3))
    return out
print('isolated HF ticks in FX stem (processed, out time):',ticks(fxs,0,311))
print('isolated HF ticks in master:',ticks(y,0,311,-45))
# where they were in the source (mapped to out time)
oA1=lambda t:t-41.74; oA4=lambda t:t-79.90; oB=lambda t:t+181.55
print('old click positions (out):',[round(oA1(t),2) for t in (73.565,94.595,150.645)],[round(oA4(t),2) for t in (271.929,272.354)],[round(oB(t),2) for t in (28.758,51.809,52.95,53.46,74.203,74.65,116.167)])
