import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sitePath } from '../../site-path'
import { cloudBorder,gateOffset } from '../cloud-border'
import { randomSequence,type Point,type Workshop } from './workshop'

const packs={
  'cloud-isle/flora':['blue','lilac','fern','lavender','magnolia','vine'],
  'cloud-isle/grove':['juniper','broadleaf','cherry','pinkLily','whiteLily','pads'],
  'cloud-isle/meadow':['boxwood','azalea','tuft'],
  'gardens/seasonal':['willow','ginkgo','pink','camellia','barberry','maple']
} as const
type Plant=(typeof packs)[keyof typeof packs][number]
type Row=[x:number,y:number,z:number,scale:number,yaw:number,tone:number]

// Keep the planting plan in island coordinates. Every instance uses one uniform scale.
export function gardenPlants(w:Workshop,parent:T.Group,seed:number){
  const rng=randomSequence(seed),rows=new Map<Plant,Row[]>()
  const group=w.group('Seasonal planting',parent)
  function add(kind:Plant,x:number,y:number,z:number,scale:number,yaw=rng()*Math.PI*2,tone=0xffffff){
    if(!rows.has(kind))rows.set(kind,[])
    rows.get(kind)!.push([x,y,z,scale,yaw,tone])
  }
  function flowers(x:number,y:number,z:number,s:number,cool:boolean){
    const a=rng()*6.28,dx=Math.cos(a)*s,dz=Math.sin(a)*s
    add(cool?rng()<.55?'blue':'lilac':rng()<.55?'pink':'azalea',x,y-.025,z,.77*s)
    add('fern',x+.43*dx,y-.02,z+.43*dz,.96*s)
    add(cool?'lavender':'camellia',x-.39*dx,y-.02,z-.39*dz,cool?s:.38*s)
    add('tuft',x,y-.018,z,s*1.16,rng()*6.28,0xaccfa6)
  }
  function lawn([ox,oy,oz]:Point,cool:boolean){
    const {radius,gateHalfWidth}=cloudBorder
    const inner=gateOffset-gateHalfWidth,outer=gateOffset+gateHalfWidth
    for(const side of [-1,1])for(const vertical of [false,true]){
      const at=(t:number)=>vertical?[ox+side*radius,oz-8+t]:[ox+t,oz-8+side*radius]
      for(const [a,b] of [[-7.29,-outer],[-inner,inner],[outer,7.29]]){
        const span=(b-a-1.02)/2,n=Math.round(span/.46),step=span/n
        for(let i=0;i<n;i++)for(const t of [a+(i+.5)*step,b-(i+.5)*step]){
          const [x,z]=at(t)
          add('boxwood',x,oy-.045,z,step,0,cool?0xb4dcca:0xe2eeaf)
        }
        for(const d of [-.24,.24]){
          const [x,z]=at((a+b)/2+d)
          add(cool?d<0?'blue':'lilac':'pink',x,oy-.015,z,.53)
        }
      }
    }
  }
  function finish(changed?:()=>void){
    const loader=new GLTFLoader()
    for(const [file,keys] of Object.entries(packs)){
      if(!keys.some(k=>rows.has(k)))continue
      loader.load(sitePath('assets/'+file+'.glb'),({scene})=>{
        scene.traverse(node=>{
          if(!(node instanceof T.Mesh))return
          node.material.dispose()
          const geo:T.BufferGeometry=node.geometry
          const batch=rows.get(node.name as Plant)
          if(!batch||!w.root.parent){geo.dispose();return}
          w.geometry(geo)
          geo.computeVertexNormals()
          // Keep nearby plants batched, but let the frustum reject distant banks.
          const cells=new Map<string,Row[]>()
          for(const row of batch){
            const cell=batch.length<16?'all':Math.floor(row[0]/16)+','+Math.floor(row[2]/16)
            if(!cells.has(cell))cells.set(cell,[])
            cells.get(cell)!.push(row)
          }
          for(const plants of cells.values()){
            const mesh=new T.InstancedMesh(geo,w.leaf,plants.length),pose=new T.Object3D()
            mesh.name=node.name
            if(import.meta.env.DEV){
              mesh.userData.assetId=node.name
              mesh.userData.vkSource='src/world/art/garden-plants.ts#finish/'+file+'.glb/'+node.name
            }
            mesh.receiveShadow=true
            mesh.castShadow=plants.some(r=>r[3]>.6)&&['willow','cherry','maple','ginkgo','magnolia','juniper','broadleaf'].includes(node.name)
            plants.forEach(([x,y,z,s,a,color],i)=>{
              pose.position.set(x,y,z)
              pose.scale.setScalar(s)
              pose.rotation.y=a
              pose.updateMatrix()
              mesh.setMatrixAt(i,pose.matrix)
              mesh.setColorAt(i,new T.Color(color))
            })
            group.add(mesh)
          }
        })
        if(w.root.parent)changed?.()
      },undefined,error=>console.warn('Garden asset unavailable',file,error))
    }
  }
  return {add,flowers,lawn,finish}
}
export type GardenPlants=ReturnType<typeof gardenPlants>
