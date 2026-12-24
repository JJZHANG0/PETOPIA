import { sitePath } from '../../site-path'
import * as T from 'three'
import { Workshop, buffered } from './workshop'
import type { Island } from './terrain'
import { islandProfile, edgeHeight } from '../ground-shapes'

export function limestone(w:Workshop) {
  // The painting supplies the mineral shades. Square, repeating texture space
  // keeps fractures at the same physical scale on every height of cliff.
  const map=w.texture(new T.TextureLoader().load(sitePath('assets/cloud-isle/mossy-limestone.webp')))
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
  return w.material(new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.09,roughness:.94,vertexColors:true}))
}

export function cloudLand(w:Workshop,g:T.Group,land:Island,rock:T.Material) {
  const {x,y,z,rx,rz,depth,seed}=land,n=88
  const outline=Array.from({length:n},(_,i)=>{
    const a=i/n*Math.PI*2,r=islandProfile(a,seed)
    return [Math.cos(a)*rx*r,Math.sin(a)*rz*r,edgeHeight(a,seed)]
  })
  const p:number[]=[],uv:number[]=[],colors:number[]=[],idx:number[]=[]
  for(let j=0;j<=9;j++)for(let i=0;i<=n;i++){
    const t=j/9, [dx,dz,h]=outline[i%n],l=.96+.047*Math.sin(dx*.78+dz*.34)
    p.push(x+dx*t,y+h*Math.pow(t,9),z+dz*t)
    uv.push(dx*t*.36,dz*t*.36);colors.push(l,l,l*.99)
    if(i&&j){const b=j*(n+1)+i,a=b-n-1;idx.push(a-1,a,b-1,a,b,b-1)}
  }
  const turf=w.material(w.grass.clone());turf.vertexColors=true;turf.color.set('#9cab71')
  const top=new T.Mesh(w.geometry(buffered(p,idx,colors,uv)),turf);top.receiveShadow=true;g.add(top)
  const positions:number[]=[],tex:number[]=[],tints:number[]=[],indices:number[]=[]
  const layers=[[0,1],[.028,1.006],[.082,.991],[.135,1.007],[.20,.976],[.32,.969],
    [.39,.93],[.45,.948],[.57,.87],[.66,.846],[.77,.66],[.85,.57],[.91,.38],[.97,.19],[1,.04]]
  for(const [j,[h,scale]] of layers.entries())for(let i=0;i<=n;i++){
    const a=i/n*Math.PI*2,[dx,dz,rim]=outline[i%n]
    const wave=Math.sin(a*5+seed+h*.72)*.23+Math.cos(a*13+h*.88)*.11
    const cut=(.16*Math.cos(a*11+seed)+.17*Math.sin(a*7+seed*.14))*Math.sin(h*Math.PI)
    positions.push(x+dx*(scale+cut*.18)+h*.92,y+rim*(1-h)-depth*h+wave*Math.sin(Math.PI*h),
      z+dz*(scale+cut*.20)+.21*h)
    tex.push(i/n*Math.PI*(rx+rz)/3.8,-h*depth/3.8)
    const l=.92+.09*Math.cos(a*9+j*.23)
    const moss=Math.max(0,1-depth*h/(.5+.33*Math.cos(a*9+seed)))
    tints.push(l*(1-.23*moss),l*(1-.14*moss),l*(1-.40*moss))
    if(i&&j){const b=j*(n+1)+i,prev=b-n-1;indices.push(prev-1,prev,b-1,prev,b,b-1)}
  }
  const cliff=new T.Mesh(w.geometry(buffered(positions,indices,tints,tex)),rock)
  cliff.castShadow=cliff.receiveShadow=true;g.add(cliff)
  return top
}
