import sys;sys.path.insert(0,'.');from lib import *;from city import citymat;from bpy_extras.object_utils import world_to_camera_view as wv
stage,spp,pct,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];era=int(sys.argv[5]) if len(sys.argv)>5 else 2;reset()   # era 0 剛起步、1 小有規模、2 完整園區、3 大型園區
M=base_mats();b=B()
CX,CY=0,70   # 球場中心
b.M=Matrix.Translation((CX,CY+50,0))@Matrix.Rotation(math.pi,4,'Z')
diamond(b);W=3
b.strip('pad',off(0,0),off(0,W));b.strip('pad',off(0,W),off(.5,W));b.strip('trim',off(-.03,W-.2),off(-.03,W))
home=[i for i in range(360) if CP[i,1]<66];home.sort(key=lambda i:(i-180)%360);out_=[i for i in range(360) if CP[i,1]>=60];out_.sort()
k=next((j for j in range(len(home)) if (home[j-1]+1)%360!=home[j]),0);home=home[k:]+home[:k];k=next((j for j in range(len(out_)) if (out_[j-1]+1)%360!=out_[j]),0);out_=out_[k:]+out_[:k]
fill=[.16,.36,[.55,.72,.88][stage],.99][era];r1=[16,20,22][stage]
def wall(idx,d,z0,z1,lit=True):   # 外牆:柱子、亮著的走道
    c=len(idx)==360;b.strip('dark',off(d-1.2,z0,idx),off(d-1.2,z1,idx),closed=c);b.strip('concw',off(d,z1-2.2,idx),off(d,z1,idx),closed=c);b.strip('concw',off(d-3,z1,idx),off(d,z1,idx),closed=c);b.strip('concw',off(d-3,z1-2.2,idx),off(d,z1-2.2,idx),closed=c)
    if z1-z0>9:m=(z0+z1)/2;b.strip('concw',off(d,m-1,idx),off(d,m+.2,idx),closed=c);b.strip('concw',off(d-1.2,m+.2,idx),off(d,m+.2,idx),closed=c)
    for i in idx[::3]:
        p=CP[i]+CN[i]*(d-.2);yaw=math.atan2(CN[i,1],CN[i,0]);b.box('concw',*p,z0,1.3,.7,z1-z0-.3,r=yaw)
        if lit:
            q=CP[(i+1)%360]*.5+CP[(i+2)%360]*.5+CN[i]*(d-1.05)
            for zz in([z0+.4] if z1-z0<=9 else [z0+.4,(z0+z1)/2+.6]):b.box('glow',*q,zz,.12,3.9,min(3.4,(z1-z0)/2-2.4 if z1-z0>9 else z1-z0-3.2),rnd.choice([(.20,.10,.04),(.17,.10,.05),(.11,.06,.03),(.02,.017,.017)]),yaw)
tier(b,4,W-1,r1,home,fill);D=4+r1*.82;Z=W-1+r1*.42
if stage==0:
    b.strip('concw',off(D,0,home),off(D,Z+1,home),closed=False);wall(home,D+5,0,Z-.5);b.strip('conc',off(D,Z,home),off(D+5,Z-.5,home),closed=False)
    b.strip('turf',off(.5,W-.4,out_),off(12,W+1.4,out_),closed=False);b.strip('turf',off(12,W+1.4,out_),off(22,0,out_),closed=False)
    q=[i for i in home if CP[i,1]<18];roof=(D-9,D+6,Z+6.5,Z+5.2,q)
else:
    tier(b,4,W+.4,[0,14,18][stage],out_,fill*.95);o=[0,14,18][stage];Do=4+o*.82;Zo=W+.4+o*.42;b.strip('conc',off(Do,Zo,out_),off(Do+6,Zo,out_),closed=False);b.strip('concw',off(Do+6,Zo,out_),off(Do+6,Zo+1.3,out_),closed=False);wall(out_,Do+6.4,0,Zo+1.2)
    b.strip('conc',off(D,Z,home),off(D+5,Z,home),closed=False);b.strip('dark',off(D+5,Z,home),off(D+5,Z+3.6,home),closed=False)
    for i in home[::3]:p=CP[i]+CN[i]*(D+4.8);b.box('glow',*p,Z+.5,.1,4.2,2.5,(.24,.13,.055),math.atan2(CN[i,1],CN[i,0]))
    r2=[0,14,24][stage];q=home if stage==2 else [i for i in home if CP[i,1]<44];tier(b,D+1,Z+3.8,r2,q,fill*.9,.52);D2=D+1+r2*.82;Z2=Z+3.8+r2*.52;b.strip('concw',off(D+1,Z+2.6,q),off(D+1,Z+3.9,q),closed=False);b.strip('glow',off(D+.95,Z+2.8,q),off(D+.95,Z+3.7,q),(.10,.28,.5) if stage==2 else (.02,.05,.1),closed=False)
    b.strip('conc',off(D2,Z2,q),off(D2+4,Z2,q),closed=False);wall(q,D2+4,0,Z2+1);wall([i for i in home if i not in q] or home[:2],D+5,0,Z+2)
    roof=(D2-[0,8,17][stage],D2+5,Z2+[0,8,11][stage],Z2+[0,7,8.5][stage],q)
