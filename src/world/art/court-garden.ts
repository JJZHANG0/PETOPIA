import { companionPath } from './companion-path'
import * as T from 'three'
import { sitePath } from '../../site-path'
import { crescentTrees, plazaLayout } from '../plaza-map'
import { companionFurniture } from './companion-furniture'
import { gardenPlants } from './garden-plants'
import { Workshop } from './workshop'

// The Blender exporter joins plants, masonry and shop fittings by finish.
// Identify the original planting paints from scripts/art/plaza before instancing.
const trough='67824b 59854b 7c9d52 f5dfc6 db8298 f7bd8e e3b44d'
const cedar='689052 88a657 4f794b ffdabd f6eee1 dc8799 dfa745'
const paints:Record<string,string>={
  'plaza-court':'a4b987 91a77b b4be92',
  'flowering-tree':'98704d 9b7656 719666 86aa74 9eb783 81a374 b5c398 f3cebe f9deca e6b6a7',
  'rose-parterre':'74965c 849d63 6f8b57 678a55 85a26b aec28a eeadae f4c7b7 feedd8 cab4ce dcad6f',
  'paw-armillary':'52764a 79954e a5aa59 d88d9f f3b0bc faece1 ebc56b 8d77a8 bc9dc6 58834a',
  'water-garden':'6a9e72 92b684 7da978 a3bd7d d895a7 ecacba fad5d2 eac96a',
  'visitor-kiosk':trough+' 678347 789450 8fa95e',
  'carrier-boutique':trough,'tailor-shop':cedar,'accessory-shop':cedar,
  'grooming-salon':'789356 70915a a0ae64 f6a8a2 ffedda f1868a eda951'
}

