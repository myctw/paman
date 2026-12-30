# 建築近景和俯拍:沿用 town.py 的場景,只換鏡頭
import sys
src=open('town.py').read();i=src.index("cam=camera(");sys.argv=['x','1','8','100','x'];exec(src[:i])
import time
V=dict(office=((-6,-262,26),(-44,-186,17),40),gym=((8,-262,20),(47,-188,7),40),site=((-8,-345,24),(-38,-283,10),44),hall=((10,-350,15),(38,-285,7),44),park=((0,-150,62),(0,40,2),44))
which=sys.stdin.read().split() if 0 else None
import os
for k in os.environ['K'].split():
    a,c,f=V[k];cam=camera(a,c,math.radians(f*.62),1000,480);t=time.time();render(os.path.abspath(f'S_{k}.png'),int(os.environ['Q']),int(os.environ['PC']),exp=.75);print('OK',k,round(time.time()-t))
