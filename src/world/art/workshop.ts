import { sitePath } from '../../site-path'
import * as THREE from 'three'

export type Point = [number, number, number]
export type Paint = number | string
type Instance = { matrix: THREE.Matrix4; color: THREE.Color }

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function surfaceTexture(kind: 'turf' | 'stone' | 'cliff') {
  const canvas = document.createElement('canvas')
  const size = 256
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const rng = randomSequence(kind === 'turf' ? 71 : 52)
  ctx.fillStyle = kind === 'cliff' ? '#cec8ba' : '#deded8'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 6600; i++) {
    const x = rng() * size
    const y = rng() * size
    const shade = rng() > .53 ? 255 : 35
    ctx.strokeStyle = 'rgba(' + [shade, shade, shade, .04 + rng() * .13].join(',') + ')'
    ctx.lineWidth = .4 + rng() * (kind === 'cliff' ? 4 : 1.4)
    ctx.beginPath()
    ctx.moveTo(x, y)
    if (kind === 'turf') ctx.lineTo(x + rng() * 3 - 1, y - 1 - rng() * 4)
    else ctx.lineTo(x + rng() * (kind === 'cliff' ? 15 : 3), y + rng() * 2)
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

function rippleTexture() {
  const c=document.createElement('canvas'); c.width=c.height=256
  const ctx=c.getContext('2d')!, pixels=ctx.createImageData(256,256)
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const a=x/256*Math.PI*2,b=y/256*Math.PI*2
    const t=.5+.5*Math.sin(4*a+6*b+1.3*Math.sin(5*b+a)+.86*Math.cos(6*a-3*b))
    const s=.5+.5*Math.sin(6*a-3*b+.89*Math.cos(4*a+3*b))
    const light=.36*t+.20*s+.40*Math.pow(t*s,4)
    const idx=(y*256+x)*4
    pixels.data[idx]=105+103*light
    pixels.data[idx+1]=165+66*light
    pixels.data[idx+2]=163+64*light
    pixels.data[idx+3]=255
  }
  ctx.putImageData(pixels,0,0)
  const tex=new THREE.CanvasTexture(c)
  tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping
  tex.anisotropy=4;tex.repeat.set(2.8,2.8);return tex
}

export class Workshop {
  readonly root = new THREE.Group()
  readonly materials = new Set<THREE.Material>()
  readonly geometries = new Set<THREE.BufferGeometry>()
  readonly textures = new Set<THREE.Texture>()
  readonly rng = randomSequence(27182)
  readonly box = this.geometry(new THREE.BoxGeometry(1, 1, 1))
  readonly tube = this.geometry(new THREE.CylinderGeometry(.5, .5, 1, 16))
  readonly disc = this.geometry(new THREE.CylinderGeometry(.5, .5, 1, 48))
  readonly orb = this.geometry(new THREE.SphereGeometry(.5, 14, 10))
  readonly torus = this.geometry(new THREE.TorusGeometry(1, .038, 8, 64))
  readonly ripples=this.texture(rippleTexture())
  readonly water=this.material(new THREE.MeshPhysicalMaterial({map:this.ripples,bumpMap:this.ripples,bumpScale:.027,
    roughness:.23,metalness:.16,clearcoat:.7,clearcoatRoughness:.22}))
  readonly rough = this.material(new THREE.MeshStandardMaterial({roughness: .94}))
  readonly stone = this.material(new THREE.MeshStandardMaterial({
    map: this.texture(surfaceTexture('stone')), roughness: .86,
  }))
  private grassMap(name:string,albedo:boolean) {
    const tex=this.texture(new THREE.TextureLoader().load(sitePath(`assets/grass/${name}.webp`)))
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping
    if(albedo)tex.colorSpace=THREE.SRGBColorSpace
    tex.anisotropy=8
    return tex
  }
  readonly grass = this.material(new THREE.MeshStandardMaterial({
    map:this.grassMap('meadow',true),bumpMap:this.grassMap('blades',false),bumpScale:.014,roughness:.94,
  }))
  readonly cliff = this.material(new THREE.MeshStandardMaterial({
    map: this.texture(surfaceTexture('cliff')), roughness: 1, vertexColors: true,
  }))
  readonly brass = this.material(new THREE.MeshStandardMaterial({
    roughness: .34, metalness: .42,
  }))
  readonly leaf = this.material(new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, vertexColors: true, roughness: .93,
  }))
  private batches = new Map<THREE.Group, Map<string, {
    geo: THREE.BufferGeometry; mat: THREE.Material; instances: Instance[]; shadow: boolean
  }>>()
  private stamp = new THREE.Object3D()

  geometry<T extends THREE.BufferGeometry>(g: T): T { this.geometries.add(g); return g }
  material<T extends THREE.Material>(m: T): T { this.materials.add(m); return m }
  texture<T extends THREE.Texture>(t: T): T { this.textures.add(t); return t }

  group(name: string, parent = this.root) {
    const group = new THREE.Group()
    group.name = name
    parent.add(group)
    return group
  }
  put(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, color: Paint,
    pos: Point, scale: Point, rotation: Point = [0, 0, 0], shadow = true) {
    this.stamp.position.set(...pos)
    this.stamp.scale.set(...scale)
    this.stamp.rotation.set(...rotation)
    this.stamp.updateMatrix()
    this.batch(group, geo, mat, color, shadow)
  }
  private batch(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, color: Paint, shadow: boolean) {
    let batches = this.batches.get(group)
    if (!batches) { batches = new Map(); this.batches.set(group, batches) }
    const key = geo.uuid + mat.uuid + shadow
    let batch = batches.get(key)
    if (!batch) { batch = { geo, mat, instances: [], shadow }; batches.set(key, batch) }
    batch.instances.push({ matrix: this.stamp.matrix.clone(), color: new THREE.Color(color) })
  }
  beam(group: THREE.Group, a: Point, b: Point, diameter: number, mat: THREE.Material, color: Paint) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b)
    const direction = end.clone().sub(start)
    this.stamp.position.copy(start).lerp(end, .5)
    this.stamp.scale.set(diameter, direction.length(), diameter)
    this.stamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    this.stamp.updateMatrix()
    this.batch(group, this.tube, mat, color, true)
  }
  finish() {
    for (const [group, batches] of this.batches) for (const b of batches.values()) {
      const mesh = new THREE.InstancedMesh(b.geo, b.mat, b.instances.length)
      b.instances.forEach((v, i) => { mesh.setMatrixAt(i, v.matrix); mesh.setColorAt(i, v.color) })
      mesh.computeBoundingSphere()
      mesh.castShadow = b.shadow
      mesh.receiveShadow = b.mat.userData.receiveShadow !== false
      group.add(mesh)
    }
    this.batches.clear()
  }
  dispose() {
    this.root.removeFromParent()
    this.root.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose() })
    this.geometries.forEach(g => g.dispose())
    this.materials.forEach(m => m.dispose())
    this.textures.forEach(t => t.dispose())
    this.root.clear()
  }
}

export function buffered(positions: number[], indices: number[], colors?: number[], uvs?: number[]) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  if (colors) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  if (uvs) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
