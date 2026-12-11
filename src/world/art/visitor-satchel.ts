import * as T from 'three'
import { Workshop, buffered, type Point } from './workshop'

type Leather = T.MeshStandardMaterial

// All pieces share the visitor's rest coordinates. The bag swings from its top
// anchor, while the two shaped shoulder straps follow the chest and shoulders.
export function makeSatchel(w: Workshop, chest: T.Group, leather: Leather, brass: Leather) {
  const bag = w.group('Satchel', chest)
  bag.userData.pivot = [0, .905, .146]
  const brown = '#936340', edging = '#67402b', thread = '#d1a46f', gilt = '#c39b61'
  const centreY = .741
  const shape = new T.Shape()
  shape.moveTo(0, .582)
  shape.bezierCurveTo(.115, .582, .157, .573, .164, .622)
  shape.bezierCurveTo(.170, .667, .171, .733, .158, .791)
  shape.bezierCurveTo(.144, .860, .092, .899, .029, .903)
  shape.quadraticCurveTo(0, .907, -.029, .903)
  shape.bezierCurveTo(-.092, .899, -.144, .860, -.158, .791)
  shape.bezierCurveTo(-.171, .733, -.170, .667, -.164, .622)
  shape.bezierCurveTo(-.157, .573, -.115, .582, 0, .582)
  const curve = (points: Point[]) => new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  const threadSection = w.geometry(new T.CylinderGeometry(.5, .5, 1, 5))
  const up = new T.Vector3(0, 1, 0)
  function line(group: T.Group, path: T.Curve<T.Vector3>, radius: number, material: Leather, color: string, segments: number) {
    const edge = w.geometry(new T.TubeGeometry(path, segments, radius, 6))
    w.put(group, edge, material, color, [0, 0, 0], [1, 1, 1])
  }
  function stitches(group: T.Group, path: T.Curve<T.Vector3>, pitch: number, color: string = thread, diameter = .0017) {
    const count = Math.floor(path.getLength() / pitch)
    for (let k = 0; k < count; k++) {
      const a = path.getPointAt((k + .1) / count), b = path.getPointAt((k + .68) / count)
      const direction = b.clone().sub(a), length = direction.length()
      const angles = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, direction.normalize()))
      w.put(group, threadSection, leather, color, a.lerp(b, .5).toArray(),
        [diameter, length, diameter], [angles.x, angles.y, angles.z])
    }
  }

  // Leather welt, gusset and front panel all meet at the same shaped contour.
  const outline = shape.getSpacedPoints(96).slice(0, -1)
  const positions: number[] = [], indices: number[] = [], colors: number[] = []
  const bodyColor = new T.Color(brown)
  const rings = [[.80, .087, .69], [.95, .096, .78], [1, .112, .89], [1.015, .143, .84],
    [1.008, .170, .91], [.992, .197, .86], [.957, .215, .96], [.89, .225, 1.02],
    [.64, .231, 1.02], [.33, .235, 1], [.004, .236, .99]]
  for (const [j, [scale, z, shade]] of rings.entries()) {
    for (const [i, o] of outline.entries()) {
      const x = o.x * scale, y = centreY + (o.y - centreY) * scale
      const leatherTone = shade + .018 * Math.sin(60 * x + 13 * y) + .012 * Math.cos(42 * y - 17 * x)
      positions.push(x, y, z)
      colors.push(bodyColor.r * leatherTone, bodyColor.g * leatherTone, bodyColor.b * leatherTone)
      const n = outline.length, a = j * n + i, next = j * n + (i + 1) % n
      if (j) indices.push(a - n, next - n, a, next - n, next, a)
    }
  }
  const back = positions.length / 3
  positions.push(0, centreY, .087, 0, centreY, .236)
  colors.push(bodyColor.r, bodyColor.g, bodyColor.b, bodyColor.r, bodyColor.g, bodyColor.b)
  for (let i = 0; i < outline.length; i++) {
    const next = (i + 1) % outline.length, last = (rings.length - 1) * outline.length
    indices.push(back, next, i, back + 1, last + i, last + next)
  }
  w.put(bag, w.geometry(buffered(positions, indices, colors)), leather, '#ffffff', [0, 0, 0], [1, 1, 1])
  function welt(scale: number, z: number) {
    return new T.CatmullRomCurve3(outline.map(o => new T.Vector3(o.x * scale, centreY + (o.y - centreY) * scale, z)), true)
  }
  line(bag, welt(.973, .210), .0039, leather, edging, 96)
  stitches(bag, welt(.918, .225), .012, '#bd9161')
  line(bag, welt(.970, .100), .0033, leather, '#704a32', 96)

  // Dark zipper tape follows the crown, ending at the two side gussets.
  const zip = curve([[.170, .683, .158], [.169, .745, .158], [.153, .817, .158],
    [.109, .875, .158], [.044, .905, .158], [0, .911, .158], [-.064, .898, .158],
    [-.126, .859, .158], [-.158, .802, .158], [-.170, .733, .158], [-.170, .680, .158]])
  line(bag, zip, .0060, leather, '#62422f', 52)
  for (let i = 0; i <= 55; i++) {
    const tooth = zip.getPointAt(i / 55)
    tooth.x *= 1.025
    tooth.y = centreY + (tooth.y - centreY) * 1.025
    w.beam(bag, [tooth.x, tooth.y, .1545], [tooth.x, tooth.y + .0006, .1615], .0024, brass, gilt)
  }
  const slider = zip.getPointAt(.854)
  w.put(bag, w.orb, brass, '#bb8f51', [slider.x - .007, slider.y, slider.z], [.016, .021, .020])
  const pull = curve([[slider.x - .008, slider.y, .160], [slider.x - .012, slider.y - .016, .167],
    [slider.x - .013, slider.y - .035, .170], [slider.x - .010, slider.y - .048, .166],
    [slider.x - .005, slider.y - .043, .162], [slider.x - .006, slider.y - .012, .157]])
  line(bag, pull, .0027, brass, gilt, 20)

  function applied(piece: T.Shape, x: number, y: number, z: number, depth: number, bevel: number, color: string) {
    const geometry = w.geometry(new T.ExtrudeGeometry(piece, {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 12,
    }))
    w.put(bag, geometry, leather, color, [x, y, z], [1, 1, 1])
  }

  // A bellows pocket with a separate curved flap. The stitch row sits below
  // the flap edge; its tiny snap has a punched seat on the surface below.
  const pocket = new T.Shape()
  pocket.moveTo(-.105, .696)
  pocket.quadraticCurveTo(-.115, .695, -.109, .657)
  pocket.quadraticCurveTo(-.105, .625, -.075, .624)
  pocket.quadraticCurveTo(0, .615, .076, .624)
  pocket.quadraticCurveTo(.109, .626, .111, .665)
  pocket.lineTo(.109, .696)
  pocket.closePath()
  applied(pocket, 0, 0, .222, .014, .003, '#805233')
  const flap = new T.Shape()
  flap.moveTo(-.108, .707)
  flap.quadraticCurveTo(0, .719, .108, .707)
  flap.lineTo(.107, .683)
  flap.quadraticCurveTo(.095, .669, .059, .666)
  flap.quadraticCurveTo(0, .653, -.063, .668)
  flap.quadraticCurveTo(-.102, .670, -.108, .683)
  flap.closePath()
  applied(flap, 0, 0, .234, .006, .0018, '#a3724b')
  stitches(bag, curve([[-.099, .693, .2422], [-.093, .680, .2422], [-.06, .674, .2422], [0, .666, .2422],
    [.062, .674, .2422], [.094, .680, .2422], [.099, .693, .2422]]), .010)
  w.put(bag, w.orb, brass, '#b48b53', [0, .678, .244], [.013, .013, .006])

  // Inlaid cream leather pad and four separate toe pieces follow the original emblem.
  const pad = new T.Shape()
  pad.moveTo(-.035, -.015)
  pad.bezierCurveTo(-.041, .001, -.025, .013, -.012, .025)
  pad.bezierCurveTo(-.003, .037, .008, .035, .017, .021)
  pad.bezierCurveTo(.027, .012, .041, -.001, .036, -.014)
  pad.bezierCurveTo(.031, -.024, .016, -.019, .005, -.016)
  pad.bezierCurveTo(-.011, -.013, -.025, -.026, -.035, -.015)
  applied(pad, 0, .758, .234, .003, .0008, '#f0d6ac')
  for (const [x, y, turn] of [[-.046,.786,.46],[-.019,.806,.21],[.014,.808,-.15],[.043,.792,-.44]]) {
    w.put(bag, w.orb, leather, '#efdbb7', [x, y, .236], [.020, .033, .009], [0, 0, turn])
  }
  const handle = curve([[-.039,.877,.126],[-.039,.906,.126],[-.024,.925,.128],[0,.931,.129],
    [.024,.925,.128],[.039,.907,.126],[.039,.877,.126]])
  line(bag, handle, .0070, leather, '#68432d', 24)

  // Flattened straps are cut with a radiused edge. The visible surface wraps
  // continuously from the pack, over the shoulder and down to its buckle.
  for (const side of [-1, 1]) {
    const shoulder = curve([[.110*side,.844,.147],[.137*side,.925,.097],[.148*side,.958,.006],
      [.149*side,.936,-.068],[.145*side,.896,-.104],[.150*side,.833,-.107],
      [.169*side,.765,-.092],[.186*side,.693,-.066],[.194*side,.651,-.018],
      [.187*side,.620,.056],[.149*side,.619,.131]])
    const xyz: number[] = [], tris: number[] = []
    const pathEdges: T.Vector3[][] = [[], []]
    for (let j = 0; j <= 50; j++) {
      const t = j / 50, p = shoulder.getPointAt(t), tangent = shoulder.getTangentAt(t)
      const wide = new T.Vector3(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize()
      const outward = new T.Vector3().crossVectors(wide, tangent).normalize()
      const width = .012 + .011 * Math.sin(Math.PI * Math.min(1, t * 1.5))
      for (let k = 0; k < 12; k++) {
        const a = k * 2 * Math.PI / 12, c = Math.cos(a), sn = Math.sin(a)
        const v = p.clone().addScaledVector(wide, Math.sign(c) * Math.abs(c)**.5 * width)
          .addScaledVector(outward, Math.sign(sn) * Math.abs(sn)**.6 * .0038)
        xyz.push(v.x, v.y, v.z)
        if (j) {
          const last = (j-1)*12+k, next = (j-1)*12+(k+1)%12
          tris.push(last,last+12,next, next,last+12,next+12)
        }
      }
      for (const [edge, sign] of [-1, 1].entries())
        pathEdges[edge].push(p.clone().addScaledVector(wide, sign * (width - .0038)).addScaledVector(outward, .0041))
    }
    w.put(chest, w.geometry(buffered(xyz, tris)), leather, '#855635', [0,0,0], [1,1,1])
    for (const edge of pathEdges) stitches(chest, new T.CatmullRomCurve3(edge), .013, '#ac8052', .0014)
    const x = .165 * side
    const buckle = curve([[x-.017,.789,-.097],[x-.018,.778,-.100],[x-.015,.768,-.103],[x+.014,.768,-.103],
      [x+.018,.773,-.101],[x+.018,.789,-.097],[x+.014,.792,-.096],[x-.014,.792,-.096],[x-.017,.789,-.097]])
    line(chest, buckle, .0027, brass, gilt, 24)
    w.beam(chest, [x-.016,.781,-.101], [x+.016,.781,-.101], .0038, brass, gilt)
  }
}
