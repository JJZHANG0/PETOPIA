import { manorSite } from '../ground-shapes'
import * as T from 'three'
import { Workshop, buffered } from './workshop'

export function moonManor(w:Workshop,parent:T.Group) {
  const g=w.group('Illuminated lakeside manor',parent)
  g.position.set(manorSite.x,5.00,manorSite.z);g.rotation.y=manorSite.yaw
  const stucco='#cdbca5',rim='#e9d5ba', dark='#596075',trim='#414b59'
  const glass=w.material(new T.MeshStandardMaterial({color:0xffe7ae,emissive:0xffc879,emissiveIntensity:1.7,roughness:.34}))
  function block(x:number,y:number,z:number,sx:number,sy:number,sz:number,col:string,mat:T.Material=w.stone) {
    w.put(g,w.box,mat,col,[x,y,z],[sx,sy,sz])
  }
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  for(const [j,[h,wx,wz]] of [[0,.55,.56],[.10,.53,.54],[.77,.38,.38],[1,.07,.12]].entries()){
    const corners=[[-wx,-wz],[wx,-wz],[wx,wz],[-wx,wz],[-wx,-wz]]
    for(const [i,[x,z]] of corners.entries()){
      pos.push(x,h,z);uv.push(i/4,h)
      if(j&&i){const n=j*5+i,a=n-5;idx.push(a-1,n-1,a,a,n-1,n)}
    }
  }
  const roof=w.geometry(buffered(pos,idx,undefined,uv)),slate=w.material(new T.MeshStandardMaterial({roughness:.72,side:T.DoubleSide}))
  const turret=w.geometry(new T.ConeGeometry(.5,1,8)),needle=w.geometry(new T.ConeGeometry(.5,1,10))
  const window=(x:number,y:number,z:number,width=.42,height=.68)=>{
    block(x,y,z,width+.15,height+.15,.09,trim)
    block(x,y,z+.06,width,height,.05,'#fff2dc',glass)
    block(x,y,z+.11,.038,height,.026,dark)
    block(x,y,z+.11,width,.035,.026,dark)
    block(x,y-height*.5-.065,z+.05,width+.24,.09,.17,rim)
  }
  const mount=w.geometry(new T.CylinderGeometry(1,1.50,1,52))
  const slope=w.group('Manor grass slope',g)
  slope.position.y=-2.50
  slope.scale.set(9.8,4.72,5.4)
  w.put(slope,mount,w.grass,'#78855a',[0,0,0],[1,1,1])
  block(0,-.48,0,16.6,.67,7.3,'#b6a792')
  block(0,-.20,0,16.5,.45,7.1,'#a9a18d')
  block(0,1.52,0,12.6,3.1,4.2,stucco)
  for(const x of [-5.2,0,5.2]){
    const h=x===0?4.29:3.85
    block(x,h*.5,.42,2.56,h,4.20,stucco)
    block(x,h+.03,.42,2.83,.19,4.4,rim)
    w.put(g,roof,slate,dark,[x,h+.1,.42],[2.9,x===0?2.25:1.8,4.55])
    for(const side of [-1,1])for(let i=0;i<6;i++){
      block(x+side*1.19,.24+i*.62,2.56,.20,.20,.12,rim)
    }
    for(const dx of [-.57,.57]){window(x+dx,1.12,2.55);window(x+dx,2.53,2.55)}
    if(x===0){window(x,3.66,2.56,.48,.55);block(0,.86,2.63,.70,1.6,.16,'#855a3f')}
  }
  for(const x of [-2.68,2.68]){
    w.put(g,roof,slate,dark,[x,3.16,0],[2.92,1.70,4.28])
    for(const dx of [-.69,0,.69]){
      window(x+dx,.90,2.14,.34,.76);window(x+dx,2.19,2.14,.34,.66)
      block(x+dx,3.62,1.48,.54,.61,.47,stucco)
      window(x+dx,3.64,1.73,.28,.37)
      w.put(g,roof,slate,trim,[x+dx,3.93,1.50],[.67,.43,.75])
    }
  }
  for(const x of [-6.40,6.40])for(const z of [-1.42,1.36]){
    w.put(g,w.tube,w.stone,stucco,[x,1.96,z],[1.1,3.9,1.1])
    w.put(g,w.tube,w.stone,rim,[x,3.87,z],[1.26,.21,1.26])
    w.put(g,turret,slate,trim,[x,4.91,z],[1.44,2.0,1.44])
    w.put(g,needle,w.brass,'#bd9965',[x,6.07,z],[.10,.45,.1])
  }
  for(let i=0;i<6;i++)block(0,.06-i*.11,3+i*.30,3.45,.18,.38,rim)
}
