import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sitePath } from '../../site-path'
import { Workshop, type Point } from './workshop'

type Plant='vine'|'blue'|'lilac'|'fern'|'lavender'|'magnolia'
// Ground coordinates and scale. Keep the stone markers and the bench approaches open.
const beds:Record<Exclude<Plant,'vine'>,Point[]>={
  blue:[[-9.36,14.83,.93],[-8.68,10.91,.74],[-3.42,12.64,.9],[-8.43,5.83,.83],
    [-10.34,-4.36,.71],[-10.65,-12.46,.78],[9.97,-6.42,.86],[3.24,12.93,.89],
    [7.85,8.06,.76],[1.61,7.74,.8],[2.51,3.68,.88]],
  lilac:[[-9.55,14.08,.68],[-3.22,11.88,.62],[-8.04,4.64,.69],[-10.83,-6.61,.78],
    [10.19,-12.02,.79],[4.11,11.72,.72],[8.92,5.54,.84],[.08,10.01,.76]],
  fern:[[-8.73,14.61,.96],[-8.67,11.68,1.2],[-3.78,13.15,1.18],[-8.21,6.4,1.28],
    [-7.55,4.04,1.1],[-6.18,2.38,.97],[-10.16,-4.91,1.21],[-10.29,-9.98,1.21],
    [9.86,-10.62,1.15],[5.98,10.02,1.18],[6.48,9.76,.84],[3.62,12.31,1.21],[7.51,8.64,1.08],[2.16,7.77,1.29],[.01,10.57,1.1]],
  lavender:[[-3.67,12.07,1.12],[-3.48,11.55,.85],[-8.19,5.24,1.08],[-7.86,4.98,.82],
    [-10.44,-11.65,1.21],[3.71,12.67,1.1],[4.55,11.42,.91],[6.19,9.86,1.06],[5.88,10.31,.84],[7.69,7.66,.97]],
  magnolia:[[-12.83,11.53,1.26],[-13.49,-5.62,1.38],[6.11,-18.43,1.12]],
}

export function cloudFlora(w:Workshop,parent:T.Group,west:Point[],loggia:Point[]){
  const group=w.group('Cloud Garden • V3',parent)
  const vines:[Point,Point,number,number][]=[
    [west[0],west[1],1.25,1.13],[west[3],west[4],1.25,1.13],
    [west[6],west[7],1.25,1.13],[loggia[0],loggia[1],1,1],[loggia[2],loggia[3],1,1],
  ]
  new GLTFLoader().load(sitePath('assets/cloud-isle/flora.glb'),({scene})=>{
    const active=group.parent===parent
    scene.traverse(model=>{
      if(!(model instanceof T.Mesh))return
      model.material.dispose()
      if(!active){model.geometry.dispose();return}
      const geo=w.geometry(model.geometry)
      geo.computeVertexNormals()
      const key=model.name as Plant
      const mesh=new T.InstancedMesh(geo,w.leaf,key==='vine'?vines.length:beds[key].length)
      const pose=new T.Object3D()
      if(key==='vine'){
        vines.forEach(([[x,y,z],[tx,,tz],width,height],i)=>{
          pose.position.set(x,y,z)
          pose.rotation.y=Math.atan2(z-tz,tx-x)
          pose.scale.set(width,height,width)
          pose.updateMatrix()
          mesh.setMatrixAt(i,pose.matrix)
        })
      }else{
        beds[key].forEach(([x,z,s],i)=>{
          pose.position.set(x,-.15,z)
          pose.rotation.y=i*2.4+x
          pose.scale.setScalar(s)
          pose.updateMatrix()
          mesh.setMatrixAt(i,pose.matrix)
        })
      }
      mesh.receiveShadow=true
      mesh.name=key
      group.add(mesh)
    })
  },undefined,error=>console.warn('Cloud Garden planting unavailable',error))
}
