import { courtGarden,prepareCourtModel } from './art/court-garden'
import * as T from 'three'
import { Workshop } from './art/workshop'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import decoderJS from 'three/addons/libs/draco/gltf/draco_decoder.js?url'
import decoderWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url'
import decoderWrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url'
import gateUrl from '../../art/models/petopia-triple-arch.glb?url'
import { plazaLayout } from './plaza-map'
import { sitePath } from '../site-path'
import { releaseTree } from './plots'
import { buildMoonlake } from './art/moonlake'
import { buildPetopiaCity } from './art/city'
import { buildCloudIsle } from './art/cloud-isle'
import { lawnFrame } from './art/lawn-frame'
import { landmarksFor } from './landmarks'
import { lawnOrigins } from './places'
import type { IslandId, Stage } from '../types'

interface Area {
  key: 'public'|IslandId
  entrance?: T.Object3D
  fountain?: T.Object3D
  bridges?: T.Object3D[]
  lawn?: T.Object3D
  landmarks?: T.Object3D[]
  follows?: Map<string,T.Object3D>
  update(elapsed:number):void
  dispose():void
}

// The legacy gate GLB references the same cut-stone and cast-metal meshes
// hundreds of times. Keep their authored transforms in GPU instance batches.
function instanceGate(model:T.Group) {
  model.updateMatrixWorld(true)
  const batches = new Map<string,T.Mesh[]>()
  model.traverse(node=>{
    if (!(node instanceof T.Mesh) || node.children.length || Array.isArray(node.material)) return
    const key=node.geometry.uuid+node.material.uuid
    const batch=batches.get(key)
    if (batch) batch.push(node)
    else batches.set(key,[node])
  })
  const inverse = model.matrixWorld.clone().invert(), matrix=new T.Matrix4()
  for (const meshes of batches.values()) {
    if (meshes.length<2) continue
    const first=meshes[0], batch=new T.InstancedMesh(first.geometry,first.material,meshes.length)
    meshes.forEach((m,i)=>{
      batch.setMatrixAt(i,matrix.multiplyMatrices(inverse,m.matrixWorld))
      m.removeFromParent()
    })
    batch.name=first.name
    batch.castShadow=batch.receiveShadow=true
    batch.computeBoundingSphere()
    model.add(batch)
  }
}

function publicCourt(scene:T.Scene, shadowChanged:()=>void):Area {
  const root = new T.Group()
  root.name = '中央广场'
  scene.add(root)
  const decoderFiles:Record<string,string> = {
    'draco_decoder.js':decoderJS, 'draco_decoder.wasm':decoderWasm, 'draco_wasm_wrapper.js':decoderWrapper
  }
  const decoder = new DRACOLoader(new T.LoadingManager().setURLModifier(url=>decoderFiles[url] ?? url))
  decoder.setWorkerLimit(2)
  const loader = new GLTFLoader().setDRACOLoader(decoder)
  const planting=courtGarden(root,shadowChanged)
  const area:Area = {key:'public', bridges:[], update(){}, dispose(){
    closed = true
    planting.dispose()
    releaseTree(root)
  }}
  let closed = false

  // The distant water meets the underside of the three masonry bridges.
  const sea = new T.Mesh(new T.CircleGeometry(490,128), new T.MeshStandardMaterial({
    color:0x80b9bd, roughness:.39, metalness:.13
  }))
  sea.rotation.x = -Math.PI/2
  sea.position.y = -1.60
  root.add(sea)

  const pending = [...new Set(plazaLayout.map(p=>p.asset))].map(asset => {
    if(asset==='garden-seat')return
    const placements = plazaLayout.filter(p=>p.asset===asset)
    const url = asset==='petopia-triple-arch' ? gateUrl : sitePath('assets/central-plaza/'+asset+'.glb')
    return loader.loadAsync(url).then(({scene:model}) => {
      if (closed) { releaseTree(model); return }
      model.traverse(node => {
        if (node instanceof T.Mesh) node.receiveShadow=node.castShadow=true
      })
      prepareCourtModel(asset,model)
      if (asset==='petopia-triple-arch') instanceGate(model)
      if (placements.length>1 && !placements[0].island) {
        // Instances share each primitive and its material across the entire tree line.
        model.updateMatrixWorld(true)
        const transform = new T.Object3D()
        const matrix = new T.Matrix4()
        model.traverse(node=>{
          if (!(node instanceof T.Mesh)) return
          const batch = new T.InstancedMesh(node.geometry,node.material,placements.length)
          batch.name = asset+' / '+node.name
          batch.castShadow=batch.receiveShadow=true
          placements.forEach((p,i)=>{
            transform.position.set(p.x,0,p.z)
            transform.rotation.y=p.angle
            transform.updateMatrix()
            batch.setMatrixAt(i,matrix.multiplyMatrices(transform.matrix,node.matrixWorld))
          })
          batch.computeBoundingSphere()
          root.add(batch)
        })
      } else {
        placements.forEach((p,i) => {
          const instance = new T.Group()
          instance.name = p.asset
          instance.position.set(p.x,0,p.z)
          instance.rotation.y = p.angle
          instance.add(i ? model.clone(true) : model)
          root.add(instance)
          if (p.island) {
            instance.userData.plazaIsland = p.island
            area.bridges!.push(instance)
          } else if (p.asset==='paw-armillary') {
            area.fountain=instance
          } else if (p.asset==='petopia-triple-arch') {
            // Keep the open portal itself selectable, just as its masonry is.
            const opening = new T.Mesh(new T.PlaneGeometry(5.4,4.8),
              new T.MeshBasicMaterial({side:T.DoubleSide}))
            opening.visible=false
            opening.position.y=2.4
            instance.add(opening)
            area.entrance=instance
          }
          instance.updateMatrixWorld(true)
        })
      }
      shadowChanged()
    }).catch(error => { if (!closed) console.error('PETOPIA plaza model',asset,error) })
  })
  // A route change can happen while GLTFLoader is waiting on a worker reply.
  // Let those promises settle and release their unused scenes before terminating workers.
  void Promise.allSettled(pending).then(()=>decoder.dispose())
  return area
}

export function buildEnvironment(scene:T.Scene, shadowChanged:()=>void) {
  let area:Area|undefined
  function show(stage:Stage,island:IslandId) {
    const key=stage==='public'||stage==='gate'?'public':island
    if(area?.key===key)return false
    area?.dispose()
    if(key==='public') {
      area=publicCourt(scene,shadowChanged)
    } else {
      const w=new Workshop()
      scene.add(w.root)
      const construct=key==='moonlake'?buildMoonlake:key==='petopia-city'?buildPetopiaCity:buildCloudIsle
      const environment=construct(w,w.root,shadowChanged)
      const lawn=lawnFrame(w,w.root,lawnOrigins[key],key==='cloud-garden',key==='moonlake')
      const landmarks:T.Object3D[]=[], follows=new Map<string,T.Object3D>()
      for(const item of landmarksFor(key)){
        for(const name of item.groups){
          const node=w.root.getObjectByName(name)
          if(node){node.userData.landmark=item.id;landmarks.push(node)}
        }
        if(item.follow){
          const node=w.root.getObjectByName(item.follow)
          if(node)follows.set(item.id,node)
        }
      }
      area={key,lawn,landmarks,follows,update:environment.update,dispose:()=>w.dispose()}
      w.finish()
    }
    shadowChanged()
    return true
  }
  return {show,get active(){return area},dispose(){area?.dispose()}}
}
