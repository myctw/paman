import sys,json,time;sys.path.insert(0,'.');from lib import *
P=json.load(open('poses.json'));NEAR=['bat','bat_load','load','sw1','sw2','swing','sw3','follow','set','set_lift','lift','lift_stride','stride','stride_fire','fire','squat'];ALL=['stand','ready','throw','scoop','catch','joy']+['run%d'%i for i in range(8)]
BAT=set(NEAR[:8]);reset()
def cap2(b,m,a,c,r0,r1,n=12,k=5):   # 兩端圓的錐形
    a,c=Vector(a),Vector(c);d=c-a;L=d.length;d=d.normalized() if L>1e-6 else Vector((0,0,1));u=d.cross(Vector((0,0,1)) if abs(d.z)<.95 else Vector((1,0,0))).normalized();v=d.cross(u);R=[]
    for j in range(k):t=-math.pi/2+math.pi/2*(j+.02)/(k-1);R.append((a+d*r0*math.sin(t),r0*math.cos(t)))
    for j in range(k):t=math.pi/2*(j-.0)/(k-1)*.985;R.append((c+d*r1*math.sin(t),r1*math.cos(t)))
    vs=[tuple(p+(u*math.cos(2*math.pi*i/n)+v*math.sin(2*math.pi*i/n))*r) for p,r in R for i in range(n)];q=len(R)
    b.add(m,vs,[tuple(range(n))[::-1],tuple(range((q-1)*n,q*n))]+[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(q-1) for i in range(n)])
def ell(b,m,c,rx,ry,rz,R=None,n=20,k=12,lo=-1.5708):
    vs=[]
    for j in range(k+1):
        t=lo+(math.pi/2-lo)*j/k
        for i in range(n):
            a=2*math.pi*i/n;p=Vector((rx*math.cos(t)*math.cos(a),ry*math.cos(t)*math.sin(a),rz*math.sin(t)));vs.append(tuple(Vector(c)+(R@p if R else p)))
    b.add(m,vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(k) for i in range(n)]+[tuple(range(n))[::-1]])
