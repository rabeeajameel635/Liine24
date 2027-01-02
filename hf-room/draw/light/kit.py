import bpy,math,numpy as np
from mathutils import Vector,Euler
Z=1.475; G=np.load('girl.npz')
def reset(w=720,h=900,spp=40):
    _c.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.adaptive_threshold=.03; c.max_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6
    s.render.resolution_x=w; s.render.resolution_y=h; s.view_settings.view_transform='AgX'; s.view_settings.look='None'; world((.5,.5,.5),0); return s
def world(col,st,sky=None):
    s=bpy.context.scene; w=s.world or bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; n=w.node_tree; n.nodes.clear(); o=n.nodes.new('ShaderNodeOutputWorld'); b=n.nodes.new('ShaderNodeBackground'); n.links.new(b.outputs[0],o.inputs[0]); b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=st
    if sky: # vertical gradient [(pos,color)...], pos from -1 (down) to 1 (up)
        g=n.nodes.new('ShaderNodeTexCoord'); x=n.nodes.new('ShaderNodeSeparateXYZ'); m=n.nodes.new('ShaderNodeMapRange'); r=n.nodes.new('ShaderNodeValToRGB'); m.inputs[1].default_value=-1
        n.links.new(g.outputs['Generated'],x.inputs[0]); n.links.new(x.outputs[2],m.inputs[0]); n.links.new(m.outputs[0],r.inputs[0]); n.links.new(r.outputs[0],b.inputs[0])
        e=r.color_ramp.elements; 
        while len(e)>1: e.remove(e[0])
        e[0].position=(sky[0][0]+1)/2; e[0].color=(*sky[0][1],1)
        for p,cc in sky[1:]: q=e.new((p+1)/2); q.color=(*cc,1)
def fog(d,col=(1,1,1),an=.3):
    w=bpy.context.scene.world.node_tree; 
    o=[n for n in w.nodes if n.type=='OUTPUT_WORLD'][0]; v=w.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value=d; v.inputs['Color'].default_value=(*col,1); v.inputs['Anisotropy'].default_value=an; w.links.new(v.outputs[0],o.inputs[1])
def fogbox(lo,hi,d,col=(1,1,1),an=.3):
    o=box([(a+b)/2 for a,b in zip(lo,hi)],[b-a for a,b in zip(lo,hi)],None); m=bpy.data.materials.new('fog'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); u=n.nodes.new('ShaderNodeOutputMaterial'); v=n.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value=d; v.inputs['Color'].default_value=(*col,1); v.inputs['Anisotropy'].default_value=an; n.links.new(v.outputs[0],u.inputs['Volume']); o.data.materials.append(m); return o
