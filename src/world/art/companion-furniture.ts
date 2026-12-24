import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Workshop, randomSequence, type Point } from './workshop'

// Local +Z faces the visitor. All fixtures share the same material and geometry pool.
export function companionFurniture(w:Workshop,parent:T.Group){
  const round=w.geometry(new RoundedBoxGeometry(1,1,1,2,.105))
  const ring=w.geometry(new T.TorusGeometry(1,.092,8,32))
  // Flattened crown keeps the inlay flush across all stone sizes.
  const pebble=w.geometry(new T.LatheGeometry([[0,-.09],[.41,-.09],[.49,-.057],[.5,-.025],[.47,-.008],[.38,0],[0,0]].map(v=>new T.Vector2(...v)),28))
  const shade=document.createElement('canvas')
  shade.width=shade.height=64
  const ctx=shade.getContext('2d')!,fade=ctx.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#402515bb');fade.addColorStop(.62,'#40251577');fade.addColorStop(1,'#40251500')
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64)
  const contact=w.material(new T.MeshBasicMaterial({map:w.texture(new T.CanvasTexture(shade)),transparent:true,depthWrite:false}))
  const plane=w.geometry(new T.PlaneGeometry())
  function ground(g:T.Group,y:number,width:number,depth:number){
    w.put(g,plane,contact,'white',[0,y,0],[width,depth,1],[-Math.PI/2,0,0],false)
  }
  const cream='#ffe0b6',oak='#c57939',gold='#d49435',shadow='#85502e'
  // Shared timber grain runs lengthwise on the bench slats.
  const grain=document.createElement('canvas')
  grain.width=512;grain.height=128
  const pen=grain.getContext('2d')!,grainRandom=randomSequence(928)
  pen.fillStyle='#fffaf5';pen.fillRect(0,0,512,128)
  for(let i=0;i<135;i++){
    const y=grainRandom()*128
    pen.strokeStyle=i%4?'rgba(104,55,31,.095)':'rgba(133,70,20,.18)'
    pen.lineWidth=.5+grainRandom()*1.4
    pen.beginPath();pen.moveTo(0,y)
    pen.bezierCurveTo(170,y+10*grainRandom(),310,y-14*grainRandom(),512,y+3)
    pen.stroke()
  }
  const map=w.texture(new T.CanvasTexture(grain))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const timber=w.material(new T.MeshStandardMaterial({map,roughness:.65}))
  function place(name:string,x:number,y:number,z:number,yaw:number){
    const group=w.group(name,parent)
    group.position.set(x,y,z);group.rotation.y=yaw
    return group
  }
  function paw(g:T.Group,x:number,y:number,z:number,s:number,color:string,vertical=false){
    const pad=(dx:number,dz:number,a:number,b:number)=>{
      const p:Point=vertical?[x+dx*s,y-dz*s,z]:[x+dx*s,y,z+dz*s]
      w.put(g,w.orb,w.rough,color,p,vertical?[s*a,s*b,.016]:[s*a,.016,s*b],undefined,false)
    }
    pad(0,.16,.62,.45)
    for(const i of [-1.5,-.5,.5,1.5])pad(i*.224,Math.abs(i)>.6?-.1:-.28,.193,.26)
  }
  function bench(x:number,y:number,z:number,yaw:number,side:1|-1=1){
    const g=place('Companion bench',x,y,z,yaw)
    ground(g,.033,3.65,1.65)
    const cx=-.42*side,pet=.87*side
    w.put(g,round,w.stone,'#ead0ae',[0,.025,0],[2.76,.16,1.05])
    for(const sign of [-1,1]){
      const dx=cx+sign*.77
      for(const [h,width,height,depth] of [[.16,.24,.12,.68],[.39,.16,.4,.58],[.62,.17,.12,.76]]){
        w.put(g,round,w.stone,cream,[dx,h,0],[width,height,depth])
      }
      w.put(g,round,w.stone,cream,[dx,.79,-.3],[.17,.71,.16],[-.18,0,0])
      w.put(g,w.orb,w.stone,cream,[dx,.62,.35],[.17,.13,.14])
      w.beam(g,[dx,.62,.02],[dx,1.09,-.34],.135,w.stone,cream)
    }
    for(let j=0;j<3;j++){
      const h=.685+j*.166,d=-.254-j*.03
      w.put(g,round,timber,j===1?'#df944d':oak,[cx,h,d],[1.49,.153,.082],[-.18,0,0])
      w.put(g,round,timber,j===1?oak:'#d88841',[cx,.51,.22-j*.20],[1.48,.096,.19])
      for(const sign of [-1,1])w.put(g,w.orb,w.brass,gold,[cx+sign*.65,h,d+.046],[.045,.045,.024])
    }
    w.put(g,w.disc,w.rough,shadow,[pet,.212,.05],[.815,.22,.77])
    for(let j=0;j<28;j++){
      const a=j*Math.PI/14
      w.put(g,round,w.rough,j%2?oak:'#b56b32',[pet+.401*Math.sin(a),.217,.05+.38*Math.cos(a)],[.086,.206,.035],[0,a,0])
    }
    w.put(g,w.disc,w.rough,'#e49b50',[pet,.343,.05],[.895,.066,.85])
    w.put(g,w.disc,timber,oak,[pet,.38,.05],[.805,.014,.76])
    paw(g,pet,.389,.05,.55,'#ffe0a1')
  }
  function fountain(x:number,y:number,z:number,yaw:number){
    const g=place('Pet drinking fountain',x,y,z,yaw)
    ground(g,.011,1.74,1.12)
    w.put(g,round,w.stone,cream,[0,.045,0],[1.13,.155,.7])
    w.put(g,round,w.stone,'#f5cc99',[-.31,.47,0],[.25,.71,.25])
    for(const h of [.17,.8])w.put(g,round,w.stone,cream,[-.31,h,0],[.29,.076,.29])
    for(const [h,d] of [[.84,.14],[.885,.08],[.92,.18]])w.put(g,w.disc,w.brass,gold,[-.31,h,0],[d,.044,d])
    paw(g,-.31,.47,.128,.18,shadow,true)
    const spout=w.geometry(new T.TubeGeometry(new T.CatmullRomCurve3([
      [-.2,.69,0],[.09,.69,0],[.16,.665,0],[.185,.59,0]].map(v=>new T.Vector3(...v))),16,.034,10,false))
    w.put(g,spout,w.brass,gold,[0,0,0],[1,1,1])
    w.beam(g,[-.21,.69,0],[-.155,.69,0],.127,w.brass,gold)
    w.put(g,w.disc,w.brass,gold,[.185,.595,0],[.087,.044,.087])
    w.put(g,w.disc,w.stone,cream,[.185,.19,0],[.556,.155,.556])
    w.put(g,ring,w.stone,cream,[.185,.276,0],[.26,.26,.26],[Math.PI/2,0,0])
    paw(g,.185,.195,.28,.14,shadow,true)
    w.put(g,w.disc,w.rough,'#68bdc9',[.185,.267,0],[.49,.009,.49])
    const clear=w.material(new T.MeshBasicMaterial({color:0xd8faff,transparent:true,opacity:.72,depthWrite:false}))
    w.put(g,w.tube,clear,'#ffffff',[.185,.422,0],[.031,.31,.031],undefined,false)
    const waves=[0,1,2].map(()=>{
      const mesh=new T.Mesh(ring,clear)
      mesh.position.set(.185,.274,0);mesh.rotation.x=Math.PI/2;g.add(mesh)
      return mesh
    })
    return (time:number)=>waves.forEach((m,i)=>{
      const phase=(time*.88+i/3)%1,r=.018+.21*phase
      m.scale.set(r,r,.032*(1-phase))
    })
  }
  const bed=place('Paw stones and wildflowers',0,0,0,0)
  function stone(x:number,z:number,s:number){
    w.put(bed,pebble,w.stone,'#efc897',[x,-.046,z],[s,1.75,s*.84])
    paw(bed,x,-.047,z,s*.56,'#97643d')
  }
  const rng=randomSequence(41)
  function flowers(x:number,z:number,size:number,ground=-.13){
    for(let j=0;j<14;j++){
      const a=j*2.4,r=rng()*size*.43,px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r
      const h=ground+(.1+rng()*.17)*size
      w.put(bed,w.orb,w.rough,j%2?'#77954b':'#a6b951',[px,h-.12,pz],[.096,.32,.079],[.6,a,.4],false)
      if(j%3===0){
        for(let i=0;i<5;i++){
          const t=i*Math.PI*.4
          w.put(bed,w.orb,w.rough,j%2?'#ffa8a0':'#fff8df',[px+.04*Math.cos(t),h,pz+.04*Math.sin(t)],[.067,.038,.063],undefined,false)
        }
        w.put(bed,w.orb,w.rough,'#f1b439',[px,h+.017,pz],[.06,.04,.06],undefined,false)
      }
    }
  }
  return {bench,fountain,stone,flowers}
}
