"""Local inspection CLI. Output is JSON on stdout."""
import sys,json,struct,hashlib,re
from pathlib import Path
from urllib.parse import unquote,urlsplit
from collections import Counter

def read(p):
 return json.loads(p.read_bytes())

def model(p):
 if p.suffix.lower()=='.glb':
  with p.open('rb') as f:
   magic,v,n,size,kind=struct.unpack('<4sIII4s',f.read(20))
   if (magic,v,n,kind)!=(b'glTF',2,p.stat().st_size,b'JSON') or size>n-20:raise ValueError('GLB header')
   d=json.loads(f.read(size))
 else:d=read(p)
 if d['asset']['version']!='2.0':raise ValueError('expected glTF 2.0')
 verts=tris=0
 for m in d.get('meshes',[]):
  for a in m['primitives']:
   def count(i):
    if i<0:raise ValueError(i)
    return d['accessors'][i]['count']
   v=count(a['attributes']['POSITION'])
   verts+=v
   n=count(a['indices']) if 'indices' in a else v
   mode=a.get('mode',4)
   tris+=n//3 if mode==4 else max(0,n-2) if mode in (5,6) else 0
 missing=[];remote=[]
 for a in d.get('buffers',[])+d.get('images',[]):
  uri=a.get('uri','')
  if not uri or uri.startswith('data:'):continue
  u=urlsplit(uri)
  if u.scheme or u.netloc or uri.startswith('/'):remote.append(uri)
  elif not (p.parent/unquote(u.path)).is_file():missing.append(uri)
 return dict(vertices=verts,triangles=tris,missing=missing,external=remote,**{k:len(d.get(k,[])) for k in ['nodes','meshes','materials','textures']})

def scan(root,out=None):
 if out:
  from PIL import Image,ImageOps
  out.mkdir(parents=True,exist_ok=True)
 seen={}; rows=[]
 for p in sorted(root.rglob('*')):
  if not p.is_file() or set(p.parts)&{'.git','node_modules','dist'} or (out and out.resolve() in p.resolve().parents):continue
  if p.suffix.lower() not in (['.jpg','.jpeg','.webp','.png'] if out else ['.glb','.gltf']):continue
  r={'file':p.relative_to(root).as_posix()};rows.append(r)
  try:
   h=hashlib.sha256(p.read_bytes()).hexdigest()
   r.update(sha256=h,bytes=p.stat().st_size)
   if not out:r.update(model(p))
   if h in seen:r['duplicate']=seen[h];continue
   if out:
    im=ImageOps.exif_transpose(Image.open(p))
    r['size']=im.size
    im.thumbnail((1024,1024))
    r['preview']=h+'.webp'
    if not (out/r['preview']).exists():im.save(out/r['preview'],quality=86)
   seen[h]=r['file']
  except Exception as e:r['error']=str(e)
 return rows

def diff(a,b,out):
 import numpy as np
 from PIL import Image,ImageOps
 def pixels(p):return np.asarray(ImageOps.exif_transpose(Image.open(p)).convert('RGBA'),dtype=np.int16)
 x,y=pixels(a),pixels(b)
 if x.shape!=y.shape:raise ValueError('尺寸不同，请使用相同视角和分辨率')
 if out.resolve() in (a.resolve(),b.resolve()):raise ValueError('覆盖原图')
 delta=np.abs(x-y).max(axis=2)
 mask=delta>24
 heat=Image.fromarray(np.uint8(mask)*255)
 heat.save(out,format='PNG')
 return dict(before=a.name,after=b.name,ratio=float(mask.mean()),bbox=heat.getbbox(),threshold=24)

def layout(p):
 return dict(area='public',rows=[dict(asset=a['asset'],source=f'{p.name}[{i}]',xyz=[a['x'],0,a['z']],matrix=[a['x'],a['z'],a['angle']]) for i,a in enumerate(read(p))])

def audit(p,rules):
 d=read(p);rules=read(rules)
 counts=Counter();issues=[]
 for i,r in enumerate(d['rows']):
  label=' '.join(str(r.get(k,'')) for k in ['asset','source','path','geometry','materials'])
  status=next((k for k in ('legacy','exempt','approved') if rules.get(k) and re.search(rules[k],label,re.I)),'unknown')
  counts[status]+=1
  if status in ('legacy','unknown'):issues.append(dict(index=i,status=status,**{k:r.get(k) for k in ('asset','path','source','instance','xyz')}))
 return dict(area=d['area'],counts=counts,issues=issues)

def compare(a,b):
 x,y=read(a),read(b)
 if x['area']!=y['area']:raise ValueError('不同场景')
 def bag(d):
  return Counter(json.dumps({**r,'matrix':[round(v,4) for v in r['matrix']]},sort_keys=True,ensure_ascii=False)
   for r in ({k:v for k,v in row.items() if k not in ['xyz','instance']} for row in d['rows']))
 l,r=bag(x),bag(y)
 def items(c):return [dict(count=n,row=json.loads(s)) for s,n in c.items()]
 return dict(added=items(r-l),removed=items(l-r))

if __name__=='__main__':
 commands={'layout':layout,'assets':scan,'images':scan,'diff':diff,'audit':audit,'compare':compare}
 if len(sys.argv)<2:sys.exit('layout FILE | assets ROOT | images ROOT OUT | diff A B MASK.png | audit SNAPSHOT RULES | compare OLD NEW')
 sys.stdout.reconfigure(encoding='utf-8')
 print(json.dumps(commands[sys.argv[1]](*map(Path,sys.argv[2:])),ensure_ascii=False,indent=2))
