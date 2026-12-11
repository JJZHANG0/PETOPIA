import { sitePath } from '../../site-path'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { randomSequence, type Point } from './workshop'

export type Finish = 'stone' | 'ceramic' | 'metal' | 'glass' | 'pane' | 'flower'
export type Profile = [number, number][]
type Bucket = { geometry: T.BufferGeometry; material: T.Material }

/** Limestone pores and buff patches are shared by every cut block. Unlit colour is
 * kept neutral so mortar, weathered corners and fresh edges can each be tinted. */
function limestone() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!, rng = randomSequence(993)
  const im = ctx.createImageData(256, 256)
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const a = x * Math.PI / 128, b = y * Math.PI / 128
    const m = 241 + 2 * Math.sin(a * 2 + Math.sin(b * 4)) + 2 * Math.cos(b * 3 + Math.cos(a * 4)) + (rng() - .5) * 9
    im.data.set([m, m, m, 255], (y * 256 + x) * 4)
  }
  ctx.putImageData(im, 0, 0)
  for (let i = 0; i < 580; i++) {
    const x = rng() * 256, y = rng() * 256, r = .3 + rng() ** 4 * 1.65
    ctx.fillStyle = 'rgba(137,116,105,0.38)'
    ctx.beginPath(); ctx.ellipse(x, y, r, r * .60, -.5, 0, 2 * Math.PI); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,245,0.64)'
    ctx.fillRect(x - r * .65, y + r * .48, r * 1.25, .55)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function memorialMaterials() {
  const grain = limestone()
  const pane = new T.TextureLoader().load(sitePath('assets/memorial/amber-paw-glass.webp'))
  pane.colorSpace = T.SRGBColorSpace; pane.anisotropy = 4
  const common = { vertexColors: true, roughness: .89 }
  return {
    stone: new T.MeshStandardMaterial({ ...common, map: grain, bumpMap: grain, bumpScale: .009 }),
    ceramic: new T.MeshStandardMaterial({ ...common, roughness: .78 }),
    metal: new T.MeshStandardMaterial({ ...common, metalness: .48, roughness: .42 }),
    glass: new T.MeshStandardMaterial({ ...common, emissive: '#ffb42b', emissiveIntensity: .88, roughness: .35 }),
    pane: new T.MeshBasicMaterial({ map: pane, toneMapped: false }),
    flower: new T.MeshStandardMaterial({ ...common, side: T.DoubleSide }),
  }
}
export type Palette = ReturnType<typeof memorialMaterials>

/** Merge per finish, preserving indices. All plotted copies share the same finished sculpture. */
export class Sculpture {
  private parts = new Map<Finish, T.BufferGeometry[]>()
  private ball: T.SphereGeometry
  private bead: T.SphereGeometry
  private transform = new T.Object3D()

  constructor(private materials: Palette, readonly distant = false) {
    this.ball = new T.SphereGeometry(1,distant?10:20,distant?7:14)
    this.bead = new T.SphereGeometry(1,distant?7:12,distant?5:8)
  }

  add(geometry: T.BufferGeometry, finish: Finish, tint: string, pos: Point = [0,0,0],
      size: Point = [1,1,1], rotation: Point = [0,0,0]) {
    this.transform.position.set(...pos)
    this.transform.scale.set(...size)
    this.transform.rotation.set(...rotation)
    this.transform.updateMatrix()
    const g = geometry.clone()
    g.applyMatrix4(this.transform.matrix)
    for (const key of Object.keys(g.attributes)) if (!['position','normal','uv','color'].includes(key)) g.deleteAttribute(key)
    const xyz = g.getAttribute('position'), c = new T.Color(tint)
    if (!g.index) g.setIndex(Array.from({ length: xyz.count }, (_, i) => i))
    if (!g.hasAttribute('normal')) g.computeVertexNormals()
    if (!g.hasAttribute('uv')) {
      const uv = new Float32Array(xyz.count * 2)
      for (let i = 0; i < xyz.count; i++) {
        uv[i * 2] = xyz.getX(i) * 1.7
        uv[i * 2 + 1] = (xyz.getY(i) + xyz.getZ(i) * .67) * 1.7
      }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2))
    }
    const color = g.getAttribute('color')
    if (color) {
      for (let i=0; i<color.count; i++) color.setXYZ(i, color.getX(i)*c.r, color.getY(i)*c.g, color.getZ(i)*c.b)
    } else {
      const rgb = new Float32Array(xyz.count * 3)
      for (let i = 0; i < xyz.count; i++) c.toArray(rgb, i * 3)
      g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    const parts = this.parts.get(finish) ?? []
    parts.push(g)
    this.parts.set(finish, parts)
  }

  oval(f: Finish, c: string, p: Point, scale: Point, rot: Point = [0,0,0]) {
    this.add(Math.max(...scale)<.075?this.bead:this.ball, f, c, p, scale, rot)
  }

  box(f: Finish, c: string, p: Point, width: number, height: number, depth: number, bevel: number) {
    const g = new RoundedBoxGeometry(width, height, depth, this.distant ? 1 : 2, bevel)
    this.add(g, f, c, p)
    g.dispose()
  }

  shape(path: T.Shape, f: Finish, c: string, p: Point, depth: number, bevel: number,
        scale: Point = [1,1,1], rot: Point = [0,0,0]) {
    const g = new T.ExtrudeGeometry(path, { depth, bevelEnabled: bevel > 0, bevelSize: bevel,
      bevelThickness: bevel, bevelSegments: this.distant ? 1 : 2, curveSegments: this.distant ? 4 : 8, steps: 1 })
    this.add(g, f, c, p, scale, rot); g.dispose()
  }

  sweep(points: Point[], radii: number[], f: Finish, c: string, steps = 15, sides = 8) {
    if(this.distant) {
      steps=Math.max(2,Math.ceil(steps*.55))
      sides=Math.max(4,Math.ceil(sides*.6))
    }
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    const frame = curve.computeFrenetFrames(steps, false)
    const xyz: number[] = [], idx: number[] = []
    const p = new T.Vector3()
    for (let i=0; i<=steps; i++) {
      const t=i/steps, k=t*(radii.length-1), lo=Math.floor(k)
      const radius=T.MathUtils.lerp(radii[lo], radii[Math.min(radii.length-1,lo+1)], k-lo)
      const center=curve.getPointAt(t)
      for (let j=0;j<sides;j++) {
        const a = j*2*Math.PI/sides
        p.copy(center).addScaledVector(frame.normals[i], radius*Math.cos(a)).addScaledVector(frame.binormals[i],radius*Math.sin(a))
        xyz.push(p.x,p.y,p.z)
        if (i) {
          const u=(i-1)*sides+j, v=(i-1)*sides+(j+1)%sides
          idx.push(u,v,u+sides,v,v+sides,u+sides)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3)); g.setIndex(idx); g.computeVertexNormals()
    this.add(g, f, c); g.dispose()
  }

  finish(): Bucket[] {
    this.ball.dispose(); this.bead.dispose()
    return Array.from(this.parts, ([key, pieces]) => {
      const geometry = mergeGeometries(pieces, false)!
      pieces.forEach(piece => piece.dispose())
      return { geometry, material: this.materials[key] }
    })
  }
}

export function polygon(points: Profile) {
  const s = new T.Shape(points.map(p => new T.Vector2(...p)))
  s.closePath()
  return s
}

export function roundedRect(w: number, h: number, r: number) {
  const x=w/2, y=h/2, s=new T.Shape()
  s.moveTo(-x+r,-y); s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,-y+r)
  s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y)
  s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r)
  s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y)
  return s
}
