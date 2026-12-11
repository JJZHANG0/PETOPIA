import * as T from 'three'
import { Workshop } from './workshop'
import { castCapitals, curve, outline, relief, shades, strap, type PlazaParts } from './plazaDetails'

function signPlate(w:Workshop,width:number,height:number) {
  const half=width/2,s=new T.Shape()
  const y=(x:number)=>-.27*(x/half)**2
  s.moveTo(-half,-height*.32+y(-half))
  s.quadraticCurveTo(-half-.15,.07+y(-half),-half+.06,height*.37+y(-half))
  s.bezierCurveTo(-half+.17,height*.55+y(-half),-half+.33,height*.53+y(-half+.33),-half+.44,height*.52+y(-half+.44))
  for(let i=1;i<=30;i++){const x=-half+.44+(width-.88)*i/30;s.lineTo(x,height*.52+y(x))}
  s.quadraticCurveTo(half+.02,height*.50+y(half),half+.03,.05+y(half))
  s.quadraticCurveTo(half+.02,-height*.45+y(half),half-.24,-height*.48+y(half-.24))
  for(let i=1;i<=35;i++){const x=half-.24-(width-.48)*i/35;s.lineTo(x,-height*.48+y(x))}
  s.quadraticCurveTo(-half+.04,-height*.50+y(-half),-half,-height*.32+y(-half))
  return relief(w,s,.09,.027)
}

function pawCrest(w:Workshop) {
  const s=new T.Shape()
  s.moveTo(0,-.68)
  s.bezierCurveTo(-.42,-.68,-.69,-.42,-.68,-.04)
  s.bezierCurveTo(-.68,.25,-.57,.44,-.42,.40)
  s.bezierCurveTo(-.36,.63,-.19,.74,0,.72)
  s.bezierCurveTo(.21,.74,.37,.61,.43,.40)
  s.bezierCurveTo(.61,.44,.71,.17,.676,-.08)
  s.bezierCurveTo(.66,-.45,.43,-.68,0,-.68)
  return relief(w,s,.13,.033)
}

