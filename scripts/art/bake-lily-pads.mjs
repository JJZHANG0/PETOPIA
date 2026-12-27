// Run with Node 24 from the project root. The original Flora V3 study stays intact.
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

const tau = 2 * Math.PI
const { sin, cos, abs, max, min } = Math
const clamp = x => max(0, min(x, 1))
const size = 512
const texRadius = .47 * size

// A shared, indexed-colour PNG. Its radiating veins follow each leaf's UV fan.
// The palette keeps the veins warmer than the surrounding, mottled green blade.
function leafTexture() {
  const pixels = new Float32Array(size * size)
  const point = (angle, r) => [size / 2 + texRadius * r * sin(angle), size / 2 + texRadius * r * cos(angle)]
  function stroke(a, b, width, value) {
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const pad = Math.ceil(width + 1)
    for (let y = Math.floor(min(a[1], b[1])) - pad; y <= max(a[1], b[1]) + pad; y++) {
      for (let x = Math.floor(min(a[0], b[0])) - pad; x <= max(a[0], b[0]) + pad; x++) {
        const u = x + .5 - a[0], v = y + .5 - a[1]
        const t = clamp((u * dx + v * dy) / (dx * dx + dy * dy))
        const d = Math.hypot(u - dx * t, v - dy * t)
        const i = y * size + x
        pixels[i] = max(pixels[i], value * clamp(width + .55 - d))
      }
    }
  }
  for (let i = 0; i < 17; ++i) {
    const angle = (i + .5) * tau / 17 + .024 * sin(3.7 * i)
    const rib = r => angle + .037 * r * sin(3.2 * r + i * 1.8)
    let prev = point(0,0)
    for (let j = 1; j <= 40; ++j) {
      const r = j / 40, next = point(rib(r),r)
      stroke(prev, next, .94 - .79*r, .94 - .68*r)
      prev = next
    }
    for (const sign of [-1,1]) for (let j = 0; j < 5; ++j) {
      const start = .22 + j*.14 + .023 * sin(i*17 + j*6.4 + sign)
      prev = point(rib(start),start)
      for (let k = 1; k <= 12; ++k) {
        const t = k / 12
        const r = start + (.185 - .05*start + .029*sin(i*21+j)) * (1.35*t - .35*t*t)
        const a = rib(r) + sign * (.18*t*t + .019*sin(t*8 + i + j*17)*t)
        const next = point(a,r)
        stroke(prev,next,.43 - .16*t,.51 - .24*t)
        if (k === 5 || k === 9) stroke(next,point(a + sign*.047,min(1,r+.063)),.22,.20)
        prev = next
      }
    }
  }

  const scan = Buffer.alloc((size+1)*size)
  for (let y = 0; y < size; ++y) for (let x = 0; x < size; ++x) {
    const u = (x+.5-size/2)/texRadius, v = (y+.5-size/2)/texRadius
    const r = Math.hypot(u,v), a = Math.atan2(u,v)
    const marbling = sin(21*u+5*v)*cos(24*v+3*sin(7*u)) + .53*sin(63*u+5*sin(19*v))*cos(72*v) + .3*cos(132*v+3*sin(64*u))*sin(173*u)
    const ribbing = cos(17*a + .5*sin(4*r+a*5)) * (1-clamp(r*r))
    const core = .46*Math.exp(-11*r) + .48*Math.exp(-650*r*r)
    const pigment = .30 + .046*marbling - .035*ribbing + core + .06*r + .13*clamp((r-.978)/.022)
    const vein = pixels[y*size+x]
    scan[y*(size+1)+x+1] = Math.round(63*clamp(pigment + vein*.67))
  }
  const palette = Buffer.alloc(64*3)
  for (let i=0; i<64; i++) {
    const t = i/63
    palette.set([119 + 136*t, 146 + 109*t, 117 + 38*t], 3*i)
  }
  function chunk(type, data) {
    const result = Buffer.alloc(12+data.length)
    result.writeUInt32BE(data.length, 0)
    result.write(type, 4)
    data.copy(result,8)
    result.writeUInt32BE(crc32(result.subarray(4,-4)), result.length-4)
    return result
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size,0)
  header.writeUInt32BE(size,4)
  header.set([8,3],8)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('PLTE',palette),
    chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))])
}

const positions = [], colors = [], uv = [], indices = []
function vertex(x,y,z,color,u=.02,v=.02) {
  positions.push(x,y,z)
  colors.push(...color.toArray().map(c => Math.round(255*clamp(c))),255)
  uv.push(Math.round(65535*u),Math.round(65535*v))
  return positions.length/3 - 1
}

function petiole(x,y,z,phase,length) {
  const sides = 7, levels = 6
  const start = positions.length / 3
  for (let j = 0; j <= levels; ++j) {
    const t = j/levels
    const cx = x - .31*x*t*t + .018*sin(3.8*t)*cos(phase)
    const cz = z - .28*z*t*t + .013*sin(4.2*t)*sin(phase)
    const r = .0035 + .0019*(1-t)**9
    const tint = new T.Color(0xb2c75b).multiplyScalar(1-.40*t)
    for (let i = 0; i < sides; ++i) {
      const a = tau*i/sides
      vertex(cx + r*sin(a),y-length*t,cz + r*cos(a),tint)
      if (j) {
        const p = start+(j-1)*sides+i, q = start+(j-1)*sides+(i+1)%sides
        indices.push(p,p+sides,q, q,p+sides,q+sides)
      }
    }
  }
  const end = start + levels*sides
  for (let i=1; i<sides-1; i++) indices.push(start,start+i,start+i+1, end,end+i+1,end+i)
}