a,c,z1,z2,q=roof;b.strip('roofm',off(a,z1,q),off(c,z2,q),closed=False);b.strip('roofw',off(a,z1-1,q),off(a,z1+.1,q),closed=False);b.strip('roofw',off(a,z1-1,q),off(c,z2-1,q),closed=False);b.strip('roofw',off(c,z2-1,q),off(c,z2,q),closed=False)
for i in q[::5]:
    p=CP[i]+CN[i]*(c-1.5);b.box('steel',*p,0,.7,.7,z2);u=CP[i]+CN[i]*(a+1);w=CP[i]+CN[i]*(c-1.5);b.beam('steel',(*w,z2-7),(*(u*.5+w*.5),(z1+z2)/2-1),.45);b.box('lamp',*(CP[i]+CN[i]*(a+1.2)),z1-1.25,.5,2.6,.2,r=math.atan2(CN[i,1],CN[i,0]))
hh=[30,40,48][stage];T=[(-100,92),(100,92),(-84,-14),(84,-14)]+([(-128,40),(128,40)] if stage else [])
if stage==2:T=[(-122,100),(122,100)]
for x,y in T:pole(b,x,y,hh,(0,40),5 if stage else 4,9 if stage else 7)
for x,y in[(-105,95),(105,95),(-95,-20),(95,-20)]:light('SPOT',b.M@Vector((x,y,55)),b.M@Vector((0,48,0)),[2.0e5,2.4e5,2.7e5][stage],3,(1,.965,.91),1.5)
sw=[22,34,56][stage];sy=[128,137,142][stage];sz=[8,14,15][stage]
for s in(-.4,.4):b.box('steel',s*sw,sy,0,1.4,1.4,sz+4)
b.box('dark',0,sy,sz,sw,2.4,sw*.32);b.box('glow',0,sy-1.3,sz+.6,sw-1.2,.1,sw*.32-1.2,(.02,.06,.12));b.box('glow',0,sy+1.3,sz+.8,sw-1.6,.1,sw*.32-1.6,(.004,.012,.025))
b.box('glow',0,sy+1.4,sz+sw*.12,sw*.6,.1,sw*.07,(.9,.62,.2))
b.M=Matrix()
# 地面、道路
b.poly('ground',[(-2500,-900),(2500,-900),(2500,4000),(-2500,4000)],-.12)
pl=[tuple((Matrix.Translation((CX,CY+50,0))@Matrix.Rotation(math.pi,4,'Z')@Vector((*p,0))).xy) for p in CP+CN*62];b.poly('pave',pl,-.06)
def road(P,w,z=0.0,lanes=True):
    P=[Vector(p) for p in P];L=[];R=[];L2=[];R2=[]
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized();n=Vector((-d.y,d.x))
        for A,k in((L,w/2),(R,-w/2),(L2,w/2+3.2),(R2,-w/2-3.2)):A.append((*(p+n*k),z+(.12 if k*k>w*w/4 else 0)))
    b.strip('pave',[(x,y,z-.0) for x,y,_ in L2],[(x,y,z-.0) for x,y,_ in R2],closed=False);b.strip('road',[(x,y,z+.02) for x,y,_ in L],[(x,y,z+.02) for x,y,_ in R],closed=False)
    s=0
    for i in range(len(P)-1):
        d=(P[i+1]-P[i]);l=d.length;d.normalize();yaw=math.atan2(d.y,d.x);t=0
        while t<l:
            c=P[i]+d*t
            for k in((0,) if w<13 else (-w/4,w/4)):
                n=Vector((-d.y,d.x))*k
                if int(s/6)%2==0:b.box('white',c.x+n.x,c.y+n.y,z+.02,min(3,l),.16,.02,r=yaw)
            if w>=13:
                for k in(-.16,.16):b.box('yell',c.x-d.y*k,c.y+d.x*k,z+.02,3.05,.12,.02,r=yaw)
            t+=3;s+=3
def bez(a,c,d,e,n=26):return [tuple((1-t)**3*Vector(a)+3*t*(1-t)**2*Vector(c)+3*t*t*(1-t)*Vector(d)+t**3*Vector(e)) for t in np.linspace(0,1,n)]
Y0=-138
main=[(0,-420),(0,-330),(0,-260),(0,-200),(0,Y0-6)];cross=bez((-420,-60),(-200,Y0-20),(-120,Y0),(0,Y0))+bez((0,Y0),(120,Y0),(200,Y0-20),(420,-60))[1:];low=bez((-420,-226),(-200,-236),(-90,-236),(0,-236))+bez((0,-236),(90,-236),(200,-236),(420,-226))[1:]
road(main,10,.0);road(low,9,.06);road(cross,14,.12);
for yy in(Y0+9,Y0-10.5,-228.5,-243.5):
    for i in range(-4,5):b.box('white',i*1.05,yy,.16,.55,3,.012)
