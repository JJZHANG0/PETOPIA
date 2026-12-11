import * as T from 'three'
import { buffered } from './art/workshop'
import { memorialMaterials, roundedRect } from './art/memorialSculpt'
import { monument, tagCenterY, tagFaceZ, type Animal } from './art/memorialStone'
import { companion } from './art/memorialCompanion'
import type { Plot } from '../types'

function carvingFor(p: Plot): Animal {
  const species = p.memorial!.species
  if (/犬|狗|dog|retriever/i.test(species)) return p.memorial!.isExample || /柴|柯基|尖嘴|corgi|shiba/i.test(species) ? 'puppy' : 'dog'
  if (/猫|cat/i.test(species)) return 'cat'
  if (/兔|rabbit/i.test(species)) return 'rabbit'
  if (/鸟|bird/i.test(species)) return 'bird'
  if (/鱼|魚|fish|koi/i.test(species)) return 'fish'
  return 'flower'
}

// Solid stone-coloured dashes keep their width when the full lawn is in view.
// The footprint below them handles clicks between dashes and inside the plus.
function groundMark(selected: boolean) {
  const side = selected ? 2.49 : 1.92
  const path = roundedRect(side, side, selected ? .35 : .30)
  const width = selected ? .046 : .055
  const pieces = selected ? 1 : 28
  const vertices: number[] = [], indices: number[] = []
  function ribbon(start: number, end: number, segments: number) {
    for (let i=0;i<=segments;i++) {
      const t=T.MathUtils.lerp(start,end,i/segments), p=path.getPointAt(t), tan=path.getTangentAt(t)
      const dx=-tan.y*width/2, dz=tan.x*width/2, k=vertices.length/3
      vertices.push(p.x+dx,0,p.y+dz,p.x-dx,0,p.y-dz)
      if(i) indices.push(k-2,k,k-1,k-1,k,k+1)
    }
  }
  for(let i=0;i<pieces;i++)ribbon(i/pieces,(i+(selected?1:.70))/pieces,selected?100:6)
  if(!selected) {
    // Single plus-shaped polygon avoids a doubled seam across the middle.
    const plus=new T.Shape(), arm=.265, r=.045
    const points=[[-r,-arm],[r,-arm],[r,-r],[arm,-r],[arm,r],[r,r],[r,arm],[-r,arm],[-r,r],[-arm,r],[-arm,-r],[-r,-r]]
    plus.moveTo(...points[0] as [number,number])
    for(const [x,y] of points.slice(1))plus.lineTo(x,y)
    plus.closePath()
    const mark=new T.ShapeGeometry(plus).rotateX(-Math.PI/2), p=mark.getAttribute('position'), k=vertices.length/3
    for(let i=0;i<p.count;i++)vertices.push(p.getX(i),p.getY(i),p.getZ(i))
    for(const i of mark.index!.array)indices.push(i+k)
    mark.dispose()
  }
  const geometry=buffered(vertices,indices)
  const material=new T.MeshBasicMaterial({color:selected?'#ffd179':'#fff1c7',side:T.DoubleSide,toneMapped:false})
  return {geometry,material}
}