def mat(col,rough=.6,metal=0,sheen=0,emit=0,sss=0,alpha=1,trans=0,name='m',bump=0,bs=30,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=(*col,1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Sheen Weight'].default_value=sheen; I['Coat Weight'].default_value=coat
    if emit: I['Emission Color'].default_value=(*col,1); I['Emission Strength'].default_value=emit
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.012,.005,.003); I['Subsurface Scale'].default_value=1
    if trans: I['Transmission Weight'].default_value=trans; I['IOR'].default_value=1.3
    if alpha<1: I['Alpha'].default_value=alpha
    if bump:
        t=m.node_tree; n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bs; n.inputs['Detail'].default_value=6; k=t.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value=bump; k.inputs['Distance'].default_value=.02; t.links.new(n.outputs[0],k.inputs['Height']); t.links.new(k.outputs[0],I['Normal'])
    return m
def add(name,v,f,m=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(v if isinstance(v,list) else v.tolist(),[],f if isinstance(f,list) else f.tolist()); me.update()
    if smooth: me.shade_smooth()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    return o
def tintmat(m,skin,lips):
    t=m.node_tree; b=t.nodes['Principled BSDF']; a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='tint'; x=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(a.outputs['Color'],x.inputs[0])
    def mix(c1,c2,f,amt):
        n=t.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; q=t.nodes.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=amt; t.links.new(f,q.inputs[0]); t.links.new(q.outputs[0],n.inputs[0])
        if isinstance(c1,tuple): n.inputs[6].default_value=(*c1,1)
        else: t.links.new(c1,n.inputs[6])
        n.inputs[7].default_value=(*c2,1); return n.outputs[2]
    c=mix(skin,(.80,.36,.30),x.outputs[1],.5); c=mix(c,lips,x.outputs[0],.8); t.links.new(c,b.inputs['Base Color'])
SK=(.80,.58,.47); _c={}
def girl(loc=(0,0,0),rot=0,dress=(.78,.74,.68),skin=SK,hair=(.035,.018,.012),turn=0,nod=0,tilt=0,sheen=.4,veil=None,lips=(.60,.22,.20),rough=.55,plain=None,dx=None):
    r=bpy.data.objects.new('girl',None); bpy.context.collection.objects.link(r); r.location=loc; r.rotation_euler=(0,0,math.radians(rot))
    ms=plain or mat(skin,.48,sss=.12); mf=plain or mat(skin,.46,sss=.12)
    if not plain: tintmat(mf,skin,lips)
    mh=plain or mat(hair,.38,coat=.2); md=plain or dx or mat(dress,rough,sheen=sheen,bump=.05,bs=160); ml=plain or mat((.02,.012,.01),.6)
    def part(k,m,p=r):
        if k not in _c or _c[k].name not in bpy.data.meshes:
            o=add(k,G[k+'_v'],G[k+'_f'],None); _c[k]=o.data
            if k=='head':
                q=G['tint']; c=np.ones((len(q),4),np.float32); c[:,0]=q[:,0]; c[:,1]=q[:,1]; c[:,2]=0; o.data.color_attributes.new('tint','FLOAT_COLOR','POINT').data.foreach_set('color',c.ravel())
        else: o=bpy.data.objects.new(k,_c[k]); bpy.context.collection.objects.link(o)
        o.parent=p; o.data=o.data.copy(); o.data.materials.clear(); o.data.materials.append(m); return o
    for k,m in (('skin',ms),('top',md),('gown',md)): part(k,m).location.z=Z
    h=bpy.data.objects.new('neckpivot',None); bpy.context.collection.objects.link(h); h.parent=r; h.location=(0,.026,Z+.072); h.rotation_euler=(math.radians(nod),math.radians(tilt),math.radians(turn))
    for k,m in (('head',mf),('hair',mh)): o=part(k,m,h); o.location=(0,-.026,.095)
    # closed lids: one dark line each
    for sx in (-1,1):
        cu=bpy.data.curves.new('lash','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.00095; sp=cu.splines.new('POLY'); sp.points.add(14)
        for i in range(15):
            t=-1+2*i/14; x=.0305+.0165*t; z=.0010-.0062*(1-t*t); q=[(x-.0305)/.0195,(z-.0045)/.0135]; y=-.0715-.0170*math.sqrt(max(0,1-q[0]**2-q[1]**2))-.0004; sp.points[i].co=(sx*x,y,z,1)
        o=bpy.data.objects.new('lash',cu); bpy.context.collection.objects.link(o); o.parent=h; o.location=(0,-.026,.095); cu.materials.append(ml)
    return r
def box(c,s,m,bev=0,rot=0):
    x,y,z=[a/2 for a in s]; v=[(a,b,d) for a in(-x,x) for b in(-y,y) for d in(-z,z)]; f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; o=add('box',v,f,m,False); o.location=c; o.rotation_euler=(0,0,math.radians(rot))
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; o.data.shade_smooth()
    return o
def cyl(c,r,h,m,r2=None,n=64,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=h,location=c,rotation=rot); o=bpy.context.object; o.data.shade_smooth(); b=o.modifiers.new('b','BEVEL'); b.width=min(r,h)*.06; b.segments=3; b.limit_method='ANGLE'; o.data.materials.append(m); return o
def ball(c,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=r,location=c); o=bpy.context.object; o.scale=s; o.data.shade_smooth(); o.data.materials.append(m); return o
def lathe(c,prof,m,n=96):
    th=np.linspace(0,2*np.pi,n,endpoint=False); V=[];F=[]
    for r,z in prof: V+= [(r*math.cos(t),r*math.sin(t),z) for t in th]
    for i in range(len(prof)-1):
        for j in range(n): a=i*n+j;b=i*n+(j+1)%n; F.append((a,b,b+n,a+n))
    o=add('lathe',V,F,m); o.location=c; return o
def area(loc,to,size,power,col=(1,1,1),shape='DISK',sy=None,spread=None,cam=False):
    l=bpy.data.lights.new('a','AREA'); l.shape=shape; l.size=size; l.energy=power; l.color=col
    if sy: l.size_y=sy
    if spread: l.spread=math.radians(spread)
    o=bpy.data.objects.new('a',l); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=cam; return o
def spot(loc,to,ang,power,col=(1,1,1),r=.03,blend=.25):
    l=bpy.data.lights.new('s','SPOT'); l.spot_size=math.radians(ang); l.energy=power; l.color=col; l.shadow_soft_size=r; l.spot_blend=blend
    o=bpy.data.objects.new('s',l); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def point(loc,power,col=(1,1,1),r=.03):
    l=bpy.data.lights.new('p','POINT'); l.energy=power; l.color=col; l.shadow_soft_size=r; o=bpy.data.objects.new('p',l); bpy.context.collection.objects.link(o); o.location=loc; return o
def sun(el,az,st,col=(1,1,1),ang=.5):
    l=bpy.data.lights.new('sun','SUN'); l.energy=st; l.color=col; l.angle=math.radians(ang); o=bpy.data.objects.new('sun',l); bpy.context.collection.objects.link(o); e,a=math.radians(el),math.radians(az); d=Vector((math.cos(e)*math.sin(a),math.cos(e)*math.cos(a),math.sin(e))); o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); return o
def cam(loc,to,lens=50,f=None,focus=None,roll=0,shift=(0,0)):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.sensor_width=36; c.sensor_fit='VERTICAL'; c.sensor_height=36; c.shift_x,c.shift_y=shift; c.clip_end=5000
    o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=loc; q=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y'); o.rotation_euler=q.to_euler()
    if roll: o.rotation_euler.rotate_axis('Z',math.radians(roll))
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=(Vector(focus or to)-Vector(loc)).length
    bpy.context.scene.camera=o; return o
WALL=(.74,.72,.69); FLOOR=(.42,.36,.30)
def room(wall=WALL,floor=FLOOR,w=5,d=5,h=3.1,win=True,door=True,fr=.35,ceil=True,wm=None,curtain=True):
    """One plaster room. Window on the left wall, door on the right wall. Back wall at y=1.6."""
    m=wm or mat(wall,.9,bump=.08,bs=14); fl=mat(floor,fr,bump=.03,bs=6); y1=1.6; y0=y1-d-3; L=-w/2;R=w/2; t=.18
    box((0,(y0+y1)/2,-.05),(w+1,y1-y0+1,.1),fl); box((0,y1+t/2,h/2),(w+1,t,h),m)
    if ceil: box((0,(y0+y1)/2,h+.05),(w+1,y1-y0+1,.1),m)
    def side(x,hole):
        if not hole: box((x,(y0+y1)/2,h/2),(t,y1-y0,h),m); return
        a,b,lo,hi=hole; box((x,(y0+a)/2,h/2),(t,a-y0,h),m); box((x,(b+y1)/2,h/2),(t,y1-b,h),m)
        if lo>0: box((x,(a+b)/2,lo/2),(t,b-a,lo),m)
        box((x,(a+b)/2,(hi+h)/2),(t,b-a,h-hi),m)
    side(L-t/2,(-1.1,.6,.75,2.6) if win else None); side(R+t/2,(-.9,.3,0,2.35) if door else None)
    if win:
        wf=mat((.7,.68,.65),.5)
        for yy in (-.25,): box((L-t/2,yy,1.675),(.05,.05,1.85),wf)
        for zz in (1.45,): box((L-t/2,-.25,zz),(.05,1.7,.05),wf)
    box((0,y1-.012,.07),(w,.025,.14),m)
def table(c=(0,0),r=.48,h=.74,m=None,cup=True):
    m=m or mat((.30,.19,.12),.4); cyl((c[0],c[1],h),r,.035,m); cyl((c[0],c[1],h/2),.035,h,m); cyl((c[0],c[1],.015),.24,.03,m)
    if cup: cupp((c[0]-.12,c[1]-.1,h+.018))
def cupp(c,col=(.86,.84,.8),s=1):
    p=[(0,0),(.024,0),(.028,.006),(.036,.03),(.041,.07),(.038,.07),(.033,.03),(.02,.01),(0,.01)]; lathe(c,[(a*s,b*s) for a,b in p],mat(col,.25,coat=.5)); cyl((c[0],c[1],c[2]-.002),.068*s,.006,mat(col,.25,coat=.5))
def lamp(c,drop=1,r=.17,col=(1,.72,.42),e=18,m=None,power=0):
    cyl((c[0],c[1],c[2]+drop/2+.1),.004,drop,mat((.05,.05,.05),.5),n=8); lathe(c,[(.03,.17),(.05,.16),(r,0),(r-.006,0),(.045,.15),(.0,.15)],m or mat((.10,.10,.11),.35,metal=.4)); ball((c[0],c[1],c[2]+.045),.034,mat(col,.5,emit=e))
    if power: point((c[0],c[1],c[2]+.0),power,col,.05)
def copyrender(path,grade=None):
    s=bpy.context.scene; import os; tmp=f'/tmp/r{os.getpid()}.png'; s.render.filepath=tmp; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_depth='16'; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(tmp,check_existing=False); W,H=im.size; im.colorspace_settings.name='Non-Color'; a=np.empty(W*H*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(H,W,4)[::-1,:,:3]; bpy.data.images.remove(im)
    if grade: a=grade(a)
    from PIL import Image; Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(path)
def lum(a): return (a@np.array([.2126,.7152,.0722]))[...,None]
def sat(k): return lambda a: lum(a)+(a-lum(a))*k
def curve(a,c=1.15,p=.5): return np.clip(p+(a-p)*c,0,1)
def grain(a,g=.02,seed=1):
    r=np.random.default_rng(seed).normal(0,1,a.shape[:2]); return a+(r*g*(1-abs(2*lum(a)[...,0]-1)*.6))[...,None]
def glow(a,t=.75,r=18,k=.5,col=(1,1,1)):
    from PIL import Image,ImageFilter; h=np.clip((a-t)/(1-t),0,1); im=Image.fromarray((h*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r*a.shape[1]/240)); return 1-(1-a)*(1-np.asarray(im,np.float32)/255*k*np.array(col))
def flat(to=(0,0,1.3),p=1):
    world((1,1,1),.35*p); area((0,-4,2.6),to,4,260*p); 
