import { sitePath } from '../site-path'
import * as T from 'three'

export function skyTexture(name:'day'|'dusk') {
  const texture=new T.TextureLoader().load(sitePath(`assets/sky/${name}.webp`))
  texture.mapping=T.EquirectangularReflectionMapping
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

// Layered cloud banks below the islands give the waterfalls a visible destination.
export function cloudBanks() {
  const group = new T.Group()
  let seed = 4133
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296 }
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < 78; i++) {
    const a = random() * Math.PI * 2, r = Math.sqrt(random())
    const x = 128 + 91 * Math.cos(a) * r, y = 67 + 23 * Math.sin(a) * r
    const size = 11 + random() * 23
    const grad = ctx.createRadialGradient(x, y, 0, x, y, size)
    grad.addColorStop(0, 'rgba(250,252,247,.31)')
    grad.addColorStop(.5, 'rgba(242,249,248,.19)')
    grad.addColorStop(1, 'rgba(229,241,244,0)')
    ctx.fillStyle = grad
    ctx.fillRect(x - size, y - size, size * 2, size * 2)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.84, depthWrite: false, side: T.DoubleSide, toneMapped: false })
  mat.forceSinglePass = true
  const geo = new T.PlaneGeometry(1, 1)
  const banks = new T.InstancedMesh(geo, mat, 44)
  const cloud = new T.Object3D()
  for (let i = 0; i < banks.count; i++) {
    const angle = i * 2.39996, radius = 29 + random() * 87
    cloud.position.set(Math.cos(angle) * radius, -6 - random() * 12, Math.sin(angle) * radius)
    cloud.rotation.y = Math.PI / 2 - angle
    cloud.scale.set(21 + random() * 30, 7 + random() * 7, 1)
    cloud.updateMatrix()
    banks.setMatrixAt(i, cloud.matrix)
  }
  group.add(banks)
  return group
}

// Store radiance in half floats so polished bronze can reflect a sun much brighter
// than the visible sky. The displayed panorama is kept in the display colour space.
export function skyLight(twilight:boolean) {
  const width=384,height=192,data=new Uint16Array(width*height*4)
  const direction=new T.Vector3(22,25,-17).normalize()
  const zenith=new T.Color(twilight?0x474886:0x7eacdf)
  const horizon=new T.Color(twilight?0xe4ab9c:0xe9ebdf)
  const terrain=new T.Color(twilight?0x37384b:0x787653)
  const col=new T.Color()
  for(let j=0;j<height;j++)for(let i=0;i<width;i++) {
    const u=(i+.5)/width,v=(j+.5)/height,lon=(u-.5)*2*Math.PI,lat=(v-.5)*Math.PI
    const y=Math.sin(lat),x=Math.cos(lat)*Math.cos(lon),z=Math.cos(lat)*Math.sin(lon)
    const rim=.05+.033*Math.sin(lon*5)+.028*Math.cos(lon*11)
    col.copy(y>rim?horizon:terrain)
    if(y>rim)col.lerp(zenith,Math.min(1,Math.pow(Math.max(0,y-rim),.51)))
    const cosine=Math.max(0,x*direction.x+y*direction.y+z*direction.z)
    const shine=(twilight?5:36)*Math.pow(cosine,760)+(twilight?.5:3.1)*Math.pow(cosine,66)
    const k=(j*width+i)*4
    data[k]=T.DataUtils.toHalfFloat(col.r+shine)
    data[k+1]=T.DataUtils.toHalfFloat(col.g+shine*.81)
    data[k+2]=T.DataUtils.toHalfFloat(col.b+shine*.54)
    data[k+3]=T.DataUtils.toHalfFloat(1)
  }
  const tex=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType)
  tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true
  return tex
}
