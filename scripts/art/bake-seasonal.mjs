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

const source='design/flora-v3/'
const files=fs.readdirSync(source)
const group=new T.Group()
const models=[
  ['10','willow',.4],['17','ginkgo',.32],['09-绣球-粉','pink',.32],
  ['14','camellia',.55],['18','barberry',.23],['04','maple',.75]
]
await MeshoptSimplifier.ready
for(const [prefix,name,ratio] of models){
  const file=files.find(f=>f.startsWith(prefix)&&f.endsWith('.glb'))
  if(!file)throw Error('Missing V3 model: '+prefix)
  const buf=fs.readFileSync(source+file)
  const {scene}=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'')
  const g=scene.children[0].geometry
  const target=Math.floor(g.index.count*ratio/3)*3
  const [indices]=MeshoptSimplifier.simplify(new Uint32Array(g.index.array),g.attributes.position.array,3,target,.006)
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
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true}))
  mesh.name=name
  group.add(mesh)
}
fs.mkdirSync('public/assets/gardens',{recursive:true})
const result=await new GLTFExporter().parseAsync(group,{binary:true})
fs.writeFileSync('public/assets/gardens/seasonal.glb',new Uint8Array(result))
