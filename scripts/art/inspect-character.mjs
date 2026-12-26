// Loaded by Vite during export. Exercise the same GLTFLoader, skeleton and
// AnimationMixer as the plaza before replacing a shipped character.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function inspectCharacter(kind,base64) {
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
  const jsonSize=new DataView(bytes.buffer).getUint32(12,true)
  const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonSize)))
  if(gltf.skins?.length!==1 || gltf.skins[0].inverseBindMatrices===undefined)throw Error('Expected one bound armature')
  const {scene,animations}=await new GLTFLoader().parseAsync(bytes.buffer,'')
  const meshes=[], expected=kind==='corgi'?['Idle','Walk']:['Idle','Walk','Run','Wave','Crouch','Jump','Talk','Kneel','Wipe','Bow']
  const samples=[], box=new T.Box3(), vertex=new T.Vector3(), rest=new T.Vector3()
  scene.updateMatrixWorld(true)
  scene.traverse(n=>{if(n.isMesh)meshes.push(n)})
  if(!meshes.length || meshes.some(n=>!n.isSkinnedMesh))throw Error('Unbound character mesh')
  const bones=meshes[0].skeleton.bones
  const stats=new Map(), rigid=new Set(), seen=new Set()
  let blended=0, triangles=0
  for(const mesh of meshes){
    const g=mesh.geometry, p=g.getAttribute('position'), j=g.getAttribute('skinIndex'), w=g.getAttribute('skinWeight')
    if(!w||!j||!p||p.count!==j.count||p.count!==w.count)throw Error('Invalid vertex attributes')
    triangles+=(g.index?.count??p.count)/3
    // In multi-material glTF primitives the accessors may share a vertex buffer.
    for(const i of new Set(g.index?.array??Array.from({length:p.count},(_,i)=>i))){
      const id=p.uuid??p.id
      const key=id+':'+i
      if(seen.has(key))continue
      seen.add(key)
      let total=0,active=0
      const weighted=[]
      for(let c=0;c<4;c++){
        const index=j.getComponent(i,c), weight=w.getComponent(i,c)
        if(!bones[index] || weight<0 || !Number.isFinite(weight))throw Error('Invalid joint influence')
        total+=weight
        if(weight>.02){active++;weighted.push(bones[index].name)}
      }
      if(Math.abs(total-1)>.0001)throw Error('Unnormalized weights')
      const posed=mesh.getVertexPosition(i,vertex)
      rest.fromBufferAttribute(p,i)
      if(!Number.isFinite(posed.lengthSq()) || posed.distanceTo(rest)>.00005)throw Error('Inverse bind does not reconstruct rest pose')
      box.expandByPoint(posed)
      if(active===1)rigid.add(weighted[0])
      if(active>1){
        blended++
        for(const name of weighted)stats.set(name,1+(stats.get(name)??0))
        if(blended%19===1)samples.push({mesh,i,bind:posed.clone()})
      }
    }
  }
  const jointsToCheck=kind==='corgi'?['HindL','ForeR','Tail']:['ElbowL','ElbowR','HipL','HipR','KneeL','KneeR','WristL','WristR']
  for(const name of jointsToCheck)if((stats.get(name)??0)<4)throw Error('Missing blend region for '+name)
  if(!samples.length||Math.abs(box.min.y)>.07)throw Error('Invalid rest pose or ground height')

  if(kind!=='corgi'){
    const speech=T.AnimationClip.findByName(animations,'Talk')?.tracks.find(track=>track.name==='Mouth.scale')
    if (!rigid.has('Mouth') || !speech || Math.max(...speech.values)<2 || Math.min(...speech.values)>.8) throw Error('Missing mouth shapes')
    const idle=T.AnimationClip.findByName(animations,'Idle')
    for(const name of ['EyeL','EyeR']){
      const blink=idle?.tracks.find(track=>track.name===name+'.scale')
      if(!rigid.has(name)||!blink||Math.min(...blink.values)>.4)throw Error('Unbound or inactive blink for '+name)
    }
  }
  const mixer=new T.AnimationMixer(scene)
  for(const name of expected){
    const clip=T.AnimationClip.findByName(animations,name)
    if(!clip||!clip.validate()||clip.duration<=0)throw Error('Invalid clip '+name)
    for(const track of clip.tracks){
      if(!scene.getObjectByName(T.PropertyBinding.parseTrackName(track.name).nodeName))throw Error('Missing target '+track.name)
    }
    mixer.clipAction(clip).reset().play()
    let displacement=0
    for(const fraction of [.14,.38,.63,.87]){
      mixer.setTime(clip.duration*fraction)
      scene.updateMatrixWorld(true)
      for(const {mesh,i,bind} of samples){
        const distance=mesh.getVertexPosition(i,vertex).distanceTo(bind)
        if(!Number.isFinite(distance))throw Error('Nonfinite deformation in '+name)
        displacement=Math.max(distance,displacement)
      }
    }
    if(displacement<.001)throw Error('No skin deformation in '+name)
    mixer.stopAllAction()
  }
  return {kind,bones:bones.length,triangles,vertices:seen.size,blendedVertices:blended,clips:animations.map(a=>a.name),bytes:bytes.length}
}
