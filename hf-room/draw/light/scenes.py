import sys; sys.path.insert(0,'.'); from kit import *
from contextlib import suppress
WARM=(1,.70,.40); COOL=(.45,.65,1); R=np.random.default_rng(7)
S={}
def sc(f): S[f.__name__]=f; return f
def look(n): bpy.context.scene.view_settings.look=n
def exposure(e): bpy.context.scene.view_settings.exposure=e
def dunes(seed=3,col=(.62,.42,.26),amp=14,size=900,y0=-60,n=260):
    x=np.linspace(-size/2,size/2,n); y=np.linspace(y0,size,n); X,Y=np.meshgrid(x,y)
    Zz=amp*np.abs(np.sin(X/95+Y/210+seed))**1.6+amp*.7*np.abs(np.sin(X/210-Y/120+1.3*seed))**1.8+1.2*np.sin(X/23+Y/31)
    Zz*=np.clip((np.hypot(X,Y)-14)/120,0,1)**.8; V=np.stack([X,Y,Zz],-1).reshape(-1,3); i=np.arange((n-1)*n).reshape(n-1,n)[:,:-1].ravel()
    return add('dunes',V,np.stack([i,i+1,i+n+1,i+n],1),mat(col,.95,bump=.25,bs=900))
def gz(x,y):
    ok,p,*_=bpy.data.objects['dunes'].ray_cast(Vector((x,y,500)),Vector((0,0,-1))); return p.z if ok else 0
def plane(z=0,s=4000,m=None): return add('p',[(-s,-s,z),(s,-s,z),(s,s,z),(-s,s,z)],[(0,1,2,3)],m or mat((.4,.4,.4)),False)

# ---------- directing
@sc
def hitchcock_b():
    girl((.1,.55,0),turn=-25,nod=8); room(); table((-.15,.0)); flat(p=.9); cam((0,-3.6,1.5),(0,.3,1.15),50)
@sc
def hitchcock_a():
    girl((.25,.62,0),turn=-25,nod=10); room(floor=(.25,.20,.16)); m=mat((.26,.16,.10),.35); table((-.15,.0),r=.62,m=m)
    b=(-.30,-.28); box((b[0],b[1],.10),(.34,.22,.20),mat((.05,.05,.055),.35),.02,18); lathe((b[0]-.03,b[1]-.02,.20),[(0,.0),(.05,.0),(.05,.03),(0,.03)],mat((.75,.62,.35),.3,metal=.9)); ball((b[0]+.09,b[1]-.10,.215),.018,mat((1,.05,.03),.4,emit=45)); point((b[0]+.10,b[1]-.17,.24),3.2,(1,.10,.05),.02)
    area((-3.2,-.3,2.0),(.2,.5,1.0),1.5,95,(1,.86,.70)); world((.35,.45,.6),.04); look('AgX - Medium High Contrast'); exposure(.3)
    cam((-.62,-1.95,.30),(.0,.45,.62),26,5.6,(b[0],b[1],.2)); return lambda a:glow(a,.8,10,.35)
def shoji(y,x0,x1,m,pm,h=2.1):
    n=3; w=(x1-x0)/n
    for i in range(n+1): box((x0+i*w,y,h/2),(.035,.03,h),m)
    for k in range(6): box(((x0+x1)/2,y,.06+k*(h-.08)/5),(x1-x0,.022,.02 if 0<k<5 else .05),m)
    box(((x0+x1)/2,y+.012,h/2),(x1-x0,.004,h),pm)
def ozuset():
    wd=mat((.20,.12,.07),.5); pap=mat((.88,.84,.76),.9,emit=0); ta=mat((.55,.50,.30),.8,bump=.1,bs=90); wl=mat((.60,.55,.46),.9)
    box((0,0,-.03),(6,9,.06),ta); 
    for x in (-1.8,-.9,0,.9,1.8): box((x,0,.002),(.035,9,.004),mat((.07,.10,.07),.7))
    shoji(.0,-2.1,-.62,wd,pap); shoji(.0,.62,2.1,wd,pap); box((0,0,2.16),(6,.06,.10),wd); box((0,0,2.65),(6,.05,.9),wl)
    shoji(2.9,-1.1,1.1,wd,mat((.95,.90,.80),.9,emit=.9)); box((0,2.95,2.5),(6,.05,.9),wl); box((-2.1,1.5,1.5),(.05,3,3),wl); box((2.1,1.5,1.5),(.05,3,3),wl)
    table((.0,-.78),r=.30,h=.26,m=wd,cup=False); cupp((-.06,-.84,.278),(.30,.42,.46),1.25); cupp((.11,-.72,.278),(.30,.42,.46),1.25)
@sc
def ozu_b(): ozuset(); girl((.0,1.15,0),turn=12,nod=8,dress=(.34,.40,.46)); flat((0,1,1),1.1); cam((1.15,-2.7,1.85),(-.05,.9,.95),38)
@sc
def ozu_a():
    ozuset(); girl((0,1.15,0),turn=0,nod=10,dress=(.34,.40,.46)); area((0,-3,2.4),(0,1,.9),3,130,(1,.95,.86)); area((0,2.6,1.6),(0,-1,.6),1.8,60,(1,.9,.75)); world((.9,.9,1),.16); exposure(.25)
    cam((0,-3.3,.40),(0,1,.93),50,shift=(0,0)); return lambda a:curve(sat(1.1)(a),1.08,.5)
