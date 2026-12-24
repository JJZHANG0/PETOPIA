from vk import *
from tempfile import TemporaryDirectory
from PIL import Image
with TemporaryDirectory() as t:
 root=Path(t)
 def save(name,d):
  p=root/name;p.write_text(json.dumps(d));return p
 d={'asset':{'version':'2.0'},'accessors':[{'count':6}],'meshes':[{'primitives':[{'attributes':{'POSITION':0}}]}],'images':[{'uri':'missing.png'}]}
 p=save('a.gltf',d)
 b=p.read_bytes();b+=b' '*(-len(b)%4)
 g=root/'b.glb';g.write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(b)+20,len(b),b'JSON')+b)
 assert model(g)==model(p) and model(g)['triangles']==2 and model(g)['missing']
 g.write_bytes(b'x')
 assert any('error' in r for r in scan(root))
 a=save('old.json',dict(area='public',rows=[dict(asset=k,matrix=[i]) for i,k in enumerate(['legacy-plant','approved-plant','other'])]))
 d=read(a);d['rows'].pop(0)
 assert len(compare(a,save('new.json',d))['removed'])==1
 assert audit(a,Path(__file__).with_name('rules.json'))['counts']==dict(legacy=1,approved=1,unknown=1)
 x=root/'1.png';y=root/'2.png'
 im=Image.new('RGB',(8,8));im.save(x);im.save(y)
 assert 'duplicate' in scan(root,root/'out')[1]
 im.putpixel((3,4),(255,0,0));im.save(y)
 assert diff(x,y,root/'mask.png')['bbox']==(3,4,4,5)
print('PASS')
