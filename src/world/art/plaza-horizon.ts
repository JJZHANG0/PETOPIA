import * as T from 'three'
import { Workshop, buffered, randomSequence } from './workshop'
import { pavilion } from './architecture'
import { waterfall } from './terrain'
import type { parkPlants } from './park-plants'

/** The park's two aerial landmarks have an inhabited upper terrace and a cutaway rock keel. */
export function pavilionIsland(w:Workshop,parent:T.Group,x:number,y:number,z:number,r:number,seed:number){
  const g=w.group('Floating garden and chapel',parent)
  g.position.set(x,y,z)
  const rng=randomSequence(seed)
  const geo=(positions:number[],faces:number[],colors:number[])=>w.geometry(buffered(positions,faces,colors))
  const layers=[[.05,-1.08],[.19,-.84],[.42,-.63],[.55,-.47],[.63,-.41],[.78,-.30],[.88,-.16],[.99,-.10],[1,0],[.93,.072],[.50,.095],[.006,.10]]
  const p:number[]=[], f:number[]=[], c:number[]=[]
  const colors=['#766d68','#89827c','#a19e94','#878679','#b7ad95','#938b7d','#b5a987','#c7b78a','#637d43','#779344','#86974f','#879e51']
  const segments=72
  for(let j=0;j<layers.length;j++)for(let i=0;i<=segments;i++){
    const a=(i%segments)*Math.PI*2/segments
    const [radius,h]=layers[j]
    const land=1+.065*Math.sin(5*a+seed)+.048*Math.sin(9*a+seed*.7)+.027*Math.cos(15*a)
    const fall=Math.max(0,-h)
    const extension=.15*Math.sin(a*4+seed)*fall+.076*Math.cos(a*8+j*.15)*fall
    p.push((Math.cos(a)*radius*land+fall*.24)*r,(h+extension)*r,Math.sin(a)*radius*land*r*.73)
    const tone=new T.Color(colors[j]).multiplyScalar(.87+.21*(.5+.5*Math.sin(a*8.3+.64*Math.cos(a*13+j*.84))))
    c.push(tone.r,tone.g,tone.b)
    if(i&&j){const k=j*(segments+1)+i;f.push(k-segments-2,k-1,k,k-segments-2,k,k-segments-1)}
  }
  const rock=w.material(new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide}))
  w.put(g,geo(p,f,c),rock,'#ffffff',[0,0,0],[1,1,1])
  const spire=w.geometry(new T.ConeGeometry(1,1,6))
  for(let i=0;i<18;i++){
    const a=i*2.399,fr=.34+.52*rng(),h=r*(.18+.53*rng())
    w.put(g,spire,w.stone,['#999488','#aea28d','#a49d90'][i%3],[Math.cos(a)*fr*r,(-1+fr)*r-h*.34,Math.sin(a)*fr*r*.73],
      [r*(.085+.10*rng()),h,r*(.09+.11*rng())],[Math.PI,.38*i,-.10+.2*rng()])
  }
  pavilion(w,g,-.16*r,.08*r,.02*r,.32)
  for(const [xx,zz,tall] of [[.12,-.12,.77],[.3,-.11,.55],[.06,-.32,.52],[-.38,-.12,.40],[-.49,.15,.37]]){
    const h=r*tall,xxm=xx*r,zzm=zz*r
    w.put(g,w.box,w.stone,'#f1d8b4',[xxm,r*.08+h*.40,zzm],[r*.13,h*.80,r*.15])
    w.put(g,spire,w.brass,'#b88e63',[xxm,r*.08+h*.89,zzm],[r*.124,h*.38,r*.136])
    w.put(g,w.tube,w.brass,'#ceaa58',[xxm,r*.08+h*1.10,zzm],[.025,r*.16,.025])
  }
  for(let i=0;i<86;i++){
    const a=i*2.4,rr=r*(.28+.62*rng()),h=r*(.12+.24*rng()),cx=Math.cos(a)*rr,cz=Math.sin(a)*rr*.71
    w.put(g,spire,w.rough,['#4f7040','#6a8745','#597846','#889c5a'][i%4],[cx,.07*r+h*.48,cz],[h*.22,h,h*.23],[0,a,0],false)
  }
}

