import {gardenPlants} from './garden-plants'
import type { Meadow } from './cloud-meadow'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sitePath } from '../../site-path'
import { Workshop, type Point } from './workshop'

type Plant='vine'|'blue'|'lilac'|'fern'|'lavender'|'magnolia'
// Ground coordinates and scale. Keep the stone markers and the bench approaches open.
const beds:Record<Exclude<Plant,'vine'>,Point[]>={
  blue:[[-9.36,14.83,.93],[-8.68,10.91,.74],[-3.42,12.64,.9],[-8.43,5.83,.83],
    [-10.34,-4.36,.71],[-10.65,-12.46,.78],[9.97,-6.42,.86],[3.24,12.93,.89],
    [7.85,8.06,.76],[1.61,7.74,.8],[2.51,3.68,.88],[-3.04,8.93,.81],[9.98,-2.78,.72],[-6.3,-17.66,.76]],
  lilac:[[-9.55,14.08,.68],[-3.22,11.88,.62],[-8.04,4.64,.69],[-10.83,-6.61,.78],
    [10.19,-12.02,.79],[4.11,11.72,.72],[8.92,5.54,.84],[.08,10.01,.76],[-10.12,-14.84,.68],[2.04,-17.65,.7],[-3.61,14.74,.74]],
  fern:[[-8.73,14.61,.96],[-8.67,11.68,1.2],[-3.78,13.15,1.18],[-8.21,6.4,1.28],
    [-7.55,4.04,1.1],[-6.18,2.38,.97],[-10.16,-4.91,1.21],[-10.29,-9.98,1.21],
    [9.86,-10.62,1.15],[5.98,10.02,1.18],[6.48,9.76,.84],[3.62,12.31,1.21],[7.51,8.64,1.08],[2.16,7.77,1.29],[.01,10.57,1.1],
    [4.76,10.92,1.05],[5.13,10.57,.82],[8.11,7.68,1.1],[9.1,5.1,.94]],
  lavender:[[-3.67,12.07,1.12],[-3.48,11.55,.85],[-8.19,5.24,1.08],[-7.86,4.98,.82],
    [-10.44,-11.65,1.21],[3.71,12.67,1.1],[4.55,11.42,.91],[6.19,9.86,1.06],[5.88,10.31,.84],[7.69,7.66,.97]],
  magnolia:[[-12.36,11.18,1.15],[-14.8,-5.52,1.1],[6.11,-18.43,1.12]],
}