@sc
def lean_b(): dunes(); girl((0,0,0),rot=18,turn=10,dress=(.82,.80,.76)); world((.6,.75,1),.9); sun(60,170,2.5); cam((.0,-3.4,1.5),(0,0,1.15),50)
@sc
def lean_a():
    dunes(5,(.66,.40,.22),26); bpy.context.view_layer.update(); hx,hy=max(((x,y) for x in np.linspace(-9,9,37) for y in np.linspace(26,52,40)),key=lambda q:gz(*q)-.03*q[1]-.05*abs(q[0]+3)); girl((hx,hy,gz(hx,hy)-.05),rot=160,dress=(.06,.05,.05)); world((.5,.6,.8),.75,[(-1,(.6,.45,.3)),(-.02,(.92,.72,.50)),(.10,(.80,.72,.64)),(.45,(.40,.52,.66)),(1,(.2,.32,.5))]); sun(14,250,4.2,(1,.78,.52),.6); look('AgX - Medium High Contrast')
    cam((0,-8,max(3.2,gz(0,-8)+1.7)),(hx+1.6,hy,gz(hx,hy)+1.7),105); return lambda a:sat(1.15)(a)
def wetfloor(c=(.05,.06,.06),z=.012): return plane(z,8,mat(c,.03,coat=1,bump=.006,bs=3))
@sc
def tarkovsky_b(): girl((.1,0,0),turn=-20,nod=8); room(); table((-.8,.45)); flat(); cam((0,-3.9,1.5),(-.1,0,1.1),48)
@sc
def tarkovsky_a():
    w=mat((.20,.22,.19),.95,bump=.6,bs=5); girl((.25,.55,0),rot=-150,turn=20,nod=8,dress=(.40,.40,.37)); room(wm=w); wetfloor(); table((-.75,.75),m=mat((.12,.08,.05),.4),cup=False)
    for x,z in ((-.85,.17),(-.66,.11),(-.98,.09)): cyl((x,.7,.76+z/2),.014,z,mat((.9,.84,.7),.5)); ball((x,.7,.775+z+.012),.008,mat((1,.62,.25),.5,emit=160),(1,1,2)); point((x,.68,.80+z),2.2,(1,.55,.22),.015)
    area((-3.1,-.25,1.9),(.6,.5,.5),1.7,230,(.66,.80,.88)); world((.45,.6,.65),.05); fogbox((-2.4,-4,0),(2.4,1.55,3),.05,(.9,1,.97),.5); look('AgX - Medium High Contrast'); exposure(.5)
    cam((.0,-3.9,1.05),(0,.5,.98),42); return lambda a:sat(.85)(a)
@sc
def wkw_b(): girl((.1,0,0),turn=-25,nod=6,dress=(.34,.42,.40)); room(); flat(); cam((0,-2.1,1.5),(.05,0,1.42),50)
@sc
def wkw_a():
    s=bpy.context.scene; girl((.22,0,0),rot=10,turn=-38,nod=12,dress=(.05,.13,.12),rough=.6)
    box((0,2.2,1.5),(8,.1,4),mat((.10,.10,.09),.7)); plane(0,20,mat((.03,.03,.03),.12))
    red=(1,.05,.06); gr=(.05,.9,.55)
    for i,(x,z,h,c) in enumerate([(-1.0,1.75,1.1,red),(-.62,1.95,.5,(1,.45,.12)),(1.05,2.05,.6,gr),(.55,2.35,.12,red)]):
        for k in range(2): box((x+.07*k,2.05,z),(.022,.02,h),mat(c,.4,emit=26))
    area((-1.5,.2,1.9),(.2,0,1.4),.5,85,(1,.10,.09)); area((1.5,-.6,1.9),(.2,0,1.5),.5,46,(.15,1,.65)); area((.3,-1.6,2.5),(.2,0,1.5),.3,12,(1,.75,.5))
    for x,y,sp,c,ro in ((-.50,.60,.15,(.85,.50,.14),90),(.70,.95,-.17,(.55,.66,.80),-90),(-.95,1.2,.16,(.80,.20,.14),90)):
        o=girl((x-sp,y,.02),rot=ro,dress=c,nod=6); o.keyframe_insert('location',frame=0); o.location.x+=2*sp; o.keyframe_insert('location',frame=2)
    s.render.use_motion_blur=True; s.render.motion_blur_shutter=1.7; s.frame_set(1); look('AgX - High Contrast'); exposure(.3)
    cam((0,-1.95,1.48),(.08,0,1.5),55,2.0,(.2,-.1,1.6)); return lambda a:grain(glow(sat(1.15)(a),.7,16,.55),.018)
@sc
def gondry_b(): girl((0,0,0),turn=14,nod=4,dress=(.30,.45,.66)); room(wall=(.80,.72,.55)); table((.95,.35)); flat(); cam((0,-4.2,1.45),(.1,0,1.05),45)
@sc
def gondry_a():
    room(wall=(.84,.72,.48),floor=(.44,.30,.20),w=6); table((.35,-.75),r=.42)
    for x,y,r,t in ((-1.55,.9,60,10),(-.72,.55,35,18),(.12,.25,0,-12),(.95,.45,-30,-16),(1.65,.95,-70,-5)): girl((x,y,0),rot=r,turn=t,nod=6,dress=(.16,.36,.66))
    area((-2.5,-2.6,2.8),(0,.4,1),1.6,330,(1,.93,.82)); world((.9,.9,1),.22); look('AgX - Medium High Contrast'); cam((0,-5.0,1.9),(0,.3,1.0),42); return sat(1.15)
