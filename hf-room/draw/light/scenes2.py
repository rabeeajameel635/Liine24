# Second pass: schools redrawn after the review. These replace the ones of the same name in scenes.py.
from scenes import *
import scenes as Z
def rep(f): Z.S[f.__name__]=f; return f
def brow(f=1,fy=0):
    # a small flag over each closed eye, as a gaffer would set it: top light leaves the sockets dark
    h=[o for o in bpy.data.objects if o.name.startswith('neckpivot')][0]
    for sx in (-1,1):
        t=np.linspace(0,2*np.pi,40,endpoint=False); o=add('flag',[(sx*(.0305+.0215*f*math.cos(a)),-.084-fy+(.022+fy)*math.sin(a),.017+.004*math.cos(a)) for a in t],[tuple(range(40))],mat((.01,.01,.01),1),False); o.parent=h; o.location=(0,-.026,.095); o.visible_camera=False; o.visible_diffuse=False; o.visible_glossy=False
def visor():
    h=[o for o in bpy.data.objects if o.name.startswith('neckpivot')][0]; t=np.linspace(0,2*np.pi,60,endpoint=False)
    o=add('flag',[(.078*math.copysign(abs(math.cos(a))**.6,math.cos(a)),-.078+.036*math.sin(a),.030) for a in t],[tuple(range(60))],mat((.01,.01,.01),1),False); o.parent=h; o.location=(0,-.026,.095); o.visible_camera=False; o.visible_diffuse=False; o.visible_glossy=False