export function cloudFlora(w:Workshop,parent:T.Group,west:Point[],loggia:Point[],east:Point[],pavilion:Point[],urns:[number,number,number,number][],meadow:Meadow){
  const group=w.group('Cloud Garden V3',parent)
  type Vine=[base:Point,toward:Point,width:number,height:number]
  // Scale the trailing canopy with its bay, keeping the stem at column height.
  const span=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[2]-b[2])
  const vines:Vine[]=[
    [west[0],west[1],1.25,1.13],[west[3],west[4],1.25,1.13],
    [west[6],west[7],1.25,1.13],[loggia[0],loggia[1],1,1],[loggia[2],loggia[3],span(loggia[2],loggia[3])/4,1],
  ]
  // Reverse the running direction without putting the blooms behind the arch.
  const reverse:Vine[]=[
    [west[2],west[1],1.24,1.08],[west[5],west[4],1.24,1.12],
    [east[1],east[2],.97*span(east[1],east[2])/4.2,.93],
  ]
  vines.push([east[3],east[2],.98*span(east[3],east[2])/4.2,.92])

  function plantVines(source:T.BufferGeometry,placements:Vine[],name:string,mirror=false,short=false){
    const geometry=mirror||short?w.geometry(source.clone()):source
    if(short){
      // Stretch the spiral to the taller shafts but stop the crown below the roof drum.
      const p=geometry.getAttribute('position')
      for(let i=0;i<p.count;i++){
        const y=p.getY(i)
        p.setY(i,Math.min(y,2.92)*3.84/2.92+Math.max(0,y-2.92)*.54)
        p.setX(i,p.getX(i)*(1-.26*T.MathUtils.smoothstep(y,2.9,3.8)))
      }
    }
    if(mirror){
      // Reflect geometry and winding together. Instance transforms stay right-handed.
      geometry.scale(-1,1,1)
      const idx=geometry.getIndex()!
      for(let i=0;i<idx.count;i+=3){
        const first=idx.getX(i)
        idx.setX(i,idx.getX(i+2))
        idx.setX(i+2,first)
      }
    }
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    geometry.computeBoundingBox()
    const mesh=new T.InstancedMesh(geometry,w.leaf,placements.length)
    const pose=new T.Object3D()
    placements.forEach(([[x,y,z],[tx,,tz],width,height],i)=>{
      pose.position.set(x,y,z)
      pose.rotation.y=Math.atan2(z-tz,tx-x)+(mirror?Math.PI:0)
      pose.scale.set(width,height,width)
      pose.updateMatrix()
      mesh.setMatrixAt(i,pose.matrix)
    })
    mesh.receiveShadow=true
    mesh.name=name
    group.add(mesh)
  }
  // Ground and raised planters share the same instanced hydrangeas.
  const locations=(key:Exclude<Plant,'vine'>)=>{
    const rows=beds[key].map(([x,z,s])=>[x,-.19,z,s])
    urns.forEach(([x,y,z,s],i)=>{
      if(key===(i%2?'blue':'lilac'))rows.push([x,y+.8*s,z,s*.79])
    })
    if(key!=='magnolia')rows.push(...meadow[key])
    return rows
  }
  const trees=gardenPlants(w,group,147)
  for(const [x,y,z,s,yaw] of meadow.juniper)trees.add('juniper',x,y,z,s,yaw)
  trees.finish()
  function populate({scene}:{scene:T.Group}){
    const active=group.parent===parent
    scene.traverse(model=>{
      if(!(model instanceof T.Mesh))return
      model.material.dispose()
      if(!active){model.geometry.dispose();return}
      if(model.name==='juniper'){model.geometry.dispose();return}
      const geo=w.geometry(model.geometry)

      const key=model.name as Plant|keyof Meadow
      if(key==='vine'){
        // The crown follows the exposed face of the arch. Keep the lower spiral intact.
        const p=geo.getAttribute('position')
        for(let i=0;i<p.count;i++){
          const y=p.getY(i),z=p.getZ(i)
          const blend=T.MathUtils.smoothstep(y,2.37,2.76)*T.MathUtils.smoothstep(z,-.12,.06)
          const face=.394+.13*Math.log1p(Math.exp((z-.394)/.13))
          const crown=T.MathUtils.smoothstep(y,3,3.3)
          p.setZ(i,T.MathUtils.lerp(z,face,Math.max(blend,crown)))
        }
        plantVines(geo,reverse,'Reversed arcades',true)
        plantVines(geo,[
          [pavilion[0],pavilion[1],1.04,1],
          [pavilion[2],pavilion[1],1.04,1],
          [pavilion[5],pavilion[4],1.04,1],
        ],'Rotunda garlands',false,true)
        plantVines(geo,[[pavilion[7],pavilion[6],1.04,1]],'Rotunda west',true,true)
        plantVines(geo,vines,'vine')
        return
      }
      geo.computeVertexNormals()
      const rows=key==='magnolia'||key==='blue'||key==='lilac'||key==='fern'||key==='lavender'
        ?locations(key):meadow[key]
      if(key==='tuft'){
        const colors=geo.getAttribute('color')
        for(let i=0;i<colors.count;i++){
          colors.setXYZ(i,colors.getX(i)*.64,colors.getY(i)*.81,colors.getZ(i)*.84)
        }
      }
      const mesh=new T.InstancedMesh(geo,w.leaf,rows.length)
      const pose=new T.Object3D()
      rows.forEach(([x,y,z,s,yaw,height,depth],i)=>{
        pose.position.set(x,y,z)
        pose.rotation.y=yaw??(i*2.4+x)
        pose.scale.set(s,height??(key==='tuft'?s*1.07:key==='boxwood'?s*.82:s),depth??s)
        pose.updateMatrix()
        mesh.setMatrixAt(i,pose.matrix)
      })
      mesh.receiveShadow=true
      mesh.name=key
      group.add(mesh)
    })
  }
  const loader=new GLTFLoader()
  for(const file of ['flora','meadow','grove']){
    loader.load(sitePath('assets/cloud-isle/'+file+'.glb'),populate,undefined,
      error=>console.warn('Cloud Garden planting unavailable',file,error))
  }
}