@sc
def lynch_b(): girl((-.35,.3,0),turn=20,nod=6,dress=(.5,.5,.52)); room(); box((.95,1.1,.25),(.7,.45,.5),mat((.3,.2,.14),.5),.02); box((.95,1.1,.75),(.6,.45,.48),mat((.12,.12,.13),.4),.04); flat(); cam((0,-3.8,1.4),(.1,0,1.05),48)
@sc
def lynch_a():
    room(wall=(.34,.31,.38),floor=(.10,.08,.08)); girl((-.45,.25,0),rot=40,turn=14,nod=6,dress=(.50,.48,.54))
    box((.95,.35,.25),(.7,.45,.5),mat((.10,.06,.05),.4),.02); box((.95,.35,.75),(.62,.48,.50),mat((.03,.03,.035),.35),.05); sc_=box((.63,.35,.76),(.012,.40,.38),mat((1,.30,.72),.5,emit=14),.02)
    area((.60,.33,.78),(-.6,.25,1.1),.42,95,(1,.22,.66),'SQUARE'); area((-2.9,-1,2.6),(-.5,.3,1.2),1.2,26,(.25,.35,1)); world((.2,.2,.5),.03)
    look('AgX - High Contrast'); exposure(.45); cam((-.05,-3.7,1.35),(.05,.3,1.12),45); return lambda a:glow(grain(sat(1.2)(a),.016),.6,20,.6,(1,.8,1))
@sc
def salam_b():
    plane(0,400,mat((.66,.56,.44),.95,bump=.3,bs=200)); world((.6,.72,.95),.8); sun(60,160,2.2)
    for x,y,r in ((-.9,.3,20),(.1,-.2,-30),(.75,.6,70),(1.3,.1,-10)): girl((x,y,0),rot=r,dress=(.05,.05,.055),turn=r/3)
    cam((0,-5,1.6),(.1,0,1),48)
def shawl(loc,rot,m):
    th=np.linspace(0,2*np.pi,72,endpoint=False); V=[];F=[]; pr=[(.0,.255),(.055,.25),(.092,.205),(.108,.13),(.108,.05),(.112,-.02),(.165,-.09),(.222,-.19),(.250,-.45),(.300,-.85),(.40,-1.20),(.50,-1.46)]
    for j,(r,z) in enumerate(pr):
        for t in th:
            o=1-.55*max(0,math.cos(t+math.pi/2))**3*(1 if j>1 and j<6 else .0); V.append((r*math.cos(t)*(1+.05*math.sin(t*9)*(j/11)),.02+r*1.08*math.sin(t)*o,z+1.475))
    n=72
    for i in range(len(pr)-1):
        for j in range(n): a=i*n+j;b=i*n+(j+1)%n; F.append((a,b,b+n,a+n))
    o=add('shawl',V,F,m); o.location=loc; o.rotation_euler=(0,0,math.radians(rot)); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=1
@sc
def salam_a():
    plane(0,900,mat((.60,.46,.34),.95,bump=.3,bs=200)); bl=mat((.012,.012,.016),.8,sheen=.3); world((.5,.5,.6),.55,[(-1,(.5,.4,.3)),(.0,(.98,.70,.46)),(.10,(.88,.72,.60)),(.35,(.52,.58,.66)),(1,(.25,.33,.46))]); sun(6,62,4.2,(1,.58,.28),1)
    box((9,90,2.2),(60,10,9),mat((.55,.42,.33),1,bump=.8,bs=2)); box((-42,120,1),(40,10,10),mat((.55,.42,.33),1,bump=.8,bs=2))
    for i,x in enumerate((-2.55,-1.55,-.55,.45,1.45,2.45)): girl((x,0,0),rot=90,dress=(.02,.02,.025),nod=6); shawl((x,0,0),90,bl)
    fogbox((-90,-3,-.5),(90,140,14),.006,(1,.78,.55)); look('AgX - Medium High Contrast'); exposure(.2); cam((-.1,-15,1.35),(-.1,0,2.15),72); return lambda a:sat(1.25)(a)*np.array([1.03,1,.96])

# ---------- light and colour
@sc
def deakins_b(): girl((-.35,.1,0),turn=25,nod=8); room(); table((.45,.1)); lamp((.45,.1,1.55),e=.0); flat(); cam((0,-3.5,1.45),(0,0,1.2),48)
@sc
def deakins_a():
    girl((-.38,.05,0),rot=30,turn=12,nod=10); room(wall=(.50,.46,.42),floor=(.18,.14,.11)); table((.42,.05)); lamp((.42,.05,1.42),e=30,power=62,col=(1,.62,.32)); point((.42,.05,1.48),10,(1,.62,.32),.05); world((.3,.45,.7),.035)
    look('AgX - Medium High Contrast'); exposure(.55); cam((0,-3.5,1.3),(.02,0,1.15),48); return lambda a:glow(a,.8,14,.4,(1,.85,.65))
@sc
def storaro_b():
    storset((.75,.74,.72),(.75,.74,.72)); girl((.0,-.15,0),turn=0,nod=4); flat(); cam((0,-4.0,1.45),(0,0,1.18),48)
def storset(a,b):
    f=mat((.35,.30,.26),.35); box((0,-1,-.05),(7,9,.1),f); box((-1.75,1.6,1.6),(3.5,.15,3.2),mat(a,.9,bump=.08,bs=14)); box((1.75,1.6,1.6),(3.5,.15,3.2),mat(b,.9,bump=.08,bs=14)); box((0,.95,1.6),(.10,1.3,3.2),mat((.72,.70,.68),.8),.01)
@sc
def storaro_a():
    storset((.70,.36,.16),(.16,.28,.52)); girl((0,-.15,0),turn=0,nod=4,dress=(.82,.80,.77)); area((-2.6,-1.2,1.7),(0,0,1.15),1.3,120,(1,.42,.12)); area((2.6,-1.2,1.9),(0,0,1.15),1.3,130,(.12,.34,1)); area((-1.8,.3,2.9),(-1.7,1.6,1.4),.9,45,(1,.55,.22)); area((1.8,.3,2.9),(1.7,1.6,1.4),.9,45,(.25,.45,1)); world((.5,.5,.6),.02)
    look('AgX - Medium High Contrast'); exposure(.35); cam((0,-4.0,1.45),(0,0,1.18),48); return sat(1.15)
