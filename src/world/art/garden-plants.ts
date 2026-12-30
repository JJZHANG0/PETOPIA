import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sitePath } from '../../site-path'
import { cloudBorder,gateOffset } from '../cloud-border'
import { randomSequence,type Point,type Workshop } from './workshop'

const packs={
  'gardens/moon-sward':['moon-sward'],
  'cloud-isle/flora':['blue','lilac','fern','lavender','magnolia','vine'],
  'cloud-isle/grove':['broadleaf','cherry','pinkLily','whiteLily','pads'],
  'cloud-isle/meadow':['boxwood','azalea','tuft'],
  'gardens/seasonal':['willow','ginkgo','pink','camellia','barberry','maple'],
  'gardens/moonlake-flora':['moon-wisteria','moon-willow','moon-camellia','moon-azalea',
    'moon-abelia','moon-evergreen','moon-ginkgo']
} as const
// Individual GLBs use metres of height on land and metres of spread on water.
type Specimen='cherry'|'evergreen'|'zelkova'|'heuchera'|'astilbe'|'pieris'|'spirea'|'abelia'
  |'canna'|'pink-lily'|'white-lily'|'pads'|'boxwood'|'maidenhair'|'grass'
type Plant=(typeof packs)[keyof typeof packs][number] | `botanical/${Specimen}` | 'moon-cherry' | 'juniper' | 'moon-juniper'
// Convert V3 heights (floating plants use spread) to unit-sized assets.
export const replacements={
  cherry:['cherry',5], broadleaf:['evergreen',5], fern:['maidenhair',.48],
  pinkLily:['pink-lily',1.04], whiteLily:['white-lily',.914], pads:['pads',.914],
} as const satisfies Record<string,readonly [Specimen,number]>
// Explicit linear colours opt textured specimens into instance tinting.
// Legacy numeric pack colours must not recolour their textured replacements.
type Tone=number|T.Color
type Row=[x:number,y:number,z:number,scale:number,yaw:number,tone:Tone,dx?:number,dz?:number]

