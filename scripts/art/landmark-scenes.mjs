import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Workshop } from '../../src/world/art/workshop.ts'
import { plazaParts } from '../../src/world/art/plazaDetails.ts'
import { createPublicGate } from '../../src/world/art/plazaGate.ts'
import { createPublicFountain } from '../../src/world/art/plazaFountain.ts'
import { CloudArchitecture } from '../../src/world/art/cloud-architecture.ts'
import { buildPetopiaCity } from '../../src/world/art/city.ts'
import { moonBoat } from '../../src/world/art/moonlake-boat.ts'
import { buildPlots } from '../../src/world/plots.ts'

const assets={
  'golden-paw-fountain': {title:'Golden Paw Armillary Fountain', width:[12,13],height:[7,9],depth:[12,13],origin:'Ground level on fountain centreline; inscription faces +Z'},
  'petopia-triple-arch': {title:'Petopia Triple Arch',width:[13,15],height:[7,9],depth:[3,4],origin:'Ground level on centre of passage; entrance faces +Z'},
  'cloud-garden-rotunda': {title:'Cloud Garden Rotunda',width:[8,10],height:[10,13],depth:[8,10],origin:'Centre of bottom stair at ground level; Y up'},
  'city-animal-fountain': {title:'City Animal Sculpture Fountain',width:[6,8],height:[4,7],depth:[6,8],origin:'Ground level at basin centre; sculpture faces +Z'},
  'moonlake-rowboat': {title:'Moonlake Clinker Rowboat',width:[6,7],height:[1,3],depth:[1.5,2.5],origin:'Amidships at waterline; bow +X, Y up'},
  'xiaodou-memorial': {title:'Xiaodou Memorial',width:[1,3],height:[1,3],depth:[1,3],origin:'Ground level at plot centre; inscription faces +Z'},
}

function createSource(id){
  const w=new Workshop(), parts=plazaParts(w)
  let source
  switch(id){
    case 'golden-paw-fountain': {
      const f=createPublicFountain(w,w.root,parts)
      f.update(.52)
      source=f.fountain
      break
    }
    case 'petopia-triple-arch':
      source=createPublicGate(w,w.root,parts)
      break
    case 'cloud-garden-rotunda':
      new CloudArchitecture(w,w.root).rotunda(0,0,0)
      source=w.root.getObjectByName('Domed rotunda')
      break
    case 'city-animal-fountain':
      buildPetopiaCity(w,w.root)
      source=w.root.getObjectByName('友爱广场 · 伙伴雕像与石泉')
      break
    case 'moonlake-rowboat':
      moonBoat(w,w.root,parts)
      source=w.root.getObjectByName('Moored clinker-built rowboat')
      break
    case 'xiaodou-memorial':
      source=buildPlots([{id:'example',x:0,y:0,z:0,memorial:{name:'小豆',species:'金毛寻回犬',isExample:true}}]).group
      break
  }
  w.finish()
  if(!source)throw Error('Missing runtime asset '+id)
  return source
}

// glTF has tangent-space normal maps. Bake the scene's greyscale height detail
// to that representation with wrapped neighbours, matching UV scale and offsets.
function normalFromBump(bump,scale){
  const image=bump.image,width=image.width,height=image.height
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,width,height)
  const source=pixels.data.slice()
  const at=(x,y)=>source[4*(((y+height)%height)*width+(x+width)%width)]/255
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const dx=(at(x+1,y)-at(x-1,y))*.5*scale*width
    const dy=(at(x,y+1)-at(x,y-1))*.5*scale*height
    const norm=Math.hypot(dx,dy,1),i=4*(y*width+x)
    pixels.data.set([Math.round(127.5*(1-dx/norm)),Math.round(127.5*(1+dy/norm)),Math.round(127.5*(1+1/norm)),255],i)
  }
  ctx.putImageData(pixels,0,0)
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=bump.wrapS;tex.wrapT=bump.wrapT
  tex.offset.copy(bump.offset);tex.repeat.copy(bump.repeat);tex.center.copy(bump.center)
  tex.rotation=bump.rotation;tex.flipY=bump.flipY;tex.name='Baked surface normal'
  return tex
}