@rep
def willis_a():
    girl((0,.45,0),turn=-10,nod=7,dress=(.045,.04,.04)); visor(); [setattr(m.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'],'default_value',0) for m in bpy.data.materials if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes]; room(wall=(.30,.20,.12),floor=(.12,.07,.05)); dsk(); area((0,.415,2.75),(0,.41,1),.36,60,(1,.66,.32),spread=60); box((-.45,-.15,.80),(.24,.32,.014),mat((.8,.74,.6),.8),.002,12)
    for o in bpy.data.objects:
        if o.name.startswith('box') and o.location.y<0: o.visible_diffuse=False
    area((-.1,1.9,2.7),(-.1,3,1.5),.9,16,(1,.60,.28)); world((.2,.15,.1),.012); look('AgX - Medium High Contrast'); exposure(.55); cam((0,-2.5,1.38),(0,.2,1.25),50); return lambda a:a*np.array([1.03,.99,.86])
@rep
def deakins_a():
    girl((-.38,.05,0),rot=46,turn=14,nod=6); room(wall=(.50,.46,.42),floor=(.18,.14,.11)); table((.42,-.15)); lamp((.42,-.15,1.52),e=30,power=70,col=(1,.62,.32)); point((.30,-.25,1.53),26,(1,.62,.32),.06); world((.3,.45,.7),.035)
    look('AgX - Medium High Contrast'); exposure(.6); cam((0,-3.3,1.32),(.02,0,1.18),48); return lambda a:glow(a,.8,14,.4,(1,.85,.65))
@rep
def almendros_a():
    plane(0,400,mat((.30,.20,.10),1)); field((.72,.48,.20)); girl((.0,0,0),turn=35,nod=8,dress=(.80,.72,.62)); world((.5,.5,.5),1.15,[(-1,(.25,.18,.13)),(-.01,(1,.50,.24)),(.05,(1,.60,.36)),(.16,(.90,.62,.60)),(.34,(.48,.48,.68)),(1,(.16,.24,.46))]); area((-2.5,9,1.9),(0,0,1.35),6,620,(1,.55,.26))
    fogbox((-30,-1,0),(30,60,9),.006,(1,.75,.50),.5); look('AgX - High Contrast'); exposure(.35); cam((0,-3.7,1.15),(0,0,1.20),48,4); return lambda a:sat(1.3)(a)
@rep
def khondji_a():
    girl((0,0,0),turn=-22,nod=4,dress=(.16,.11,.09)); box((0,4.4,1.5),(12,.1,5),mat((.20,.17,.10),.9)); plane(0,20,mat((.10,.07,.05),.5))
    r=np.random.default_rng(5)
    for x,y,ro,c in ((-.34,.62,60,(.30,.26,.20)),(.36,.70,-70,(.24,.20,.12)),(-.62,1.15,-30,(.34,.20,.12)),(.68,1.3,20,(.16,.20,.18)),(.10,1.5,100,(.30,.28,.24)),(-.30,1.9,-90,(.22,.16,.10)),(.46,2.1,45,(.26,.24,.20))): girl((x,y,(r.random()-.5)*.14),rot=ro,turn=ro/6,nod=8,dress=c,hair=((.05,.03,.02),(.16,.08,.04),(.02,.02,.025))[int(abs(ro))%3])
    for x,y,z in ((-.75,2.6,2.02),(.20,3.0,2.10),(.85,2.4,1.98)): ball((x,y,z),.022,mat((1,.62,.28),.5,emit=14)); point((x,y-.05,z),11,(1,.66,.34),.03)
    area((-.35,-.85,2.15),(0,-.05,1.58),.5,15,(1,.74,.44)); area((-1.4,.9,2.3),(0,.6,1.55),.5,20,(1,.66,.36)); area((1.3,1.4,2.4),(.2,1.2,1.5),.5,15,(.85,.85,.45)); world((.2,.3,.25),.02); fogbox((-3,-.9,0),(3,4.1,3),.028,(1,.95,.85),.4)
    look('AgX - Medium High Contrast'); exposure(.25); cam((0,-2.9,1.60),(0,0,1.60),105,2.8,(0,-.09,1.62)); return lambda a:grain(sat(.95)(a)*np.array([1.02,1.0,.90]),.016)
@rep
def barbie_a():
    dollset((1,.36,.55),(1,.62,.70),(1,.52,.62),(.35,.70,.93)); girl((0,.95,.31),turn=10,nod=4,dress=(.97,.95,.94),hair=(.07,.035,.018)); 
    for x,z,sx in ((-2.0,3.3,.55),(1.9,2.6,.45),(-.3,4.0,.4)):
        for k in range(4): ball((x+k*.34*sx*1.6,2.86,z+.1*(k%2)),.28*sx*1.5,mat((1,.98,.96),.9),(1,.05,.8))
    spot((1.5,2.7,3.6),(0,.95,1.5),42,2600,(1,.92,.74),.05,.3); sun(44,28,2.6,(1,.94,.82),1.2); area((0,-4.5,2.2),(0,.9,1.4),5,270,(1,.97,.95)); world((.9,.95,1),.5); bpy.context.scene.view_settings.view_transform='Filmic'; exposure(.2); cam((0,-4.3,1.45),(0,.9,1.62),45); return lambda a:sat(1.28)(curve(a,1.1,.55))
@rep
def bhansali_a():
    palace((.90,.85,.76),(.62,.55,.46)); girl((0,.4,0),rot=0,turn=0,nod=6,dress=(.97,.95,.92),sheen=.8); r=np.random.default_rng(2)
    box((0,1.5,4.3),(9,9,.1),mat((.86,.78,.66),.8))
    for j,(rr,z) in enumerate(((.62,2.55),(.42,2.75),(.22,2.92))):
        n=(18,12,6)[j]
        for i in range(n): a=6.283*i/n; cyl((rr*math.cos(a),1.5+rr*math.sin(a),z+.05),.012,.10,mat((.95,.9,.8),.5),n=12); ball((rr*math.cos(a),1.5+rr*math.sin(a),z+.13),.014,mat((1,.66,.30),.5,emit=110),(1,1,1.9))
        bpy.ops.mesh.primitive_torus_add(location=(0,1.5,z),major_radius=rr,minor_radius=.013); bpy.context.object.data.materials.append(mat((.85,.62,.28),.25,metal=1))
    cyl((0,1.5,3.6),.012,1.3,mat((.85,.62,.28),.25,metal=1),n=12); point((0,1.5,2.5),95,(1,.68,.36),.3)
    for y in (-.5,1.5,3.3): spot((-5.2,y-2.1,4.15),(0,y+.9,.95),15,16000,(1,.66,.34),.05,.75)
    area((3.5,-3,2.5),(0,.5,1.2),3,26,(.62,.92,.80)); area((0,1.4,1.2),(0,1.6,4.2),3,45,(1,.78,.5)); world((.55,.85,.75),.06); fogbox((-4.2,-3.5,0),(4.2,4.5,4.2),.06,(1,.94,.82),.55)
    look('AgX - High Contrast'); exposure(-.25); cam((0,-4.6,1.25),(0,.5,1.55),44); return lambda a:glow(sat(1.12)(a),.84,14,.4,(1,.88,.68))
@rep
def feel0(): return feel((1,.86,.05),(1,.99,.84),250,.5,.25,1.2,(.84,.83,.80))
def _f2():
    girl(turn=0,nod=6,dress=(.10,.10,.11)); brow(); box((0,1.6,1.5),(6,.1,4),mat((.20,.20,.22),.9)); area((0,-.05,2.55),(0,-.04,1.6),.34,26,(1,.95,.88)); world((.6,.7,1),.010); look('AgX - High Contrast'); exposure(.45); cam((0,-1.5,1.63),(0,0,1.62),66); return sat(.85)
Z.S['face2']=_f2
@rep
def friedrich_a():
    rocks(mat((.05,.055,.065),.9,bump=.6,bs=8)); girl((0,.1,-.02),rot=180,turn=0,nod=-4,dress=(.05,.055,.07)); world((.5,.5,.6),.55,[(-1,(.60,.67,.76)),(-.02,(.62,.68,.76)),(0,(.62,.68,.76)),(.12,(.50,.58,.68)),(.5,(.22,.28,.38)),(1,(.10,.14,.22))])
    ball((26,300,100),9.5,mat((.95,.97,1),.5,emit=7)); sun(18,5,1.6,(.75,.85,1),1)
    # a sea of real fog: a bright floor of it, and soft banks that thin out at their edges
    plane(-9,900,mat((.66,.73,.82),1,emit=.10)); rf=np.random.default_rng(21); vm=None
    for i in range(46):
        y=24+190*rf.random()**1.5; x=(rf.random()-.5)*y*1.3; w=y*(.16+.22*rf.random()); h=1.3+y*.030*(.5+rf.random()); bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,radius=1,location=(x,y,-7.5+h*.35)); o=bpy.context.object; o.scale=(w,w*.5,h); o.data.shade_smooth()
        if vm is None:
            q=fogbox((-1,-1,-99),(1,1,-98),.085,(.93,.96,1),.15); vm=(q or bpy.data.objects[-1]).data.materials[0] if q else bpy.data.materials['fog']
        o.data.materials.append(vm)
    r=np.random.default_rng(12)
    def fr(u):
        o=0
        for k in range(1,8): g=r.random(600); o=o+np.interp(u*2.0**k%599,np.arange(600),g)*.55**k
        return o
    for yy,h,c in ((95,15,.08),(150,30,.14),(230,50,.24),(310,66,.36)):
        xx=np.linspace(-yy,yy,700); u=(xx/yy+1)*2.2; big=np.clip(np.interp(u+r.random()*3,np.linspace(0,8,14),r.random(14)),.0,1); z=-16+h*(np.clip(big*1.5-.45,0,1)*.9+.34*(fr(u+3)-.55)); V=[];Fc=[]
        for j in range(700): V+=[(xx[j],yy,-40),(xx[j],yy,z[j])]
        for j in range(699): Fc.append((2*j,2*j+2,2*j+3,2*j+1))
        add('r',V,Fc,mat((c*.75,c*.9,c*1.1),1,emit=.25*c),False)
    fogbox((-400,40,-30),(400,400,-6.5),.03,(.90,.94,1),.2)
    fogbox((-500,16,-4),(500,420,60),.0012,(.86,.92,1),.3)
    look('AgX - Medium High Contrast'); exposure(.3); cam((0,-6.4,1.15),(0,0,1.62),46); return lambda a:glow(sat(.55)(a)*np.array([.96,1,1.06]),.75,16,.45)
def veil(loc,rot,m,lean=0,step=0,seed=0):
    """A walking woman in one long black veil: round head, soft shoulder, cloth trailing behind."""
    th=np.linspace(0,2*np.pi,120,endpoint=False); V=[];F=[]; r=np.random.default_rng(seed); ph=r.random()*6
    pr=[(.0,1.765,.02),(.055,1.755,.02),(.094,1.72,.036),(.108,1.655,.046),(.104,1.57,.050),(.112,1.50,.040),(.165,1.42,.03),(.215,1.34,.035),(.235,1.15,.045),(.235,.95,.06),(.262,.65,.09),(.305,.32,.13),(.36,.03,.18),(.37,.005,.19)]
    for j,(rr,z,b) in enumerate(pr):
        t=j/(len(pr)-1)
        for a in th:
            fold=1+.085*max(0,t-.45)*2*(math.sin(a*11+ph)+.5*math.sin(a*19+2*ph)); back=max(0,math.sin(a)); front=max(0,-math.sin(a))
            V.append((rr*.86*math.cos(a)*fold,rr*math.sin(a)*fold+b*(1+1.5*back*t)-.05*(1-t)-step*front*t*t,z))
    n=120
    for i in range(len(pr)-1):
        for j in range(n): a=i*n+j;b=i*n+(j+1)%n; F.append((a,b,b+n,a+n))
    o=add('veil',V,F,m); o.location=loc; o.rotation_euler=(0,0,math.radians(rot)); return o
@rep
def salam_a():
    plane(0,900,mat((.60,.46,.34),.95,bump=.3,bs=200)); bl=mat((.008,.008,.011),.7,sheen=.25); world((.5,.5,.6),.55,[(-1,(.5,.4,.3)),(.0,(.98,.70,.46)),(.10,(.88,.72,.60)),(.35,(.52,.58,.66)),(1,(.25,.33,.46))]); sun(9,64,6.5,(1,.56,.26),1)
    box((9,90,-.2),(60,10,9),mat((.55,.42,.33),1,bump=.8,bs=2)); box((-42,120,-2.6),(40,10,10),mat((.55,.42,.33),1,bump=.8,bs=2))
    for i,x in enumerate((-1.72,-.88,-.04,.80,1.64)):
        g=girl((x+(.05 if i%2 else 0),0,0),rot=90,nod=5)
        for o in list(g.children):
            if o.name.startswith(('gown','top','skin')): bpy.data.objects.remove(o)
        veil((x+(.05 if i%2 else 0),0,0),90,bl,step=.10 if i%2 else .03,seed=i)
    fogbox((-90,-3,-.5),(90,140,14),.006,(1,.78,.55)); look('AgX - Medium High Contrast'); exposure(.2); cam((0,-13.5,1.2),(0,0,1.75),80); return lambda a:sat(1.25)(a)*np.array([1.03,1,.96])

def brokencup():
    import bmesh; rim=.088; H=.135; prof=lambda z:.050+.038*min(1,z/H)**.55
    m=mat((.90,.88,.84),.22,coat=.6)
    def piece(t0,t1,z0,z1,seed,loc,rot):
        r=np.random.default_rng(seed); n=44; k=14; jt=np.interp(np.linspace(0,1,n),np.linspace(0,1,7),r.uniform(-.030,.012,7)); jl=np.interp(np.linspace(0,1,k),np.linspace(0,1,5),r.uniform(-.16,.16,5)); jr=np.interp(np.linspace(0,1,k),np.linspace(0,1,5),r.uniform(-.16,.16,5)); V=[];F=[]
        for j in range(k):
            for i in range(n):
                u=i/(n-1); t=t0+jl[j]+(t1+jr[j]-t0-jl[j])*u; z=z0+(z1+jt[i]*(1 if z1<H else .0)-z0)*j/(k-1); V.append((prof(z)*math.cos(t),prof(z)*math.sin(t),z))
        for j in range(k-1):
            for i in range(n-1): a=j*n+i; F.append((a,a+1,a+n+1,a+n))
        o=add('shard',V,F,m); c=np.array(V).mean(0)
        for v in o.data.vertices: v.co=Vector(v.co)-Vector(c)
        q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.0065; q.offset=0; o.rotation_euler=rot; o.location=loc; bpy.context.view_layer.update(); lo=min((o.matrix_world@v.co).z for v in o.data.vertices); o.location.z+=.004-lo; return o
    b=piece(.9,5.1,.0,H*.999,3,(.09,.05,.1),(0,0,0)); b.data.shade_smooth()
    lathe((0,0,0),[(0,.002),(.050,.002),(.050,.008),(0,.008)],m).location=(b.location.x+.012,b.location.y-.004,0)
    bpy.ops.mesh.primitive_torus_add(location=(.215,.06,.07),major_radius=.036,minor_radius=.0085,rotation=(math.pi/2,0,.2)); bpy.context.object.data.materials.append(m)
    for sd,t0,t1,z0,z1,x,y,rt in ((11,0,1.1,.02,H*.9,-.10,-.10,(1.45,.1,.5)),(12,0,.75,.05,H,.00,-.17,(1.7,.2,2.1)),(13,0,.55,.03,.09,-.22,-.03,(1.5,-.2,1.2)),(14,0,.6,.07,H,.19,-.13,(1.6,.1,-.6)),(15,0,.35,.05,.09,-.06,-.02,(1.5,0,2.8)),(16,0,.3,.03,.06,.09,-.21,(1.6,0,.3))): piece(t0,t1,z0,z1,sd,(x,y,.05),rt)
    add('spill',[(.15*math.cos(t)*(1+.22*math.sin(3*t))-.07,.085*math.sin(t)*(1+.2*math.cos(2*t))-.05,.002) for t in np.linspace(0,6.28,80,endpoint=False)],[tuple(range(80))],mat((.14,.06,.025),.04,coat=1),False)
@rep
def kul0():
    bg=(.30,.34,.40); plane(0,6,mat(bg,.55)); box((0,1.2,1),(6,.1,3),mat(bg,.9)); brokencup(); area((-1.2,-.9,1.5),(0,0,.1),.5,34,(.80,.9,1)); world((1,1,1),.08); look('AgX - Medium High Contrast'); cam((0,-1.35,.80),(0,-.03,.05),60)
def storset(a,b):
    f=mat((.35,.30,.26),.35); box((0,-1,-.05),(7,9,.1),f); box((-1.75,1.6,1.6),(3.5,.15,3.2),mat(a,.9,bump=.08,bs=14)); box((1.75,1.6,1.6),(3.5,.15,3.2),mat(b,.9,bump=.08,bs=14))
Z.storset=storset
def cove(e,inner=0,outer=7.0):
    # a floor that melts into the wall: lit matte under the girl, the wall's own glow at the edge
    m=bpy.data.materials.new('cove'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); N=n.nodes.new; o=N('ShaderNodeOutputMaterial'); e2=N('ShaderNodeEmission'); e2.inputs[0].default_value=(*e,1); e2.inputs[1].default_value=.79; em=N('ShaderNodeEmission'); em.inputs[0].default_value=(*e,1); em.inputs[1].default_value=.9; d=N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(.98,.72,.90,1)
    g=N('ShaderNodeNewGeometry'); v=N('ShaderNodeVectorMath'); v.operation='DISTANCE'; v.inputs[1].default_value=(0,6,0); mr=N('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs[1].default_value=inner; mr.inputs[2].default_value=outer; x=N('ShaderNodeMixShader'); L=n.links.new
    L(g.outputs['Position'],v.inputs[0]); L(v.outputs['Value'],mr.inputs[0]); L(mr.outputs[0],x.inputs[0]); L(e2.outputs[0],x.inputs[1]); L(em.outputs[0],x.inputs[2]); L(x.outputs[0],o.inputs[0]); return m
@rep
def turrell_a():
    e=(.95,.13,.40); dome(e,(.98,.34,.50)); bpy.data.objects['p'].data.materials.clear(); bpy.data.objects['p'].data.materials.append(cove(e)); world((.05,.22,.62),1.0); lathe((0,6,7.86),[(1.55,0),(1.50,.0)],mat((.2,.05,.1),1)); girl((0,6.2,0),rot=180,turn=0,nod=-30,dress=(.95,.95,.96)); area((0,5.2,7.2),(0,6.2,1),1.4,420,(1,.97,1)); look('None'); exposure(.05); cam((0,-1.3,1.0),(0,6.2,3.75),25); return lambda a:curve(sat(1.75)(a),1.08,.5)