def field(col,n=5200,y1=34):
    m=mat(col,.8,sheen=.5); V=[];F=[]; r=np.random.default_rng(3)
    for i in range(n):
        y=-2.2+ (y1)*r.random()**1.9; x=(r.random()-.5)*(5+y*1.3); h=.38+.34*r.random(); 
        if abs(x-.0)<.42 and -.45<y<.35: h*=.55
        a=r.random()*6.28; dx,dy=.007*math.cos(a),.007*math.sin(a); lx,ly=r.normal(.07,.06),r.normal(0,.05); b=len(V)
        V+=[(x-dx,y-dy,0),(x+dx,y+dy,0),(x+dx+lx*.5,y+dy+ly*.5,h*.6),(x-dx+lx*.5,y-dy+ly*.5,h*.6),(x+lx*1.5,y+ly*1.5,h)]; F+=[(b,b+1,b+2,b+3),(b+3,b+2,b+4)]
    add('grass',V,F,m,False)
@sc
def almendros_b(): plane(0,400,mat((.42,.36,.20),1)); field((.62,.52,.28)); girl((0,0,0),turn=12,nod=4); world((.62,.76,1),1.0); sun(65,190,2.6); cam((0,-3.7,1.35),(0,0,1.12),48)
@sc
def almendros_a():
    plane(0,400,mat((.30,.20,.10),1)); field((.72,.48,.20)); girl((.0,0,0),turn=35,nod=8,dress=(.80,.72,.62)); world((.5,.5,.5),.85,[(-1,(.3,.2,.12)),(-.01,(1,.62,.30)),(.06,(1,.70,.46)),(.2,(.72,.62,.66)),(.5,(.36,.44,.62)),(1,(.18,.26,.44))]); sun(5,-11,7.5,(1,.52,.20),.8); ball((-76,392,35),8.5,mat((1,.72,.40),.5,emit=14))
    fogbox((-30,-1,0),(30,60,9),.008,(1,.75,.45),.6); look('AgX - High Contrast'); exposure(.1); cam((0,-3.7,1.15),(0,0,1.20),48,4); return lambda a:glow(sat(1.3)(a),.86,12,.45,(1,.80,.5))
@sc
def nykvist_b(): girl(turn=14,nod=4); room(); spot((-1.3,-1.8,2.3),(0,0,1.62),85,420,r=.02); spot((1.3,-1.8,2.3),(0,0,1.62),85,380,r=.02); world((1,1,1),.18); cam((0,-1.5,1.64),(0,0,1.625),78)
@sc
def nykvist_a():
    girl(turn=14,nod=4,dress=(.16,.16,.17)); room(wall=(.50,.50,.50)); area((-1.55,-.55,1.9),(0,0,1.60),1.1,44,(1,.93,.86)); world((.7,.82,1),.018); look('AgX - Medium High Contrast'); exposure(.55); cam((0,-1.28,1.64),(0.0,0,1.64),82); return sat(1.1)
@sc
def khondji_b(): girl(turn=-22,nod=6,dress=(.30,.24,.20)); room(); flat(); cam((0,-2.0,1.58),(0,0,1.50),62)
@sc
def khondji_a():
    girl((0,0,0),turn=-22,nod=7,dress=(.16,.11,.09)); box((0,4.2,1.5),(12,.1,5),mat((.16,.12,.08),.9)); plane(0,20,mat((.10,.07,.05),.5))
    r=np.random.default_rng(5)
    for i in range(15): x,y,z=(r.random()-.5)*4.4,1.6+2.3*r.random(),1.45+1.15*r.random(); ball((x,y,z),.032,mat((1,.58,.24),.5,emit=32))
    lathe((.06,-.14,2.18),[(.02,.12),(.10,.11),(.17,.0),(.165,.0),(.09,.10)],mat((.1,.14,.1),.4)); area((.06,-.14,2.17),(0,-.05,1.5),.22,13,(1,.74,.44)); area((-1.4,.9,2.0),(0,0,1.55),.4,11,(1,.60,.30)); world((.2,.3,.25),.02); fogbox((-3,-.9,0),(3,4.1,3),.05,(1,.95,.85),.4)
    look('AgX - Medium High Contrast'); exposure(.7); cam((0,-2.9,1.60),(0,0,1.60),105,2.2,(0,-.09,1.62)); return lambda a:grain(sat(.95)(a)*np.array([1.02,1.0,.93]),.016)
@sc
def willis_b(): girl((0,.45,0),turn=-10,nod=6,dress=(.2,.2,.22)); room(); dsk(); flat(); cam((0,-2.5,1.5),(0,.2,1.28),50)
def dsk(): box((0,-.10,.76),(1.7,.62,.05),mat((.16,.08,.045),.28,coat=.3),.012); box((0,-.10,.37),(1.5,.5,.72),mat((.14,.07,.04),.4),.01)
@sc
def willis_a():
    girl((0,.45,0),turn=-10,nod=13,dress=(.045,.04,.04)); room(wall=(.30,.20,.12),floor=(.12,.07,.05)); dsk(); area((0,.33,2.75),(0,.36,1),.42,46,(1,.66,.32),spread=62); box((-.45,-.15,.80),(.24,.32,.014),mat((.8,.74,.6),.8),.002,12)
    lx=.58; cyl((lx,-.05,.80),.07,.03,mat((.6,.42,.16),.3,metal=.9)); cyl((lx,-.05,.95),.012,.3,mat((.6,.42,.16),.3,metal=.9)); lathe((lx,-.05,1.04),[(.14,0),(.10,.15)],mat((1,.60,.24),.8,emit=1.8)); point((lx,-.05,1.08),1.6,(1,.6,.28),.03)
    world((.2,.15,.1),.01); look('AgX - Medium High Contrast'); exposure(.45); cam((0,-2.5,1.38),(0,.2,1.25),50); return lambda a:a*np.array([1.03,.99,.86])