/** Layered, distant trees have a scalloped silhouette and light striking individual crown clusters. */
export function treeLine(w:Workshop,g:T.Group) {
  const rng=randomSequence(5351)
  const crown=w.geometry(new T.SphereGeometry(1,12,9))
  const position=crown.getAttribute('position'), colors:number[]=[]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const n=1+.18*Math.cos(x*9+y*4)*Math.sin(z*8-y*5)+.079*Math.cos(x*17+z*11)
    position.setXYZ(i,x*n,y*n,z*n)
    const shade=.83+.12*y+.09*Math.sin(x*11+z*7)
    colors.push(shade*1.02,shade,shade*.94)
  }
  crown.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  crown.computeVertexNormals()
  const leaves=w.material(new T.MeshStandardMaterial({vertexColors:true,roughness:.96}))
  const needles=w.geometry(new T.ConeGeometry(.5,1,9))
  for(let i=0;i<660;i++){
    const a=rng()*Math.PI*2,r=32+rng()*35,x=r*Math.sin(a),z=r*Math.cos(a)
    if(z>20 && Math.abs(x)<10.8)continue
    const ground=1+1.2*Math.sin(r*.19+a*3)+2.75*(r-30)/35+1.15*Math.cos(a*11)
    const h=1.4+rng()*3.5
    if(i%4===0){
      const hue=['#406543','#598158','#748c4a'][i%3]
      for(let j=0;j<3;j++)w.put(g,needles,w.rough,hue,[x,ground+h*(.22+j*.33),z],[h*(.62-j*.13),h*(.75-j*.13),h*(.62-j*.13)],[0,a,0],false)
    } else {
      const hue=['#526f43','#6d8647','#79954d','#889b49','#5b8054','#68824c'][i%6]
      for(let j=0;j<5;j++){
        const b=a+j*2.4,s=h*(.31+.13*rng())
        w.put(g,crown,leaves,hue,[x+.29*h*Math.sin(b),ground+h*(.42+.25*rng()),z+.28*h*Math.cos(b)],[s,s*1.18,s],[0,b,0],false)
      }
    }
  }
}

// A pair of wooded limestone bluffs sends water down the far side of the amphitheatre.

export function upperStream(w:Workshop,g:T.Group,plants:ReturnType<typeof parkPlants>) {
  const water:T.Texture[]=[]
  const rng=randomSequence(775)
  for(const [x,z,height,r,sheet] of [[-22,-36,8.2,7.2,3.1],[-19.5,-28.5,4.8,5.7,2.85],[23,-34,5.2,6.7,3.1]]) {
    const p:number[]=[],f:number[]=[],colors:number[]=[],uv:number[]=[]
    const layers=[[1,0],[1.035,.21],[.99,.28],[1.015,.41],[.98,.49],[1,.61],[.94,.68],[.96,.79],[.88,.84],[.90,.95],[.87,1],[.001,1]]
    const ticks=58
    for(let j=0;j<layers.length;j++)for(let i=0;i<=ticks;i++){
      const a=(i%ticks)*Math.PI*2/ticks
      const [scale,y]=layers[j],fall=1-y
      const rim=1+.075*Math.sin(3*a+z)+.053*Math.cos(5*a+x)+.019*Math.sin(a*14)
      const xx=Math.sin(a)*r*rim*scale,zz=Math.cos(a)*r*.65*rim*scale
      p.push(x+xx,-.45+y*height+fall*.16*Math.cos(7*a),z+zz)
      const col=new T.Color(j>=10?'#759052':['#b7af92','#adaa8d','#9ca080','#c1b698'][j%4])
      col.multiplyScalar(.79+.21*(.5+.5*Math.sin(a*9+j*.4)));colors.push(col.r,col.g,col.b);uv.push(i/ticks*9,y*3)
      if(i&&j){const k=j*(ticks+1)+i;f.push(k-ticks-2,k,k-1,k-ticks-2,k-ticks-1,k)}
    }
    const mat=w.material(w.cliff.clone());mat.side=T.DoubleSide
    w.put(g,w.geometry(buffered(p,f,colors,uv)),mat,'#ffffff',[0,0,0],[1,1,1])
    const pool=w.geometry(new T.CircleGeometry(1,40))
    w.put(g,pool,w.water,'#a4cec5',[x,height-.435,z],[r*.46,r*.65*.92,1],[-Math.PI/2,0,0],false)
    water.push(waterfall(w,g,x,height-.40,z+r*.65*.82,sheet,height*.80,0))
    for(let i=0;i<17;i++){
      const a=i*2.4,rad=r*(.40+rng()*.39),cx=x+rad*Math.sin(a),cz=z+rad*.65*Math.cos(a)
      if(Math.abs(cx-x)<sheet*.67 && cz>z)continue
      plants.cypress(cx,height-.48,cz,1.12+rng()*2.35)
    }
  }
  return water
}
