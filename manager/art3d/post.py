import sys,os
from PIL import Image,ImageFilter,ImageChops,ImageEnhance
D='../'
def fin(p,bloom=.35):   # 亮處光暈
    i=Image.open(p).convert('RGB');b=i.point(lambda v:max(0,v-205)*5);s=i.width/1000
    for r,k in((5,.30),(18,.30),(50,.22)):i=ImageChops.screen(i,b.filter(ImageFilter.GaussianBlur(r*s)).point(lambda v,k=k:int(v*k*bloom/.35)))
    return ImageEnhance.Color(ImageEnhance.Contrast(i).enhance(1.05)).enhance(1.06)
def out(i,n,q=80):i.save(D+n,quality=q,method=6);print(n,i.size,os.path.getsize(D+n)//1024,'KB')
E_=os.path.exists
for a,n in(('Ta','towna'),('Tb','townb'),('T3','town3')):
    if E_(a+'.png'):out(fin(a+'.png'),f'img/{n}.webp',80)
if E_('TW.png'):out(fin('TW.png',.3),'img/taiwan.webp',80)
if E_('C1.png'):   # 啦啦隊舞台和球衣遮罩(白色代表球衣,轉成透明度)
    i=fin('C1.png',.3);out(i,'img/cheer.webp',82);a=Image.open('C2.png').convert('L').resize(i.size);w=Image.new('RGBA',i.size,(255,255,255,0));w.putalpha(a);w.save(D+'img/cheer2.webp',quality=70,method=6);print('遮罩',os.path.getsize(D+'img/cheer2.webp')//1024,'KB')
