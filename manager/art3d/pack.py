from PIL import Image
import numpy as np
NEAR="bat bat_load load sw1 sw2 swing sw3 follow set set_lift lift lift_stride stride stride_fire fire squat".split();ALL="stand ready throw scoop catch joy run0 run1 run2 run3 run4 run5 run6 run7".split()
A=Image.new('RGBA',(2752,2810));M=Image.new('RGB',(2752,2810))
def put(t,x,y):
    a=Image.open(f'men/{t}.png').convert('RGBA');n=np.array(a).astype(float);al=n[...,3:]/255
    rgb=(np.clip(n[...,:3]/255,0,1)**.92*1.06).clip(0,1)*255;A.paste(Image.fromarray(np.dstack([rgb,n[...,3:]]).astype('uint8')),(x,y));m=Image.open(f'men/{t}_m.png').convert('RGBA');q=np.array(m).astype(float);M.paste(Image.fromarray(q[...,:3].astype('uint8')),(x,y));return a.size
for i,n in enumerate(NEAR):s1=put(n,i%10*260,i//10*250)
for j,n in enumerate(ALL):
    for k in range(16):s2=put(f'{n}_{k}',k*172,500+j*165)
print(s1,s2);d='../img/';A.save(d+'men.webp',quality=82,method=6);M.save(d+'men-mask.webp',quality=70,method=6)
for f in('shirt','trim','cap'):
    import shutil;shutil.copy(f+'.webp',d)