// The four radial walks use 3.85 m slabs on a 1.16 m pitch (courtyard.py).
// Reuse their actual upper faces so the paving cannot fight a coplanar decal.
function dressWalks(parent:T.Mesh, pos:T.BufferAttribute | T.InterleavedBufferAttribute, indices:number[]) {
  const vertices:number[]=[],uv:number[]=[]
  for (const i of indices) {
    const x=pos.getX(i),z=pos.getZ(i),northSouth=Math.abs(z)>Math.abs(x)
    const along=Math.abs(northSouth?z:x), across=northSouth?x:z
    vertices.push(x,pos.getY(i),z)
    uv.push(.5+across/4.64,(along-8)/4.64)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const loader=new T.TextureLoader()
  const map=loader.load(sitePath('assets/stone/promenade.webp'))
  const bumpMap=loader.load(sitePath('assets/stone/promenade-height.webp'))
  for (const texture of [map,bumpMap]) {
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.anisotropy=8
  }
  map.colorSpace=T.SRGBColorSpace
  const stone=new T.MeshStandardMaterial({map,bumpMap,bumpScale:.016,roughness:.84})
  stone.color.multiplyScalar(1.34)
  const walk=new T.Mesh(geo,stone)
  walk.name='中央广场 · 步道石砖'
  walk.receiveShadow=true
  parent.add(walk)
}

export function prepareCourtModel(asset:string,model:T.Group){
  if(asset==='petopia-triple-arch'){
    // Gate ornaments are separate meshes, unlike the joined courtyard models.
    const obsolete:T.Mesh[]=[]
    model.traverse(node=>{
      if(node instanceof T.Mesh&&/^Paint (63824d|809855|e4ddbf|d9c4df|acb9da|a69ac7|e6c9cf)$/.test(node.material.name))obsolete.push(node)
    })
    for(const mesh of obsolete)mesh.removeFromParent()
    return
  }
  if(!paints[asset])return
  const palette=paints[asset].split(' ').map(hex=>new T.Color('#'+hex))
  const color=new T.Color()
  const walks:Array<()=>void>=[]
  model.traverse(node=>{
    if(!(node instanceof T.Mesh))return
    const geo:T.BufferGeometry=node.geometry,index=geo.index,colors=geo.getAttribute('color')
    if(!index||!colors)return
    const pos=geo.getAttribute('position'),kept:number[]=[],paving:number[]=[],walk:number[]=[]
    const slab=(i:number)=>Math.abs(pos.getY(i)-.016)<.001 &&
      Math.abs(Math.min(Math.abs(pos.getX(i)),Math.abs(pos.getZ(i)))-1.925)<.002
    for(let i=0;i<index.count;i+=3){
      const v=index.getX(i),y=pos.getY(v),z=pos.getZ(v)
      color.fromBufferAttribute(colors,v)
      const planting=asset==='flowering-tree'||asset==='rose-parterre'||(
        asset==='paw-armillary'?Math.hypot(pos.getX(v),z)>3.56&&y>.9:
        asset==='water-garden'?y>.47:
        asset==='plaza-court'?y<.18:z>1.95||asset==='visitor-kiosk'&&z<-1)
      if(planting&&palette.some(p=>Math.max(Math.abs(p.r-color.r),Math.abs(p.g-color.g),Math.abs(p.b-color.b))<.004))continue
      const b=index.getX(i+1),c=index.getX(i+2)
      if(asset==='plaza-court' && slab(v) && slab(b) && slab(c))walk.push(v,b,c)
      else if(asset==='plaza-court' && Math.max(y,pos.getY(b),pos.getY(c))<.05)paving.push(v,b,c)
      else kept.push(v,b,c)
    }
    if(paving.length){
      // The shallow double-sided flags were casting narrow bands onto themselves.
      // Keep the balustrades in the shadow pass and draw all the stone in colour.
      geo.setIndex(kept.concat(paving))
      const count=kept.length
      node.onBeforeShadow=()=>geo.setDrawRange(0,count)
      node.onAfterShadow=()=>geo.setDrawRange(0,Infinity)
    }else if(kept.length!==index.count)geo.setIndex(kept)
    if (walk.length) walks.push(()=>dressWalks(node,pos,walk))
  })
  // Add the new meshes only once traversal of the source model is complete.
  for (const add of walks) add()
}

// One slot per tree well, starting east of the south gate and proceeding
// around the rim. Pair similar heights across the axis, not identical trees.
// The seeded garden rotation varies each crown without changing on reload.
const rimTrees=[
  ['magnolia',1.24],['ginkgo',.94],['cherry',1.03],['maple',1.16],
  ['cherry',1.09],['maple',1.22],['ginkgo',.87],['magnolia',1.33],
  ['cherry',1.06],['maple',1.30],['magnolia',1.20],['ginkgo',.91],
  ['maple',1.13],['magnolia',1.27],['ginkgo',.96],['cherry',.99],
] as const

export function courtGarden(root:T.Group,changed:()=>void){
  const w=new Workshop()
  root.add(w.root)
  const garden=gardenPlants(w,w.root,792),fixtures=companionFurniture(w,w.root)
  const {add,flowers}=garden
  for(const p of plazaLayout){
    function at(u:number,v:number):[number,number]{
      return [p.x+p.cos*u+p.sin*v,p.z-p.sin*u+p.cos*v]
    }
    function box(u:number,v:number,y:number,step:number){
      for(let i=-1;i<=1;i++){
        const [x,z]=at(u+i*step,v)
        add(i===0?'pink':'fern',x,y,z,i===0?step*1.08:step*1.38)
      }
    }
    switch(p.asset){
      case 'petopia-triple-arch':
        for(const side of [-1,1]){
          for(const v of [-1.03,1.03])flowers(p.x+side*3.61,.69,p.z+v,.82,true)
          for(const [u,y] of [[3.22,4.95],[2.94,5.41],[2.61,5.81],[2.21,6.17],[1.77,6.46],[1.29,6.68],[.79,6.84]]){
            add(u>2?'lilac':'pink',p.x+side*u,y-.06,p.z,.57)
          }
        }
        break
      case 'garden-seat':
        fixtures.bench(p.x,0,p.z,p.angle,p.x>0?1:-1)
        break
      case 'flowering-tree':{
        const turn=Math.atan2(p.x,p.z)/(2*Math.PI)
        const [kind,scale]=rimTrees[Math.floor(((turn+1)%1)*rimTrees.length)]
        add(kind,p.x,.42,p.z,scale)
        for(let k=0;k<10;k++){
          const a=k*Math.PI/5
          add(k%5?'fern':'camellia',p.x+1.34*Math.sin(a),.44,p.z+1.34*Math.cos(a),k%5?1.18:.49)
        }
        break
      }
      case 'rose-parterre':
        for(let i=-5;i<=5;i++){
          const [x,z]=at(i*.74,0)
          if(Math.abs(i)===3)add('botanical/abelia',x,.29,z,1.03)
          else if(i===0)add('botanical/spirea',x,.29,z,.83)
          else add(i%2?'pink':'camellia',x,.29,z,i%2?.86:.61)
          for(const side of [-1,1]){
            const [a,b]=at(i*.74,side*.72*Math.sqrt(1-(i/6)**2))
            if(Math.abs(i)===2)add(side<0?'botanical/heuchera':'botanical/astilbe',a,.29,b,side<0?.43:.58)
            else if(i%3===0)add('botanical/maidenhair',a,.29,b,.46)
            else add('lavender',a,.29,b,.92)
          }
        }
        break
      case 'water-garden':
        // Top of the water cylinder is .455 + .055/2. Leave the central jets
        // clear and turn the flowers toward opposite banks of each basin.
        for(const side of [-1,1]){
          const [x,z]=at(side*1.91,side*.22)
          add(side<0?'botanical/white-lily':'botanical/pink-lily',x,.483,z,1.22,p.angle+side*.69)
          for(const [u,v,spread] of [[2.8,-.33,.79],[1.35,-.66,.84],[1.24,.93,.72]]){
            const [a,b]=at(side*u,side*v)
            add('botanical/pads',a,.483,b,spread)
          }
        }
        break
      case 'paw-armillary':
        for(let i=0;i<36;i++){
          const a=.8+i*(2*Math.PI-1.6)/35
          flowers(Math.sin(a)*4.45,.972,Math.cos(a)*4.45,1.04,i%9<4)
        }
        break
      case 'tailor-shop':case 'accessory-shop':box(-2.15,2.45,.455,.39);break
      case 'carrier-boutique':for(const u of [-2.06,2.06])box(u,2.4,.63,.53);break
      case 'visitor-kiosk':{
        box(-1.91,2.49,.63,.53)
        const [x,z]=at(1.67,-1.36)
        add('fern',x,2.49,z,.65)
        break
      }
      case 'grooming-salon':for(const u of [-1.92,.42])box(u,2.23,1.01,.31);break
    }
  }
  for(const {x,z} of crescentTrees){
    if(Math.abs(x)>10)add('botanical/zelkova',x,-.043,z,z>0?6.37:7.14)
    else if(z>0)add('botanical/cherry',x,-.104,z,x<0?5.55:5.2,x<0?.24:2.91)
    else add('magnolia',x,-.032,z,1.38)
    // Follow the curved strip of turf, keeping the lower edge inside its curb.
    const angle=Math.atan2(z,x)
    for(const [k,da] of [-.061,-.024,.018,.059].entries()){
      const a=angle+da,r=k%2?14.36:14.29
      add(k%3?'botanical/maidenhair':'lilac',Math.cos(a)*r,.017,Math.sin(a)*r,k%3?.57:.68)
      add('tuft',Math.cos(a)*13.95,.021,Math.sin(a)*13.95,.8,a,0xb8d69d)
      for(const da of [-.007,.006]){
        const t=a+da
        add('botanical/grass',Math.cos(t)*13.57,.023,Math.sin(t)*13.57,.16+.045*(1+Math.sin(t*55)))
      }
    }
  }
  for(let q=0;q<4;q++){
    for(let j=0;j<4;j++){
      const a=q*Math.PI/2+.46+.215*j
      for(let k=-1;k<=1;k++){
        const t=a+k*.052
        const x=14*Math.cos(t),z=14*Math.sin(t)
        if(Math.min(Math.abs(x),Math.abs(z))<7.5){
          // Low, light flowers over dark foliage at the feet of the new trees.
          const r=k===0?13.62:14.05
          add(k===0?'botanical/heuchera':'botanical/astilbe',r*Math.cos(t),.024,r*Math.sin(t),k===0?.5:.73)
        }else if(j===1&&k===0)add('botanical/spirea',x,.025,z,.71)
        else if(j===2&&k===0)add('botanical/boxwood',x,.025,z,.98)
        else add(k===0?'pink':'azalea',x,.025,z,k===0?.82:.61)
      }
    }
    // Four tree wells per quadrant. Leave the road gaps between quadrants open.
    for(let gap=1;gap<=3;gap++){
      const mid=q*Math.PI/2+gap*Math.PI/8
      for(let i=-4;i<=4;i++){
        const a=mid+i/34.25
        add('boxwood',34.25*Math.cos(a),-.01,34.25*Math.sin(a),1,-a,0xe1efc3)
        if(Math.abs(i)<=2){
          const r=35.18
          add('boxwood',r*Math.cos(a),-.012,r*Math.sin(a),1,-a,0xe1efc3)
        }
      }
      for(const sign of [-1,1]){
        const a=mid+sign*2.9/33.32
        add(gap===2?'pink':'azalea',33.32*Math.cos(a),.026,33.32*Math.sin(a),.68)
      }
    }
  }

  // The two inlaid borders follow each radial walk.
  for(const [name,yaw,start,end] of [
    ['gate',0,30,7.6],['north',0,-8,-33],
    ['west',Math.PI/2,-8,-33],['east',-Math.PI/2,-8,-33]
  ] as const){
    const walk=w.group('Plaza inlay / '+name,w.root)
    walk.rotation.y=yaw
    const y=.016 // top face of the radial flags
    companionPath(w,walk,[[0,y,start],[0,y,(start+end)/2],[0,y,end]],4.6,0)
  }
  w.finish()
  garden.finish(changed)
  return w
}