function sceneCopy(input,id){
  const root=new T.Group(),spec=assets[id]
  root.name=spec.title
  root.userData={origin:spec.origin,unit:'metre',sourceGroup:input.name}
  const variants=new Map(),geometries=new Map(),normalMaps=new Map()
  const color=new T.Color(),matrix=new T.Matrix4()
  function finish(original,tint){
    const key=original.uuid+' '+tint.toArray().join(' ')
    if(variants.has(key))return variants.get(key)
    const mat=original.clone()
    mat.color.multiply(tint)
    if(mat.bumpMap&&!mat.normalMap){
      const bumpKey=mat.bumpMap.uuid+'/'+mat.bumpScale
      if(!normalMaps.has(bumpKey))normalMaps.set(bumpKey,normalFromBump(mat.bumpMap,mat.bumpScale))
      mat.normalMap=normalMaps.get(bumpKey);mat.bumpMap=null
    }
    mat.name=(original.name||(mat.isMeshBasicMaterial?'Unlit':mat.emissiveIntensity&&mat.emissive?.getHex()?'Emissive':mat.metalness>.3?'Metal':mat.map?'Textured finish':'Paint'))+' '+mat.color.getHexString()
    variants.set(key,mat);return mat
  }
  function geometry(original){
    if(geometries.has(original))return geometries.get(original)
    const geo=mergeVertices(original)
    if(!geo.hasAttribute('uv'))geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.getAttribute('position').count*2),2))
    const c=geo.getAttribute('color')
    if(c&&!c.normalized){
      const rgb=new Uint16Array(c.count*c.itemSize)
      for(let i=0;i<c.count;i++)for(let j=0;j<c.itemSize;j++)rgb[i*c.itemSize+j]=Math.min(65535,Math.round(65535*c.getComponent(i,j)))
      geo.setAttribute('color',new T.BufferAttribute(rgb,c.itemSize,true))
    }
    geometries.set(original,geo);return geo
  }
  function cloneChildren(src,parent){
    for(const node of src.children){
      if(!node.visible||node.material?.visible===false)continue
      if(node.isSprite)continue // Camera-facing additive lens halo, outside the sculpture.
      if(node.isPoints){
        // Freeze the actual simulated positions. Small independent glTF meshes give
        // each droplet volume in Blender as well as in rendered orthographic views.
        const geo=new T.IcosahedronGeometry(node.material.size*.38,0)
        const mat=new T.MeshStandardMaterial({name:'Spray water',color:node.material.color,roughness:.2,transparent:true,opacity:node.material.opacity})
        const drops=new T.Group();drops.name='Suspended droplets'
        drops.position.copy(node.position);parent.add(drops)
        const points=node.geometry.getAttribute('position')
        for(let i=0;i<points.count;i++){
          const drop=new T.Mesh(geo,mat);drop.name='Water droplet'
          drop.position.fromBufferAttribute(points,i);drops.add(drop)
        }
      }else if(node.isLight){
        const copy=node.clone(false);copy.name='Working lantern light';parent.add(copy)
      }else if(node.isGroup){
        const group=new T.Group()
        group.name=node.name;group.position.copy(node.position);group.scale.copy(node.scale);group.quaternion.copy(node.quaternion)
        cloneChildren(node,group);if(group.children.length)parent.add(group)
      }else if(node.isMesh){
        const geo=geometry(node.geometry),count=node.isInstancedMesh?node.count:1
        if(Array.isArray(node.material))throw Error('Explicitly handle multi-material meshes before export')
        for(let i=0;i<count;i++){
          color.setRGB(1,1,1)
          if(node.isInstancedMesh&&node.instanceColor)node.getColorAt(i,color)
          const mat=finish(node.material,color),copy=new T.Mesh(geo,mat)
          node.updateMatrix();matrix.copy(node.matrix)
          if(node.isInstancedMesh){
            const m=new T.Matrix4();node.getMatrixAt(i,m);matrix.multiply(m)
          }
          matrix.decompose(copy.position,copy.quaternion,copy.scale)
          copy.name=node.name||mat.name
          parent.add(copy)
        }
      }
    }
  }
  cloneChildren(input,root)
  return root
}

