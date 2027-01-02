# Turns the finished renders into the page's pictures, and reads every school's colour strip from its own picture.
import json,os,sys,numpy as np; from PIL import Image
OUT='../../site/light/img'; D=json.load(open(OUT+'/../data.json'))
def g(n):
    for k in (3,2,1):
        p=f'o{k}/{n}.png'
        if os.path.exists(p): return Image.open(p).convert('RGB'),k
    raise SystemExit('missing '+n)
def cell(n,w,h,cy=.5):
    im,_=g(n); W,H=im.size; r=w/h
    if W/H>r: cw,ch=H*r,H
    else: cw,ch=W,W/r
    x=(W-cw)/2; y=min(max(H*cy-ch/2,0),H-ch); return im.resize((w,h),Image.LANCZOS,(x,y,x+cw,y+ch))
def board(cells,cols,w=720,h=900,gap=8):
    rows=len(cells)//cols; cw=(w-gap*(cols-1))//cols; ch=(h-gap*(rows-1))//rows; o=Image.new('RGB',(w,h),'white')
    for i,(n,cy) in enumerate(cells): o.paste(cell(n,cw,ch,cy),((cols-1-i%cols)*(cw+gap),(i//cols)*(ch+gap)))
    return o
A={'kuleshov':lambda:board([x for k in range(3) for x in (('kulface',.55),(f'kul{k}',.5))],2),'colour':lambda:board([(f'feel{k}',.55) for k in range(4)],2),'facelight':lambda:board([(f'face{k}',.5) for k in range(4)],2),'expression':lambda:g('expressionism_a')[0]}
B={'kuleshov':'kulface','colour':'feel_b','facelight':'face_b','expression':'expressionism_b'}
low=[]
def pal(im):
    a=np.asarray(im.resize((90,112))).reshape(-1,3).astype(float); r=np.random.default_rng(1); c=a[r.choice(len(a),6,False)]
    for _ in range(25): l=((a[:,None]-c)**2).sum(-1).argmin(1); c=np.array([a[l==i].mean(0) if (l==i).any() else c[i] for i in range(len(c))])
    n=np.bincount(l,minlength=6)/len(a); o=[]
    for i in n.argsort()[::-1]:
        for q in o:
            if np.abs(c[i]-q[0]).sum()<60: q[1]+=n[i]; break
        else: o.append([c[i],n[i]])
    o=[q for q in o if q[1]>.02][:5]; s=a.max(1)-a.min(1); t=np.argsort(s)[-max(20,len(a)//160):]; q=a[t].mean(0)
    if s[t].mean()>95 and all(np.abs(q-x[0]).sum()>85 for x in o): o=o[:4]+[[q,.05]]
    return [['#%02x%02x%02x'%tuple(int(v) for v in q[0]),max(4,round(q[1]*100))] for q in o]
for s in D['schools']:
    n=s['id']
    for side,src in (('a',A.get(n)),('b',None)):
        if src: im=src()
        else:
            f=B.get(n,f'{n}_b') if side=='b' else f'{n}_a'; im,k=g(f)
            if k<3: low.append(f)
        im=im.resize((720,900),Image.LANCZOS); im.save(f'{OUT}/{n}-{side}.webp',quality=80,method=6)
        if side=='a': im.resize((400,500),Image.LANCZOS).save(f'{OUT}/{n}-a-s.webp',quality=78,method=6); s['palette']=pal(im)
t=json.dumps(D,ensure_ascii=False,indent=1); open(OUT+'/../data.json','w').write(t); print('not final:',low)
