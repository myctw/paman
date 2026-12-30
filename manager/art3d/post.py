import sys,os
from PIL import Image,ImageFilter,ImageChops,ImageEnhance
D='../'
def fin(p,bloom=.35):   # 亮處光暈
    i=Image.open(p).convert('RGB');b=i.point(lambda v:max(0,v-205)*5);s=i.width/1000
    for r,k in((5,.30),(18,.30),(50,.22)):i=ImageChops.screen(i,b.filter(ImageFilter.GaussianBlur(r*s)).point(lambda v,k=k:int(v*k*bloom/.35)))
    return ImageEnhance.Color(ImageEnhance.Contrast(i).enhance(1.05)).enhance(1.06)
def out(i,n,q=80):i.save(D+n,quality=q,method=6);print(n,i.size,os.path.getsize(D+n)//1024,'KB')
E_=os.path.exists
for k in(0,1,2):
    if E_(f'T{k}.png'):i=fin(f'T{k}.png');out(i,f'img/town{k}.webp',80);W,H=i.size;c=i.crop((int(W*.06),int(H*.10),int(W*.94),int(H*.365)));out(c,f'img/park{k}.webp',78);k or out(i.crop((int(W*.14),int(H*.12),int(W*.86),int(H*.34))).resize((288,176)),'img/p-farm.webp',76)
for n in('office','gym','site','hall'):
    if E_(f'S_{n}.png'):i=fin(f'S_{n}.png');out(i,f'img/{n}.webp',76);n=='hall' and out(i.resize((367,176)).crop((40,0,328,176)),'img/p-museum.webp',76)
if E_('top.png'):i=fin('top.png',.2);out(i,'img/field.webp',76);W,H=i.size;out(i.crop((int(W*.2),int(H*.3),int(W*.8),int(H*.3+W*.6*.611))).resize((288,176)),'img/p-youth.webp',76)
if E_('P.png'):out(fin('P.png'),'park.webp',82)
if E_('U1.png') and E_('U2.png'):
    out(fin('U0.png',.25).resize((684,972)),'img/pull0.webp',74);i=fin('U1.png',.25);out(i,'img/pull1.webp',80)
    m=Image.open('U2.png').convert('L');Image.merge('RGBA',[Image.new('L',m.size,255)]*3+[m]).save(D+'img/pull2.webp',quality=80,method=6)

for a,n in(('Ta','towna'),('Tb','townb'),('T3','town3')):
    if E_(a+'.png'):out(fin(a+'.png'),f'img/{n}.webp',80)
if E_('TW.png'):out(fin('TW.png',.3),'img/taiwan.webp',80)