function bounds(root){
  const b=new T.Box3().setFromObject(root,true)
  return [...b.min.toArray(),...b.max.toArray()]
}

function appearance(root){
  const signatures=new Set()
  root.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material,c=o.geometry.getAttribute('color')
    const signature=[m.color.r,m.color.g,m.color.b].map(n=>Math.round(n*100000))
    signature.push(Boolean(m.map),Boolean(m.normalMap),Boolean(c))
    if(c)for(const i of [0,Math.floor(c.count/2),c.count-1]){
      signature.push(...[c.getX(i),c.getY(i),c.getZ(i)].map(n=>Math.round(n*65535)))
    }
    signatures.add(JSON.stringify(signature))
  })
  return [...signatures].sort()
}

export async function buildAsset(id){
  const source=createSource(id)
  const pending=new Set()
  source.traverse(o=>{
    if(!o.visible||!o.material?.visible)return
    for(const texture of Object.values(o.material))if(texture?.isTexture&&(!texture.image||texture.image.complete===false))pending.add(texture)
  })
  const stop=performance.now()+15000
  while([...pending].some(t=>!t.image||(t.image.complete===false))){
    if(performance.now()>stop)throw Error(id+' could not load all runtime textures')
    await new Promise(resolve=>setTimeout(resolve,50))
  }
  const root=sceneCopy(source,id)
  const binary=await new GLTFExporter().parseAsync(root,{binary:true})
  const bytes=new Uint8Array(binary);let encoded=''
  for(let i=0;i<bytes.length;i+=16384)encoded+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return {base64:btoa(encoded),expectedBounds:bounds(root),expectedAppearance:appearance(root)}
}

export async function inspectAsset(id,base64,expectedBounds,expectedAppearance){
  const bytes=Uint8Array.from(atob(base64),l=>l.charCodeAt(0)),view=new DataView(bytes.buffer)
  const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))))
  if(json.buffers.some(b=>b.uri)||json.images?.some(i=>i.uri||i.bufferView===undefined))throw Error(id+' contains external dependencies')
  if(json.extensionsUsed?.includes('EXT_mesh_gpu_instancing'))throw Error(id+' still depends on GPU instance colour handling')
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer,'')
  let meshes=0,triangles=0;const textures=new Set(),materials=new Set()
  scene.traverse(o=>{if(o.isMesh){
    meshes++;const g=o.geometry
    triangles+=(g.index?.count??g.getAttribute('position').count)/3;materials.add(o.material)
    for(const t of Object.values(o.material))if(t?.isTexture){
      if(!t.image?.width||!t.image?.height)throw Error(id+' has undecoded texture');textures.add(t)
    }
  }})
  const extents=bounds(scene),size=extents.slice(3).map((n,i)=>n-extents[i]),a=assets[id]
  if(extents.some((n,i)=>Math.abs(n-expectedBounds[i])>.005))throw Error(id+' roundtrip bounds changed')
  if(JSON.stringify(appearance(scene))!==JSON.stringify(expectedAppearance))throw Error(id+' material tint, vertex colour or texture assignment changed on roundtrip')
  for(const [i,range] of [a.width,a.height,a.depth].entries()){
    if(size[i]<range[0]||size[i]>range[1])throw Error(id+' standalone size outside expected range: '+size.join(','))
  }
  if(!meshes||triangles<100||!textures.size||materials.size<2)throw Error(id+' incomplete primitive/material/texture data')
  return {file:id+'.glb',bytes:bytes.length,meshes,triangles,materials:materials.size,textures:textures.size,dimensions:size.map(n=>Number(n.toFixed(3))),origin:a.origin}
}

export const assetIds=Object.keys(assets)
