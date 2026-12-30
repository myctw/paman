import sys;sys.path.insert(0,'.');from lib import *;from PIL import Image,ImageDraw,ImageFilter
N=420
def shape(draw):
    im=Image.new('L',(N*3,N*3));draw(ImageDraw.Draw(im),3);return np.array(im.resize((N,N),Image.LANCZOS))/255
def poly(p):return lambda d,k:d.polygon([(x*N*k/40,y*N*k/40) for x,y in p],fill=255)
def arc(p,q,c,n=14):return [((1-t)**2*p[0]+2*t*(1-t)*c[0]+t*t*q[0],(1-t)**2*p[1]+2*t*(1-t)*c[1]+t*t*q[1]) for t in np.linspace(0,1,n)]
nk=arc((14.2,4.0),(25.8,4.0),(20,11.6));body=nk+arc((25.8,4),(33.6,7.6),(30.5,5))+arc((33.6,7.6),(38.6,17.6),(37,12))+[(32.9,20.6)]+arc((32.9,20.6),(30.7,17.2),(31.8,19))+arc((30.7,17.2),(30.6,37),(29.9,27))+arc((30.6,37),(9.4,37),(20,38.6))+arc((9.4,37),(9.3,17.2),(10.1,27))+arc((9.3,17.2),(7.1,20.6),(8.2,19))+[(1.4,17.6)]+arc((1.4,17.6),(6.4,7.6),(3,12))+arc((6.4,7.6),(14.2,4),(9.5,5))
S=shape(poly(body))
def trims(d,k):
    f=N*k/40
    d.line([(x*f,y*f) for x,y in nk],fill=255,width=int(1.9*f))
    d.line([(33.4*f,19.8*f),(38.1*f,17.0*f)],fill=255,width=int(1.5*f));d.line([(6.6*f,19.8*f),(1.9*f,17.0*f)],fill=255,width=int(1.5*f))
T=np.minimum(shape(trims),S);open_=lambda:0
from numpy.fft import fft2,ifft2
def blur(a,s):f=np.fft.fftfreq(N);return ifft2(fft2(a)*np.exp(-2*(math.pi*s)**2*(f[:,None]**2+f[None,:]**2))).real
b1,b2,b3=blur(S,5),blur(S,14),blur(S,34);H=(b1*S)*.35+(np.clip(b2*2-1,0,1)**.5)*.5+(np.clip(b3*2-1,0,1)**.5)*.9
y,x=np.mgrid[0:N,0:N]*40/N;rg=np.random.default_rng(3)
def fold(px,py,ang,ln,w,a):   # 一道皺褶
    c,s=math.cos(ang),math.sin(ang);u=(x-px)*c+(y-py)*s;v=-(x-px)*s+(y-py)*c+.05*u*u/ln;return a*np.exp(-(v/w)**2)*np.exp(-(u/ln)**2)
F=0
for sx in(1,-1):
    m=lambda q:20+sx*(q-20)
    for px,py,an,ln,w,a in[(28.4,15.5,2.5,6,.55,.20),(27.5,18.5,2.2,6,.6,.17),(29,22,1.95,6,.7,.14),(33.4,12.5,1.15,4,.6,.15),(35,15,1.25,3,.5,.12),(31.4,10,.9,4.5,.6,.12),(26.5,30,1.75,8,.9,.16),(23.5,33,1.65,5,.7,.12),(28.8,33,1.5,5,.6,.13)]:F=F+fold(m(px),py,an if sx>0 else math.pi-an,ln,w,a*rg.uniform(.8,1.3))
no=blur((rg.random((N,N))),16);no=(no-no.mean())/no.std();H=H+F*1.5+no*.02
H-=.10*np.exp(-((x-20)/.22)**2)*(y>7.5)*S   # 門襟
b=B();Z=H*1.0
def reset2():reset()
def sheet(H,S,name,cw):
    me=bpy.data.meshes.new(name);X=(np.arange(N)-N/2)/N*10;vs=np.zeros((N,N,3));vs[...,0]=X[None,:];vs[...,1]=-X[:,None];vs[...,2]=H
    k=np.arange(N*N).reshape(N,N);ok=(S[:-1,:-1]>.02)|(S[1:,1:]>.02);f=np.stack([k[:-1,:-1],k[1:,:-1],k[1:,1:],k[:-1,1:]],-1)[ok];me.from_pydata(vs.reshape(-1,3).tolist(),[],f.tolist());me.shade_smooth();me.materials.append(cw);o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