for x in range(-100,101,25):
    light('SPOT',(x,-108,14),(x,-104,0),5200,.5,(1,.74,.46),2.4);b.cyl('steel',x,-108,0,.14,14,8);b.box('warm',x,-108,14,1,1,.25)
# 樹、路燈、車
import json
with bpy.data.libraries.load(PH+'jacaranda_tree/jacaranda_tree.blend') as (f,t):t.objects=['jacaranda_tree_LOD1']
trees=[o for o in t.objects if o and o.type=='MESH'];
print('樹',[(o.name,[round(v,1) for v in o.dimensions],len(o.data.polygons)) for o in trees])
TH=max(o.dimensions.z for o in trees) or 1
def tree(x,y,h):
    s=h/TH;a=rnd.uniform(0,6.28)
    for o in trees[:1] if len(trees)>1 and trees[0].dimensions.z>.8*TH else trees:
        c=o.copy();c.parent=None;c.matrix_world=Matrix.Translation((x,y,0))@Matrix.Rotation(a,4,'Z')@Matrix.Diagonal((s,s,s*rnd.uniform(.9,1.1),1));bpy.context.collection.objects.link(c)
def lampost(x,y,to,h=9,p=900):
    b.cyl('steel',x,y,0,.12,h,8);d=(Vector(to)-Vector((x,y))).normalized();b.beam('steel',(x,y,h),(x+d.x*2,y+d.y*2,h+.3),.12);b.box('warm',x+d.x*2,y+d.y*2,h+.1,1.1,.45,.12,r=math.atan2(d.y,d.x));light('SPOT',(x+d.x*2,y+d.y*2,h),(x+d.x*2.2,y+d.y*2.2,0),p*3.2,.3,(1,.66,.36),2.5)
for yy in range(-400,-150,30):
    if abs(yy+236)>9:lampost(-7,yy,(0,yy));lampost(7,yy+13,(0,yy+13)) if abs(yy+13+236)>9 else None
for P in(cross,low):
    for i in range(3,len(P)-3,3):
        x,y=P[i]
        if abs(x)>12:lampost(x,y+(10 if P is cross else 7.5),(x,y))
def car(x,y,yaw,front):
    c=rnd.choice([(.6,.6,.62),(.03,.03,.035),(.25,.27,.3),(.4,.03,.02),(.03,.08,.2),(.7,.7,.7)]);m=b.M;b.M=Matrix.Translation((x,y,.05))@Matrix.Rotation(yaw,4,'Z')
    def loft(mt,prof,w0,w1,col):
        n=len(prof);v=[(px,-(w1 if pz>1 else w0)/2,pz) for px,pz in prof]+[(px,(w1 if pz>1 else w0)/2,pz) for px,pz in prof];b.add(mt,v,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],col)
    loft('car',[(-2.2,.3),(2.2,.3),(2.25,.65),(2.0,.8),(1.0,.92),(-2.0,.98),(-2.25,.75)],1.8,1.8,c);loft('glass',[(1.0,.9),(.25,1.4),(-1.2,1.42),(-1.95,.95)],1.7,1.35,(.02,.03,.04));loft('car',[(.2,1.4),(-1.15,1.42),(-1.1,1.47),(.15,1.46)],1.3,1.32,c)
    for a in(-1.4,1.4):
        for s in(-.82,.82):b.M=Matrix.Translation((x,y,.05))@Matrix.Rotation(yaw,4,'Z')@Matrix.Translation((a,s,.32))@Matrix.Rotation(math.pi/2,4,'X');b.cyl('dark',0,0,-.11,.33,.22,12)
    b.M=Matrix.Translation((x,y,.05))@Matrix.Rotation(yaw,4,'Z')
    for s in(-.65,.65):b.box('head',2.24,s,.6,.06,.4,.14);b.box('tail',-2.24,s,.68,.06,.4,.14)
    b.M=m
    if front:light('SPOT',(x+2.6*math.cos(yaw),y+2.6*math.sin(yaw),.8),(x+16*math.cos(yaw),y+16*math.sin(yaw),0),900,.1,(1,.93,.8),.9)
for yy,l in((-392,2.4),(-352,2.4),(-300,2.4),(-228,2.4),(-180,2.4),(-372,-2.4),(-318,-2.4),(-240,-2.4),(-205,-2.4)):car(l,yy,math.pi/2 if l>0 else -math.pi/2,True)
for i,l in((6,3.5),(12,-3.5),(17,3.5),(31,-3.5),(37,3.5),(43,-3.5)):
    p,q2=Vector(cross[i]),Vector(cross[i+1]);d=(q2-p).normalized();yaw=math.atan2(d.y,d.x);car(p.x+d.y*l,p.y-d.x*l,yaw if l>0 else yaw+math.pi,True)