export function createPublicGate(w:Workshop,parent:T.Group,parts:PlazaParts) {
  const gate=w.group('公共广场 · PETOPIA 三跨纪念门',parent)
  gate.position.z=23
  const spring=3.28,opening=2.91,breadth=3.60
  const ink=['#e9caa3','#edd6b6','#e5c7a4','#f3dbb6']
  const pale=shades.edge
  function square(x:number,y:number,z:number,width:number,height:number,depth:number,color:string) {
    w.put(gate,w.box,w.stone,color,[x,y,z],[width,height,depth])
  }
  // All three spans have masonry on both elevations, including the gilded soffit.
  function arch(x:number,y:number,r:number,ro:number,deep:number,blocks:number) {
    w.put(gate,strap(w,r,ro,deep),w.stone,'#c4a480',[x,y,0],[1,1,1])
    const unit=Math.PI/blocks, key=strap(w,r+.055,ro-.065,.064,0,unit-.009)
    for(const d of [-1,1]){
      for(let i=0;i<blocks;i++)w.put(gate,key,w.stone,ink[i%ink.length],[x,y,d*(deep*.5+.033)],[1,1,1],[0,0,i*unit+.004])
      for(const [a,b,depth,col] of [[r-.06,r+.061,.12,pale],[ro-.074,ro+.035,.14,pale]] as const) {
        w.put(gate,strap(w,a,b,depth),w.stone,col,[x,y,d*(deep*.5+.062)],[1,1,1])
      }
      const molding=strap(w,r+.10,r+.145,.041)
      w.put(gate,molding,parts.alloy,'#ca9f64',[x,y,d*(deep*.5+.075)],[1,1,1])
    }
  }
  arch(0,spring,opening,breadth,1.28,19)
  for(const sign of [-1,1])arch(sign*5.16,2.49,1.22,1.53,1.0,11)

  // Sculpted onion finials, capital courses and recessed lamp panels match the elevation sheet.
  const wallArm=curve(w,[[0,0,0],[0,.035,.14],[0,.24,.29],[0,.26,.43]],.043,14)
  const bezel=relief(w,outline([[0,.19],[.11,.055],[.14,0],[.11,-.055],[0,-.19],[-.11,-.055],[-.14,0],[-.11,.055]]),.021)
  function pier(x:number,width:number,height:number,depth:number,main:boolean) {
    for(const [low,high,factor,color] of [[0,.12,1.25,shades.cut],[.12,.22,1.17,shades.sand],
      [.22,.78,1.03,shades.stone],[.78,.84,1.17,pale],[.84,.95,1.05,shades.sand],
      [.95,1.0,1.20,pale]] as const) {
      square(x,(low+high)*height/2,0,width*factor,(high-low)*height,depth*factor,color)
    }
    for(const dir of [-1,1]){
      const z=dir*(depth*.52+.015)
      square(x,height*.50,z,width*.68,height*.49,.054,'#c9ae8c')
      square(x,height*.50,z+dir*.031,width*.61,height*.475,.047,'#ead2af')
      for(const h of [.30,.47,.71,.895]) {
        const s=h===.895?1.32:.59
        w.put(gate,bezel,parts.alloy,shades.gold,[x,h*height,z+dir*.073],[s,s,s],[0,dir<0?Math.PI:0,0])
        w.put(gate,bezel,w.stone,pale,[x,h*height,z+dir*.108],[s*.59,s*.59,s*.6],[0,dir<0?Math.PI:0,0])
      }
      if(main) {
        const armY=height*.565
        w.put(gate,wallArm,parts.alloy,shades.dusk,[x,armY,z],[1,1,1],[0,dir<0?Math.PI:0,0])
        parts.lantern(gate,x,armY+.23,z+dir*.42,1.16)
      }
    }
    w.put(gate,parts.finial,w.stone,shades.stone,[x,height+.015,0],[width*1.85,width*1.43,width*1.85])
  }
  for(const sign of [-1,1]) {
    pier(sign*3.61,.93,5.96,1.25,true)
    pier(sign*6.64,.66,3.87,1,false)
    parts.pennant(gate,sign*5.16,3.67,.08,1.09)
    w.put(gate,w.tube,parts.alloy,shades.dusk,[sign*5.16,3.85,.08],[.053,.33,.053])
    // Balusters sit in the side openings, leaving the central walk-through unobstructed.
    for(const d of [-1,1]){
      const z=.69*d
      square(sign*5.21,.13,z,2.21,.26,.41,shades.sand)
      square(sign*5.21,.70,z,2.26,.14,.29,pale)
      for(let j=0;j<6;j++)square(sign*(4.33+j*.343),.415,z,.095,.49,.115,shades.stone)
    }
    for(const d of [-1,1]){
      const z=1.03*d
      square(sign*3.61,.16,z,1.20,.32,.88,shades.sand)
      square(sign*3.61,.44,z,1.08,.32,.76,shades.stone)
      square(sign*3.61,.63,z,1.27,.12,.91,pale)
      parts.flowers(gate,sign*3.61,.69,z,1.01,sign*9+d+17)
    }
  }
  const baseCrest=pawCrest(w), plate=signPlate(w,3.43,.72),glyphs=castCapitals(w)
  const baseline=6.41
  for(const dir of [-1,1]) {
    const yaw=dir<0?Math.PI:0
    w.put(gate,plate,parts.alloy,shades.gold,[0,baseline,dir*.70],[1,1,1],[0,yaw,0])
    w.put(gate,plate,parts.alloy,'#805735',[0,baseline+.005,dir*.809],[.951,.85,.47],[0,yaw,0])
    const letters=[['P',.78],['E',.75],['T',.80],['O',.90],['P',.78],['I',.205],['A',.95]] as const
    const scale=.424,gap=.092
    let start=-(letters.reduce((sum,l)=>sum+l[1]*scale,0)+(letters.length-1)*gap)/2
    for(const [letter,width] of letters){
      const x=start+width*scale/2, bend=-.24*(x/1.72)**2
      w.put(gate,glyphs.get(letter)!,parts.alloy,'#ffe4a0',[start*dir,baseline-.19+bend,dir*.878],
        [scale,scale,scale],[0,yaw,-dir*.16*x])
      start+=width*scale+gap
    }
    for (const sign of [-1,1]) w.put(gate,w.orb,parts.alloy,shades.gold,[sign*1.59,baseline-.18,dir*.876],[.072,.072,.043])
    w.put(gate,baseCrest,parts.alloy,shades.paleGold,[0,7.21,dir*.32],[1.16,1.16,1],[0,yaw,0])
    w.put(gate,baseCrest,parts.alloy,'#c38a4f',[0,7.21,dir*.49],[1.04,1.04,.55],[0,yaw,0])
    parts.paw(gate,0,7.18,dir*.613,1.49,4,true,dir<0)
  }
  const crownCore=w.geometry(new T.CylinderGeometry(.53,.69,.32,36))
  w.put(gate,crownCore,w.stone,shades.sand,[0,6.93,0],[1,1,1])
  for(let j=0;j<16;j++) {
    const a=Math.PI*(.15+.70*j/15)
    const x=Math.cos(a)*(breadth+.01),y=spring+Math.sin(a)*(breadth+.01)
    if(Math.abs(x)>.54)parts.flowers(gate,x,y,-.06,.64,908+j)
  }
  // Raycast the actual portal opening as well as its masonry.
  const voidShape=new T.Shape()
  voidShape.moveTo(-opening,0);voidShape.lineTo(opening,0);voidShape.lineTo(opening,spring)
  voidShape.absarc(0,spring,opening,0,Math.PI,false);voidShape.closePath()
  const portal=new T.Mesh(w.geometry(new T.ShapeGeometry(voidShape)),w.material(new T.MeshBasicMaterial({side:T.DoubleSide})))
  portal.visible=false;gate.add(portal)
  return gate
}
