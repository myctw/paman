import bpy,math,random,numpy as np,os,sys
from mathutils import Matrix,Vector
PH=os.path.dirname(os.path.abspath(__file__))+'/ph/'
rnd=random.Random(7); nr=np.random.default_rng(7)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
class B:   # 收集幾何,每種材質一個物件
    def __init__(s): s.v={};s.f={};s.c={};s.M=Matrix()
    def add(s,m,vs,fs,col=(1,1,1)):
        V=s.v.setdefault(m,[]);F=s.f.setdefault(m,[]);C=s.c.setdefault(m,[]);o=len(V)
        V+= [tuple(s.M@Vector(v)) for v in vs]; F+=[tuple(i+o for i in f) for f in fs]; C+=[col]*len(vs)
    def box(s,m,x,y,z,w,d,h,col=(1,1,1),r=0):   # 中心 x,y、底 z
        c,k=math.cos(r),math.sin(r);vs=[]
        for Z in(z,z+h):
            for a,b in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)): vs.append((x+a*c-b*k,y+a*k+b*c,Z))
        s.add(m,vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],col)
    def beam(s,m,a,b,w,col=(1,1,1)):
        a,b=Vector(a),Vector(b);d=(b-a).normalized();u=d.cross(Vector((0,0,1)) if abs(d.z)<.95 else Vector((1,0,0))).normalized()*w/2;v=d.cross(u).normalized()*w/2
        s.add(m,[tuple(p+q) for p in(a,b) for q in(-u-v,u-v,u+v,-u+v)],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],col)
    def cyl(s,m,x,y,z,r,h,n=16,col=(1,1,1),r2=None):
        r2=r if r2 is None else r2;vs=[(x+q*math.cos(2*math.pi*i/n),y+q*math.sin(2*math.pi*i/n),Z) for Z,q in((z,r),(z+h,r2)) for i in range(n)]
        s.add(m,vs,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],col)
    def poly(s,m,p,z,col=(1,1,1)): s.add(m,[(x,y,z) for x,y in p],[tuple(range(len(p)))],col)
    def strip(s,m,A,B_,col=(1,1,1),closed=True):   # 兩條等長 3D 折線之間的面
        n=len(A);s.add(m,list(A)+list(B_),[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n if closed else n-1)],col)
    def done(s,mats,smooth=()):
        for m in s.v:
            me=bpy.data.meshes.new(m);me.from_pydata(s.v[m],[],s.f[m]);at=me.color_attributes.new('c','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.array([(*c[:3],1) for c in s.c[m]],'f').ravel());me.materials.append(mats[m]);o=bpy.data.objects.new(m,me);bpy.context.collection.objects.link(o)
            if m in smooth: me.shade_smooth()
def mat(name,col=(.5,.5,.5),rough=.6,metal=0,emit=0,ecol=None,tex=None,scale=4,tint=None,bump=.6,attr=False,coat=0,alpha=1,trans=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;N=t.nodes;L=t.links;p=N['Principled BSDF'];I=p.inputs;I['Roughness'].default_value=rough;I['Metallic'].default_value=metal;I['Coat Weight'].default_value=coat;I['Alpha'].default_value=alpha;I['Transmission Weight'].default_value=trans
    I['Base Color'].default_value=(*col,1);src=None
    if tex:
        g=N.new('ShaderNodeNewGeometry');mp=N.new('ShaderNodeVectorMath');mp.operation='SCALE';mp.inputs[3].default_value=1/scale;L.new(g.outputs['Position'],mp.inputs[0])
        def im(k,cs):
            f=PH+f'{tex}_{k}.jpg'
            if not os.path.exists(f):return None
            n=N.new('ShaderNodeTexImage');n.image=bpy.data.images.load(f,check_existing=True);n.image.colorspace_settings.name=cs;n.projection='BOX';n.projection_blend=.2;L.new(mp.outputs[0],n.inputs[0]);return n
        d=im('d','sRGB');src=d.outputs[0]
        if tint:
            x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.inputs[7].default_value=(*tint,1);L.new(src,x.inputs[6]);src=x.outputs[2]
        r=im('r','Non-Color')
        if r:L.new(r.outputs[0],I['Roughness'])
        n=im('n','Non-Color')
        if n:nm=N.new('ShaderNodeNormalMap');nm.inputs[0].default_value=bump;L.new(n.outputs[0],nm.inputs[1]);L.new(nm.outputs[0],I['Normal'])
    if attr:
        a=N.new('ShaderNodeVertexColor');a.layer_name='c'
        if src: x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;L.new(src,x.inputs[6]);L.new(a.outputs[0],x.inputs[7]);src=x.outputs[2]
        else: src=a.outputs[0]
    if src:L.new(src,I['Base Color'])
    if emit:
        I['Emission Strength'].default_value=emit
        if attr:L.new(src,I['Emission Color'])
        else:I['Emission Color'].default_value=(*(ecol or col),1)
    return m
def grass():   # 棋盤割草紋 + 真實草皮
    m=mat('turf',tex='leafy_grass',scale=1.6,rough=.8,bump=.5);t=m.node_tree;N=t.nodes;L=t.links;p=N['Principled BSDF'];src=p.inputs['Base Color'].links[0].from_socket
    hs=N.new('ShaderNodeHueSaturation');hs.inputs['Saturation'].default_value=.35;hs.inputs['Value'].default_value=1.15;L.new(src,hs.inputs['Color'])
    tc=N.new('ShaderNodeTexCoord');rt=N.new('ShaderNodeMapping');rt.inputs['Rotation'].default_value=(0,0,math.pi/4);L.new(N.new('ShaderNodeNewGeometry').outputs['Position'],rt.inputs[0]);sp=N.new('ShaderNodeSeparateXYZ');L.new(rt.outputs[0],sp.inputs[0])
    def sq(o):
        a=N.new('ShaderNodeMath');a.operation='MULTIPLY';a.inputs[1].default_value=math.pi/6.4;L.new(o,a.inputs[0]);b=N.new('ShaderNodeMath');b.operation='SINE';L.new(a.outputs[0],b.inputs[0]);c=N.new('ShaderNodeMath');c.operation='MULTIPLY';c.inputs[1].default_value=9;c.use_clamp=False;L.new(b.outputs[0],c.inputs[0]);d=N.new('ShaderNodeClamp');d.inputs[1].default_value=-1;L.new(c.outputs[0],d.inputs[0]);return d.outputs[0]
    ad=N.new('ShaderNodeMath');ad.operation='ADD';L.new(sq(sp.outputs[0]),ad.inputs[0]);L.new(sq(sp.outputs[1]),ad.inputs[1])
    ns=N.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=.12;ns.inputs['Detail'].default_value=8;L.new(N.new('ShaderNodeNewGeometry').outputs['Position'],ns.inputs['Vector'])
    mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=-2;mr.inputs[2].default_value=2;L.new(ad.outputs[0],mr.inputs[0]);cr=N.new('ShaderNodeMix');cr.data_type='RGBA';cr.inputs[6].default_value=(.035,.095,.014,1);cr.inputs[7].default_value=(.075,.165,.026,1);L.new(mr.outputs[0],cr.inputs[0])
    x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='OVERLAY';x.inputs[0].default_value=.75;L.new(cr.outputs[2],x.inputs[6]);L.new(hs.outputs[0],x.inputs[7])
    y=N.new('ShaderNodeMix');y.data_type='RGBA';y.blend_type='MULTIPLY';y.inputs[0].default_value=.55;L.new(x.outputs[2],y.inputs[6]);v=N.new('ShaderNodeMapRange');v.inputs[1].default_value=.3;v.inputs[2].default_value=.7;v.inputs[3].default_value=.55;v.inputs[4].default_value=1.25;L.new(ns.outputs[0],v.inputs[0]);L.new(v.outputs[0],y.inputs[7]);L.new(y.outputs[2],p.inputs['Base Color'])
    for l in list(p.inputs['Roughness'].links):L.remove(l)
    p.inputs['Roughness'].default_value=.75;return m
def curve():   # 場邊界:本壘在原點、中外野朝 +y,逆時針,等距取樣
    P=[]
    for i in range(41):a=math.radians(45-90*i/40+90);P.append((112*math.cos(math.radians(45+90*i/40)),112*math.sin(math.radians(45+90*i/40))))
    P+=[(-72,60),(-60,42),(-46,24),(-32,6),(-19,-9),(-10,-15.5),(0,-17.5),(10,-15.5),(19,-9),(32,6),(46,24),(60,42),(72,60)]
    for _ in range(3):   # 修圓
        Q=[]
        for i in range(len(P)):
            a,b=P[i],P[(i+1)%len(P)];Q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        P=Q
    P=np.array(P);d=np.r_[0,np.cumsum(np.hypot(*(np.roll(P,-1,0)-P).T))];n=360;s=np.linspace(0,d[-1],n,endpoint=False);X=np.interp(s,d,np.r_[P[:,0],P[0,0]]);Y=np.interp(s,d,np.r_[P[:,1],P[0,1]]);P=np.c_[X,Y]
    T=np.roll(P,-1,0)-np.roll(P,1,0);T/=np.hypot(*T.T)[:,None];return P,np.c_[T[:,1],-T[:,0]],d[-1]/n
CP,CN,CS=curve()
def off(d,z,idx=None):
    q=CP+CN*d;I=range(360) if idx is None else idx;return [(q[i%360,0],q[i%360,1],z) for i in I]
CROWD=[(.75,.75,.74),(.6,.62,.66),(.03,.07,.16),(.03,.07,.16),(.05,.05,.06),(.35,.05,.04),(.5,.36,.1),(.12,.2,.32),(.2,.2,.2),(.65,.5,.42)]
SKIN=[(.42,.25,.16),(.5,.31,.2),(.36,.2,.13)];HAIR=(.015,.012,.01)
def person(b,x,y,z,yaw,sit=True,sc=1):
    c=rnd.choice(CROWD);c=tuple(min(1,v*rnd.uniform(.7,1.2)) for v in c);w=.42*sc
    b.box('crowd',x,y,z,w,.26*sc,.62*sc if sit else 1.4*sc,c,yaw);h=z+(.62 if sit else 1.4)*sc
    b.cyl('crowd',x,y,h+.03,.10*sc,.2*sc,6,rnd.choice(SKIN));b.cyl('crowd',x,y,h+.15*sc,.115*sc,.13*sc,6,rnd.choice([HAIR,HAIR,c,(.03,.07,.16)]))
    if rnd.random()<.18:
        for s in(-1,1):b.beam('crowd',(x+s*w*.5*math.cos(yaw),y+s*w*.5*math.sin(yaw),h-.1),(x+s*w*.6*math.cos(yaw),y+s*w*.6*math.sin(yaw),h+.45),.09,rnd.choice(SKIN))
def tier(b,d0,z0,rows,idx,fill,rise=.42,people=True,every=1):
    P=.82;n=len(idx);closed=n==360
    for r in range(rows):
        a=off(d0+r*P,z0+r*rise,idx);c=off(d0+(r+1)*P,z0+r*rise,idx);e=off(d0+(r+1)*P,z0+(r+1)*rise,idx);b.strip('conc',a,c,closed=closed);b.strip('conc',c,e,closed=closed)
        q=CP+CN*(d0+(r+.55)*P)
        for i in idx:
            i%=360;sec=(i%9)
            if sec==0: 
                continue
            j=(i+1)%360;k=max(1,int(np.hypot(*(q[j]-q[i]))/.56));yaw=math.atan2(CN[i,1],CN[i,0])-math.pi/2
            for m in range(k):
                x,y=q[i]+(q[j]-q[i])*(m+.5)/k;b.box('seat',x,y,z0+r*rise+.22,.44,.10,.55,(.03,.09,.2),yaw)
                if people and rnd.random()<fill:person(b,x-CN[i,0]*.16,y-CN[i,1]*.16,z0+r*rise+.32,yaw+rnd.uniform(-.3,.3),rnd.random()<.88)
def diamond(b):
    b.poly('turf',[tuple(p) for p in CP+CN*.0],0)
    def arc(cx,cy,r,a0,a1,n=40):return [(cx+r*math.cos(a0+(a1-a0)*i/n),cy+r*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
    track=[(x,y,.012) for x,y in CP];b.strip('dirt',track,[(x,y,.012) for x,y in CP-CN*4.2])
    r2=29.0;cy=18.4;pts=[]   # 內野紅土外弧
    for i in range(61):
        a=math.radians(-20+220*i/60);x,y=r2*math.cos(a),cy+r2*math.sin(a)
        if y>=abs(x)-2.2:pts.append((x,y))
    b.poly('dirt',[(1.6,-1.6),*pts,(-1.6,-1.6)],.014)
    k=19.4;g=3.0;q=[(0,g*1.6),(k-g*1.35,k),(0,2*k-g*1.6),(-k+g*1.35,k)];R=[]
    for i in range(4):   # 內野草皮,角落沿壘包修圓
        p,c,n=[Vector(q[j%4]) for j in(i-1,i,i+1)]
        for t in np.linspace(0,1,9):
            a=c+(p-c).normalized()*3.2;e=c+(n-c).normalized()*3.2;R.append(tuple((1-t)**2*a+2*t*(1-t)*(c*.55+(p+n)*.225*0+ (a+e)*.225)+t*t*e))
    b.poly('turf',R,.028);b.poly('dirt',arc(0,18.4,2.75,0,2*math.pi)[:-1],.05);b.cyl('dirt',0,18.4,.03,2.6,.22,40,r2=1.1);b.box('white',0,18.4,.25,.61,.15,.02)
    b.poly('dirt',arc(0,0,4.0,0,2*math.pi)[:-1],.034)
    def line(a,c,w=.11,z=.048):
        a,c=Vector(a),Vector(c);n=(c-a).normalized();n=Vector((-n.y,n.x))*w/2;b.poly('chalk',[tuple(a-n),tuple(c-n),tuple(c+n),tuple(a+n)],z)
    for s in(-1,1):
        line((s*.95,.95),(s*78.6,78.6));x0,x1=s*.42,s*1.64
        for p,c in(((x0,-1),(x0,1)),((x1,-1),(x1,1)),((x0,1),(x1,1)),((x0,-1),(x1,-1))):line(p,c,.09)
        line((s*k+s*.9,k-.9+1.0),(s*k+s*.9,k-.9+1.0),.1)if 0 else None
    for x,y in((k,k),(0,2*k),(-k,k)):b.box('white',x,y,.02,.42,.42,.1,r=math.pi/4)
    b.poly('white',[(-.22,.0),(0,-.22),(.22,0),(.22,.22),(-.22,.22)],.06)
def night(st=.35,rot=0,hdr='belfast_sunset_puresky',tint=(1,1,1)):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;e=t.nodes.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(PH+hdr+'.hdr');c=t.nodes.new('ShaderNodeTexCoord');m=t.nodes.new('ShaderNodeMapping');m.inputs['Rotation'].default_value=(0,0,rot);t.links.new(c.outputs['Generated'],m.inputs[0]);t.links.new(m.outputs[0],e.inputs[0]);x=t.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.inputs[7].default_value=(*tint,1);t.links.new(e.outputs[0],x.inputs[6]);t.links.new(x.outputs[2],t.nodes['Background'].inputs[0]);t.nodes['Background'].inputs[1].default_value=st
def light(kind,loc,to,power,size=1,col=(1,.95,.88),spot=1.2):
    l=bpy.data.lights.new('l',kind);l.energy=power;l.color=col
    if kind=='AREA':l.size=size
    else:l.shadow_soft_size=size
    if kind=='SPOT':l.spot_size=spot;l.spot_blend=.5
    o=bpy.data.objects.new('l',l);o.location=loc
    if to is not None:o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    bpy.context.collection.objects.link(o);return o
def camera(loc,to,vfov,w,h):
    c=bpy.data.cameras.new('c');c.sensor_fit='VERTICAL';c.angle_y=vfov;c.clip_end=20000;o=bpy.data.objects.new('c',c);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);s=bpy.context.scene;s.camera=o;s.render.resolution_x=w;s.render.resolution_y=h;return o
def render(out,spp,pct=100,exp=0,look='AgX - Medium High Contrast',alpha=False):
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.02;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.max_bounces=5;c.diffuse_bounces=2;c.glossy_bounces=3;c.transparent_max_bounces=12;c.caustics_reflective=c.caustics_refractive=False;c.sample_clamp_indirect=4
    s.view_settings.view_transform='AgX';s.view_settings.look=look;s.view_settings.exposure=exp;s.render.film_transparent=alpha;s.render.resolution_percentage=pct;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA' if alpha else 'RGB';s.render.filepath=out;s.render.threads_mode='FIXED';s.render.threads=4;bpy.ops.render.render(write_still=True)
def base_mats():
    return dict(turf=grass(),dirt=mat('dirt',tex='playground_sand',scale=2.2,tint=(.70,.40,.27),bump=.7),conc=mat('conc',tex='concrete_floor_02',scale=5,tint=(.75,.77,.8)),seat=mat('seat',rough=.45,attr=True),crowd=mat('crowd',rough=.85,attr=True),white=mat('white',(.8,.8,.78),.5),chalk=mat('chalk',(.75,.75,.72),.9),
        pad=mat('pad',(.012,.045,.035),.5),steel=mat('steel',(.42,.44,.46),.4,.8),dark=mat('dark',(.02,.025,.03),.5),lamp=mat('lamp',(1,.96,.88),emit=60),paint=mat('paint',rough=.5,attr=True),glow=mat('glow',rough=.5,attr=True,emit=3))
def pole(b,x,y,h,to,rows=6,cols=9,face=1.0,power=0):   # 照明塔
    v=(Vector((*to,0))-Vector((x,y,0))).normalized();yaw=math.atan2(v.y,v.x)-math.pi/2;s=Vector((math.cos(yaw),math.sin(yaw),0))
    for q in(-1.1,1.1):b.beam('steel',(x+s.x*q,y+s.y*q,0),(x+s.x*q*.7,y+s.y*q*.7,h),.5)
    n=int(h/4)
    for i in range(n):a=1 if i%2 else -1;b.beam('steel',(x+s.x*a,y+s.y*a,i*4),(x-s.x*a,y-s.y*a,i*4+4),.18)
    b.box('dark',x,y,h-.4,cols*1.15+.6,.35,rows*1.1+.6,r=yaw)
    for r in range(rows):
        for c in range(cols):
            p=(c-(cols-1)/2)*1.15;b.box('dark',x+s.x*p+v.x*.35,y+s.y*p+v.y*.35,h+r*1.1,.95,.5,.92,r=yaw);b.box('lamp',x+s.x*p+v.x*.62,y+s.y*p+v.y*.62,h+r*1.1+.1,.72,.06,.72,r=yaw)
    if power:
        P=b.M@Vector((x+v.x*2,y+v.y*2,h+rows*.55));light('SPOT',P,b.M@Vector((to[0],to[1],0)),power,3,(1,.96,.9),1.5)
