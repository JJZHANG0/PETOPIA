import { sitePath } from '../../site-path'
import * as T from 'three'
import { Workshop, buffered, randomSequence, type Point } from './workshop'
import { parkPlants } from './park-plants'

const tau=Math.PI*2

export function cloudPlanting(w:Workshop,parent:T.Group,legacyFlowers=true) {
  const g=w.group('Cypress groves and hydrangea borders',parent)
  const detailed=parkPlants(w,g),rng=randomSequence(6023)
  const palette=['#73904e','#89a24d','#68864a','#9eaa53','#78934b']
  // Folded, serrated blades with a raised midrib and branching veins.
  const blades:number[]=[],faces:number[]=[],coords:number[]=[],shades:number[]=[]
  for(let i=0;i<=12;i++){
    const t=i/12, width=.14*Math.pow(Math.max(.001,Math.sin(Math.PI*t)),.83)*(i%2?.90:1)
    for(let j=0;j<5;j++){
      const v=(j-2)*.5, ridge=.028*(1-Math.abs(v))*Math.sin(Math.PI*t)
      blades.push(v*width,.30*Math.sin(t*1.58)+ridge-.018*v*v*Math.sin(Math.PI*t),.40*t)
      coords.push(j/4,t)
      const l=.76+.16*t+.08*(1-Math.abs(v));shades.push(l,l,l*.95)
      if(i&&j){const b=i*5+j,a=b-5;faces.push(a-1,b-1,a,a,b-1,b)}
    }
  }
  const leaf=w.geometry(buffered(blades,faces,shades,coords))
  const canvas=document.createElement('canvas');canvas.width=96;canvas.height=160
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#d0d2bc';ctx.fillRect(0,0,96,160)
  ctx.lineWidth=2;ctx.strokeStyle='#f1ead2';ctx.beginPath();ctx.moveTo(48,160);ctx.lineTo(48,0);ctx.stroke()
  for(let i=0;i<11;i++) for(const side of [-1,1]){
    const y=147-i*13
    ctx.lineWidth=1.1;ctx.strokeStyle='#a9b59c';ctx.beginPath();ctx.moveTo(48,y)
    ctx.quadraticCurveTo(48+side*25,y-10,48+side*51,y-26);ctx.stroke()
  }
  const venation=w.texture(new T.CanvasTexture(canvas));venation.colorSpace=T.SRGBColorSpace
  const leafPaint=w.material(new T.MeshStandardMaterial({vertexColors:true,roughness:.74,side:T.DoubleSide,map:venation}))
  function blossomMaterial(){
    const blossomMap=w.texture(new T.TextureLoader().load(sitePath('assets/cloud-isle/hydrangea.webp')))
    blossomMap.colorSpace=T.SRGBColorSpace;blossomMap.anisotropy=4
    return w.material(new T.MeshStandardMaterial({map:blossomMap,side:T.DoubleSide,alphaTest:.4,
      roughness:.95,emissive:0x482d42,emissiveIntensity:.06}))
  }
  const floral=legacyFlowers?blossomMaterial():null
  const flower=w.geometry(new T.PlaneGeometry(1,.75))
  const needles:number[]=[],indices:number[]=[],colors:number[]=[]
  for(let i=0;i<600;i++) {
    const t=(i+.5)/600, a=i*2.39996+.48*rng(),co=Math.cos(a),si=Math.sin(a)
    const r=(.77+.37*rng())*.156*Math.pow(1-t,.68)*Math.min(t*16+.4,1)
    const spread=r*(.25+.35*rng()), rise=.017+.05*rng(),h=t*.91+.07,k=needles.length/3
    needles.push(co*r*.28,h-rise*.88,si*r*.28,co*r*.84-si*spread,h+.004,si*r*.84+co*spread,
      co*r,h+rise,si*r,co*r*.84+si*spread,h+.009,si*r*.84-co*spread,co*r*.80,h+.013,si*r*.80)
    const shade=.52+.31*t+.29*rng()
    for(const f of [.55,.79,1,.71,.94])colors.push(f*shade,f*(shade+.06),f*shade*.81)
    indices.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4)
  }
  const cyp=w.geometry(buffered(needles,indices,colors))
  const conifer=w.material(new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide}))
  function cypress(x:number,y:number,z:number,h:number) {
    w.put(g,w.tube,w.rough,'#806c51',[x,y+h*.12,z],[h*.035,h*.25,h*.035])
    w.put(g,cyp,conifer,['#58733f','#70894c','#839853'][Math.floor(rng()*3)],
      [x,y,z],[h*(.81+rng()*.22),h,h*(.78+rng()*.24)],[0,rng()*tau,(rng()-.5)*.035])
  }
  function shrub(x:number,y:number,z:number,s:number,bloom=false) {
    for(let k=0;k<15;k++) {
      const a=k*2.4+rng()*.48,r=s*(.09+rng()*.15),f=s*(.61+rng()*.71)
      w.put(g,leaf,leafPaint,palette[k%5],[x+Math.cos(a)*r,y+s*(.015+rng()*.12),z+Math.sin(a)*r],
        [f,f,f],[rng()*.32,a,rng()*.25],false)
    }
    if(bloom&&floral)for(let k=0;k<5;k++) {
      const a=k*2.4,rad=s*(.14+rng()*.12),width=s*(.28+rng()*.28)
      const px=x+Math.cos(a)*rad,pz=z+Math.sin(a)*rad,h=y+s*(.34+rng()*.17)
      for(let j=0;j<2;j++)w.put(g,flower,floral,k%3===1?'#ffe0e2':'#ffffff',[px,h,pz],[width,width,width],[-.18,a+j*Math.PI*.5,0],false)
    }
  }
  function border(a:Point,b:Point,count:number,spread:number,size:number) {
    for(let j=0;j<count;j++) {
      const t=(j+.5)/count,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t
      const p=x+(rng()-.5)*spread,q=z+(rng()-.5)*spread,s=size*(.64+rng()*.69)
      if(!legacyFlowers){
        if(j%4!==1)shrub(p,y,q,s*.72)
      }else if(j%7===2)detailed.flowers(p,y,q,s*1.2,j%3===0)
      else shrub(p,y,q,s,j%4!==1)
    }
  }
  function ivy(a:Point,b:Point,side:number) {
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),nx=side*dz/len,nz=-side*dx/len
    const steps=Math.ceil(len*3)
    for(let i=0;i<steps;i++) {
      const t=i/steps,x=a[0]+dx*t,z=a[2]+dz*t
      const n=1+Math.floor(1.8*rng()+3*Math.pow(Math.sin(t*Math.PI*2+.9),4))
      for(let j=0;j<n;j++) {
        const h=a[1]-j*.20, xx=x+nx*.31+Math.sin(j*.81+i)*.08,zz=z+nz*.31+Math.cos(j+.31*i)*.06
        const sz=.42+.46*rng()
        for(let k=0;k<3;k++)w.put(g,leaf,leafPaint,palette[(i+j+k)%5],[xx,h,zz],[sz,sz,sz],[1.6+rng()*.7,k*2.4-i*.29,.4],false)
        if(floral && j===1 && i%4===1)w.put(g,flower,floral,'#fff2dc',[xx+nx*.12,h+.02,zz+nz*.12],[.26,.26,.26],[0,Math.atan2(nx,nz),0],false)
      }
    }
  }
  return { cypress, border, shrub, ivy, tree:detailed.tree }
}