# 辦公大樓(左)
def office(x,y,yaw):
    b.M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(0.84,4);w,d,f=[(30,20,2),(40,27,5),(40,27,13),(40,27,16)][era];fh=4
    b.box('concw',0,0,0,w-3,d-3,f*fh+5);b.box('dark',0,0,.2,w-2,d-2,4.6)
    for k in range(int((w-2)/3)):b.box('glow',-w/2+3+k*3,-d/2+.9,.4,2.8,.1,4,(.75,.5,.27))
    for k in range(int((d-2)/3)):b.box('glow',w/2-.9,-d/2+3+k*3,.4,.1,2.8,4,(.75,.5,.27));b.box('glow',-w/2+.9,-d/2+3+k*3,.4,.1,2.8,4,(.75,.5,.27))
    for fl in range(1,f):
        z=5+(fl-1)*fh;b.box('concw',0,0,z,w+.5,d+.5,.75)
        for sx,sy,n,ln in((0,-1,20,w),(1,0,13,d),(-1,0,13,d)):
            on=rnd.random()<.75
            for k in range(n):
                p=-ln/2+(k+.5)*ln/n;lit=on and rnd.random()<.7 or rnd.random()<.12;c=rnd.choice([(.52,.36,.2),(.62,.44,.26),(.4,.27,.14),(.5,.46,.40)]);q_=rnd.uniform(.12,.5);c=tuple(v*q_ for v in c)
                X,Y=(p,sy*(d/2-1.2)) if sy else (sx*(w/2-1.2),p);W_,D_=(ln/n-.05,.1) if sy else (.1,ln/n-.05)
                b.box('glow' if lit else 'dark',X,Y,z+.75,W_,D_,fh-.8,c)
                X,Y=(p,sy*d/2) if sy else (sx*w/2,p);b.box('pane',X,Y,z+.75,ln/n if sy else .06,.06 if sy else ln/n,fh-.75);X,Y=(p-ln/n/2,sy*(d/2+.12)) if sy else (sx*(w/2+.12),p-ln/n/2);b.box('steel',X,Y,z,.14,.14,fh)
    z=5+(f-1)*fh;b.box('concw',0,0,z,w+.5,d+.5,1.2)
    for a in((0,-d/2,w,.4),(0,d/2,w,.4),(-w/2,0,.4,d),(w/2,0,.4,d)):b.box('concw',a[0],a[1],z,a[2],a[3],2.4)
    b.box('metal',4,3,z+1.2,15,9,2.4);b.box('metal',-12,4,z+1.2,6,6,2.4)
    for k in range(3):b.cyl('steel',-1+k*4.4,3,z+4.8,1.5,.7,20)
    b.box('dark',0,-d/2-.35,z-3.4,17,.3,3);b.box('glow',0,-d/2-.55,z-2.9,15.4,.1,2,(.9,.6,.18))
    b.box('concw',0,-d/2-4,5,17,8.5,.6)
    for s in(-7.6,7.6):b.box('steel',s,-d/2-7.6,0,.4,.4,5)
    b.box('conc',0,-d/2-4,0,20,9,.25);b.M=Matrix()
