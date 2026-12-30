// node scripts/art/bake-lake-sward.mjs
import {readFileSync,writeFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'

const file=readFileSync('design/flora-v3/26-草坪模块.glb')
const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
const {position,color}=scene.children[0].geometry.attributes
// The source has 5120 nine-vertex blades and four backing plane vertices.
// Keep the bend and taper of each retained blade, omitting the square plane.
if(position.count!==5120*9+4)throw Error('Unexpected V3 lawn topology')
let seed=326
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const points=[],colors=[],indices=[]
for(let i=0;i<5120*9;i+=9){
  const x=position.getX(i),z=position.getZ(i),a=Math.atan2(z,x)
  const t=Math.hypot(x,z)/(.51+.05*Math.sin(3*a)+.04*Math.cos(5*a))
  if(t>1||random()>.32*(1-.55*t))continue
  const base=points.length/3
  for(const j of [0,3,5,7]){
    const k=i+j,spread=j===3||j===5?1.42:1
    points.push(x+(position.getX(k)-x)*spread,position.getY(k)*(1.24-.52*t),z+(position.getZ(k)-z)*spread)
    const light=j===0?.53:j===7?1:.83
    colors.push(color.getX(k)*light,color.getY(k)*light,color.getZ(k)*light)
  }
  indices.push(base,base+1,base+2,base+1,base+3,base+2)
}
const geo=new T.BufferGeometry()
geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
geo.setIndex(indices)
geo.computeVertexNormals()
const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94}))
mesh.name='moon-sward'
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const data=await new GLTFExporter().parseAsync(mesh,{binary:true})
writeFileSync('public/assets/gardens/moon-sward.glb',new Uint8Array(data))
console.log(points.length/12,'blades',data.byteLength,'bytes')