which=sys.argv[1];reset()
cloth=mat('cloth',(.72,.72,.72),.85,tex='cotton_jersey',scale=1.3,bump=.35);nt=cloth.node_tree;p=nt.nodes['Principled BSDF'];[nt.links.remove(l) for l in list(p.inputs['Base Color'].links)];p.inputs['Base Color'].default_value=(.74,.74,.74,1);p.inputs['Sheen Weight'].default_value=.25
w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.28
light('AREA',(-7,7,9),(0,0,0),900,3,(1,1,1));light('AREA',(8,-1,5),(0,0,0),120,4,(1,1,1))
if which=='shirt':
    sheet(Z,S,'s',cloth);bt=mat('bt',(.6,.6,.6),.3);b=B()
    for k in range(5):b.cyl('bt',(20-20)/4,(20-(11.5+k*5.6))/4,float(Z[int((11.5+k*5.6)*N/40),N//2])+.0,.075,.05,16)
    b.done(dict(bt=bt));c=camera((0,0,60),(0,0,0),2*math.atan(5/60),300,300);render('shirt0.png',96,alpha=True,look='None')
    im=np.array(Image.open('shirt0.png').convert('RGBA')).astype(float);a=np.array(Image.fromarray((S*255).astype('uint8')).resize((300,300),Image.LANCZOS))/255.;t=np.array(Image.fromarray((T*255).astype('uint8')).resize((300,300),Image.LANCZOS))/255.
else:
    M=dict(c=cloth,d=mat('d',(.10,.10,.10),.9));me=bpy.data.meshes.new('dome');vs=[];fs=[];n,m=96,40
    for j in range(m+1):
        for i in range(n):
            u=2*math.pi*i/n;v=math.pi/2*j/m;r=math.cos(v)**.86;seam=1-.022*math.exp(-((((u-math.pi/6)%(math.pi/3))-math.pi/6)/.035)**2)*(v<1.45);fr=1+.05*max(0,math.cos(u))*math.sin(2*v);vs.append((3.05*r*math.cos(u)*seam*fr,2.6*r*math.sin(u)*seam,2.75*math.sin(v)**.92*seam))
    fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(m) for i in range(n)];me.from_pydata(vs,[],fs);me.shade_smooth();me.materials.append(cloth);o=bpy.data.objects.new('dome',me);bpy.context.collection.objects.link(o)
    vs=[];fs=[];q,k=48,14
    for z0 in(0,-.13):
        for j in range(k+1):
            for i in range(q+1):
                a=math.radians(-66+132*i/q);r0=(3.02*math.cos(a),2.58*math.sin(a));t=j/k;e=2.75*max(0,math.cos(a*90/66))**.62;xx=r0[0]+e*t*1.0;yy=r0[1]*(1+.05*t);vs.append((xx,yy,.16+z0*(.35+.65*e/2.75)-(.30*t*t+.055*yy*yy*t)*(e/2.75)+.012*math.cos(t*math.pi*2*5)*(z0==0)))
    st=(k+1)*(q+1)
    for s0 in(0,st):fs+=[(s0+j*(q+1)+i,s0+j*(q+1)+i+1,s0+(j+1)*(q+1)+i+1,s0+(j+1)*(q+1)+i) for j in range(k) for i in range(q)]
    fs+=[(k*(q+1)+i,k*(q+1)+i+1,st+k*(q+1)+i+1,st+k*(q+1)+i) for i in range(q)]
    me=bpy.data.meshes.new('brim');me.from_pydata(vs,[],fs);me.shade_smooth();me.materials.append(cloth);o=bpy.data.objects.new('brim',me);bpy.context.collection.objects.link(o)
    b=B();b.cyl('c',0,0,2.72,.22,.12,20,r2=.14);b.done(M)
    camera((36,-34,10),(1.0,.0,1.0),math.radians(9.6),300,300);render('cap0.png',96,alpha=True,look='None')
    im=np.array(Image.open('cap0.png')).astype(float);a=im[...,3]/255;t=None
g=im[...,:3].mean(-1);hi=np.percentile(g[a>.95],97);g=np.clip(g/hi,0,1)
def save(al,n):Image.merge('RGBA',[Image.fromarray((g*255).astype('uint8'))]*3+[Image.fromarray((np.clip(al,0,1)*255).astype('uint8'))]).save(n+'.webp',quality=86,method=6)
save(a,which);t is not None and save(t,'trim');print('ok',which)