office(-46,-186,0.14)
# 訓練場(右):圓弧鋼構屋頂、正面玻璃看得到室內打擊籠
def gym(x,y,yaw):
    b.M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(0.8,4);w,d,e,r=66,42,9,8;n=28;A=[(-w/2-1.5+(w+3)*i/n,e+r*math.sin(math.pi*i/n)**.8) for i in range(n+1)]
    for i in range(n):
        (x0,z0),(x1,z1)=A[i],A[i+1];b.add('metal',[(x0,-d/2-3,z0+.6),(x1,-d/2-3,z1+.6),(x1,d/2+1,z1+.6),(x0,d/2+1,z0+.6)],[(0,1,2,3)]);b.add('concw',[(x0,-d/2-3,z0-.3),(x1,-d/2-3,z1-.3),(x1,-d/2-3,z1+.6),(x0,-d/2-3,z0+.6)],[(0,1,2,3)]);b.add('roofw',[(x0,-d/2-3,z0-.3),(x1,-d/2-3,z1-.3),(x1,d/2+1,z1-.3),(x0,d/2+1,z0-.3)],[(3,2,1,0)])
    for i in range(1,n,2):b.beam('steel',(A[i][0],-d/2-3,A[i][1]+.66),(A[i][0],d/2+1,A[i][1]+.66),.16)
    b.box('brick',-w/2,0,0,.6,d,e+.6);b.box('brick',w/2,0,0,.6,d,e+.6);b.box('brick',0,d/2,0,w,.6,e+7);b.box('floor',0,0,.1,w-1,d-1,.1)
    for k in range(-5,6):
        X=k*6;h=e+r*math.sin(math.pi*(X+w/2+1.5)/(w+3))**.8-.4;b.box('steel',X,-d/2,0,.3,.3,h)
        if k<5:
            X+=3;h=e+r*math.sin(math.pi*(X+w/2+1.5)/(w+3))**.8-.8;b.box('pane',X,-d/2,0,5.8,.06,h)
            for zz in(4,8,12):
                if zz<h:b.box('steel',X,-d/2,zz,6,.16,.16)
    for s in(-1,1):b.box('brick',s*(w/2-1.5),-d/2,0,3,.6,e)
    for k in range(5):   # 打擊籠
        X=-22+k*11
        for y0 in range(-14,16,7):
            for s in(-4,4):b.beam('steel',(X+s,y0,.2),(X+s,y0,5),.1)
        for s in(-4,4):b.beam('steel',(X+s,-14,5),(X+s,14,5),.1);b.box('net',X+s,0,.2,.03,28,4.8)
        b.poly('turf2',[(X-3.8,-15),(X+3.8,-15),(X+3.8,15),(X-3.8,15)],.25);person(b,X,-10,.2,rnd.uniform(-1,1),False);person(b,X+1,9,.2,3.1,False)
    for xx in(-22,-11,0,11,22):
        for yy in(-12,2,14):b.box('lamp2',xx,yy,e+3,3,1,.15)
    light('AREA',b.M@Vector((0,-4,e+2.5)),b.M@Vector((0,-4,0)),2.2e4,34,(1,.93,.82));b.box('pave',0,-d/2-9,0,w,12,.12);b.M=Matrix()
def gym0(x,y,yaw):   # 起步時只有露天打擊籠
    b.M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(0.8,4);b.poly('mud',[(-30,-22),(30,-22),(30,20),(-30,20)],.06)
    for k in range(3):
        X=-17+k*17;b.poly('turf2',[(X-5,-15),(X+5,-15),(X+5,15),(X-5,15)],.2);person(b,X,-10,.2,rnd.uniform(-1,1),False);person(b,X+1,9,.2,3.1,False)
        for y0 in range(-14,16,7):
            for s in(-5,5):b.box('steel',X+s,y0,0,.22,.22,6)
            b.beam('steel',(X-5,y0,6),(X+5,y0,6),.16)
        for s in(-5,5):b.beam('steel',(X+s,-14,6),(X+s,14,6),.16);b.box('net',X+s,0,.2,.04,28,5.8)
        b.box('net',X,14,.2,10,.04,5.8);b.box('steel',X,18,0,.4,.4,11);b.box('lamp2',X,17.6,10.6,3.2,.4,1.2);light('SPOT',b.M@Vector((X,17,10.6)),b.M@Vector((X,-4,0)),1.5e4,.8,(1,.94,.84),1.5)
    b.box('concw',-27,16,0,6,6,3.6);b.box('glow',-27,12.9,.6,3.6,.1,2.2,(.7,.45,.22));b.M=Matrix()