def dollset(p1,p2,p3,skyc):
    box((0,-1,-.05),(9,8,.1),mat(p3,.35,coat=.3)); box((0,2.9,2.5),(12,.1,6),mat(skyc,.9)); 
    for x in (-1.35,1.35): cyl((x,1.3,1.35),.14,2.7,mat(p1,.35,coat=.3)); ball((x,1.3,2.85),.24,mat(p2,.35,coat=.3))
    lathe((0,1.3,0),[(1.49,2.6),(1.49,2.74)],mat(p1,.4)); 
    for i in range(25): a=math.pi*i/24; ball((1.35*math.cos(a),1.3,2.85+.55*math.sin(a)),.10,mat(p2 if i%2 else (.95,.93,.9),.35,coat=.3))
    for i in range(3): cyl((0,.95-.0*i,.06+.10*i),1.15-.24*i,.11,mat((p1,(.96,.93,.90),p2)[i],.35,coat=.3))
@sc
def barbie_b(): dollset((.72,.68,.66),(.66,.62,.60),(.55,.50,.48),(.66,.70,.75)); girl((0,.95,.31),turn=10,nod=4); flat((0,.9,1.4),1.1); cam((0,-4.3,1.55),(0,.9,1.55),45)
@sc
def barbie_a():
    dollset((1,.36,.55),(1,.62,.70),(1,.52,.62),(.35,.70,.93)); girl((0,.95,.31),turn=10,nod=4,dress=(1,.86,.36),hair=(.07,.035,.018)); 
    for x,z,sx in ((-2.0,3.3,.55),(1.9,2.6,.45),(-.3,4.0,.4)):
        for k in range(4): ball((x+k*.34*sx*1.6,2.86,z+.1*(k%2)),.28*sx*1.5,mat((1,.98,.96),.9),(1,.05,.8))
    sun(38,18,4.2,(1,.96,.88),1.5); area((0,-4.5,2.2),(0,.9,1.4),5,330,(1,.97,.95)); world((.9,.95,1),.55); bpy.context.scene.view_settings.view_transform='Filmic'; look('Medium High Contrast') if False else None; exposure(.2); cam((0,-4.3,1.45),(0,.9,1.62),45); return lambda a:sat(1.28)(curve(a,1.1,.55))