// Keep the planting plan in island coordinates. Every instance uses one uniform scale.
export function gardenPlants(w:Workshop,parent:T.Group,seed:number,excludeLandscape?:(x:number,z:number)=>boolean){
  const rng=randomSequence(seed),rows=new Map<Plant,Row[]>()
  const group=w.group('Seasonal planting',parent)
  const blades=randomSequence(seed+391)
  function grass(x:number,y:number,z:number,size:number,yaw:number,dx=0,dz=0){
    // Stagger individual blades across the old patch's tangent plane.
    for(let i=0;i<19;i++){
      const a=yaw+i*2.39996+blades()*.26,r=Math.sqrt(i/19)*size*.45
      const u=r*Math.cos(a),v=r*Math.sin(a)
      place('botanical/grass',x+u,y+dx*u+dz*v,z+v,size*(.16+.085*blades()),a,0xffffff)
    }
  }
  function add(kind:Plant,x:number,y:number,z:number,scale:number,yaw=rng()*Math.PI*2,tone:Tone=0xffffff){
    if(excludeLandscape&&kind==='tuft')return grass(x,y,z,scale,yaw)
    if(excludeLandscape&&Object.hasOwn(replacements,kind)){
      const [name,unit]=replacements[kind as keyof typeof replacements]
      return place(`botanical/${name}`,x,y,z,unit*scale,yaw,tone)
    }
    place(kind,x,y,z,scale,yaw,tone)
  }
  function place(kind:Plant,x:number,y:number,z:number,scale:number,yaw:number,tone:Tone,dx?:number,dz?:number){
    if(!rows.has(kind))rows.set(kind,[])
    rows.get(kind)!.push([x,y,z,scale,yaw,tone,dx,dz])
  }
  function sward(x:number,y:number,z:number,scale:number,yaw:number,tone:Tone,dx:number,dz:number){
    place('moon-sward',x,y,z,scale,yaw,tone,dx,dz)
  }
  function flowers(x:number,y:number,z:number,s:number,cool:boolean,axis?:number){
    const a=axis??rng()*6.28,dx=Math.cos(a)*s,dz=Math.sin(a)*s
    add(cool?rng()<.55?'blue':'lilac':rng()<.55?'pink':'azalea',x,y-.025,z,.77*s)
    add('fern',x+.43*dx,y-.02,z+.43*dz,.96*s)
    add(cool?'lavender':'camellia',x-.39*dx,y-.02,z-.39*dz,cool?s:.38*s)
    add('tuft',x,y-.018,z,s*1.16,rng()*6.28,0xaccfa6)
  }
  function lawn([ox,oy,oz]:Point,cool:boolean,plants?:{
    hedge:Plant, flowers:readonly [Plant,Plant], flowerScale:number, flowerSeed?:number
  }){
    const flowerYaw=plants?.flowerSeed===undefined?rng:randomSequence(plants.flowerSeed)
    const {radius,gateHalfWidth}=cloudBorder
    const inner=gateOffset-gateHalfWidth,outer=gateOffset+gateHalfWidth
    for(const side of [-1,1])for(const vertical of [false,true]){
      const at=(t:number)=>vertical?[ox+side*radius,oz-8+t]:[ox+t,oz-8+side*radius]
      for(const [a,b] of [[-7.29,-outer],[-inner,inner],[outer,7.29]]){
        const span=(b-a-1.02)/2,n=Math.round(span/.46),step=span/n
        for(let i=0;i<n;i++)for(const t of [a+(i+.5)*step,b-(i+.5)*step]){
          const [x,z]=at(t)
          add(plants?.hedge??'boxwood',x,oy-.045,z,step,0,cool?0xb4dcca:0xe2eeaf)
        }
        for(const d of [-.24,.24]){
          const [x,z]=at((a+b)/2+d)
          add(plants?plants.flowers[d<0?0:1]:cool?d<0?'blue':'lilac':'pink',
            x,oy-.015,z,plants?.flowerScale??.53,flowerYaw()*Math.PI*2)
        }
      }
    }
  }
  function finish(changed?:()=>void){
    const loader=new GLTFLoader()
    function load(file:string,specimen?:Plant){
      loader.load(sitePath('assets/'+file+'.glb'),({scene})=>{
        scene.traverse(node=>{
          if(!(node instanceof T.Mesh))return
          const key=specimen??(node.name as Plant)
          const geo:T.BufferGeometry=node.geometry, batch=!specimen&&(key==='juniper'||key==='moon-juniper')?undefined:rows.get(key)
          const source:T.MeshStandardMaterial=node.material
          if(!batch||!w.root.parent){
            source.map?.dispose()
            source.dispose()
            geo.dispose()
            return
          }
          // V3 packs store colour per vertex. The individual plants use authored
          // normals, albedo and, for fine leaf margins, an alpha cutoff.
          w.geometry(geo)
          const authoredMaterial=!!specimen
          const material=authoredMaterial?w.material(source):w.leaf
          if(authoredMaterial){
            if(source.map)w.texture(source.map).anisotropy=4
          }else{
            source.dispose()
            geo.computeVertexNormals()
          }
          // A pond or a tree well should be culled independently of the one
          // across the plaza, even when only a few copies share the material.
          const isGrass=key==='botanical/grass'
          const cellSize=isGrass?8:16
          const cells=new Map<string,Row[]>()
          for(const row of batch){
            const cell=!specimen&&batch.length<16?'all':Math.floor(row[0]/cellSize)+','+Math.floor(row[2]/cellSize)
            if(!cells.has(cell))cells.set(cell,[])
            cells.get(cell)!.push(row)
          }
          for(const plants of cells.values()){
            const mesh=new T.InstancedMesh(geo,material,plants.length),pose=new T.Object3D()
            mesh.name=specimen&&key.startsWith('botanical/')?'Botanical / '+key.slice('botanical/'.length):key
            if(import.meta.env.DEV){
              mesh.userData.assetId=key
              mesh.userData.vkSource='src/world/art/garden-plants.ts#finish/'+file+'.glb/'+node.name
            }
            mesh.receiveShadow=true
            mesh.castShadow=plants.some(r=>r[3]>.6)&&['willow','cherry','maple','ginkgo','magnolia','juniper','broadleaf',
              'moon-willow','moon-ginkgo','moon-cherry','botanical/cherry','botanical/evergreen','botanical/zelkova'].includes(key)
            if(isGrass){
              // A stable, interleaved subset keeps distant patches evenly covered.
              const shuffle=randomSequence(127)
              for(let i=plants.length-1;i>0;i--){
                const j=Math.floor(shuffle()*(i+1)),tmp=plants[i]
                plants[i]=plants[j];plants[j]=tmp
              }
              const eye=new T.Vector3()
              mesh.onBeforeRender=(_renderer,_scene,camera)=>{
                const d=mesh.worldToLocal(camera.getWorldPosition(eye)).distanceTo(mesh.boundingSphere!.center)
                const fraction=1-.84*T.MathUtils.smoothstep(d,9,28)
                mesh.count=Math.ceil(plants.length*fraction)
              }
              mesh.onAfterRender=()=>{mesh.count=plants.length}
            }
            plants.forEach(([x,y,z,s,a,color,dx,dz],i)=>{
              pose.position.set(x,y,z)
              pose.scale.setScalar(s)
              pose.rotation.y=a
              pose.updateMatrix()
              if(dx!==undefined&&dz!==undefined){
                // Fit the root plane to the local slope while keeping blades upright.
                const e=pose.matrix.elements
                e[1]=dx*e[0]+dz*e[2]
                e[9]=dx*e[8]+dz*e[10]
              }
              mesh.setMatrixAt(i,pose.matrix)
              if(color instanceof T.Color)mesh.setColorAt(i,color)
              else if(!specimen)mesh.setColorAt(i,new T.Color(color))
            })
            if(isGrass)mesh.computeBoundingSphere()
            group.add(mesh)
          }
        })
        if(w.root.parent)changed?.()
      },undefined,error=>console.warn('Garden asset unavailable',file,error))
    }
    for(const [file,keys] of Object.entries(packs))if(keys.some(k=>rows.has(k)))load(file)
    for(const key of ['juniper','moon-juniper'] as const)if(rows.has(key))load('gardens/botanical/juniper',key)
    if(rows.has('moon-cherry'))load('gardens/moon-cherry-v3','moon-cherry')
    for(const key of rows.keys())if(key.startsWith('botanical/'))load('gardens/'+key,key)
  }
  // Sample yaw before excluding a landscape instance so later plants keep
  // their original transforms. The formal lawn uses its own layout above.
  function landscape(kind:Plant,x:number,y:number,z:number,scale:number,yaw=rng()*Math.PI*2,tone:Tone=0xffffff){
    if(!excludeLandscape?.(x,z))add(kind,x,y,z,scale,yaw,tone)
  }
  return {add:excludeLandscape?landscape:add,grass,sward,flowers,lawn,finish}
}
export type GardenPlants=ReturnType<typeof gardenPlants>