(gym if era else gym0)(46,-186,-0.12)
# 工地(左下):混凝土骨架、鷹架、塔吊
def site(x,y,yaw):
    b.M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(0.66,4);b.poly('mud',[(-31,-24),(31,-24),(31,26),(-31,26)],.06)
    for fl in range(4):
        z=fl*4.2;W0=[40,40,40,24][fl];ox=[0,0,0,-8][fl];b.box('concw',ox,3,z+3.7 if fl<3 else z+3.7,W0,24,.5) if fl<3 else None
        for i in range(6 if fl<3 else 4):
            for j in range(4):
                X=-18+i*7.2;Y=-7+j*6.7;b.box('concw',X,Y,z,.75,.75,3.8 if fl<3 else 2.6)
                if fl==3:
                    for q in((-.25,-.25),(.25,.25),(-.25,.25),(.25,-.25)):b.beam('rust',(X+q[0],Y+q[1],z+2.5),(X+q[0],Y+q[1],z+4.2),.06)
    for i in range(11):   # 鷹架
        X=-20+i*4
        for Y in(-10.4,-11.8):b.beam('steel',(X,Y,0),(X,Y,14.5),.11)
        for z in range(0,14,2):
            if i<10:b.beam('steel',(X,-11.8,z+2),(X+4,-11.8,z+2),.08);
            if i<10 and z%4==0:b.box('wood',X+2,-11.1,z+2,4,1.2,.08);b.beam('steel',(X,-11.8,z),(X+4,-11.8,z+4),.07)
    for i in range(3):b.add('netg',[(-20+i*13.3,-12,0+i%2*4),(-20+i*13.3+12.6,-12,0+i%2*4),(-20+i*13.3+12.6,-12,12),(-20+i*13.3,-12,12)],[(0,1,2,3)])
    for z in(2.8,7,11):
        for X in(-14,-3,8,16):b.box('lamp2',X,0,z+.7,1.2,.3,.15)
    light('AREA',b.M@Vector((0,2,3.4)),b.M@Vector((0,2,0)),2500,22,(1,.8,.55));light('AREA',b.M@Vector((0,2,7.6)),b.M@Vector((0,2,0)),2500,22,(1,.8,.55))
    tx,ty,H=25,8,50   # 塔吊
    def lattice(a,c,w,n):
        a,c=Vector(a),Vector(c);d=(c-a);u=Vector((0,0,1)) if abs(d.normalized().z)<.9 else Vector((1,0,0));s=d.normalized().cross(u).normalized()*w/2;t=d.normalized().cross(s).normalized()*w/2;K=[s+t,s-t,-s-t,-s+t]
        for q in K:b.beam('yellow',a+q,c+q,.24)
        for i in range(n):
            p0,p1=a+d*i/n,a+d*(i+1)/n
            for j in range(4):b.beam('yellow',p0+K[j],p1+K[(j+1)%4],.12);b.beam('yellow',p1+K[j],p1+K[(j+1)%4],.12)
    lattice((tx,ty,0),(tx,ty,H),2,20);lattice((tx,ty,H+1.2),(tx-52,ty+4,H+1.2),1.6,24);lattice((tx,ty,H+1.2),(tx+15,ty-1.2,H+1.2),1.6,7);lattice((tx,ty,H),(tx,ty,H+9),1.4,4)
    b.box('conc',tx+14,ty-1,H-1.5,3,2,3);b.box('paint',tx-1.6,ty-1.6,H-2.4,1.8,1.8,2.4,(.7,.7,.68));b.beam('dark',(tx,ty,H+9),(tx-38,ty+3,H+2),.12);b.beam('dark',(tx,ty,H+9),(tx+13,ty-1,H+2),.12);hx=tx-33;b.beam('dark',(hx,ty+2.6,H),(hx,ty+2.6,26),.1);b.box('steel',hx,ty+2.6,24.6,6,.5,.5)
    for p in((tx,ty,H+9.2),(tx-52,ty+4,H+2.2)):b.box('tail',*p,.6,.6,.6)
    for i,c in enumerate([(.06,.13,.3),(.45,.09,.03),(.5,.5,.48)]):b.box('paint',-24+i*3.4,18,.1,2.5,6.1,2.6,c)
    for i in range(12):b.box('wood',14+rnd.uniform(-4,4),-18+rnd.uniform(-2,2),.1+.15*(i%4),4,.25,.15,r=rnd.uniform(-.1,.1))
    for x0,y0 in((-29,-22),(29,-22)):
        b.beam('steel',(x0,y0,0),(x0,y0,9),.2);b.box('lamp',x0,y0,9,1.6,.4,.8);light('SPOT',b.M@Vector((x0,y0+.6,9)),b.M@Vector((0,2,3)),3.2e4,.6,(1,.93,.82),1.7)
    for i in range(16):b.box('paint',-30+i*4,-24.4,.05,3.8,.08,2,(.62,.63,.62) if i%4 else (.75,.4,.04))
    b.M=Matrix()
def site0(x,y,yaw):   # 起步時是整地中的空地
    b.M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(0.66,4);b.poly('mud',[(-31,-24),(31,-24),(31,26),(-31,26)],.06)
    for i in range(16):b.box('paint',-30+i*4,-24.4,.05,3.8,.08,2,(.62,.63,.62) if i%4 else (.75,.4,.04))
    for X,Y,q in((-14,8,5),(-7,12,4),(-17,14,4)):b.cyl('mud',X,Y,0,q,q*.6,14,r2=.6)
    for i in range(6):b.box('wood',14,4+i*.1,.3+i*.5,10,3.4,.35)
    for i in range(4):b.box('concw',14,-6,.1+i*.95,9-i,3.6,.85)
    b.box('yellow',-2,-4,1.5,6,3.4,2.4);b.box('dark',-1,-4,3.9,2.6,2.8,2.2);b.box('dark',-2,-6,.1,7,1,1.4);b.box('dark',-2,-2,.1,7,1,1.4);b.beam('yellow',(1,-4,3.6),(8,-4,8),.8);b.beam('yellow',(8,-4,8),(11,-4,2),.6);b.box('steel',11,-4,.6,1.8,2.2,1.8)
    for X in(-26,26):b.box('steel',X,20,0,.4,.4,10);b.box('lamp2',X,19.6,9.6,2.6,.4,1.2);light('SPOT',b.M@Vector((X,19,9.6)),b.M@Vector((0,0,0)),1.4e4,.9,(1,.93,.82),1.5)
    b.M=Matrix()