def palace(c1,c2,e=0):
    box((0,1,-.05),(9,12,.1),mat(c2,.12,coat=.5)); box((0,4.6,2.2),(9,.15,5),mat(c1,.8,bump=.05)); 
    for y in (.6,2.4,4.2):
        for x in (-1.55,1.55): cyl((x,y,1.5),.15,3.0,mat(c1,.45)); cyl((x,y,.08),.23,.16,mat(c1,.5)); cyl((x,y,2.95),.23,.14,mat(c1,.5))
        a=[(1.55*math.cos(t),y,3.0+.62*math.sin(t)) for t in np.linspace(0,math.pi,21)]
        cu=bpy.data.curves.new('a','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.11; sp=cu.splines.new('POLY'); sp.points.add(20)
        for i,q in enumerate(a): sp.points[i].co=(*q,1)
        o=bpy.data.objects.new('a',cu); bpy.context.collection.objects.link(o); cu.materials.append(mat(c1,.45))
@sc
def bhansali_b(): palace((.72,.70,.68),(.5,.47,.44)); girl((0,.4,0),turn=0,nod=4); flat((0,.5,1.3),1.3); cam((0,-4.6,1.45),(0,.5,1.5),42)
@sc
def bhansali_a():
    palace((.90,.85,.76),(.62,.55,.46)); girl((0,.4,0),rot=0,turn=0,nod=6,dress=(.97,.95,.92),sheen=.8); r=np.random.default_rng(2)
    for j,(rr,z) in enumerate(((.62,2.75),(.42,2.95),(.22,3.12))):
        n=(18,12,6)[j]
        for i in range(n): a=6.283*i/n; cyl((rr*math.cos(a),1.5+rr*math.sin(a),z+.05),.012,.10,mat((.95,.9,.8),.5),n=12); ball((rr*math.cos(a),1.5+rr*math.sin(a),z+.13),.014,mat((1,.66,.30),.5,emit=130),(1,1,1.9))
        bpy.ops.mesh.primitive_torus_add(location=(0,1.5,z),major_radius=rr,minor_radius=.013); bpy.context.object.data.materials.append(mat((.85,.62,.28),.25,metal=1))
    point((0,1.5,2.7),150,(1,.68,.36),.3); area((-4.0,-.4,3.2),(0,.5,1.1),1.3,760,(1,.72,.42)); area((3.5,-3,2.5),(0,.5,1.2),3,70,(.62,.92,.82)); world((.55,.85,.75),.10); fogbox((-4.2,-3.5,0),(4.2,4.5,4),.022,(1,.94,.82),.5)
    look('AgX - High Contrast'); exposure(-.35); cam((0,-4.6,1.25),(0,.5,1.62),42); return lambda a:glow(sat(1.12)(a),.78,16,.45,(1,.88,.68))

# ---------- mind
def props(k):
    if k==0: # a cup that fell and broke
        m=mat((.90,.88,.84),.25,coat=.5); cupp((.10,.02,.0),(.9,.88,.84),2.0); r=np.random.default_rng(4)
        for i in range(9): a=r.random()*6.28; d=.10+.22*r.random(); box((-.14+d*math.cos(a),-.05+d*.7*math.sin(a),.012),(.05+.05*r.random(),.03+.03*r.random(),.008),m,.002,r.random()*180)
        o=add('spill',[(.17*math.cos(t)*(1+.25*math.sin(3*t))-.12,.11*math.sin(t)*(1+.2*math.cos(2*t))-.06,.003) for t in np.linspace(0,6.28,60,endpoint=False)],[tuple(range(60))],mat((.16,.07,.03),.05,coat=1),False)
    if k==1: # a cake with candles
        cyl((0,0,.07),.20,.14,mat((.96,.80,.78),.6)); cyl((0,0,.19),.14,.11,mat((.97,.94,.90),.6)); cyl((0,0,.005),.27,.012,mat((.95,.95,.95),.3))
        for i in range(5): a=6.283*i/5; x,y=.085*math.cos(a),.085*math.sin(a); cyl((x,y,.285),.006,.09,mat((.95,.75,.35),.5)); ball((x,y,.345),.010,mat((1,.68,.3),.5,emit=70),(1,1,1.9)); point((x,y-.01,.37),.5,(1,.66,.35),.01)
    if k==2: # an empty chair
        m=mat((.34,.22,.14),.45); box((0,0,.25),(.27,.26,.022),m,.008)
        for x in (-.115,.115):
            for y in (-.11,.11): box((x,y,.125),(.02,.02,.25),m,.004)
            box((x,.115,.40),(.02,.02,.30),m,.004)
        for z in (.38,.45,.53): box((0,.115,z),(.25,.014,.035),m,.004)
@sc
def kulface(): girl(turn=0,nod=3,dress=(.42,.42,.44)); room(wall=(.42,.43,.45)); area((-1.6,-1.6,2.2),(0,0,1.62),1.4,70); world((1,1,1),.12); look('AgX - Medium High Contrast'); exposure(.2); cam((0,-1.5,1.63),(0,0,1.615),62); return sat(.9)
def prop(k,bg,c,w): plane(0,6,mat(bg,.55)); box((0,1.2,1),(6,.1,3),mat(bg,.9)); props(k); area((-1.2,-.9,1.5),(0,0,.1),.8,34,c); world((1,1,1),w); look('AgX - Medium High Contrast'); cam((0,-1.5,.75),(0,0,.17 if k<2 else .29),60)
@sc
def kul0(): prop(0,(.30,.34,.40),(.80,.9,1),.10)
@sc
def kul1(): prop(1,(.62,.40,.30),(1,.86,.68),.10)
@sc
def kul2(): prop(2,(.20,.24,.27),(.7,.85,1),.03); exposure(.3)
def feel(wall,key,pw,amb,exp,g=1.0,dress=(.80,.78,.74)):
    girl((0,0,0),turn=12,nod=5,dress=dress); room(wall=wall,floor=tuple(x*.55 for x in wall)); area((-2.2,-2.0,2.6),(0,0,1.2),1.6,pw,key); world(key,amb); look('AgX - Medium High Contrast'); exposure(exp); cam((0,-3.6,1.4),(0,0,1.15),48); return sat(g)
@sc
def feel_b(): return feel((.62,.61,.60),(1,1,1),120,.3,0)
@sc
def feel0(): return feel((1,.72,.16),(1,.95,.75),240,.42,.25,1.15)
@sc
def feel1(): return feel((.28,.50,.80),(.85,.93,1),170,.34,.1,1.1)
@sc
def feel2(): return feel((.62,.05,.04),(1,.72,.62),150,.16,.2,1.15)
@sc
def feel3(): return feel((.10,.10,.12),(.7,.78,1),42,.02,.1,.9)
def forest(c,gc):
    plane(0,60,mat(gc,.95,bump=.4,bs=60)); r=np.random.default_rng(11); m=mat(c,.95,bump=1,bs=5)
    for x,y,a in ((-2.6,1.0,.75),(2.9,2.2,.85),(-4.6,6.5,.9),(1.4,8.5,.8),(5.6,8,.9),(-1.7,13,.85),(4.0,16,.9),(-6.8,14,1),(.6,22,.9),(-4,24,1),(7.5,20,1),(3.2,29,1),(-9,26,1)):
        lathe((x,y,0),[(a*1.9,-.1),(a*1.35,.5),(a*1.08,1.6),(a,4),(a*.9,40)],m)
@sc
def awe_b(): forest((.34,.26,.20),(.26,.24,.16)); girl((.0,.2,0),turn=14,nod=2); world((.9,.95,1),.9); cam((0,-2.5,1.5),(0,.2,1.35),50)
@sc
def awe_a():
    forest((.20,.13,.095),(.10,.11,.06)); girl((.25,1.6,0),rot=165,turn=0,nod=-28,dress=(.86,.84,.80)); world((.75,.88,.92),.35); sun(38,18,6,(1,.86,.62),1); fogbox((-16,-8,0),(16,34,26),.028,(.95,1,.95),.6)
    look('AgX - Medium High Contrast'); exposure(.9); cam((0,-10.5,.9),(.1,3,5.1),30,shift=(0,.0)); return lambda a:sat(1.35)(a)*np.array([.97,1.02,.95])
def face(k):
    girl(turn=0,nod=2,dress=(.10,.10,.11)); box((0,1.6,1.5),(6,.1,4),mat((.20,.20,.22),.9)); w=(1,.95,.88)
    if k==0: area((-1.1,-1.3,2.2),(0,0,1.62),.7,46,w)
    if k==1: area((.0,-.55,1.02),(0,-.03,1.62),.3,12,w)
    if k==2: area((0,-.05,2.5),(0,-.02,1.6),.25,22,w)
    if k==3: area((0,1.2,1.7),(0,1.6,1.68),1.3,26,w,cam=False); 
    world((.6,.7,1),.012 if k<3 else .004); look('AgX - High Contrast'); exposure(.3); cam((0,-1.5,1.63),(0,0,1.62),66); return sat(.85)
for _k in range(4): S[f'face{_k}']=(lambda k:lambda:face(k))(_k)
@sc
def face_b(): girl(turn=0,nod=2); room(); flat(); cam((0,-1.5,1.63),(0,0,1.62),66)

# ---------- fine art
@sc
def caravaggio_b(): girl((.05,0,0),rot=-15,turn=-25,nod=8,dress=(.42,.26,.10)); room(); table((-.45,-.35),r=.34); flat(); cam((0,-2.5,1.45),(-.05,0,1.28),50)
@sc
def caravaggio_a():
    girl((.08,0,0),rot=-15,turn=-30,nod=10,dress=(.46,.25,.07)); room(wall=(.13,.09,.06),floor=(.08,.05,.035),win=False,door=False); table((-.45,-.35),r=.34,m=mat((.20,.10,.05),.4)); 
    spot((-2.1,-1.5,3.0),(.02,0,1.35),44,560,(1,.80,.55),.09,.5); world((.5,.35,.2),.006); look('AgX - High Contrast'); exposure(.55); cam((0,-2.5,1.45),(-.05,0,1.28),50); return lambda a:sat(1.12)(a)
@sc
def expressionism_b(): girl((-.2,0,0),turn=20,nod=4); room(); flat(); cam((0,-3.7,1.45),(0,0,1.18),46)
@sc
def expressionism_a():
    wl=mat((.72,.72,.72),.9); dk=mat((.03,.03,.03),.9); girl((-.58,-.75,0),rot=30,turn=10,nod=10,dress=(.10,.10,.10)); plane(0,20,mat((.45,.45,.45),.6)); box((0,1.5,2.5),(9,.1,6),wl)
    def poly(p,y,m): add('q',[(x,y,z) for x,z in p],[tuple(range(len(p)))],m,False)
    poly([(.95,0),(1.72,0),(1.42,2.35),(1.16,2.62)],1.44,dk); poly([(-1.9,1.55),(-1.35,1.75),(-1.45,2.75),(-1.75,2.45)],1.44,dk); poly([(-1.70,1.70),(-1.48,1.78),(-1.52,2.52),(-1.64,2.38)],1.43,mat((1,1,1),.9,emit=1.2))
    for a,b,c,d in ((-3,0,-.5,1.44),(2.1,0,3.2,3.9),(-2.6,4.2,.2,3.1)): poly([(a,b),(a+.18,b),(c+.05,d),(c,d)],1.445,dk)
    for i in range(5): box((1.5-.28*i+.9,1.0-.25*i,.09+.0*i),(1.3,.26,.18*(5-i)),wl,rot=-9)
    spot((-1.9,-3.9,.42),(.15,1.2,1.75),62,900,(1,1,1),.015,.15); world((1,1,1),.015); look('AgX - High Contrast'); exposure(.2); cam((0,-4.6,1.35),(.05,0,1.42),44,roll=-6); return lambda a:grain(curve(np.repeat(lum(a),3,-1),1.2,.42),.03)
def rocks(m):
    r=np.random.default_rng(8)
    for i in range(16): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=1,location=(r.normal(0,.9),r.normal(.2,.5)+.2,-1.0-.35*r.random())); o=bpy.context.object; o.scale=(.5+.6*r.random(),.5+.5*r.random(),.6+.5*r.random()); o.rotation_euler=(r.random(),r.random(),r.random()); d=o.modifiers.new('d','DISPLACE'); t=bpy.data.textures.new('t','VORONOI'); t.noise_scale=.6; d.texture=t; d.strength=.35; o.data.materials.append(m)
    cyl((0,.1,-.9),.75,1.76,m,r2=.45,n=9)
