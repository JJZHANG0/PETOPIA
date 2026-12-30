import { cloudBorder, gateOffset, directoryX,lakeDirectory } from '../cloud-border'
import * as T from 'three'
import { Workshop } from './workshop'
import { parkPlants } from './park-plants'

export function lawnFrame(w:Workshop,parent:T.Group,origin:[number,number,number],cloud=false,lake=false){
  const g=w.group('Memorial meadow · hedge, four corner lights and directory',parent)
  g.position.set(...origin)
  const plants=cloud||lake?null:parkPlants(w,g)
  const grass=w.material(w.grass.clone());grass.color.set('#a9bb74')
  const bed=w.geometry(new T.PlaneGeometry(15.5,15.5))
  const uv=bed.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*9,uv.getY(i)*9)
  w.put(g,bed,grass,'#ffffff',[0,.001,-8],[1,1,1],[-Math.PI/2,0,0],false)
  const glow=w.material(new T.MeshStandardMaterial({color:'#ffe49a',emissive:'#ffb739',emissiveIntensity:1.3,roughness:.35}))
  const roof=w.geometry(new T.ConeGeometry(.39,.22,4))
  for(const s of [-1,1]){
    for(const end of [-1,1]){
      const x=s*7.7,z=-8+end*7.7
      for(const [y,h,size] of [[.12,.24,.76],[.47,.50,.56],[.76,.13,.70]])w.put(g,w.box,w.stone,'#cfb799',[x,y,z],[size,h,size])
      w.put(g,w.box,glow,'#ffe2a3',[x,1.03,z],[.32,.40,.32])
      for(const i of [-1,1])for(const j of [-1,1])w.put(g,w.box,w.brass,'#85613e',[x+i*.16,1.038,z+j*.16],[.035,.44,.035])
      w.put(g,roof,w.brass,'#966d47',[x,1.34,z],[1,1,1],[0,Math.PI/4,0])
    }
    if(!plants){
      // Three flush paving stones carry each opening to the surrounding walk.
      for(const offset of [-gateOffset,gateOffset]){
        for(const k of [-1,0,1]){
          const a=offset+k*.48,d=s*cloudBorder.radius
          w.put(g,w.box,w.stone,'#edd8b9',[a,-.037,-8+d],[.465,.088,.84],undefined,false)
          w.put(g,w.box,w.stone,'#edd8b9',[d,-.037,-8+a],[.84,.088,.465],undefined,false)
        }
      }
      continue
    }
    for(let i=0;i<35;i++){
      const a=-7.46+i*.437
      for(const [x,z] of [[s*7.6,-8+a],[a,-8+s*7.6]]){
        w.put(g,w.orb,w.rough,i%2?'#7d973c':'#8c9e46',[x,.187,z],[.63,.47,.63],undefined,false)
        if(i%3===0)plants.flowers(x,.07,z,.48,i%6===0)
      }
    }
  }
  const sign=w.group('Lawn directory',g)
  if(lake){
    sign.position.set(lakeDirectory.x,lakeDirectory.y,lakeDirectory.z)
    sign.rotation.y=Math.PI/2
  }else sign.position.set(directoryX(cloud),0,1.42)
  w.put(sign,w.box,w.stone,'#c8b18a',[0,.09,0],[1.69,.18,.63])
  for(const x of [-.57,.57])w.put(sign,w.box,w.stone,'#d9bd90',[x,.56,0],[.15,.94,.19])
  w.put(sign,w.box,w.brass,'#ab844d',[0,.98,0],[1.82,.81,.15])
  const c=document.createElement('canvas');c.width=768;c.height=300
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#3a4936';ctx.fillRect(0,0,768,300)
  ctx.strokeStyle='#bda270';ctx.lineWidth=5;ctx.strokeRect(11,11,746,278)
  ctx.fillStyle='#f7dfad';ctx.textAlign='center';ctx.font='600 76px serif';ctx.fillText('纪 念 草 坪',384,149)
  ctx.font='33px Georgia';ctx.fillText('M E M O R I A L   M E A D O W',384,220)
  const map=w.texture(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace
  const signFace=w.material(new T.MeshBasicMaterial({map,toneMapped:false}))
  w.put(sign,w.geometry(new T.PlaneGeometry(1.77,.76)),signFace,'#ffffff',[0,.98,.081],[1,1,1],undefined,false)
  return g
}
