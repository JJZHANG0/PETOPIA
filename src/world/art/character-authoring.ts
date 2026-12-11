import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { visitors } from './visitors'
import { Workshop } from './workshop'
import { characterRig } from './character-skin'
import { characterActions } from './character-motion'
import { bakeCharacterOcclusion, prepareCharacterSurface } from './character-materials'

export type Figure = 'female' | 'male' | 'corgi'

function paint(geometry:T.BufferGeometry, tint:T.Color) {
  const count=geometry.getAttribute('position').count
  const original=geometry.getAttribute('color')
  const colors=new Uint16Array(count*3)
  for(let n=0;n<count;n++){
    colors[3*n]=Math.round(65535*tint.r*(original?.getX(n)??1))
    colors[3*n+1]=Math.round(65535*tint.g*(original?.getY(n)??1))
    colors[3*n+2]=Math.round(65535*tint.b*(original?.getZ(n)??1))
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3,true))
}

export async function exportFigure(kind:Figure) {
  const workshop=new Workshop(), dog=kind==='corgi'
  const pair=visitors(workshop,workshop.root,kind==='male'?'male':'female')
  workshop.finish()
  const input=dog?pair.dog:pair.human
  const model=new T.Group()
  model.name=input.name
  const {joints,skeleton,bindPiece}=characterRig(input,model,dog)
  const batches=new Map<T.MeshStandardMaterial,T.BufferGeometry[]>()
  const matrix=new T.Matrix4(), tint=new T.Color()
  const materials:T.MeshStandardMaterial[]=[], surfaces:T.BufferGeometry[]=[]
  let geometry:T.BufferGeometry|undefined
  try{
    for(const joint of joints)for(const child of joint.source.children){
      if(!(child instanceof T.InstancedMesh))continue
      const material=child.material as T.MeshStandardMaterial
      let batch=batches.get(material)
      if(!batch){batch=[];batches.set(material,batch)}
      for(let i=0;i<child.count;i++){
        child.getMatrixAt(i,matrix)
        child.getColorAt(i,tint)
        const piece=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone()
        piece.applyMatrix4(matrix)
        paint(piece,tint)
        prepareCharacterSurface(piece,material)
        if(material.normalMap)workshop.texture(material.normalMap)
        bindPiece(piece,joint)
        batch.push(piece)
      }
    }

    for(const [source,pieces] of batches){
      const material=source.clone()
      material.vertexColors=true
      materials.push(material)
      const merged=mergeGeometries(pieces)
      surfaces.push(mergeVertices(merged,0.00001))
      merged.dispose()
      pieces.forEach(piece=>piece.dispose())
      pieces.length=0
    }
    geometry=mergeGeometries(surfaces,true)
    bakeCharacterOcclusion(geometry)
    const skin=new T.SkinnedMesh(geometry,materials)
    skin.name=kind==='corgi'?'Companion':'Visitor'
    model.add(skin)
    skin.bind(skeleton)
    const clips=characterActions(dog)
    for(const clip of clips)for(const track of clip.tracks){
      const {nodeName}=T.PropertyBinding.parseTrackName(track.name)
      if(!nodeName||!model.getObjectByName(nodeName))throw Error('Missing animation target '+track.name)
    }
    const glb=await new GLTFExporter().parseAsync(model,{binary:true,animations:clips})
    return new Promise<string>((resolve,reject)=>{
      const reader=new FileReader()
      reader.onerror=()=>reject(reader.error)
      reader.onload=()=>resolve((reader.result as string).split(',')[1])
      reader.readAsDataURL(new Blob([glb as ArrayBuffer]))
    })
  }finally{
    geometry?.dispose()
    surfaces.forEach(surface=>surface.dispose())
    materials.forEach(material=>material.dispose())
    skeleton.dispose()
    workshop.dispose()
  }
}
