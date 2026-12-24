import fs from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { boxwoodGeometry } from '../../design/flora-v3/boxwood.js'

globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const encode=async model=>new Uint8Array(await new GLTFExporter().parseAsync(model,{binary:true}))
const geo=boxwoodGeometry()
const master=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.88}))
master.name='PETOPIA_2'
const source=await encode(master)
const file='public/assets/cloud-isle/meadow.glb'
const data=fs.readFileSync(file)
const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
const color=geo.getAttribute('color')
geo.setAttribute('color',new T.Uint8BufferAttribute(Array.from(color.array,v=>Math.round(v*255)),3,true))
geo.deleteAttribute('normal') // Both game loaders calculate normals on load.
scene.getObjectByName('boxwood').geometry=geo
const pack=new T.Group()
for(const name of ['boxwood','azalea','tuft']){
  const mesh=scene.getObjectByName(name)
  mesh.userData={}
  pack.add(mesh)
}
const runtime=await encode(pack)
fs.writeFileSync('design/flora-v3/02-黄杨.glb',source)
fs.writeFileSync(file,runtime)