V=lambda p:Vector((p[0],-p[2],p[1]))   # 遊戲座標 -> Blender:面向 +z(朝鏡頭)= -y
mx=lambda a,c,t:a+(c-a)*t
def body(J,name):
    b=B();l=J['l'];hip=V((0,J['h'],-l*.12));up=Vector((0,-math.sin(l),math.cos(l)));fw=Vector((0,-math.cos(l),-math.sin(l)));nk=hip+up*.5;X=Vector((1,0,0));bat=name in BAT
    fz=(V(J['f'][0])+V(J['f'][1]))/2
    for i in(0,1):
        s=1 if i else -1;h=hip+X*.095*s-Vector((0,0,.03));k=V(J['k'][i]);f=V(J['f'][i]);an=mx(f,k,.13);mid=mx(k,an,.32)+(k-h).normalized()*.0
        cap2(b,'pant',h,mx(h,k,.45),.112,.098);cap2(b,'pant',mx(h,k,.45),k,.098,.076);cap2(b,'pant',k,mid,.076,.072);cap2(b,'pant',mid,mx(k,an,.62),.072,.058);cap2(b,'sock',mx(k,an,.55),an,.052,.040)
        d=Vector((f.x-h.x,0,0))*.25+Vector((0,-1,0));kd=Vector((k.x-f.x,k.y-f.y,0));d=(Vector((0,-1,0))*.7+(kd if kd.length>.12 and kd.y<.1 else Vector((0,0,0)))+Vector((.22*s,0,0))).normalized()
        g=Vector((f.x,f.y,f.z));cap2(b,'shoe',g-d*.045+Vector((0,0,-.012)),g+d*.13+Vector((0,0,-.025)),.045,.036);cap2(b,'shoe',g+Vector((0,0,.03)),an,.043,.042)
    ell(b,'pant',hip+up*.03,.165,.12,.12);R=Matrix((X,-fw,up)).transposed()
    b2=hip+up*.09;ell(b,'belt',b2,.158,.118,.028,R)
    ell(b,'top',hip+up*.15,.160,.118,.13,R);ell(b,'top',hip+up*.29,.178,.122,.17,R);ell(b,'top',hip+up*.40,.190,.112,.105,R);cap2(b,'top',nk-X*.14-up*.06,nk+X*.14-up*.06,.075,.075);cap2(b,'top',nk-up*.05,nk+up*.0,.09,.062)
    for i in(0,1):
        s=1 if i else -1;sh=nk+X*.185*s-up*.065;e=V(J['e'][i]);h=V(J['d'][i]);
        cap2(b,'top',sh,mx(sh,e,.5),.080,.074);cap2(b,'top',mx(sh,e,.5),mx(sh,e,.86),.074,.070);cap2(b,'skin',mx(sh,e,.6),e,.048,.043);cap2(b,'skin',e,mx(e,h,.45),.044,.041);cap2(b,'skin',mx(e,h,.45),h,.041,.027)
        dd=(h-e).normalized()
        if bat:cap2(b,'bgl',h-dd*.01,h+dd*.05,.042,.040)
        elif i==0:
            q=h+dd*.09;ell(b,'glove',q,.105,.062,.125);cap2(b,'glove',h,h+dd*.05,.055,.065);cap2(b,'glove',q+Vector((.07,-.02,.0)),q+Vector((.10,-.05,.10)),.03,.026)
        else:cap2(b,'skin',h,h+dd*.055,.034,.030)
    hd=nk+up*.11+Vector((0,0,.095))+fw*.045;yaw=0
    if bat:yaw=-1.25    # 打者轉頭看投手
    Rh=Matrix.Rotation(yaw,3,'Z')@Matrix.Rotation(-.12 if l<.3 else .25,3,'X');f=lambda x,y,z:hd+Rh@Vector((x,y,z))
    cap2(b,'skin',nk-up*.03,hd-Vector((0,0,.06)),.055,.052);ell(b,'skin',hd,.076,.092,.112,Rh);ell(b,'skin',f(0,-.03,-.055),.052,.058,.055,Rh);cap2(b,'skin',f(0,-.09,.01),f(0,-.108,-.018),.012,.015)
    for s in(-1,1):ell(b,'skin',f(.078*s,.008,-.01),.012,.022,.03,Rh);ell(b,'hair',f(.031*s,-.084,.018),.013,.008,.007,Rh);ell(b,'hair',f(.031*s,-.086,.036),.02,.008,.005,Rh)
    ell(b,'hair',f(0,.022,-.005),.082,.082,.085,Rh);C=f(0,.004,.038);hr=(.094,.112,.098) if bat else (.086,.102,.090);ell(b,'cap',C,*hr,Rh,lo=-.12 if not bat else -.35)
    if bat:
        for s in(-1,1):ell(b,'cap',f(.078*s,.012,-.015),.022,.045,.055,Rh)
    vs=[];n=12   # 帽簷
    for z0 in(0,-.012):
        for j in range(5):
            for i in range(n+1):a=math.radians(-68+136*i/n);r=1+.95*(j/4)*max(0,math.cos(a*90/68))**.6*.78;x=.082*math.sin(a)*(1+.08*j/4);y=-.098*math.cos(a)-(r-1)*.098;vs.append(tuple(f(x,y+.004,.044+z0-.018*(j/4)**2-3*x*x)))
    q=5*(n+1);F=[(o+j*(n+1)+i,o+j*(n+1)+i+1,o+(j+1)*(n+1)+i+1,o+(j+1)*(n+1)+i) for o in(0,q) for j in range(4) for i in range(n)]+[(4*(n+1)+i,4*(n+1)+i+1,q+4*(n+1)+i+1,q+4*(n+1)+i) for i in range(n)];b.add('cap',vs,F)
    if 'b' in J and J['b']:
        h=(V(J['d'][0])+V(J['d'][1]))/2;t=V(J['b']);d=(t-h).normalized();cap2(b,'bat',h-d*.08,h+d*.28,.017,.017);cap2(b,'bat',h+d*.28,h+d*.55,.017,.034);cap2(b,'bat',h+d*.55,h+d*.80,.034,.035);cap2(b,'bat',h-d*.095,h-d*.085,.026,.026)
    return b
def cm(n,c,r=.8,sheen=0):m=mat(n,c,r);m.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value=sheen;return m
W=(.78,.78,.78);REAL=dict(pant=cm('pant',W,.85,.2),top=cm('top',W,.85,.2),cap=cm('cap',W,.8),sock=cm('sock',W,.9),belt=cm('belt',(.02,.02,.025),.5),shoe=cm('shoe',(.02,.02,.025),.4),skin=cm('skin',(.50,.30,.19),.5),hair=cm('hair',(.012,.01,.009),.6),glove=cm('glove',(.22,.095,.035),.5),bgl=cm('bgl',(.05,.05,.06),.6),bat=cm('bat',(.50,.30,.13),.3));REAL['skin'].node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value=.1
FC=dict(top=(1,0,0),cap=(0,1,0),sock=(0,1,0),pant=(0,0,1));FLAT={}
for k in REAL:
    m=bpy.data.materials.new('f'+k);m.use_nodes=True;t=m.node_tree;e=t.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=(*FC.get(k,(0,0,0)),1);t.links.new(e.outputs[0],t.nodes['Material Output'].inputs[0]);FLAT[k]=m
