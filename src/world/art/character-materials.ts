import * as T from 'three'

const samples = 128
const period = Math.PI * 2

// Tileable height fields for the small surface relief visible in character close-ups.
function makeRelief(surface: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = samples
  const context = canvas.getContext('2d')!
  const pixels = context.createImageData(samples, samples)
  function height(x: number, y: number) {
    const u = x / samples * period, v = y / samples * period
    if (surface === 'Rib knit') {
      const stitch = 8 * u + .9 * Math.sin(12 * v)
      return 1.7 * Math.cos(stitch) + .55 * Math.cos(12 * v) * Math.sin(stitch)
    }
    if (surface === 'Saddle leather') {
      return .65 * Math.sin(5*u + 2.1*Math.sin(7*v)) + .38 * Math.cos(11*v + 3*Math.sin(9*u))
        + .28 * Math.sin(19*u + 15*v + Math.cos(6*v))
    }
    const over = Math.cos(7*u) * Math.cos(7*v)
    return .65 * (1 + over) * Math.cos(14*u) + .65 * (1 - over) * Math.cos(14*v)
  }
  for (let y = 0; y < samples; y++) for (let x = 0; x < samples; x++) {
    const dx = (height(x-1,y) - height(x+1,y)) * .42
    const dy = (height(x,y+1) - height(x,y-1)) * .42
    const length = Math.hypot(dx,dy,1)
    const offset = 4 * (y * samples + x)
    pixels.data[offset] = 127.5 * (1 + dx / length)
    pixels.data[offset+1] = 127.5 * (1 + dy / length)
    pixels.data[offset+2] = 127.5 * (1 + 1 / length)
    pixels.data[offset+3] = 255
  }
  context.putImageData(pixels,0,0)
  const texture = new T.CanvasTexture(canvas)
  texture.name = surface + ' relief'
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

export function prepareCharacterSurface(geometry: T.BufferGeometry, material: T.MeshStandardMaterial) {
  const points = geometry.getAttribute('position')
  const uv = new Float32Array(points.count * 2)
  const surface = material.name
  if (['Woven cloth', 'Saddle leather', 'Rib knit'].includes(surface)) {
    if (!material.normalMap) {
      material.normalMap = makeRelief(surface)
      material.normalScale.setScalar(surface === 'Rib knit' ? .55 : .36)
    }
    // Authoring pieces are unindexed triangles in the shared rest pose. Project
    // each face along its dominant axis to preserve grain density across pieces.
    const normal = geometry.getAttribute('normal')
    const density = surface === 'Saddle leather' ? 18 : 12
    for (let i = 0; i < points.count; i += 3) {
      const nx = Math.abs(normal.getX(i) + normal.getX(i+1) + normal.getX(i+2))
      const ny = Math.abs(normal.getY(i) + normal.getY(i+1) + normal.getY(i+2))
      const nz = Math.abs(normal.getZ(i) + normal.getZ(i+1) + normal.getZ(i+2))
      for (let j = i; j < i+3; j++) {
        uv[j*2] = density * (nx > nz && nx > ny ? points.getZ(j) : points.getX(j))
        uv[j*2+1] = density * (ny > nz && ny > nx ? points.getZ(j) : points.getY(j))
      }
    }
  } else if (geometry.hasAttribute('uv')) {
    return
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv,2))
}

// Short-range ambient occlusion in the shared rest pose keeps creases, hair
// roots, the hat band and stitched seams readable outside the studio lighting.
export function bakeCharacterOcclusion(geometry:T.BufferGeometry) {
  const pos=geometry.getAttribute('position'), normals=geometry.getAttribute('normal')
  const colors=geometry.getAttribute('color'), indices=geometry.getIndex()!
  geometry.computeBoundingBox()
  const box=geometry.boundingBox!.clone().expandByScalar(.14)
  const cell=.008
  const nx=Math.ceil((box.max.x-box.min.x)/cell)+1
  const ny=Math.ceil((box.max.y-box.min.y)/cell)+1
  const nz=Math.ceil((box.max.z-box.min.z)/cell)+1
  const cells=new Uint8Array(nx*ny*nz)
  const address=(x:number,y:number,z:number)=>
    Math.floor((x-box.min.x)/cell)+nx*(Math.floor((y-box.min.y)/cell)+ny*Math.floor((z-box.min.z)/cell))
  const a=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3()
  for(let i=0;i<indices.count;i+=3) {
    a.fromBufferAttribute(pos,indices.getX(i))
    ab.fromBufferAttribute(pos,indices.getX(i+1)).sub(a)
    ac.fromBufferAttribute(pos,indices.getX(i+2)).sub(a)
    const steps=Math.max(1,Math.ceil(Math.max(ab.length(),ac.length(),ab.distanceTo(ac))/(cell*.64)))
    for(let j=0;j<=steps;j++)for(let k=0;k<=steps-j;k++) {
      const u=j/steps,v=k/steps
      cells[address(a.x+u*ab.x+v*ac.x,a.y+u*ab.y+v*ac.y,a.z+u*ab.z+v*ac.z)]=1
    }
  }
  const direction=new T.Vector3(),normal=new T.Vector3(),up=new T.Vector3(),tangent=new T.Vector3(),bitangent=new T.Vector3()
  const samples=16
  const rays=Array.from({length:samples},(_,i)=>{
    const z=Math.sqrt((i+.5)/samples),r=Math.sqrt(1-z*z),angle=i*2.399963
    return [r*Math.cos(angle),r*Math.sin(angle),z]
  })
  for(let i=0;i<pos.count;i++){
    a.fromBufferAttribute(pos,i)
    normal.fromBufferAttribute(normals,i).normalize()
    up.set(0,Math.abs(normal.y)<.85?1:0,Math.abs(normal.y)<.85?0:1)
    tangent.crossVectors(up,normal).normalize()
    bitangent.crossVectors(normal,tangent)
    a.addScaledVector(normal,cell*1.4)
    let occlusion=0
    for(const [u,v,w] of rays) {
      direction.copy(normal).multiplyScalar(w).addScaledVector(tangent,u).addScaledVector(bitangent,v)
      for(let step=1;step<=12;step++) {
        const d=step*cell
        if(cells[address(a.x+d*direction.x,a.y+d*direction.y,a.z+d*direction.z)]) {
          occlusion+=(13-step)/12
          break
        }
      }
    }
    const factor=1-.35*occlusion/samples
    colors.setXYZ(i,colors.getX(i)*factor,colors.getY(i)*factor,colors.getZ(i)*factor)
  }
}
