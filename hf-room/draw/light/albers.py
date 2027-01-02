
from scenes import *; from PIL import Image,ImageFilter
def go(k):
    reset(360*k//3*1,300*k,48); bpy.context.scene.render.film_transparent=True; girl(turn=0,nod=3,dress=(.36,.36,.36),skin=(.36,.36,.36),hair=(.36,.36,.36)); area((-1.6,-2.4,2.6),(0,0,1.1),1.8,120); world((1,1,1),.28); cam((0,-5.2,1.25),(0,0,1.02),80)
    s=bpy.context.scene; s.render.image_settings.color_mode='RGBA'; s.render.filepath='/tmp/alb.png'; bpy.ops.render.render(write_still=True)
    f=Image.open('/tmp/alb.png').convert('RGBA'); a=np.asarray(f).astype(float); g=a[...,:3].mean(-1,keepdims=True); m=a[...,3]>0; g=130+(g-g[m].mean())*.30; a[...,:3]=g; f=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    w,h=f.size; W=240*k; H=300*k
    def half(cs):
        im=Image.new('RGB',(W//2,H),cs[0])
        from PIL import ImageDraw; S=4; b=Image.new('RGB',(W//2*S,H*S),cs[0]); d=ImageDraw.Draw(b)
        for c,ins,top in ((cs[1],.09,.13),(cs[2],.18,.26)): d.rectangle((W/2*S*ins,H*S*top,W/2*S*(1-ins),H*S*(1-top*.35)),fill=c)
        im=b.resize((W//2,H),Image.LANCZOS); im.paste(f,((W//2-w)//2,H-h-int(H*.02)),f); return im
    for n,l,r in (('albers_a',((250,222,120),(252,205,70),(255,190,30)),((6,52,92),(8,40,78),(10,28,62))),('albers_b',((222,220,214),)*3,((222,220,214),)*3)):
        o=Image.new('RGB',(W,H)); o.paste(half(l),(0,0)); o.paste(half(r),(W//2,0)); o.save(f'o{k}/{n}.png')
if __name__=='__main__': go(int(sys.argv[1]))
