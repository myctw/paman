# 全台地圖:真實地形(AWS Terrain Tiles,terrarium 格式)做成立體台灣,平原加城市燈光。python tw.py 圖磚資料夾 取樣 百分比 輸出
import sys;sys.path.insert(0,'.');from lib import *;from PIL import Image;from bpy_extras.object_utils import world_to_camera_view as wv
TD,spp,pct,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];reset();Z=10;X0,Y0,X1,Y1=850,436,860,448
H=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256),np.float32)
for x in range(X0,X1+1):
    for y in range(Y0,Y1+1):a=np.asarray(Image.open(f'{TD}/{x}_{y}.png').convert('RGB')).astype(np.float32);H[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
def px(lon,lat):return ((lon+180)/360*2**Z-X0)*256,((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**Z-Y0)*256
x0,y0=map(int,px(119.25,25.45));x1,y1=map(int,px(122.25,21.75));H=H[y0:y1,x0:x1];H=H[:H.shape[0]//2*2,:H.shape[1]//2*2];H=(H[::2,::2]+H[1::2,::2]+H[::2,1::2]+H[1::2,1::2])/4;h,w=H.shape;print('格',w,h)
def P(lon,lat):x,y=px(lon,lat);return ((x-x0)/2-w/2)/100,(h/2-(y-y0)/2)/100
C=dict(基隆=(121.74,25.12),臺北=(121.55,25.04),新北=(121.42,24.97),桃園=(121.25,24.95),新竹=(120.98,24.79),苗栗=(120.82,24.55),臺中=(120.68,24.15),彰化=(120.53,24.0),南投=(120.85,23.85),雲林=(120.4,23.68),嘉義=(120.45,23.47),臺南=(120.22,23.0),高雄=(120.33,22.65),屏東=(120.55,22.45),宜蘭=(121.75,24.7),花蓮=(121.58,23.95),臺東=(121.12,22.78),澎湖=(119.6,23.57))
yy,xx=np.mgrid[0:h,0:w].astype(np.float32);land=H>1.5
lon0,lat0=[(x-x0)/2 for x in(px(119.25,25)[0],)][0],0
# 對岸不畫:西北角的陸地壓到海面下
lx=119.25+xx/w*3.0;ly=25.45-yy/h*3.7;H=np.where((lx<120.0)&(ly>24.0)|(lx<119.95)&(ly>23.95),-60,H);land=H>1.5
E=np.where(land,np.maximum(H,0)**.92*.00062+.012,-.03);gy,gx=np.gradient(H);sl=np.hypot(gx,gy)/300
rn=np.random.default_rng(7);N=rn.random((h//6+2,w//6+2));N=N.repeat(6,0).repeat(6,1)[:h,:w];n2=rn.random((h,w))
def mix(a,b,t):t=np.clip(t,0,1)[...,None];return a*(1-t)+np.array(b)*t
c=np.ones((h,w,3))*np.array((.055,.095,.03));c=mix(c,(.085,.115,.035),N*(H<120));c=mix(c,(.018,.055,.018),(H-150)/500);c=mix(c,(.03,.06,.028),(H-1500)/900);c=mix(c,(.13,.12,.10),(H-2500)/700);c=mix(c,(.16,.14,.12),(sl-1.2)*.5*(H>300))
L=np.zeros((h,w),np.float32);pop=dict(臺北=3,新北=2.6,桃園=2.2,臺中=2.6,高雄=2.6,臺南=1.8,新竹=1.4,彰化=1.2,嘉義=1,基隆=.8,屏東=.9,雲林=.8,苗栗=.7,宜蘭=.8,花蓮=.6,臺東=.45,南投=.45,澎湖=.35)
for k,(lo,la) in C.items():x,y=px(lo,la);x,y=(x-x0)/2,(y-y0)/2;d=(xx-x)**2+(yy-y)**2;q=pop[k];L+=q*np.exp(-d/(2*(9+q*7)**2))+.32*q*np.exp(-d/(2*(34+q*14)**2))
L*=np.clip(1-H/330,0,1)*land*np.clip(1.4-sl*3,0,1);dots=(n2>.90)*(rn.random((h,w))**2)*2.6+(N>.7)*.10;L=np.clip(L*dots+((L>.12)&((xx%17<1)|(yy%19<1)))*L*.22,0,4)
me=bpy.data.meshes.new('tw');v=np.stack([(xx-w/2)/100,(h/2-yy)/100,E],-1).reshape(-1,3);i=np.arange(h*w).reshape(h,w);f=np.stack([i[1:,:-1],i[1:,1:],i[:-1,1:],i[:-1,:-1]],-1).reshape(-1,4);keep=(land[1:,:-1]|land[1:,1:]|land[:-1,1:]|land[:-1,:-1]).reshape(-1);f=f[keep]
me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel());me.loops.add(len(f)*4);me.loops.foreach_set('vertex_index',f.ravel());me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,len(f)*4,4));me.update(calc_edges=True);me.shade_smooth()
for nm,a in(('Col',c),('Lit',np.stack([L,L*.62,L*.26],-1))):t=me.color_attributes.new(nm,'FLOAT_COLOR','POINT');t.data.foreach_set('color',np.concatenate([a,np.ones((h,w,1))],-1).reshape(-1).astype(np.float32))
o=bpy.data.objects.new('tw',me);bpy.context.collection.objects.link(o)
def M_(n,rough,col=None,em=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=rough
    if n=='tw':
        for a,i_ in(('Col','Base Color'),('Lit','Emission Color')):q=t.nodes.new('ShaderNodeVertexColor');q.layer_name=a;t.links.new(q.outputs[0],p.inputs[i_])
        p.inputs['Emission Strength'].default_value=1.0
    else:
        p.inputs['Base Color'].default_value=(*col,1);nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=55;nz.inputs['Detail'].default_value=6;bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.12;bp.inputs['Distance'].default_value=.03;t.links.new(nz.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs[0],p.inputs['Normal'])
    return m
o.data.materials.append(M_('tw',.85));bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,0));bpy.context.object.data.materials.append(M_('sea',.28,(.006,.022,.045)))
night(.30,math.radians(250),tint=(.7,.82,1.2));s=bpy.data.lights.new('sun','SUN');s.energy=2.3;s.color=(1,.80,.62);s.angle=.03;so=bpy.data.objects.new('sun',s);bpy.context.collection.objects.link(so);so.rotation_euler=(math.radians(58),0,math.radians(-62))
cam=camera((.22,-13.6,20.5),(.22,.12,0),math.radians(32.5),1080,1500);bpy.context.view_layer.update()
print('點',{k:[round(q.x*100,1),round(100-q.y*100,1)] for k,(lo,la) in C.items() for q in[wv(bpy.context.scene,cam,Vector((*P(lo,la),.03)))]})
render(out,spp,pct,exp=.5)