// x,z are the petiole attachments, not the centres of the slightly elliptical
// blades. The two lips of the sinus run all the way back to each attachment.
function pad({x,z,rx,rz,y,lift,yaw,gap,offset,phase,tint,length,tilt=0},above) {
  const segments = 42, rings = [.12,.42,.74,.934,1]
  const color = new T.Color(tint)
  function sample(r,i,under) {
    const t = i===0 ? 0 : i===segments ? 1 : (i-.57)/(segments-1.14)
    const a = gap + (tau-2*gap)*t
    const wave = sin(5*a+phase) + .58*cos(8*a-2*phase) + .32*sin(13*a+phase)
    const edge = i===0 || i===segments ? .967 : 1
    const extent = r * edge * (1 + .012*wave + .021*sin(3*a+phase))
    const u = rx * extent * sin(a)
    const v = rz * extent * (cos(a) - offset)
    const px = x+u*cos(yaw)+v*sin(yaw), pz = z-u*sin(yaw)+v*cos(yaw)
    const h = y + tilt*(px-x) + lift*(.20*r+.8*r*r) + rx*(.016*r*r*cos(a-phase) + .016*r**3*wave)
      + .0015*r*sin(a*17) - .0035*r**18 - (under ? .0032-.0013*r : 0)
    const c = color.clone().multiplyScalar(.90 + .10*r + .043*sin(3*a+phase)*r)
    if (under) c.lerp(new T.Color(0xd1cd77),.49)
    if (r===0) c.lerp(new T.Color(0xfffba2),.67)
    // Colour the small contact shadows even when instance shadows are disabled.
    if (!under) for (const other of above) {
      const dx = px-other.x, dz = pz-other.z
      const du = (dx*cos(other.yaw) - dz*sin(other.yaw)) / other.rx
      const dv = (dx*sin(other.yaw) + dz*cos(other.yaw)) / other.rz
      const overlap = clamp((1.14-Math.hypot(du,dv+other.offset))/.24)
      const blade = clamp((abs(Math.atan2(du,dv)) - other.gap*.4)/.27)
      c.multiplyScalar(1 - .43*overlap*blade)
    }
    return vertex(px,h,pz,c,.5 + .47*r*sin(a),.5 + .47*r*cos(a))
  }
  function surface(under) {
    const center = sample(0,0,under), first = [], last = []
    const tri = (a,b,c) => under ? indices.push(a,c,b) : indices.push(a,b,c)
    let inner
    for (const r of rings) {
      const row = Array.from({length:segments+1},(_,i)=>sample(r,i,under))
      for (let i = 0; i < segments; ++i) {
        tri(inner ? inner[i] : center,row[i],row[i+1])
        if (inner) tri(inner[i],row[i+1],inner[i+1])
      }
      first.push(row[0])
      last.push(row.at(-1))
      inner = row
    }
    return [center,...first,...inner.slice(1,-1),...last.reverse()]
  }
  // Split the thin rim from both faces so its normals do not flatten the curl.
  const edge = i => vertex(...positions.slice(3*i,3*i+3),color.clone().multiplyScalar(1.08),uv[i*2]/65535,uv[i*2+1]/65535)
  const upper = surface(false).map(edge), lower = surface(true).map(edge)
  for (let i = 0; i < upper.length; ++i) {
    const j = (i+1)%upper.length
    indices.push(upper[i],lower[i],upper[j], upper[j],lower[i],lower[j])
  }
  petiole(x,y-.001,z,phase,length)
}

// Back-to-front overlaps and the small raised juvenile leaf follow study 25.
const leaves = [
  {x:.22,z:.26,rx:.25,rz:.245,y:.0038,lift:.012,yaw:-.29,gap:.158,offset:.21,phase:.8,tint:0xabc957,length:.326},
  {x:-.177,z:.101,rx:.285,rz:.265,y:.006,lift:.024,yaw:.44,gap:.126,offset:.18,phase:1.9,tint:0x779b54,length:.294},
  {x:.204,z:-.164,rx:.252,rz:.242,y:.012,lift:.039,yaw:-.19,gap:.144,offset:.255,phase:2.7,tint:0x70934b,length:.344},
  {x:-.112,z:-.246,rx:.14,rz:.135,y:.042,lift:.021,yaw:.69,gap:.18,offset:.27,phase:4.3,tint:0xd3e768,length:.362,tilt:.065}
]
leaves.forEach((leaf,i)=>pad(leaf,leaves.slice(i+1)))

const geometry = new T.BufferGeometry()
geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
geometry.setAttribute('color',new T.Uint8BufferAttribute(colors,4,true))
geometry.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true))
geometry.setIndex(indices)
geometry.computeBoundingBox()
const box = geometry.boundingBox, span = box.max.x - box.min.x
const center = box.getCenter(new T.Vector3())
geometry.translate(-center.x,0,-center.z)
geometry.scale(1/span,1/span,1/span)
geometry.computeVertexNormals()
const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.40}))
mesh.name = 'pads'

// Embed the generated PNG directly. No DOM, browser or platform image encoder.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const exporter = new GLTFExporter().register(writer=>({
  afterParse() {
    const json = writer.json
    json.materials[0].pbrMetallicRoughness.baseColorTexture = {index:0}
    json.textures = [{source:0}]
    writer.pending.push(writer.processBufferViewImage(new Blob([leafTexture()])).then(bufferView=>{
      json.images = [{mimeType:'image/png',bufferView}]
    }))
  }
}))
const bytes = new Uint8Array(await exporter.parseAsync(mesh,{binary:true}))
const dir = 'public/assets/gardens/botanical'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/pads.glb',bytes)
console.log({triangles:indices.length/3,vertices:positions.length/3,bytes:bytes.length,bounds:geometry.boundingBox})
