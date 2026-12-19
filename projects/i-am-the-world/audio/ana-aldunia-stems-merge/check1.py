import sys; sys.path.insert(0,'../dunia/work')
import numpy as np, soundfile as sf, pyloudnorm as pyln, json
D='../dunia'; SR=48000; m=pyln.Meter(SR)
mix=np.load(f'{D}/out/premix.npy'); P=json.load(open(f'{D}/out/params.json'))
A=sf.read(f'{D}/src/A_mix.wav',dtype='float32')[0]; B=sf.read(f'{D}/src/B_mix.wav',dtype='float32')[0]
L=lambda x,a,b: m.integrated_loudness(x[int(a*SR):int(b*SR)].astype(np.float64))
oA1=lambda t:t-41.74; oI=lambda t:t+122.82; oA4=lambda t:t-79.90; oB=lambda t:t+181.55
secs=[('verse1',A,45.54,59.56,oA1),('pre1',A,59.56,73.59,oA1),('chorus1',A,73.59,101.62,oA1),('verse2',A,105.12,136.66,oA1),('pre2',A,143.66,150.67,oA1),
      ('chorus2',A,150.67,171.68,oA1),('bridge',A,175.14,192.57,oA1),('interlude(src)',A,28.01,45.54,oI),('sec4',A,248.26,272.6,oA4),('B intro',B,11.15,49.98,oB),('B coda',B,49.98,124.0,oB)]
print('section        orig_mix  new   (new-orig relative to chorus2 delta)')
ref=None
for n,src,a,b,f in secs:
    lo=L(src,a,b); ln=L(mix,f(a),f(b))
    if n=='chorus2': ref=ln-lo
    print(f'{n:15s} {lo:7.2f} {ln:7.2f}  d={ln-lo:+.2f}')
print('-- short-term (3s) around joins: before | after')
for k,t in P['J'].items():
    print(k, f'{t:.2f}', ' '.join(f'{L(mix,t+o,t+o+3):6.1f}' for o in (-6,-3,0,3) if t+o>=0))
print(P['rep'], P['boff'], P['ioff'], P['cuts'])
