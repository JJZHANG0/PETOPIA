import * as T from 'three'

type Pivots = Record<string, [number, number, number]>
type Kind = 'male' | 'female'
type Rotations = Record<string, T.Quaternion>

const sides = ['L', 'R'] as const
const xAxis = new T.Vector3(1, 0, 0)
const yAxis = new T.Vector3(0, 1, 0)
const zAxis = new T.Vector3(0, 0, 1)
const bend = (q: T.Quaternion) => 2 * Math.atan2(q.x, q.w)
const arc = (a: T.Vector3, b: T.Vector3) =>
  new T.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize())

// Support points [Y,Z] on each reconstructed boot in the 1.56 m A pose.
// The kneeling foot rolls past the tip of the sole onto the toe box.
const soles = {
  male: [[.002,.078], [0,-.116], [.005,-.178], [.018,-.212], [.029,-.214], [.042,-.213], [.082,-.199]],
  female: [[.002,.049], [0,-.133], [.006,-.239], [.011,-.244], [.048,-.241], [.088,-.227]],
}

/** Convert the garden's authored poses to a Meshy visitor with unrotated A-pose joints.
 * The original clips remain available to the procedural models and their exporter. */
export function retargetVisitor(clips: T.AnimationClip[], pivots: Pivots, kind: Kind) {
  const point = (name: string) => new T.Vector3(...pivots[name])
  const bone = (from: string, to: string) => point(to).sub(point(from))
  const arms = sides.map(side => {
    const sign = side === 'L' ? -1 : 1
    const arm = bone('Shoulder' + side, 'Elbow' + side)
    const forearm = bone('Elbow' + side, 'Wrist' + side)
    const palm = bone('Wrist' + side, 'Palm' + side)
    return {
      arm, forearm, palm,
      upper: arc(arm, new T.Vector3(sign * .066, -.171, .008)),
      lower: arc(forearm, new T.Vector3(sign * .022, -.114, .010)),
      hand: arc(palm, new T.Vector3(0, -1, 0)),
    }
  })

  function legs(q: Rotations, source: T.Vector3, root: T.Vector3, kneeling: boolean) {
    for (const side of sides) {
      const hip = q['Hip' + side], knee = q['Knee' + side], ankle = q['Ankle' + side]
      const upper = bend(hip), lower = upper + bend(knee), pitch = lower + bend(ankle)
      const c = Math.cos(pitch), s = Math.sin(pitch)
      // Preserve the original stride length, ground clearance and foot pitch.
      const refY = source.y - .007 - .200 * Math.cos(upper) - .006 * Math.sin(upper)
        - .164 * Math.cos(lower) - .002 * Math.sin(lower)
      const refZ = source.z - .200 * Math.sin(upper) + .006 * Math.cos(upper)
        - .164 * Math.sin(lower) + .002 * Math.cos(lower)
      const lift = Math.max(0, refY - (.106 * c - .047 * s + Math.hypot(.027 * c, .148 * s)))
      const a = point('Ankle' + side)
      const support = Math.max(...soles[kind].map(([y, z]) => (a.y - y) * c + (z - a.z) * s))
      const trail = kneeling && side === 'R' ? T.MathUtils.smoothstep(-pitch, 0, 1.9) : 0
      const origin = bone('Pelvis', 'Hip' + side).add(root)
      const down = origin.y - support - lift + .005 * trail
      const ahead = origin.z - (a.z + refZ - .008 + .035 * trail)
      const thigh = bone('Hip' + side, 'Knee' + side), shin = bone('Knee' + side, 'Ankle' + side)
      const u = thigh.length(), v = shin.length()
      const d = T.MathUtils.clamp(Math.hypot(down, ahead), Math.abs(u - v) + .0001, u + v - .0001)
      const angle = Math.atan2(ahead, down)
      const h = angle + Math.acos((u * u + d * d - v * v) / (2 * u * d)) - Math.atan2(-thigh.z, -thigh.y)
      const k = angle - Math.acos((v * v + d * d - u * u) / (2 * v * d)) - Math.atan2(-shin.z, -shin.y)
      hip.setFromAxisAngle(xAxis, h)
      knee.setFromAxisAngle(xAxis, k - h)
      ankle.setFromAxisAngle(xAxis, pitch - k)
    }
  }

  // Re-solve the two arm segments around the original elbow direction. The
  // cloth uses the same palm landmark, so both bodies wipe the same plane.
  function contact(q: Rotations, root: T.Vector3, t: number) {
    const reach = T.MathUtils.smoothstep(t, .23, .35) * (1 - T.MathUtils.smoothstep(t, .72, .84))
    if (!reach) return
    const { arm, forearm, palm } = arms[1]
    const chest = q.Spine.clone().multiply(q.Chest)
    const shoulder = bone('Pelvis', 'Spine').add(root)
      .add(bone('Spine', 'Chest').applyQuaternion(q.Spine))
      .add(bone('Chest', 'ShoulderR').applyQuaternion(chest))
    const upper = chest.clone().multiply(q.ShoulderR)
    const lower = upper.clone().multiply(q.ElbowR)
    const hand = lower.clone().multiply(q.WristR)
    // Turn the palm flat so the thumb and fingers both meet the cloth.
    const roll = kind === 'male' ? .30 : .35
    hand.premultiply(new T.Quaternion().setFromAxisAngle(yAxis, roll * reach))
    const elbow = arm.clone().applyQuaternion(upper)
    const wrist = forearm.clone().applyQuaternion(lower)
    const phase = 6 * Math.PI * T.MathUtils.smoothstep(t, .35, .72)
    const target = new T.Vector3(.17 + .063 * Math.sin(phase), .67 + .035 * Math.cos(phase), -.39)
      .sub(shoulder).sub(palm.clone().applyQuaternion(hand))
    const axis = elbow.clone().add(wrist).lerp(target, reach)
    // Leave room for the fingertips while the hand turns up to face the slab.
    axis.z += .064 * Math.sin(Math.PI * reach)
    const a = arm.length(), b = forearm.length()
    const d = T.MathUtils.clamp(axis.length(), Math.abs(a - b) + .0001, a + b - .0001)
    axis.normalize()
    const pole = elbow.clone().addScaledVector(axis, -axis.dot(elbow)).normalize()
    const along = (a * a - b * b + d * d) / (2 * d)
    const next = axis.clone().multiplyScalar(along).addScaledVector(pole, Math.sqrt(a * a - along * along))
    upper.premultiply(arc(elbow, next))
    lower.premultiply(arc(wrist, axis.multiplyScalar(d).sub(next)))
    q.ShoulderR.copy(chest.invert()).multiply(upper)
    q.ElbowR.copy(upper.invert()).multiply(lower)
    q.WristR.copy(lower.invert()).multiply(hand)
  }

  return clips.map(clip => {
    const steps = Math.ceil(clip.duration * 30)
    const times = Array.from({ length: steps + 1 }, (_, i) => clip.duration * i / steps)
    const sources = clip.tracks.filter(track => track.name.endsWith('.quaternion')).map(track => ({
      name: track.name.split('.')[0], sample: track.InterpolantFactoryMethodLinear(), values: [] as number[],
    }))
    const pelvis = clip.tracks.find(track => track.name === 'Pelvis.position')!.InterpolantFactoryMethodLinear()
    const positions: number[] = []
    const kneeling = clip.name === 'Wipe' || clip.name === 'Kneel'
    const rest = pivots.Pelvis[1] - .010
    const onKnee = kind === 'male' ? .278 : .236
    for (const time of times) {
      const q: Rotations = {}
      for (const { name, sample } of sources) q[name] = new T.Quaternion().fromArray(sample.evaluate(time))
      const source = new T.Vector3().fromArray(pelvis.evaluate(time))
      const root = point('Pelvis').add(source)
      root.y = rest + (source.y - .497) * (kneeling ? (rest - onKnee) / .257 : 1)
      positions.push(...root.toArray())
      legs(q, source, root, kneeling)
      sides.forEach((side, i) => {
        // Correct each limb's bind direction once in world space. An inverse
        // correction on the next joint prevents accumulating the A-pose spread.
        const { upper, lower, hand } = arms[i]
        q['Shoulder' + side].multiply(upper)
        q['Elbow' + side].premultiply(upper.clone().invert()).multiply(lower)
        q['Wrist' + side].premultiply(lower.clone().invert()).multiply(hand)
      })
      // Keep both hands clear of the wide shorts. When the left knee rises,
      // let the fingers settle beside it. Wipe already rotates the torso.
      const t = time / clip.duration
      const restSpread = kind === 'female' ? .10 : 0
      const spread = clip.name === 'Wipe' ? .20 : kind === 'male' ? .49 : .36
      const down = kneeling ? T.MathUtils.smoothstep(Math.min(t, 1 - t), .015, .17) : 0
      const left = T.MathUtils.lerp(restSpread, spread, down)
      const right = clip.name === 'Wipe' ? restSpread * (1 - down) : restSpread
      q.ShoulderL.premultiply(new T.Quaternion().setFromAxisAngle(zAxis, -left))
      q.ShoulderR.premultiply(new T.Quaternion().setFromAxisAngle(zAxis, right))
      if (clip.name === 'Wipe') contact(q, root, t)
      for (const { name, values } of sources) values.push(...q[name].toArray())
    }
    const face = clip.tracks.filter(track => track.name.endsWith('.scale')).map(track => {
      const copy = track.clone()
      if (copy.name.startsWith('Eye')) {
        for (let i = 1; i < copy.values.length; i += 3) if (copy.values[i] < .05) copy.values[i] = .015
      }
      return copy
    })
    return new T.AnimationClip(clip.name, clip.duration, [
      new T.VectorKeyframeTrack('Pelvis.position', times, positions),
      ...sources.map(({name, values}) => new T.QuaternionKeyframeTrack(name + '.quaternion', times, values)),
      ...face,
    ]).optimize()
  })
}
