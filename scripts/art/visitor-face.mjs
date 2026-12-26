import { BufferGeometry, Float32BufferAttribute, Color } from 'three'

const smiles = {
  female: {width: .032, arch: .0048, height: .0052, depth: .009, slope: -.13},
  male:   {width: .040, arch: .0043, height: .0053, depth: .015, slope: -.12},
}

// Coordinates in the bind pose, measured after placing the boots at y=0
// and scaling the visitor to 1.56 m. In the front view +X is the viewer's left.
const portraits = {
  female: {
    EyeL: [-.086, 1.193, -.169],
    EyeR: [ .086, 1.193, -.169],
    Mouth: [0, 1.102, -.199],
  },
  male: {
    EyeL: [-.074, 1.216, -.140],
    EyeR: [ .074, 1.216, -.140],
    Mouth: [0, 1.1245, -.181],
  },
}

function fade(distance, core, edge) {
  const t = Math.max(0, Math.min(1, (distance - core) / (edge - core)))
  return 1 - t*t*(3 - 2*t)
}

// The lip centre follows Mouth.scale. Limit the skin displacement (distance
// times weight) before feathering it out. A plain radial weight would invert
// triangles on the cheek when an open vowel triples the height of the lips.
function lipWeight(distance) {
  const h = .006
  if (distance <= .5*h) return 1
  if (distance < 1.5*h) return 1 - (distance - .5*h)**2 / (2*h*distance)
  return h * fade(distance, 1.5*h, .039) / distance
}

export function visitorFace(kind) {
  const pivots = portraits[kind]
  if (!pivots) throw Error('Unknown visitor portrait: ' + kind)
  const halfWidth = kind === 'male' ? .044 : .050
  function weights(x, y, z) {
    if (y < 1 || z > -.075) return null
    const eye = x < 0 ? 'EyeL' : 'EyeR'
    const [ex, ey, ez] = pivots[eye]
    const [mx, my, mz] = pivots.Mouth
    const radius = Math.hypot((x-ex)/halfWidth, (y-ey)/.039)
    const lid = fade(radius, 1, 1.39) * fade(Math.abs(z-ez), .029, .042)
      * fade(Math.abs(x), .124, .138)
    if (lid > 0) return [[eye, lid], ['Head', 1-lid]]
    const lip = fade(Math.abs(x-mx), .028, .059) * lipWeight(Math.abs(y-my))
      * fade(Math.abs(z-mz), .032, .058)
    if (lip > 0) return [['Mouth', lip], ['Head', 1-lip]]
    return null
  }
  return {pivots, weights}
}

// A shallow, tapered mouth interior lies along the baked smile. It follows
// the same joint as the surrounding lips. Local +Y is up, -Z faces the camera.
export function visitorMouth(kind) {
  const { pivots: {Mouth:[cx,cy,cz]} } = visitorFace(kind)
  const {width, arch, height, depth, slope} = smiles[kind]
  const position = [], color = [], index = []
  const lip = new Color('#7c392c'), inside = new Color('#471e1d'), tongue = new Color('#cb7464')
  const tint = new Color()
  const cols = 32, rows = 12
  for (let i=0; i<=cols; i++) {
    const u = 2*i/cols - 1
    const taper = (1-u*u)**.8
    for (let j=0; j<=rows; j++) {
      if ((i===0 || i===cols) && j>0) continue
      const v = j/rows
      const y = arch*u*u - height*v*taper
      const z = cz + depth*u*u + slope*y
      position.push(cx+width*u, cy+y, z)
      tint.copy(inside).lerp(tongue, 1 - fade(v, .6+.37*u*u, .71+.37*u*u))
      tint.lerp(lip, Math.max(1 - fade(Math.abs(u), .74, 1), 1 - fade(Math.abs(v-.5), .34, .5)))
      color.push(tint.r,tint.g,tint.b)
      const b=position.length/3-1
      if (i===cols) {
        for (let k=b-rows; k<b; k++) index.push(k-1,b,k)
      } else if (i===1 && j>0) {
        index.push(0,b-1,b)
      } else if (i>1 && j>0) {
        const a=b-rows-1
        index.push(a-1,b-1,b, a-1,b,a)
      }
    }
  }
  const surface = new BufferGeometry()
  surface.setAttribute('position', new Float32BufferAttribute(position,3))
  surface.setAttribute('color', new Float32BufferAttribute(color,3))
  surface.setIndex(index)
  surface.computeVertexNormals()
  return surface
}