(site if era else site0)(-37,-284,0.08)
# 榮譽館(右下):石材列柱、大棒球
def hall(x,y,yaw):
    b.M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(0.7,4);w,d=48,28
    for i in range(5):b.box('stone',0,-i*.4+0,.3*(4-i)-.0,w+4+i*1.2,d+6+i*1.6,.3)if i else b.box('stone',0,0,0,w+4,d+6,1.5)
    for i in range(5):b.box('stone',0,-d/2-3-(i+1)*.55,0,26,1.1*(1),1.5-.3*(i+.5))
    b.box('stone',0,2,1.5,w-4,d-8,12);b.box('stone',0,0,12.6,w+1,d+1.4,1.1);b.box('stone',0,0,13.7,w,d+.4,2.2);b.box('stone',0,0,15.9,w+2,d+2.4,.8);b.box('stone',0,2,16.7,w-14,d-10,3);b.box('metal',0,2,19.7,w-13,d-9,.4)
    for i in range(10):
        X=-w/2+2.2+i*(w-4.4)/9;b.cyl('stone',X,-d/2+.6,1.5,.95,11.1,20,r2=.8);b.box('stone',X,-d/2+.6,12,2.2,2.2,.6);b.box('stone',X,-d/2+.6,1.5,2.3,2.3,.4)
        if i<9:
            Xm=X+(w-4.4)/18;b.box('warm',Xm,-d/2+1.8,1.55,.5,.5,.12);light('SPOT',b.M@Vector((Xm,-d/2+2,1.8)),b.M@Vector((Xm,-d/2+5,14)),2600,.15,(1,.72,.42),1.5)
    for i in range(1,8):
        X=-w/2+4+i*5;b.box('glow',X,-d/2+5.9,2,3.4,.1,7.5,(.7,.45,.22)) if i in(2,3,4,5,6) else b.box('dark',X,-d/2+5.9,2,3.4,.1,7.5)
    b.box('dark',0,-d/2-.32,14,24,.12,1.6);b.box('glow',0,-d/2-.42,14.3,21,.06,1,(.8,.55,.2))
    for s in(-1,1):b.box('stone',s*19,-d/2-9,0,5,5,1.8);b.cyl('stone',s*19,-d/2-9,1.8,1.6,.5,24)
    b.box('pave',0,-d/2-9,0,64,17,.1);m=b.M.copy();b.M=Matrix();return m
def hall0(x,y,yaw):   # 起步時只有草地上的紀念碑
    b.M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(0.7,4);b.box('pave',0,-20,0,54,16,.1);b.box('stone',0,-12,0,22,5,.8);b.box('stone',0,-12,.8,17,2,8);b.box('dark',0,-13.1,4.6,12,.14,1.8);b.box('glow',0,-13.2,5,10,.06,1,(.8,.55,.2))
    for s in(-1,1):b.box('stone',s*19,-23,0,5,5,1.8);b.cyl('stone',s*19,-23,1.8,1.6,.5,24)
    light('SPOT',b.M@Vector((0,-24,.4)),b.M@Vector((0,-12,5)),6000,.7,(1,.85,.65),1);m=b.M.copy();b.M=Matrix();return m
hm=(hall if era else hall0)(38,-284,-0.08)
with bpy.data.libraries.load(PH+'baseball_01/baseball_01.blend') as (f,t):t.objects=[o for o in f.objects]
bb=[o for o in t.objects if o and o.type=='MESH'][0]
for s in(-1,1):
    c=bb.copy();k=5/max(bb.dimensions);c.parent=None;c.matrix_world=hm@Matrix.Translation((s*19,-23,4.6))@Matrix.Rotation(.5*s,4,'Z')@Matrix.Rotation(.5,4,'X')@Matrix.Diagonal((k,k,k,1));bpy.context.collection.objects.link(c);light('SPOT',hm@Vector((s*19+3*s,-31,.4)),hm@Vector((s*19,-23,4.6)),2600,.2,(1,.85,.65),1)
# 廣場人潮(往球場走)
for i in range([26,170,420,900][era]):
    a=rnd.uniform(-1,1);x=rnd.gauss(0,46);y=rnd.uniform(-126,-92)
    if abs(x)<110:person(b,x,y,0,rnd.uniform(-.6,.6)+math.pi,False)
for i in range([14,70,150,260][era]):s=rnd.choice((-1,1));person(b,s*rnd.uniform(6,7.6),rnd.uniform(-400,Y0-14),.1,rnd.choice((0,3.14)),False)
# 樹
def clear(x,y):
    for cx,cy,w,d in((-46,-192,25,27),(46,-194,33,31),(-37,-288,27,28),(38,-294,28,32),(0,-300,8.5,200)):
        if abs(x-cx)<w and abs(y-cy)<d:return False
    for P in(cross,low):
        if min((x-p[0])**2+(y-p[1])**2 for p in P)<(17 if P is cross else 12)**2:return False
    return True
