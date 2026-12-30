import sys;sys.path.insert(0,'.');from lib import *
spp,pct,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];reset();M=base_mats();b=B();diamond(b)
idx=[i for i in range(360) if CP[i,1]>30]   # 鏡頭看得到的範圍
idx=sorted(idx);st=next((k for k in range(len(idx)) if (idx[k-1]+1)%360!=idx[k]),0);idx=idx[st:]+idx[:st]
W=3.0;b.strip('pad',off(0,0,idx),off(0,W,idx),closed=False);b.strip('pad',off(0,W,idx),off(.5,W,idx),closed=False);b.strip('trim',off(-.02,W-.14,idx),off(-.02,W,idx),closed=False);b.strip('conc',off(.5,W-1,idx),off(4,W-1,idx),closed=False);b.strip('conc',off(4,W-1,idx),off(4,W+.6,idx),closed=False)
tier(b,4,W+.6,26,idx,.86)
top=W+.6+26*.42;D=4+26*.82;b.strip('conc',off(D,top,idx),off(D,top+1.2,idx),closed=False);b.strip('conc',off(D,top+1.2,idx),off(D+7,top+1.2,idx),closed=False)
b.strip('dark',off(D+7,top+1.2,idx),off(D+7,top+7,idx),closed=False)   # 二樓通道
for i in idx[::6]:
    p=CP[i]+CN[i]*(D+6.6);b.box('steel',*p,top+1.2,.5,.5,6);
    q=CP[i]+CN[i]*(D+6.9);yaw=math.atan2(CN[i,1],CN[i,0])-math.pi/2;b.box('glow',q[0]-CN[i,0]*.3,q[1]-CN[i,1]*.3,top+2.2,6.4,.1,2.4,(.5,.27,.11) if i%4 else (.2,.3,.45),yaw)
b.strip('roofm',off(D-4,top+8.6,idx),off(D+9,top+7.4,idx),closed=False);b.strip('roofm',off(D-4,top+8.2,idx),off(D-4,top+8.8,idx),closed=False)
# 計分板(內容是抽象色塊)
def sb(x,y,w,h,z):
    b.box('dark',x,y,z,w,2,h)
    for q in(-w*.4,w*.4):b.box('steel',x+q,y+1.4,0,1.2,1.2,z+2)
    b.box('glow',x,y-1.05,z+.6,w-1.2,.06,h-1.2,(.002,.006,.014))
    for r in range(2):
        for c in range(12):b.box('glow',x-w*.32+c*w*.058,y-1.1,z+h*.52-r*h*.16,w*.026,.05,h*.08,(1,.72,.25))
        b.box('glow',x-w*.42,y-1.1,z+h*.52-r*h*.16,w*.08,.05,h*.08,(.8,.85,.9))
    for c in range(3):b.box('glow',x-w*.34+c*w*.12,y-1.1,z+h*.14,w*.03,.05,h*.07,((.2,1,.35),(1,.75,.1),(1,.15,.08))[c])
    b.box('glow',x,y-1.1,z+h*.76,w*.6,.05,h*.1,(.75,.8,.85))
sb(0,152,46,15,top+5)
for x,y in((-108,96),(108,96),(-62,146),(62,146)):pole(b,x,y,44,(0,45),power=0)
for x,y,p in((-108,96,1),(108,96,1),(-62,146,1),(62,146,1),(-60,-45,1.5),(60,-45,1.5),(-90,20,1),(90,20,1)):light('SPOT',(x*.98,y*.98,50),(0,45,0),1.15e5*p,3,(1,.965,.91),1.5)
# 場邊休息區前緣和近處地面
b.poly('conc',[(-300,-60),(300,-60),(300,420),(-300,420)],-.05)
# 遠處城市
for i in range(150):
    a=rnd.uniform(-1.05,1.05);r=rnd.uniform(420,1500);w,d=rnd.uniform(22,55),rnd.uniform(22,45);h=rnd.uniform(28,75)+(rnd.random()<.25)*rnd.uniform(30,130)*r/1100;b.box('city',math.sin(a)*r,math.cos(a)*r,-5,w,d,h,(rnd.random(),)*3,rnd.uniform(-.4,.4))
M['trim']=mat('trim',(.7,.45,.08),.5);M['roofm']=mat('roofm',(.10,.12,.14),.5,.3)
from city import citymat;M['city']=citymat();b.done(M);night(.04,math.radians(200),tint=(.75,.85,1.25));camera((0,-35,19),(0,19,0),math.radians(50),2106,1944);render(out,spp,pct,exp=.35)