def ridges(m,seed=2):
    r=np.random.default_rng(seed)
    for k,(y,h,zz) in enumerate(((60,7,-10),(110,15,-12),(190,30,-16),(330,58,-22))):
        x=np.linspace(-y*1.1,y*1.1,160); z=zz+h*(.5+.28*np.sin(x/y*5+r.random()*6)+.20*np.sin(x/y*11+r.random()*6)+.07*np.sin(x/y*31+r.random()*6)); V=[];F=[]
        for i in range(160): V+=[(x[i],y,-60),(x[i],y+abs(z[i])*.1,z[i])]
        for i in range(159): F.append((2*i,2*i+2,2*i+3,2*i+1))
        add('r',V,F,m,False)
@sc
def friedrich_b(): rocks(mat((.30,.28,.26),.95,bump=.5,bs=8)); ridges(mat((.30,.34,.32),1)); girl((0,.1,-.02),turn=10,nod=2); world((.66,.78,1),1.0); sun(55,190,2); cam((0,-3.6,1.3),(0,0,1.05),48)
@sc
def friedrich_a():
    rocks(mat((.05,.055,.065),.9,bump=.6,bs=8)); ridges(mat((.07,.09,.12),1)); girl((0,.1,-.02),rot=180,turn=0,nod=-4,dress=(.05,.055,.07)); world((.5,.5,.6),.55,[(-1,(.55,.62,.72)),(0,(.62,.68,.76)),(.12,(.50,.58,.68)),(.5,(.22,.28,.38)),(1,(.10,.14,.22))])
    ball((26,300,100),9.5,mat((.95,.97,1),.5,emit=7)); sun(18,5,1.6,(.75,.85,1),1); fogbox((-500,18,-70),(500,420,1.5),.020,(.86,.92,1),.3); fogbox((-500,18,1.5),(500,420,60),.0016,(.86,.92,1),.3)
    look('AgX - Medium High Contrast'); exposure(.35); cam((0,-6.4,1.15),(0,0,1.62),46); return lambda a:glow(sat(.55)(a)*np.array([.96,1,1.06]),.72,16,.5)
