import * as T from 'three'
import { Workshop, buffered, randomSequence, type Point } from './workshop'
import { type PlazaParts } from './plazaDetails'

function woodGrain(w:Workshop) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128
  const ctx=canvas.getContext('2d')!,rng=randomSequence(419)
  ctx.fillStyle='#ede4cf';ctx.fillRect(0,0,512,128)
  for(let i=0;i<640;i++){
    const y=rng()*128,phase=rng()*Math.PI*2,amp=.12+rng()*1.18
    ctx.beginPath();ctx.strokeStyle='rgba(70,42,22,'+(.04+rng()*.16)+')';ctx.lineWidth=.22+rng()*.63
    for(let x=0;x<=512;x+=8) {
      const h=y+Math.sin(x*Math.PI/256+phase)*amp+.46*Math.sin(x*Math.PI/64+phase)
      if(x===0)ctx.moveTo(x,h);else ctx.lineTo(x,h)
    }
    ctx.stroke()
  }
  const tex=w.texture(new T.CanvasTexture(canvas));tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return w.material(new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.010,roughness:.63,side:T.DoubleSide,vertexColors:true}))
}

function tube(w:Workshop,g:T.Group,points:Point[],radius:number,material:T.Material,color:string) {
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  w.put(g,w.geometry(new T.TubeGeometry(path,Math.max(10,points.length*2),radius,7,false)),material,color,[0,0,0],[1,1,1])
}

const halfLength=3.08
const steps=36
const sheer=(t:number)=>.34+.41*Math.pow(Math.abs(t),2.9)+.09*Math.max(t,0)
const breadth=(t:number)=>.93*Math.pow(Math.max(0,1-t*t),.79)
const keel=(t:number)=>-.39+.55*Math.pow(Math.abs(t),2.5)
export const hullSections=Array.from({length:steps+1},(_,i)=>{
  const t=2*i/steps-1
  return new T.Vector3(keel(t),sheer(t)-keel(t),breadth(t))
})
export const boatHalfLength=halfLength

export function moonBoat(w:Workshop,parent:T.Group,parts:PlazaParts,mooring:Point) {
  const g=w.group('Moored clinker-built rowboat',parent)
  g.position.set(.45,0,7.25);g.rotation.y=-.46
  const wood=woodGrain(w),long=halfLength
  const skin=(t:number,h:number,side:number,inside=false):Point=>{
    const bottom=keel(t)
    return [long*t,bottom+(sheer(t)-bottom)*h,side*breadth(t)*Math.pow(h,.57)*(inside ? .943 : 1)]
  }
  const strip=(side:number,strake:number,inside:boolean)=>{
    const pos:number[]=[],uv:number[]=[],idx:number[]=[],colors:number[]=[]
    const col=new T.Color((inside?['#926134','#b27a45','#b7844b','#c4965b','#c79b62']:['#744928','#8f5a31','#a36b3c','#b4824c','#b9925a'])[strake])
    for(let i=0;i<=steps;i++){
      const t=2*i/steps-1
      for(let j=0;j<3;j++){
        const h=(strake+[0,.07,1][j])/5,a=skin(t,h,side,inside)
        if(!inside&&j===0)a[2]+=.018*side*(1-t*t)
        pos.push(...a);uv.push(i/steps*2,h*5);const lum=j===0?.72:1;colors.push(col.r*lum,col.g*lum,col.b*lum)
      }
      if(i)for(let j=0;j<2;j++){const n=i*3+j;idx.push(n-3,n-2,n,n,n-2,n+1)}
    }
    w.put(g,w.geometry(buffered(pos,idx,colors,uv)),wood,'#ffffff',[0,0,0],[1,1,1])
  }
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){strip(s,j,false);strip(s,j,true)}
    const gunwale:Point[]=[],rubRail:Point[]=[]
    for(let i=0;i<=24;i++){const t=i/12-1;gunwale.push(skin(t,1,s));rubRail.push(skin(t,.81,s))}
    tube(w,g,gunwale,.054,w.rough,'#d4aa70')
    tube(w,g,rubRail,.026,w.rough,'#715238')
  }
  for(const t of [-.79,-.60,-.40,-.18,.05,.27,.50,.69,.84]){
    const pts:Point[]=[]
    for(const h of [.93,.70,.39,.13])pts.push(skin(t,h,-1,true))
    pts.push([t*long,-.335+.52*Math.pow(Math.abs(t),2.5),0])
    for(const h of [.13,.39,.70,.93])pts.push(skin(t,h,1,true))
    tube(w,g,pts,.032,w.rough,'#b48a56')
  }
  for(let j=0;j<5;j++)w.put(g,w.box,w.rough,'#b68651',[(j%2)*.06,-.14,(j-2)*.19],[3.31-Math.abs(j-2)*.33,.067,.17])
  for(const t of [-.56,.03,.54]){
    const y=.15+.18*t*t
    w.put(g,w.box,w.rough,'#d5ab6e',[t*long,y,0],[.34,.095,breadth(t)*1.52])
    for(const side of [-1,1])w.put(g,w.box,w.rough,'#8d643e',[t*long,y-.10,side*breadth(t)*.64],[.42,.12,.15])
  }
  for(const side of [-1,1]){
    const t=side, end=skin(t,1,1)
    tube(w,g,[[t*(long-.12),.12,0],end,[t*(long+.08),end[1]+.16,0]],.094,w.rough,'#b58853')
    w.put(g,w.orb,w.brass,'#bc985c',[t*(long+.08),end[1]+.19,0],[.13,.12,.13])
  }
  // Oars lie across the thwarts. Flattened, tapered blades sit at their ends.
  for(const side of [-1,1]){
    w.beam(g,[-1.36,.246,side*.44],[1.50,.26,side*.44],.058,w.rough,'#725138')
    w.put(g,w.orb,w.rough,'#c79b62',[1.81,.265,side*.44],[.73,.064,.20])
  }
  parts.lantern(g,.09,.24,.1,1.16)
  const amber=new T.PointLight(0xffac53,7,4.5,2);amber.position.set(.09,.62,.10);g.add(amber)
  // Fixed shore bollard to boat bow; a small sag rests just above the lake.
  const ropePoints:Point[]=[mooring,[-3.87,.41,10.00],[-3.15,.23,8.95],[-2.34,.38,6.60],[-2.30,.79,5.91]]
  tube(w,parent,ropePoints,.025,w.rough,'#a89573')
  return {group:g,update(time:number){
    g.position.y=.018*Math.sin(time*.68);g.rotation.z=.007*Math.sin(time*.61);g.rotation.x=.012*Math.sin(time*.73+.8)
  }}
}
