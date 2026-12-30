import sys;sys.path.insert(0,'.');from lib import *;reset();M=base_mats();b=B();diamond(b);W=3
b.strip('pad',off(0,0),off(0,W));b.strip('trim',off(-.05,W-.2),off(.5,W));b.strip('conc',off(.5,W-1),off(4,W-1));tier(b,4,W-1,14,list(range(360)),.8);b.poly('conc',[(-300,-200),(300,-200),(300,400),(-300,400)],-.06)
M['trim']=mat('trim',(.7,.45,.08),.5);b.done(M);night(.12,3,tint=(.75,.85,1.25))
for x,y in((-108,96),(108,96),(-70,-40),(70,-40)):light('SPOT',(x,y,60),(0,45,0),2.2e5,3,(1,.965,.91),1.5)
from bpy_extras.object_utils import world_to_camera_view as wv
cam=camera((0,-30,60),(0,24,0),math.radians(56),1062,1116);bpy.context.view_layer.update()
for n,(x,y) in {1:(0,18.4),2:(0,-1),3:(21,24),4:(11,38),5:(-21,24),6:(-11,38),7:(-44,72),8:(0,92),9:(44,72),0:(30,-6)}.items():
    q=wv(bpy.context.scene,cam,Vector((x,y,0)));print('點',n,round(q.x*100,1),round(100-q.y*100,1))
render('top.png',int(sys.argv[1]),int(sys.argv[2]),exp=.1)