w=bpy.data.worlds.new('w');sc=bpy.context.scene;sc.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs[0].default_value=(.55,.68,.85,1)
for p,e in(((-6,-5,8),420),((6,-5,8),330),((-5,7,8),300),((5,7,8),260)):light('AREA',p,(0,0,.9),e,1.2,(1,.97,.92))
ng=bpy.data.textures.new('t','CLOUDS');ng.noise_scale=.075;ng.noise_depth=2
CW,CH=2.6,2.5;EL=math.radians(22);c=bpy.data.cameras.new('c');c.type='ORTHO';c.sensor_fit='HORIZONTAL';c.ortho_scale=CW;co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co
ct=Vector((0,0,.95));co.location=ct+Vector((0,-math.cos(EL),math.sin(EL)))*20;co.rotation_euler=(ct-co.location).to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES';cy=sc.cycles;cy.use_adaptive_sampling=False;cy.max_bounces=3;sc.render.film_transparent=True;sc.render.image_settings.color_mode='RGBA';sc.render.use_persistent_data=False;sc.render.threads_mode='FIXED';sc.render.threads=int(sys.argv[2]);cy.denoiser='OPENIMAGEDENOISE';sc.cycles.filter_width=1.2
import os;os.makedirs('men',exist_ok=True);part,parts=map(int,sys.argv[1].split('/'));jobs=[(n,None) for n in NEAR]+[(n,k) for n in ALL for k in range(16)]
if len(sys.argv)>3:jobs=[(a.split(':')[0],int(a.split(':')[1]) if ':' in a else None) for a in sys.argv[3].split(',')]
YN={**{n:-(math.pi/2+.25) for n in BAT},'squat':math.pi};last=None;objs=[];t0=time.time()
names=[];[names.append(j[0]) for j in jobs if j[0] not in names]
for n,k in jobs:
    if names.index(n)%parts!=part:continue
    if n!=last:
        for o in objs:me=o.data;bpy.data.objects.remove(o);bpy.data.meshes.remove(me)
        before=set(bpy.data.objects);body(P[n],n).done(REAL);objs=[o for o in bpy.data.objects if o not in before];last=n;piv=bpy.data.objects.get('piv') or bpy.data.objects.new('piv',None);piv.name in sc.collection.objects or sc.collection.objects.link(piv)
        for o in objs:
            o.parent=piv;kk=o.name.split('.')[0]
            if kk in('pant','top'):
                r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.013;r.use_smooth_shade=True;s=o.modifiers.new('s','SMOOTH');s.factor=.5;s.iterations=5;d=o.modifiers.new('d','DISPLACE');d.texture=ng;d.strength=.019;d.mid_level=.5;d.texture_coords='GLOBAL';s=o.modifiers.new('s2','SMOOTH');s.factor=.5;s.iterations=2
            elif kk in('skin','glove'):r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.010;r.use_smooth_shade=True;s=o.modifiers.new('s','SMOOTH');s.iterations=3
            else:o.data.shade_smooth()
    px=100 if k is None else 66;sc.render.resolution_x=round(CW*px);sc.render.resolution_y=round(CH*px);piv.rotation_euler=(0,0,YN.get(n,0) if k is None else k*math.pi/8);tag=n if k is None else f'{n}_{k}'
    for o in objs:o.data.materials[0]=REAL[o.name.split('.')[0]]
    sc.view_settings.view_transform='Standard';sc.view_settings.look='None';bg.inputs[1].default_value=.35;cy.samples=40;cy.use_denoising=True;sc.view_settings.exposure=-.25;sc.render.filepath=os.path.abspath(f'men/{tag}.png');bpy.ops.render.render(write_still=True)
    for o in objs:o.data.materials[0]=FLAT[o.name.split('.')[0]]
    cy.samples=12;cy.use_denoising=False;sc.view_settings.view_transform='Raw';sc.view_settings.exposure=0;sc.render.filepath=os.path.abspath(f'men/{tag}_m.png');bpy.ops.render.render(write_still=True)
print('OK',part,round(time.time()-t0))
