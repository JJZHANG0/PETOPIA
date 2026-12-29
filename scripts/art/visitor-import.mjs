// Runs offline in the same Vite authoring page as the original character exporter.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { MeshoptSimplifier as simplify } from 'meshoptimizer'
import { characterActions } from '../../src/world/art/character-motion'
import { retargetVisitor } from '../../src/world/art/retarget-visitor'
import { bindVisitor } from './visitor-skin.mjs'

function compact(source, indices) {
  const [map,count]=simplify.compactMesh(indices)
  const geometry=new T.BufferGeometry()
  for (const name of ['position','normal','uv']) {
    const attr=source.getAttribute(name), n=attr.itemSize, values=new Float32Array(n*count)
    for (let i=0;i<map.length;i++) if (map[i]<count)
      for (let c=0;c<n;c++) values[n*map[i]+c]=attr.getComponent(i,c)
    geometry.setAttribute(name,new T.BufferAttribute(values,n))
  }
  geometry.setIndex(new T.BufferAttribute(indices,1))
  return geometry
}

function gameGeometry(source) {
  source.rotateY(Math.PI)
  source.computeBoundingBox()
  const box=source.boundingBox, center=box.getCenter(new T.Vector3())
  const scale=1.56/(box.max.y-box.min.y)
  source.translate(-center.x,-box.min.y,-center.z)
  source.scale(scale,scale,scale)
  const {position,uv}=source.attributes
  const lock=new Uint8Array(position.count)
  for (let i=0;i<position.count;i++) {
    const x=Math.abs(position.getX(i)), y=position.getY(i), z=position.getZ(i)
    // Keep the original sampling around the painted lips and eyelids.
    if (x<.148 && y>1.055 && y<1.275 && z<-.095) lock[i]=1
  }
  simplify.useExperimentalFeatures=true
  const [indices]=simplify.simplifyWithAttributes(source.index.array,position.array,3,
    uv.array,2,[.12,.12],lock,Math.min(120000*3,source.index.count),.003)
  return compact(source,indices)
}

function reduceMaps(material) {
  // Keep the 2K albedo. The smaller non-colour maps carry surface detail
  // without putting the original high-poly export into the game bundle.
  for (const map of new Set([material.normalMap,material.roughnessMap,material.metalnessMap])) {
    if (!map) continue
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1024
    const ctx=canvas.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(map.image,0,0,1024,1024)
    map.image=canvas
  }
}

export async function importVisitor(kind, fromOriginal) {
  await simplify.ready
  const {scene, animations: existing}=await new GLTFLoader().loadAsync(fromOriginal ? '/__source/'+kind+'.glb' : '/assets/characters/'+kind+'.glb')
  scene.updateMatrixWorld(true)
  const parts=[]
  scene.traverse(m=>{if(m.isMesh && m.material.map)parts.push(m)})
  if (parts.length!==1 || !parts[0].geometry.index) throw Error('Expected one indexed textured body')
  const mesh=parts[0], source=mesh.geometry
  if (!fromOriginal && mesh.material.name!=='Explorer') throw Error('First import requires the original Meshy GLB')
  const geometry=fromOriginal ? gameGeometry(source.applyMatrix4(mesh.matrixWorld))
    : compact(source,new Uint32Array(source.index.array))
  if (fromOriginal) reduceMaps(mesh.material)
  const {root,joints}=bindVisitor(geometry,mesh.material,kind)
  const animations=retargetVisitor(characterActions(false),joints,kind)
  const run = existing.find(clip => clip.name === 'Run')
  if (!fromOriginal && run) animations[animations.findIndex(clip => clip.name === 'Run')] = run
  const bytes=await new GLTFExporter().parseAsync(root,{binary:true,animations})
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=()=>reject(reader.error)
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.readAsDataURL(new Blob([bytes]))
  })
}
