import { sitePath } from '../../site-path'
import * as T from 'three'
import { Workshop, randomSequence, type Point } from './workshop'

export function moonWoods(w:Workshop,parent:T.Group){
  const g=w.group('Mature trees along the lake',parent),rng=randomSequence(699)
  const crown=w.geometry(new T.IcosahedronGeometry(.5,2))
  const p=crown.getAttribute('position'),c:number[]=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const d=1+.083*Math.sin(11*x+8*z)*Math.cos(y*18)+.085*Math.sin(z*17+y*13-x*5)
    p.setXYZ(i,x*d,y*d,z*d)
    const lum=.70+.27*(y+.5)+.13*Math.sin(9*x+13*z)
    c.push(lum*.98,lum,lum*.86)
  }
  crown.computeVertexNormals();crown.setAttribute('color',new T.Float32BufferAttribute(c,3))
  const cn=document.createElement('canvas');cn.width=cn.height=192
  const ctx=cn.getContext('2d')!;ctx.fillStyle='#a7aa91';ctx.fillRect(0,0,192,192)
  for(let i=0;i<5900;i++){
    const shade=Math.floor(110+rng()*145)
    ctx.fillStyle='rgb('+shade+','+shade+','+Math.floor(shade*.92)+')'
    ctx.beginPath();ctx.ellipse(rng()*192,rng()*192,1+rng()*3,.6+rng()*1.3,rng()*3.1,0,Math.PI*2);ctx.fill()
  }
  const tex=w.texture(new T.CanvasTexture(cn));tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(1.8,1.4);tex.colorSpace=T.SRGBColorSpace
  const canopy=w.material(new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.038,vertexColors:true,roughness:1}))
  const spray=w.texture(new T.TextureLoader().load(sitePath('assets/moonlake/oak-spray.webp')));spray.anisotropy=4;spray.colorSpace=T.SRGBColorSpace
  const leaf=w.material(new T.MeshStandardMaterial({map:spray,alphaTest:.46,side:T.DoubleSide,roughness:.93}))
  const twigs=w.geometry(new T.PlaneGeometry(1,.36,3,1)),v=twigs.getAttribute('position')
  for(let i=0;i<v.count;i++)v.setZ(i,.15*Math.sin((v.getX(i)+.5)*Math.PI))
  twigs.computeVertexNormals()
  const palette=['#607b52','#758959','#65805a','#718859','#889459','#829657']
  function tree(x:number,y:number,z:number,h:number,front=false){
    const a=.12*Math.sin(x),trunkTop:Point=[x+a*h,y+h*.47,z+h*.04]
    w.beam(g,[x,y-.14,z],trunkTop,h*.064,w.rough,'#715d43')
    for(let j=0;j<7;j++){
      const angle=j*2.4+rng()*.58,dist=(.17+rng()*.11)*h
      const cx=x+Math.cos(angle)*dist,cz=z+Math.sin(angle)*dist,cy=y+h*(.65+.25*rng())
      const mid:Point=[x+Math.cos(angle)*dist*.61,y+h*.55,z+Math.sin(angle)*dist*.61]
      w.beam(g,trunkTop,mid,h*.040,w.rough,'#796348')
      w.beam(g,mid,[cx,cy,cz],h*.024,w.rough,'#877155')
      const sz=h*(.35+rng()*.16),color=front?'#859040':palette[Math.floor(rng()*palette.length)]
      w.put(g,crown,canopy,color,[cx,cy,cz],[sz*(front?.62:1),sz*(front?.62:.86),sz*(front?.63:.95)],[rng(),angle,rng()*.3],!front)
      if(front)for(let k=0;k<8;k++){
        const b=angle+(k-3)*.43,d=sz*(.13+rng()*.30)
        w.put(g,twigs,leaf,'#fff2b5',[cx+Math.cos(b)*d,cy+sz*(.1-rng()*.29),cz+Math.sin(b)*d],
          [sz*.92,sz*1.09,sz*.82],[-.20-rng()*.7,b,Math.sin(k)*.27],false)
      }
    }
    w.put(g,crown,canopy,front?'#919b4d':palette[2],[x,y+h*.88,z],[h*.41,h*.37,h*.39],[0,a,0])
  }
  return tree
}
