import sys; sys.path.insert(0,'../dunia/work')
from mixer import *
import subprocess, os
OUT=f'{D}/out'; meter=pyln.Meter(SR)
def L(x,a,b):
    s=x[int(a*SR):int(b*SR)]; return meter.integrated_loudness(s.astype(np.float64)) if len(s)>SR*0.5 else -99
def render(boff,ioff):
    T=build(boff,ioff); rep={}
    vs=curve(bp([(0,0.0),(oA1(190.30),5.0),(oA1(192.25),0.0),(oA4(247.52),-8.0),(oA4(270.9),4.0),(oB(11.0),0.0)],0.3))
    T=process(T,vs,rep); mix=sum(T[k] for k in T); return T,mix,rep
boff,ioff=1.61,-3.44
for it in range(1):
    T,mix,rep=render(boff,ioff)
    la=L(mix,oA1(150.67),oA1(168.18)); lb=L(mix,oB(49.98),oB(124.0))        # chorus 2 vs coda full
    lbr=L(mix,oA1(178.63),oA1(189.08)); li=L(mix,oI(31.52),oI(42.04))      # bridge vs interlude body
    print(f'iter{it} boff={boff:+.2f} ioff={ioff:+.2f} | A ch2 {la:.2f}  B coda {lb:.2f} | bridge {lbr:.2f} interlude {li:.2f}',flush=True)
    db_=(la+0.5)-lb; di=(lbr+1.5)-li
    if abs(db_)<0.3 and abs(di)<0.3: break
    boff+=db_; ioff+=di
json.dump(dict(boff=boff,ioff=ioff,rep=rep,cuts=dict(c0=c0,c1=c1,c3=c3,c4=c4),J=J,declick=DCLOG),open(f'{OUT}/params.json','w'),indent=1)
np.save(f'{OUT}/premix.npy',mix)
for k,v in T.items(): np.save(f'{OUT}/stem_{k}.npy',v)
print('saved',flush=True)
