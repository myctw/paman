# 取 CC0 素材:python3 -I get.py 種類 名稱 解析度
import json,sys,urllib.request as u,os
from concurrent.futures import ThreadPoolExecutor as T
def g(x):
    r=u.Request(x,headers={'User-Agent':'generic-client'}); return u.urlopen(r,timeout=90).read()
def save(x,p):
    os.makedirs(os.path.dirname(p) or '.',exist_ok=True)
    if not os.path.exists(p): open(p,'wb').write(g(x))
kind,names,res=sys.argv[1],sys.argv[2].split(','),sys.argv[3]
J=[]
for n in names:
    f=json.loads(g('https://api.polyhaven.com/files/'+n)); assert '/' not in n
    if kind=='hdri': J.append((f['hdri'][res]['hdr']['url'],n+'.hdr'))
    elif kind=='tex':
        for m,k in (('Diffuse','d'),('nor_gl','n'),('Rough','r')):
            if m in f: J.append((f[m][res]['jpg']['url'],f'{n}_{k}.jpg'))
    else:
        b=f['blend'][res]['blend']; J.append((b['url'],f'{n}/{n}.blend'))
        for p,i in b['include'].items():
            assert '..' not in p and not p.startswith('/'); J.append((i['url'],f'{n}/{p}'))
list(T(8).map(lambda a:save(*a),J)); print(len(J))