tp=np.array(pl)
for yy in range(-405,-150,13):
    for s in(-1,1):
        if abs(yy+236)>12:tree(s*9.6,yy,rnd.uniform(5.5,7.5))
n=0
for _ in range(1500):
    x,y=rnd.uniform(-260,260),rnd.uniform(-400,330)
    if y>-125:
        r=math.hypot(x-CX,(y-CY)*1.0)
        if r<178 or rnd.random()<.45:continue
    if clear(x,y):tree(x,y,rnd.uniform(6,11));n+=1
print('樹數',n)
for i in range([90,230,420,560][era]):
    a=rnd.uniform(-.95,.95);r=rnd.uniform([1250,850,560,560][era],2600);h=rnd.uniform(18,60)+(rnd.random()<.2)*rnd.uniform(30,140);b.box('city',math.sin(a)*r,-300+math.cos(a)*r,-1,rnd.uniform(18,48),rnd.uniform(18,40),h,(rnd.random(),)*3,rnd.uniform(-.3,.3))
if era>2:   # 大型園區:摩天輪、飯店雙塔
    cx,cy,cz,R=-84,262,40,34
    for k in range(28):
        a0,a1=k*math.tau/28,(k+1)*math.tau/28;P=lambda a,q:(cx+q*math.cos(a),cy,cz+q*math.sin(a));b.beam('neon',P(a0,R),P(a1,R),1.1);b.beam('steel',(cx,cy,cz),P(a0,R),.35);b.beam('neon',P(a0,R*.8),P(a1,R*.8),.5);q=P(a0,R+3);b.box('glow',q[0],q[1],q[2]-1.6,3,3,3.2,(.9,.62,.3))
    for s in(-1,1):b.beam('concw',(cx+s*30,cy,0),(cx,cy,cz),2.4)
    for X,H in((72,118),(108,150)):
        b.box('dark',X,310,0,26,24,H)
        for z in range(4,H-4,5):
            for k in range(6):
                if rnd.random()<.72:c=rnd.uniform(.2,.6);b.box('glow',X-10.5+k*4.2,297.8,z,3.4,.1,3.2,(c,c*.72,c*.42))
        b.box('neon',X,310,H,26.6,24.6,1)
    M['neon']=mat('neon',(1,.62,.25),emit=7)
M.update(trim=mat('trim',(.7,.45,.08),.5),roofm=mat('roofm',tex='box_profile_metal_sheet',scale=4,tint=[(.5,.66,.72),(.30,.42,.6),(.72,.85,1)][stage]),roofw=mat('roofw',(.55,.56,.55),.6),concw=mat('concw',tex='concrete_layers',scale=7,tint=(.95,.95,.95),bump=.4),ground=mat('ground',tex='leafy_grass',scale=9,tint=(.42,.60,.34)),pave=mat('pave',tex='brick_pavement_02',scale=5,tint=(.95,.9,.88)),road=mat('road',tex='asphalt_02',scale=7,tint=(.45,.46,.5)),yell=mat('yell',(.6,.38,.03),.7),car=mat('car',rough=.25,attr=True,coat=1),glass=mat('glass',(.01,.012,.015),.05,coat=1),head=mat('head',(1,.95,.85),emit=45),tail=mat('tail',(1,.03,.01),emit=14),warm=mat('warm',(1,.7,.4),emit=45),lamp2=mat('lamp2',(1,.93,.8),emit=16),pane=mat('pane',(.7,.8,.85),.03,alpha=.22),metal=mat('metal',(.20,.25,.29),.42,.55),brick=mat('brick',tex='brick_wall_006',scale=4),floor=mat('floor',(.25,.2,.16),.5),net=mat('net',(.05,.05,.05),.9,alpha=.25),turf2=mat('turf2',(.03,.12,.03),.9),mud=mat('mud',tex='park_dirt',scale=8,tint=(.8,.65,.5)),wood=mat('wood',(.3,.18,.08),.8),rust=mat('rust',(.2,.08,.04),.8),netg=mat('netg',(.03,.16,.09),.9,alpha=.55),yellow=mat('yellow',(.75,.42,.02),.45),stone=mat('stone',tex='concrete_floor_02',scale=9,tint=(1.0,.93,.82),bump=.3),city=citymat((.035,.04,.075),500,2900))
b.done(M,('stone',) if 0 else ());night(.30,math.radians(185),tint=(.75,.85,1.3))
cam=camera((0,-470,205),(0,-134,0),math.radians(41),1080,1720);bpy.context.view_layer.update()
for n,p in dict(park=(0,-75,0),office=(-46,-198,0),gym=(46,-206,0),site=(-37,-301,0),hall=(38,-304,0)).items():
    q=wv(bpy.context.scene,cam,Vector(p));print('點',n,round(q.x*100,1),round(100-q.y*100,1))
render(out,spp,pct,exp=.55)