function inscriptions(plots: Plot[]) {
  const tileW = 320, tileH = 112, columns = Math.min(4, plots.length), rows = Math.ceil(plots.length / columns)
  const canvas = document.createElement('canvas')
  canvas.width = columns * tileW
  canvas.height = rows * tileH
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = 'bold 104px "Songti SC", "Noto Serif CJK SC", serif'
  const vertex: number[] = [], indices: number[] = [], uv: number[] = []
  plots.forEach((p,i) => {
    const tx=i%columns*tileW, ty=Math.floor(i/columns)*tileH
    const name=p.memorial!.name, cx=tx+tileW/2, cy=ty+tileH*.55
    ctx.fillStyle='#fff0c4'; ctx.fillText(name,cx,cy+3,tileW-12)
    ctx.fillStyle='#59381f'; ctx.fillText(name,cx,cy,tileW-12)
    const first=vertex.length/3
    for(const [x,y] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]) {
      vertex.push(p.x+x*.424,p.y+tagCenterY+y*.154,p.z+tagFaceZ+.005)
      uv.push((tx+(x+.5)*tileW)/canvas.width,1-(ty+(.5-y)*tileH)/canvas.height)
    }
    indices.push(first,first+1,first+2,first,first+2,first+3)
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8
  return new T.Mesh(buffered(vertex, indices, undefined, uv),
    new T.MeshBasicMaterial({ map, alphaTest: .3, depthWrite: false, toneMapped: false }))
}

export function buildPlots(data: Plot[]) {
  const group = new T.Group()
  group.name = 'Memorial plots'
  const instances = new Map<T.Object3D, Plot[]>()
  const transform = new T.Matrix4()
  function instance(geo: T.BufferGeometry, mat: T.Material, plots: Plot[], height: number, castShadow: boolean) {
    const mesh = new T.InstancedMesh(geo, mat, plots.length)
    plots.forEach((p,i) => mesh.setMatrixAt(i, transform.makeTranslation(p.x,p.y+height,p.z)))
    mesh.computeBoundingSphere()
    mesh.castShadow = castShadow; mesh.receiveShadow = castShadow
    instances.set(mesh,plots); group.add(mesh)
    return mesh
  }
  const floor = (w: number) => new T.PlaneGeometry(w,w).rotateX(-Math.PI/2)
  // This raycast surface covers every cell, even the unpainted middle of a vacant plot.
  const hit = instance(floor(2.79), new T.MeshBasicMaterial({ visible: false }), data, .009, false)
  hit.name = 'Plot picking footprint'
  const vacant = data.filter(p=>!p.memorial), occupied = data.filter(p=>p.memorial)
  let vacancies:T.InstancedMesh|undefined
  if(vacant.length) {
    const mark=groundMark(false)
    vacancies=instance(mark.geometry,mark.material,vacant,.024,false)
  }
  const updateDetail: ((plot?: Plot) => void)[] = []
  let names: T.Mesh | undefined
  if (occupied.length) {
    const materials = memorialMaterials()
    // A populated garden keeps the same silhouettes at lawn scale. On selection
    // only the inspected monument switches to the full carving and petal meshes.
    function sculptures(subset:Plot[], build:(distant:boolean)=>ReturnType<typeof monument>) {
      const dense=occupied.length>3
      const garden=build(dense).map(part=>instance(part.geometry,part.material,subset,0,true))
      if(!dense)return
      const detailed=build(false).map(part=>instance(part.geometry,part.material,[subset[0]],0,true))
      detailed.forEach(mesh=>{mesh.count=0;mesh.visible=false;instances.set(mesh,[])})
      function assign(mesh:T.InstancedMesh,cells:Plot[]) {
        mesh.count=cells.length;mesh.visible=!!cells.length
        cells.forEach((p,i)=>mesh.setMatrixAt(i,transform.makeTranslation(p.x,p.y,p.z)))
        mesh.instanceMatrix.needsUpdate=true
        mesh.computeBoundingSphere();instances.set(mesh,cells)
      }
      let previous:Plot|undefined
      updateDetail.push(selected=>{
        const focus=subset.find(p=>p.id===selected?.id)
        if(focus===previous)return
        previous=focus
        const gardenCells=focus?subset.filter(p=>p!==focus):subset
        garden.forEach(mesh=>assign(mesh,gardenCells))
        detailed.forEach(mesh=>assign(mesh,focus?[focus]:[]))
      })
    }
    sculptures(occupied,distant=>monument(materials,distant))
    const species = new Map<Animal,Plot[]>()
    for(const p of occupied){
      const animal=carvingFor(p), subset=species.get(animal) ?? []
      subset.push(p);species.set(animal,subset)
    }
    for(const [animal,subset] of species) {
      sculptures(subset,distant=>companion(animal,materials,distant))
    }
    names=inscriptions(occupied)
    group.add(names)
  }
  const selection=groundMark(true)
  const highlight = new T.Mesh(selection.geometry,selection.material)
  highlight.visible = false; group.add(highlight)
  return {
    group,
    identify(hit: T.Intersection): string | null {
      if(hit.object === names && hit.faceIndex != null) return occupied[Math.floor(hit.faceIndex/2)]?.id ?? null
      if(hit.instanceId === undefined) return null
      return instances.get(hit.object)?.[hit.instanceId]?.id ?? null
    },
    select(plot?: Plot) {
      updateDetail.forEach(update=>update(plot))
      if(vacancies)vacancies.visible=!plot?.memorial
      highlight.visible = Boolean(plot && !plot.memorial)
      if(plot) highlight.position.set(plot.x,plot.y+.027,plot.z)
    },
  }
}

export function releaseTree(group: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>(), materials = new Set<T.Material>(), textures = new Set<T.Texture>()
  const skeletons = new Set<T.Skeleton>()
  group.traverse(object => {
    if (!(object instanceof T.Mesh)) return
    if (object instanceof T.SkinnedMesh) skeletons.add(object.skeleton)
    geometries.add(object.geometry)
    for (const material of [object.material].flat()) {
      materials.add(material)
      for (const value of Object.values(material)) {
        if (value instanceof T.Texture) textures.add(value)
      }
    }
    if (object instanceof T.InstancedMesh) object.dispose()
  })
  skeletons.forEach(skeleton => skeleton.dispose())
  textures.forEach(t => t.dispose())
  materials.forEach(m => m.dispose())
  geometries.forEach(g => g.dispose())
  group.removeFromParent()
}
