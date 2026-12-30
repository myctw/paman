# 抽卡畫面:球員通道看向球場。有人、沒人各一張,再加帽子遮罩
import sys,os;sys.path.insert(0,'.')
Q,PC=sys.argv[1],int(sys.argv[2])
p=open('park.py').read();sys.argv=['x','1','8','x'];exec(p[:p.index("from city import")])
from city import citymat;M['city']=citymat()
m=open('men.py').read();a=m.index("def cap2(");e=m.index("FC=dict(");P=json.load(open('poses.json')) if 0 else __import__('json').load(open('poses.json'));BAT=set();exec(m[a:e])
T=B();w,h,y0,y1=3.6,3.0,-36,-19.6
T.box('conc',-w/2-.25,(y0+y1)/2,0,.5,y1-y0,h+.6);T.box('conc',w/2+.25,(y0+y1)/2,0,.5,y1-y0,h+.6);T.box('conc',0,(y0+y1)/2,h,w+1,y1-y0,.5);T.box('wet',0,(y0+y1)/2,-.1,w,y1-y0,.12)
for s in(-1,1):
    T.box('stripe',s*(w/2-.01),(y0+y1)/2,0,.03,y1-y0,1.1);T.box('trim',s*(w/2-.012),(y0+y1)/2,1.1,.04,y1-y0,.07)
    for y in np.arange(y0+1,y1,2.6):T.box('steel',s*(w/2-.09),y,0,.18,.22,h)
    for x in(.28,.5):T.beam('steel',(s*(w/2-x),y0,h-.16),(s*(w/2-x),y1,h-.16),.09)
for y in np.arange(y0+1,y1,2.6):T.box('steel',0,y,h-.2,w,.22,.2)
for y in(-33.6,-28.4,-23.2):T.box('tube',0,y,h-.09,.16,1.5,.05);light('AREA',(0,y,h-.14),(0,y,0),34,.9,(.86,.93,1))
M.update(wet=mat('wet',tex='concrete_floor_02',scale=3,tint=(.35,.37,.4)),stripe=mat('stripe',(.012,.03,.07),.45),tube=mat('tube',(.85,.93,1),emit=9),trim=M['trim'] if 'trim' in M else mat('trim',(.7,.45,.08),.5),roofm=mat('roofm',(.10,.12,.14),.5,.3))
for l in list(M['wet'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].links):M['wet'].node_tree.links.remove(l)
M['wet'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.16
b.done(M);T.done(M);night(.05,math.radians(200),tint=(.75,.85,1.25))
for x in(-22,22):light('SPOT',(x,30,24),(0,-26,1.2),9e4,1.2,(1,.96,.9),.5)
cam=camera((0,-29.6,1.25),(0,-20,1.42),math.radians(38),760,1080);sc=bpy.context.scene
render(os.path.abspath('U0.png'),int(Q),PC,exp=.4)
before=set(bpy.data.objects);J=dict(P['stand']);J['f']=[[-.2,.06,0],[.2,.06,.02]];J['k']=[[-.15,.5,.05],[.15,.5,.05]];J['e']=[[-.33,1.13,-.05],[.33,1.13,-.05]];J['d']=[[-.33,.86,.08],[.33,.86,.08]]
body(J,'stand').done(REAL);O=[o for o in bpy.data.objects if o not in before];piv=bpy.data.objects.new('piv',None);sc.collection.objects.link(piv)
ng=bpy.data.textures.new('t','CLOUDS');ng.noise_scale=.09;ng.noise_depth=3
for o in O:
    o.parent=piv;k=o.name.split('.')[0]
    if k in('pant','top','skin','glove'):
        r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.007;r.use_smooth_shade=True;s=o.modifiers.new('s','SMOOTH');s.factor=.5;s.iterations=22
        if k in('pant','top'):d=o.modifiers.new('d','DISPLACE');d.texture=ng;d.strength=.016;d.mid_level=.5;d.texture_coords='GLOBAL';s=o.modifiers.new('s2','SMOOTH');s.iterations=3
    else:o.data.shade_smooth()
piv.location=(0,-25.3,0);piv.rotation_euler=(0,0,math.pi)
light('AREA',(0,-28.6,2.7),(0,-25.3,1.2),40,.8,(.9,.95,1))
from bpy_extras.object_utils import world_to_camera_view as wv
bpy.context.view_layer.update();q=wv(sc,cam,Vector((0,-25.45,1.24)));print('號碼',round(q.x*100,1),round(100-q.y*100,1))
render(os.path.abspath('U1.png'),int(Q),PC,exp=.4)
for o in bpy.data.objects:
    if o.type=='MESH':
        k=o.name.split('.')[0];on=o in O and k in('cap','sock');mm=bpy.data.materials.new('z');mm.use_nodes=True;t=mm.node_tree;e=t.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=((1,1,1,1) if on else (0,0,0,1));t.links.new(e.outputs[0],t.nodes['Material Output'].inputs[0]);o.data.materials.clear();o.data.materials.append(mm)
bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=0;sc.view_settings.look='None';sc.cycles.use_denoising=False;sc.cycles.samples=16;sc.view_settings.view_transform='Raw';sc.view_settings.exposure=0;sc.render.filepath=os.path.abspath('U2.png');bpy.ops.render.render(write_still=True);print('OK')
