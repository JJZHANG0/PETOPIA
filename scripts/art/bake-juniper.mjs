// Run from the project root with node scripts/art/bake-juniper.mjs
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'

// In the V2 lake pack the first 12 vertices form a single six-sided trunk.
// Rebuild only this component, preserving all authored needle normals.
function shapeJuniper(geo){
  const source=geo.getIndex()
  if(source.count!==19376*3||source.getX(48)<12)throw Error('Unexpected lake juniper topology')
  geo.scale(1.4,1,1.4)
  const sides=40,points=[],colors=[],indices=[]
  const levels=[0,.04,.09,.16,.25,.35,.46,.62,.85,1.15,1.6,2.2,3,3.8,4.424]
  for(const [row,y] of levels.entries())for(let j=0;j<sides;j++){
    const a=j*Math.PI*2/sides
    const ridge=Math.cos(13*a+1.6*Math.sin(3*a+2*y)+y*2)
    const groove=Math.sin(7*a-1.8*y)
    const root=Math.exp(-y*10)*(.036+.018*Math.cos(5*a))
    const r=(.095-.020*y+root)*(1+.052*ridge+.034*groove)
    points.push(Math.cos(a)*r,y,Math.sin(a)*r)
    const light=(.82+.18*ridge+.10*groove+.06*Math.sin(j*39+row*13))*(1-.32*Math.exp(-y*7))
    colors.push(.144*light,.074*light,.042*light)
    if(row){
      const i=row*sides+j,k=row*sides+(j+1)%sides
      indices.push(i-sides,i,k,k,k-sides,i-sides)
    }
  }
  const bark=new T.BufferGeometry()
  bark.setAttribute('position',new T.Float32BufferAttribute(points,3))
  bark.setIndex(indices)
  bark.computeVertexNormals()
  const offset=points.length/3-12
  for(let i=48;i<source.count;i++)indices.push(source.getX(i)+offset)
  for(const [name,values] of [['position',points],['color',colors],['normal',bark.getAttribute('normal').array]]){
    const crown=geo.getAttribute(name).array.subarray(12*3)
    const data=new Float32Array(values.length+crown.length)
    data.set(values)
    data.set(crown,values.length)
    geo.setAttribute(name,new T.BufferAttribute(data,3))
  }
  geo.setIndex(indices)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  bark.dispose()
}

globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const dir='design/flora-v2/'
const bytes=fs.readFileSync(dir+fs.readdirSync(dir).find(n=>n.startsWith('03-')&&n.endsWith('.glb')))
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const model=scene.children[0]
shapeJuniper(model.geometry)
model.name='juniper'
const data=await new GLTFExporter().parseAsync(model,{binary:true})
fs.writeFileSync('public/assets/gardens/botanical/juniper.glb',new Uint8Array(data))