def dome(e1,e2):
    m=bpy.data.materials.new('d'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); o=n.nodes.new('ShaderNodeOutputMaterial'); em=n.nodes.new('ShaderNodeEmission'); g=n.nodes.new('ShaderNodeNewGeometry'); x=n.nodes.new('ShaderNodeSeparateXYZ'); mr=n.nodes.new('ShaderNodeMapRange'); cr=n.nodes.new('ShaderNodeValToRGB')
    mr.inputs[2].default_value=8; n.links.new(g.outputs['Position'],x.inputs[0]); n.links.new(x.outputs[2],mr.inputs[0]); n.links.new(mr.outputs[0],cr.inputs[0]); n.links.new(cr.outputs[0],em.inputs[0]); n.links.new(em.outputs[0],o.inputs[0]); cr.color_ramp.elements[0].color=(*e1,1); cr.color_ramp.elements[1].color=(*e2,1); em.inputs[1].default_value=.9
    R_=8; pr=[(R_*math.cos(t),R_*math.sin(t)) for t in np.linspace(0,math.acos(1.55/R_),48)]; lathe((0,6,0),pr,m); plane(0,20,mat((.5,.5,.5),.35)); return m
@sc
def turrell_b(): room(w=6); girl((0,.2,0),turn=10,nod=2); flat(); cam((0,-4.0,1.45),(0,0,1.15),46)
@sc
def turrell_a():
    dome((.95,.13,.40),(.98,.34,.50)); world((.05,.22,.62),1.0); lathe((0,6,7.86),[(1.55,0),(1.50,.0)],mat((.2,.05,.1),1)); girl((0,6.2,0),rot=180,turn=0,nod=-30,dress=(.9,.88,.86)); look('None'); exposure(.05); cam((0,-1.3,1.0),(0,6.2,3.75),25); return lambda a:sat(1.25)(a)
@sc
def mashrabiya_b(): room(w=5); girl((-.7,.1,0),rot=20,turn=10,nod=2); cube(.6,(.55,.1,1.45)); flat(); cam((0,-4.2,1.45),(0,0,1.25),46)
def cube(s,c,e=0):
    """A lantern cut with an eight-fold star lattice of our own."""
    from shapely.geometry import Polygon,box as bx; from shapely.ops import unary_union
    from shapely import affinity
    n=3; u=1/n; cut=[]
    def star(cx,cy,r,k=8,q=.62,ro=0): return Polygon([(cx+(r if i%2==0 else r*q)*math.cos(ro+math.pi*i/k),cy+(r if i%2==0 else r*q)*math.sin(ro+math.pi*i/k)) for i in range(2*k)])
    for i in range(n):
        for j in range(n):
            cx,cy=(i+.5)*u,(j+.5)*u; st=star(cx,cy,u*.40); cut.append(st.difference(star(cx,cy,u*.27)).difference(unary_union([affinity.rotate(bx(cx-.006,cy-u*.5,cx+.006,cy+u*.5),22.5*k,origin=(cx,cy)) for k in range(8)]))); cut.append(star(cx,cy,u*.20,8,.55))
    for i in range(n+1):
        for j in range(n+1):
            cx,cy=i*u,j*u; d=star(cx,cy,u*.20,4,.55); cut.append(d)
    f=bx(0,0,1,1).difference(unary_union(cut)).union(bx(0,0,1,1).difference(bx(.035,.035,.965,.965))).buffer(0); ps=list(f.geoms) if f.geom_type=='MultiPolygon' else [f]
    m=mat((.10,.075,.05),.45,metal=.6); cu=bpy.data.curves.new('l','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=.006/s
    for p in ps:
        for ring in [p.exterior,*p.interiors]:
            q=list(ring.coords)[:-1]; sp=cu.splines.new('POLY'); sp.points.add(len(q)-1); sp.use_cyclic_u=True
            for i,(x,y) in enumerate(q): sp.points[i].co=(x-.5,y-.5,0,1)
    cu.materials.append(m)
    for rot,off in (((0,0,0),(0,0,.5)),((math.pi,0,0),(0,0,-.5)),((math.pi/2,0,0),(0,-.5,0)),((-math.pi/2,0,0),(0,.5,0)),((0,math.pi/2,0),(.5,0,0)),((0,-math.pi/2,0),(-.5,0,0))):
        o=bpy.data.objects.new('l',cu); bpy.context.collection.objects.link(o); M=Euler((0,0,math.radians(28))).to_matrix(); o.rotation_euler=(M@Euler(rot).to_matrix()).to_euler(); o.location=Vector(c)+M@(Vector(off)*s); o.scale=(s,s,s)
    cyl((c[0],c[1],c[2]+s/2+.7),.005,1.4,m,n=8)
@sc
def mashrabiya_a():
    room(w=5,wall=(.80,.72,.62),floor=(.55,.45,.36),fr=.6); girl((-.78,-.15,0),rot=25,turn=14,nod=-4,dress=(.88,.84,.78)); c=(.55,.15,1.55); cube(.62,c); bl=ball(c,.03,mat((1,.78,.5),.5,emit=60)); bl.visible_shadow=False; bl.visible_diffuse=False; point(c,1000,(1,.72,.40),.004); world((.3,.4,.7),.02)
    look('AgX - Medium High Contrast'); exposure(.35); cam((0,-4.4,1.4),(0,0,1.38),42); return lambda a:glow(a,.85,12,.35,(1,.85,.6))
