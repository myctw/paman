# 啦啦隊舞台:站在休息室屋頂上帶動看台(背對鏡頭、面向球迷)。輸出 C1 有人、C2 球衣遮罩
import sys,os;sys.path.insert(0,'.')
Q,PC=sys.argv[1],int(sys.argv[2])
p=open('park.py').read();sys.argv=['x','1','8','x'];exec(p[:p.index("from city import")])
from city import citymat;M['city']=citymat()
m=open('men.py').read();a=m.index("def cap2(");e=m.index("FC=dict(");BAT=set();exec(m[a:e])
SY,SZ=-19.2,1.55;T=B();T.box('stage',0,SY,0,15,3.2,SZ);T.box('trim2',0,SY+1.62,SZ-.13,15,.05,.13);T.box('led',0,SY+1.63,.35,14.2,.05,.78)
for r_ in range(30):   # 看台和球迷
    y=SY-8-r_*.86;z=1.2+r_*.50;T.box('conc',0,y,z-.46 if r_ else 0,56,.86,.46 if r_ else z)
    for x in np.arange(-24,24,.56):
        if abs(abs(x)-7.6)<.5 or rnd.random()>.93:continue
        person(T,x+rnd.uniform(-.06,.06),y,z,math.pi+rnd.uniform(-.25,.25),rnd.random()<.35)
        if rnd.random()<.34:   # 加油棒
            c=(.9,.62,.12) if rnd.random()<.6 else (.75,.78,.8);h=z+1.35
            for q in(-1,1):T.beam('stick',(x+q*.10,y+.18,h),(x+q*(.10+rnd.uniform(0,.12)),y+.22,h+.52),.035)
for x in np.arange(-7,7.1,2):T.box('lampx',x,SY-1.45,SZ,.22,.22,.16)
M.update(stick=mat('stick',(.95,.66,.13),.4,emit=.25),stage=mat('stage',(.018,.03,.05),.32),trim2=mat('trim2',(.85,.55,.10),emit=.8),led=mat('led',(.06,.2,.55),emit=.5),lampx=mat('lampx',(1,.92,.75),emit=6))
b.done(M);T.done(M);night(.045,math.radians(200),tint=(.75,.85,1.25))
for x in(-9,0,9):light('SPOT',(x*.8,-9,15),(x*.45,SY,SZ+1),3400,.40,(1,.95,.88),.5)
for x in(-10,10):light('SPOT',(x,-31,12),(x*.2,SY,SZ+1.2),5200,.5,(.72,.84,1),.4)
REAL.update(pant=cm('legg',(.012,.018,.03),.6),sock=cm('s2',(.012,.018,.03),.6),shoe=cm('sh2',W,.5),belt=cm('b2',(.75,.5,.1),.5),glove=cm('g2',(.9,.62,.12),.6),hair=cm('h2',(.020,.012,.008),.35),pom=cm('pom',(.95,.66,.13),.35),pomw=cm('pomw',(.92,.92,.9),.35))
import random;rr=random.Random(5)
PO=[dict(e=[[-.40,1.52,.03],[.40,1.52,.03]],d=[[-.33,1.80,.06],[.33,1.80,.06]],k=[[-.15,.5,.05],[.17,.5,.04]],f=[[-.2,.06,0],[.24,.06,0]]),
 dict(e=[[-.42,1.30,.05],[.34,1.56,.03]],d=[[-.62,1.42,.15],[.42,1.86,.05]],k=[[-.13,.52,.10],[.2,.5,.02]],f=[[-.16,.06,.06],[.32,.06,0]]),
 dict(e=[[-.30,1.58,.02],[.30,1.58,.02]],d=[[-.13,1.88,.05],[.13,1.88,.05]],k=[[-.12,.5,.05],[.15,.68,.28]],f=[[-.14,.06,0],[.15,.30,.05]]),
 dict(e=[[-.34,1.56,.03],[.42,1.30,.05]],d=[[-.42,1.86,.05],[.62,1.42,.15]],k=[[-.2,.5,.02],[.13,.52,.10]],f=[[-.32,.06,0],[.16,.06,.06]])]
before=set(bpy.data.objects);XS=[-2.75,-1.4,0,1.4,2.75]
for i,x in enumerate(XS):
    n0=set(bpy.data.objects);J=dict(h=.93,l=.02,**PO[[0,1,2,3,0][i]]);c=body(J,'stand');long_=i!=3
    if long_:   # 馬尾
        nk=V((0,1.50,-.10));tip=V((.05*(-1)**i,1.20,-.21));cap2(c,'hair',V((0,1.60,-.06)),nk,.045,.055);cap2(c,'hair',nk,tip,.055,.018)
    for h,k in((J['d'][0],'pom'),(J['d'][1],'pom' if i%2 else 'pomw')):
        o=V(h)+Vector((0,0,.05));ell(c,k,o,.10,.10,.10)
        for _ in range(170):
            d=Vector((rr.gauss(0,1),rr.gauss(0,1),rr.gauss(0,1))).normalized();r=rr.uniform(.15,.215);s=Vector((rr.gauss(0,1),rr.gauss(0,1),rr.gauss(0,1)))*.022;q=d.cross(Vector((.3,.2,.9))).normalized()*.011;t=o+d*r+s;z=o+d*.06;c.add(k,[tuple(z-q),tuple(z+q),tuple(t+q*.7),tuple(t-q*.7)],[(0,1,2,3)])
    c.done(REAL);piv=bpy.data.objects.new('piv',None);sc.collection.objects.link(piv) if 'sc' in globals() else bpy.context.scene.collection.objects.link(piv)
    for o in set(bpy.data.objects)-n0-{piv}:
        o.parent=piv;k=o.name.split('.')[0]
        if k in('pant','top','skin'):
            r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.010;r.use_smooth_shade=True;s=o.modifiers.new('s','SMOOTH');s.factor=.5;s.iterations=14
        elif k not in('pom','pomw'):o.data.shade_smooth()
    piv.location=(x,SY+(.35 if i%2 else -.25),SZ);piv.rotation_euler=(0,0,rr.uniform(-.16,.16));piv.scale=(.86,.88,.94)
sc=bpy.context.scene;cam=camera((.6,-12.6,2.75),(0,-20,2.78),math.radians(41),1080,760);cam.data.dof.use_dof=True;cam.data.dof.focus_distance=6.8;cam.data.dof.aperture_fstop=.12
from bpy_extras.object_utils import world_to_camera_view as wv
bpy.context.view_layer.update();print('號碼',[[round(q.x*100,1),round(100-q.y*100,1)] for i,x in enumerate(XS) for q in[wv(sc,cam,Vector((x,SY+(.35 if i%2 else -.25)+.1,SZ+1.17)))]])
render(os.path.abspath('C1.png'),int(Q),PC,exp=.45)
O=set(bpy.data.objects)-before
for o in bpy.data.objects:
    if o.type=='MESH':
        on=o in O and o.name.split('.')[0] in('top','cap');mm=bpy.data.materials.new('z');mm.use_nodes=True;t=mm.node_tree;e=t.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=((1,1,1,1) if on else (0,0,0,1));t.links.new(e.outputs[0],t.nodes['Material Output'].inputs[0]);o.data.materials.clear();o.data.materials.append(mm)
bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=0;cam.data.dof.use_dof=False;sc.view_settings.look='None';sc.cycles.use_denoising=False;sc.cycles.samples=16;sc.view_settings.view_transform='Raw';sc.view_settings.exposure=0;sc.render.filepath=os.path.abspath('C2.png');bpy.ops.render.render(write_still=True);print('OK')
