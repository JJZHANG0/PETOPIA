// Run from the repository root with node scripts/art/bake-seasonal.mjs.
import fs from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { MeshoptSimplifier } from 'meshoptimizer'

// GLTFExporter uses the browser FileReader interface to serialize its binary chunk.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}

// Pass the extracted Flora Revision 8 directory to bake the Moonlake pack.
const revision=process.argv[2]
const v3='design/flora-v3'
const group=new T.Group()
const models=revision?[
  ['07','moon-wisteria',.48,revision],['10','moon-willow',.4,revision],
  ['14','moon-camellia',.55,revision],['19','moon-azalea',.36,revision],
  ['22','moon-abelia',.21,revision], // Juniper is built separately by bake-juniper.mjs.
  ['12','moon-evergreen',.22,v3],['17','moon-ginkgo',.35,revision],
]:[
  ['10','willow',.4],['17','ginkgo',.32],['09-绣球-粉','pink',.32],
  ['14','camellia',.55],['18','barberry',.23],['04','maple',.75]
]

// The ridge tree has thousands of detached eight-triangle leaves. Preserve
// the branches and distribute a sparser set of leaves throughout the crown.
function ridgeTreeIndices(indices,vertexCount){
  const parents=Uint32Array.from({length:vertexCount},(_,i)=>i)
  function root(i){
    while(parents[i]!==i){
      parents[i]=parents[parents[i]]
      i=parents[i]
    }
    return i
  }
  for(let i=0;i<indices.length;i+=3){
    const a=root(indices[i])
    parents[root(indices[i+1])]=a
    parents[root(indices[i+2])]=a
  }
  const counts=new Uint32Array(vertexCount)
  for(let i=0;i<indices.length;i+=3)counts[root(indices[i])]++
  const kept=[]
  for(let i=0;i<indices.length;i+=3){
    const component=root(indices[i])
    if(counts[component]!==8 || (Math.imul(component,2654435761)>>>0)<0x40000000)
      kept.push(indices[i],indices[i+1],indices[i+2])
  }
  return new Uint32Array(kept)
}

await MeshoptSimplifier.ready
for(const [prefix,name,ratio,source=v3] of models){
  const file=fs.readdirSync(source).find(f=>f.startsWith(prefix)&&f.endsWith('.glb'))
  if(!file)throw Error('Missing plant model: '+source+'/'+prefix)
  const buf=fs.readFileSync(source+'/'+file)
  const {scene}=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'')
  const model=scene.children[0]
  const g=model.geometry
  const sourceIndices=new Uint32Array(g.index.array)
  const target=Math.floor(sourceIndices.length*ratio/3)*3
  const [indices]=MeshoptSimplifier.simplify(
    name==='moon-evergreen'?ridgeTreeIndices(sourceIndices,g.attributes.position.count):sourceIndices,
    g.attributes.position.array,3,target,.006)
  const [remap,count]=MeshoptSimplifier.compactMesh(indices)
  const geo=new T.BufferGeometry()
  for(const key of ['position','color']){
    const color=key==='color'
    const data=color?new Uint8Array(count*3):new Float32Array(count*3)
    remap.forEach((v,i)=>{
      if(v>=count)return
      for(let j=0;j<3;j++){
        const value=g.attributes[key].array[3*i+j]
        data[3*v+j]=color?Math.round(value*255):value
      }
    })
    geo.setAttribute(key,new T.BufferAttribute(data,3,color))
  }
  geo.setIndex(new T.BufferAttribute(count>65535?indices:new Uint16Array(indices),1))
  const mesh=new T.Mesh(geo,
    new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true}))
  mesh.name=name
  group.add(mesh)
}
fs.mkdirSync('public/assets/gardens',{recursive:true})
const result=await new GLTFExporter().parseAsync(group,{binary:true})
fs.writeFileSync('public/assets/gardens/'+(revision?'moonlake-flora':'seasonal')+'.glb',new Uint8Array(result))
