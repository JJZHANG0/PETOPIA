import * as T from 'three'
import type { Point } from './workshop'

type Pose = { angles: Record<string, Point>; root: Point }
type PoseAt = (t: number) => Pose

const cycle = Math.PI * 2
const sides = ['L', 'R'] as const
const smooth = (t: number) => t * t * (3 - 2 * t)
const ease = (time: number, from: number, to: number) =>
  smooth(T.MathUtils.clamp((time - from) / (to - from), 0, 1))

function torso([lean, twist, tilt]: Point): { Spine: Point; Chest: Point } {
  return {
    Spine: [lean * .32, twist * .25, tilt * .35],
    Chest: [lean * .68, twist * .75, tilt * .65],
  }
}

// Each pose is local to its parent bone. Only the pelvis (or the dog's body)
// translates, so cyclic movement can be driven by the scene or a game engine.
function bake(name: string, seconds: number, root: string, poseAt: PoseAt) {
  const frames = Math.ceil(seconds * 30)
  const times = Array.from({ length: frames + 1 }, (_, i) => i * seconds / frames)
  const poses = times.map((_, i) => poseAt(i / frames))
  if (root === 'Pelvis') {
    for (const { angles } of poses) {
      // Distribute bending over the lumbar spine and cervical column, while
      // keeping the authored chest and gaze directions in their local frames.
      Object.assign(angles, torso(angles.Chest))
      const [pitch, turn, roll] = angles.Head
      angles.Neck = [pitch * .37, turn * .34, roll * .3]
      angles.Head = [pitch * .63, turn * .66, roll * .7]
    }
  }
  const tracks: T.KeyframeTrack[] = [
    new T.VectorKeyframeTrack(root + '.position', times, poses.flatMap(p => p.root)),
  ]
  const rotation = new T.Quaternion()
  const euler = new T.Euler()
  for (const bone of Object.keys(poses[0].angles)) {
    const values = poses.flatMap(p => rotation.setFromEuler(euler.set(...p.angles[bone])).toArray())
    tracks.push(new T.QuaternionKeyframeTrack(bone + '.quaternion', times, values))
  }
  const blinkAt:Record<string,number> = {Idle:2.73,Wave:.49,Crouch:1.87,Kneel:1.14,Wipe:3.52,Talk:1.37,Bow:.79}
  if(root==='Pelvis' && name in blinkAt) {
    const start=blinkAt[name]
    for(const side of sides) {
      const time=start+(side==='L'?0:.009)
      const hold = name === 'Bow' ? 1.24 : 0
      tracks.push(new T.VectorKeyframeTrack('Eye'+side+'.scale',
        [0,time,time+.045,time+.072,time+.097+hold,time+.155+hold,time+.21+hold,seconds],
        [1,1,1, 1,1,1, 1,.46,1, 1,.045,1, 1,.045,1, 1,.76,1, 1,1,1, 1,1,1]))
    }
  }
  return new T.AnimationClip(name, seconds, tracks).optimize()
}

function rest(): Pose {
  return {
    root: [0, .512, 0],
    angles: {
      Pelvis: [0, 0, 0], Chest: [0, 0, 0], Head: [0, 0, 0], Satchel: [0, 0, 0],
      ShoulderL: [-.025, 0, -.025], ElbowL: [.15, 0, 0], WristL: [.015, 0, 0],
      ShoulderR: [-.025, 0, .025], ElbowR: [.15, 0, 0], WristR: [.015, 0, 0],
      HipL: [0, 0, 0], KneeL: [0, 0, 0], AnkleL: [0, 0, 0],
      HipR: [0, 0, 0], KneeR: [0, 0, 0], AnkleR: [0, 0, 0],
    },
  }
}

const thigh = Math.hypot(.200, .006)
const shin = Math.hypot(.164, .002)
const thighRest = Math.atan2(-.006, .200)
const shinRest = Math.atan2(-.002, .164)

// Solve the hip and knee together. Boot pitch is independent, with contact
// height measured from the rounded outsole as it rolls heel to toe.
function plantLeg(pose: Pose, side: string, ankleZ: number, lift: number, footPitch: number) {
  const c = Math.cos(footPitch), s = Math.sin(footPitch)
  const ankleHeight = .106 * c - .047 * s + Math.hypot(.027 * c, .148 * s) + lift
  const down = pose.root[1] - .007 - ankleHeight
  const ahead = pose.root[2] - ankleZ
  const distance = T.MathUtils.clamp(Math.hypot(down, ahead), Math.abs(thigh - shin) + .0001, thigh + shin - .0001)
  const angle = Math.atan2(ahead, down)
  const upper = angle + Math.acos(T.MathUtils.clamp((thigh * thigh + distance * distance - shin * shin) / (2 * thigh * distance), -1, 1))
  const lower = angle - Math.acos(T.MathUtils.clamp((shin * shin + distance * distance - thigh * thigh) / (2 * shin * distance), -1, 1))
  const hip = upper - thighRest
  const knee = lower - shinRest - hip
  pose.angles['Hip' + side] = [hip, 0, 0]
  pose.angles['Knee' + side] = [knee, 0, 0]
  pose.angles['Ankle' + side] = [footPitch - hip - knee, 0, 0]
}

function standing(): Pose {
  const pose = rest()
  pose.root[1] = .497
  plantLeg(pose, 'L', .018, 0, 0)
  plantLeg(pose, 'R', -.002, 0, 0)
  return pose
}

function idle(t: number): Pose {
  const pose = standing()
  const breath = Math.sin(cycle * t)
  const glance = Math.sin(cycle * t) * (.5 - .5 * Math.cos(cycle * t))
  pose.angles.Chest = [-.013 * breath, .025 * glance, -.008 * breath]
  pose.angles.Head = [.018 * breath, .15 * glance, .018 * Math.sin(cycle * t * 2)]
  pose.angles.Satchel = [.008 * breath, 0, 0]
  pose.angles.ShoulderL[2] -= .011 * breath
  pose.angles.ShoulderR[2] += .011 * breath
  return pose
}

function stride(t: number, running: boolean): Pose {
  const pose = rest()
  const phase = cycle * t
  const stance = running ? .40 : .60
  const sweep = running ? .28 : .24
  pose.root[1] -= running
    ? .049 + .029 * Math.cos(2 * phase - 1.3)
    : .037 + .013 * Math.cos(2 * phase - .4)
  // Keep hips level for fixed sole contact. The chest carries counter-rotation.
  pose.angles.Chest = [running ? -.17 : -.042, -.085 * Math.cos(phase), -.024 * Math.sin(phase)]
  pose.angles.Head = [(running ? .10 : .035) + .019 * Math.cos(2 * phase), .064 * Math.cos(phase), .016 * Math.sin(phase)]
  pose.angles.Satchel = [.045 * Math.sin(2 * phase - .7), .024 * Math.cos(phase - .3), .018 * Math.sin(phase - .3)]
  for (const side of sides) {
    const u = (t + (side === 'L' ? 0 : .5)) % 1
    const arm = -Math.cos(cycle * u - .12)
    const swing = Math.max(0, (u - stance) / (1 - stance))
    let z: number, pitch: number
    if (u < stance) {
      const f = u / stance
      z = sweep * (f - .5)
      pitch = .13 * (1 - ease(f, 0, .22)) - .24 * ease(f, .70, 1)
    } else {
      // Hermite return matches the planted foot's velocity at both contacts.
      const travel = sweep * (1 - stance) / stance
      z = sweep / 2 + travel * swing - (sweep + travel) * smooth(swing)
      pitch = T.MathUtils.lerp(-.24, .13, smooth(swing))
    }
    const clearance = (running ? .118 : .063) * Math.sin(Math.PI * swing) ** 2
    plantLeg(pose, side, z, clearance, pitch)
    pose.angles['Shoulder' + side] = [arm * (running ? .66 : .36), 0, side === 'L' ? -.038 : .038]
    pose.angles['Elbow' + side] = [(running ? .88 : .22) + .14 * arm, 0, 0]
    pose.angles['Wrist' + side] = [.058 * Math.sin(cycle * u - .48), 0, 0]
  }
  return pose
}

function wave(t: number): Pose {
  const pose = standing()
  const raise = ease(t, .04, .29) * (1 - ease(t, .69, .99))
  const oscillation = Math.sin(cycle * 2.4 * (t - .26) / .48) * ease(t, .23, .36) * (1 - ease(t, .62, .78))
  const glance = ease(t, 0, .22) * (1 - ease(t, .77, 1))
  pose.angles.Chest = [-.027 * raise, -.13 * glance, .035 * raise]
  pose.angles.Head = [.057 * glance, -.23 * glance, -.072 * raise]
  pose.angles.ShoulderR = [-.025 + .38 * raise, -.15 * raise, .025 + 1.39 * raise]
  pose.angles.ElbowR = [.15 + .49 * raise, -.28 * raise, 1.22 * raise + .24 * oscillation]
  pose.angles.WristR = [.015 + .17 * raise, -.42 * raise, .25 * oscillation]
  pose.angles.ShoulderL[0] -= .075 * raise
  pose.angles.Satchel[2] = -.014 * raise
  return pose
}

function crouch(t: number): Pose {
  const pose = standing()
  const down = ease(t, .10, .43) * (1 - ease(t, .68, .98))
  const look = ease(t, 0, .27) * (1 - ease(t, .74, 1))
  const reach = ease(t, .23, .52) * (1 - ease(t, .60, .85))
  pose.root[1] -= .134 * down
  pose.root[2] += .069 * down
  for (const side of sides) plantLeg(pose, side, side === 'L' ? .018 : -.002, 0, 0)
  pose.angles.Chest = [-.46 * down, -.29 * look, -.065 * down]
  pose.angles.Head = [-.29 * look, -.40 * look, -.07 * look]
  pose.angles.ShoulderR = [-.025 + .52 * reach, -.12 * reach, .025 + .48 * reach]
  pose.angles.ElbowR = [.15 + .18 * down - .14 * reach, 0, .08 * reach]
  pose.angles.WristR = [.015 - .19 * reach, .13 * reach, .07 * reach]
  pose.angles.ShoulderL[0] += .31 * down
  pose.angles.ElbowL[0] += .23 * down
  pose.angles.Satchel[0] = .074 * down
  return pose
}

function bow(t: number): Pose {
  const pose = standing()
  const bend = ease(t, .07, .39) * (1 - ease(t, .63, .96))
  const look = ease(t, .02, .30) * (1 - ease(t, .70, 1))
  pose.root[1] -= .023 * bend
  pose.root[2] += .043 * bend
  pose.angles.Chest = [-.64 * bend, 0, 0]
  pose.angles.Head = [-.23 * look, 0, 0]
  pose.angles.Satchel[0] = .045 * bend
  for (const side of sides) {
    plantLeg(pose, side, side === 'L' ? .018 : -.002, 0, 0)
    pose.angles['Shoulder' + side][0] += .52 * bend
    pose.angles['Elbow' + side][0] -= .10 * bend
  }
  return pose
}

function talk() {
  const clip = bake('Talk', 3.2, 'Pelvis', t => {
    const pose = standing()
    const phrase = ease(t, .02, .24) * (1 - ease(t, .69, .97))
    const nod = Math.sin(3 * cycle * t) * phrase
    pose.angles.Chest = [-.035 * phrase, .048 * nod, 0]
    pose.angles.Head = [.063 * nod, -.09 * phrase, -.035 * phrase]
    pose.angles.ShoulderR[0] += .18 * phrase
    pose.angles.ElbowR[0] += .44 * phrase + .10 * nod
    pose.angles.WristR[1] -= .48 * phrase
    return pose
  })
  // Seconds, mouth width and opening. Two short phrases with distinct round,
  // open and wide vowel shapes, interleaved with closed lips and a pause.
  const keys = [
    [0,1,1], [.12,1,1], [.23,.75,2.2], [.37,.64,2.6], [.48,1,1],
    [.59,1.08,1.63], [.82,.95,3], [.98,.79,2.32], [1.11,1,1],
    [1.39,1,1], [1.54,.89,2.75], [1.69,1.09,1.7], [1.82,1,1],
    [1.94,.67,2.46], [2.15,.77,2.86], [2.26,1,1], [2.35,1,1],
    [2.48,1.06,1.52], [2.67,.89,2.8], [2.83,.78,2.17], [3,1,1], [3.2,1,1],
  ]
  clip.tracks.push(new T.VectorKeyframeTrack('Mouth.scale',
    keys.map(([time]) => time), keys.flatMap(([, x, y]) => [x, y, 1])))
  return clip
}

const rotationOf = (angles: Point) => new T.Quaternion().setFromEuler(new T.Euler(...angles))

// Solve the elbow on a circle around the shoulder-wrist axis. Local -Y runs
// down the fingers. In contact the palm faces -Z and the fingers point up.
function wipeArm(pose: Pose, t: number) {
  const reach = ease(t, .22, .35) * (1 - ease(t, .72, .85))
  if (!reach) return
  const phase = cycle * 3 * ease(t, .35, .72)
  // Draw the hand back during the approach so that the wrist can rotate
  // without passing through the plane of the stone at Z = -.45.
  const clearance = .105 * (1 - reach) + .075 * Math.sin(Math.PI * reach)
  const wrist = new T.Vector3(.17 + .063 * Math.sin(phase), .632 + .035 * Math.cos(phase), -.393 + clearance)
  const { Spine, Chest } = torso(pose.angles.Chest)
  const spine = rotationOf(Spine), chest = spine.clone().multiply(rotationOf(Chest))
  const shoulder = new T.Vector3(...pose.root).add(new T.Vector3(0, .063, 0))
    .add(new T.Vector3(0, .065, -.005).applyQuaternion(spine))
    .add(new T.Vector3(.198, .286, .005).applyQuaternion(chest))
  const arm = new T.Vector3(.066, -.171, .008), forearm = new T.Vector3(.022, -.114, .010)
  const axis = wrist.sub(shoulder)
  const length = Math.min(axis.length(), arm.length() + forearm.length() - .0001)
  axis.normalize()
  const pole = new T.Vector3(.52, -1, 0)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const along = (arm.lengthSq() - forearm.lengthSq() + length * length) / (2 * length)
  const upper = axis.clone().multiplyScalar(along).addScaledVector(pole, Math.sqrt(arm.lengthSq() - along * along))
  const lower = axis.multiplyScalar(length).sub(upper).normalize()
  upper.normalize()
  // Share palm rotation between the sleeve and the forearm to avoid a wrist flip.
  const hand = rotationOf([Math.PI, Math.PI / 2, 0])
  const elbow = new T.Quaternion().setFromUnitVectors(forearm.normalize().applyQuaternion(hand), lower).multiply(hand)
  const swing = new T.Quaternion().setFromUnitVectors(arm.normalize(), upper)
  const twist = new T.Quaternion().setFromUnitVectors(arm.applyQuaternion(elbow), upper).multiply(elbow)
  const lift = swing.slerp(twist, .45)
  function blend(bone: string, parent: T.Quaternion, world: T.Quaternion) {
    const local = parent.clone().invert().multiply(world)
    const q = rotationOf(pose.angles[bone]).slerp(local, reach)
    const { x, y, z } = new T.Euler().setFromQuaternion(q)
    pose.angles[bone] = [x, y, z]
  }
  blend('ShoulderR', chest, lift)
  blend('ElbowR', lift, elbow)
  blend('WristR', elbow, hand)
}

function kneel(t: number, wiping: boolean): Pose {
  const pose = standing()
  // Step onto the left boot, trail the right foot, then settle the right knee.
  const progress = Math.min(t, 1 - t)
  const down = ease(progress, .06, .285)
  const step = ease(progress, 0, .095)
  const trail = ease(progress, .095, .22)
  const toeRoll = ease(progress, .095, .20)
  const turn = wiping ? ease(t, .12, .32) * (1 - ease(t, .75, .91)) : 0
  const look = ease(t, 0, .30) * (1 - ease(t, .72, .99))
  pose.root[1] -= .257 * down
  pose.root[2] += .006 * down
  plantLeg(pose, 'L', .018 - .123 * step, .045 * Math.sin(Math.PI * step), 0)
  plantLeg(pose, 'R', -.002 + .168 * trail, .013 * Math.sin(Math.PI * trail) + .005 * trail, -1.90 * toeRoll)
  pose.angles.Chest = [-.16 * down + .08 * turn, .80 * turn, 0]
  pose.angles.Head = [(wiping ? -.04 : -.29) * look, -1.04 * turn, -.032 * look]
  pose.angles.ShoulderL = [-.025 + .36 * down, -.17 * down, -.025 + .15 * down]
  pose.angles.ElbowL = [.15 + .38 * down, 0, .19 * down]
  pose.angles.ShoulderR[0] += .14 * down
  pose.angles.ElbowR[0] += .26 * down
  pose.angles.Satchel[0] = .043 * down
  if (wiping) wipeArm(pose, t)
  return pose
}

function airborne(t: number): Pose {
  const pose = standing()
  const tuck = ease(t, 0, .34) * (1 - ease(t, .54, .92))
  const reach = ease(t, 0, .20) * (1 - ease(t, .66, 1))
  pose.angles.Chest = [-.11 * tuck, .035 * tuck, 0]
  pose.angles.Head = [.065 * tuck, 0, 0]
  for (const side of sides) {
    const leading = side === 'L'
    pose.angles['Hip' + side][0] += (leading ? .80 : .47) * tuck
    pose.angles['Knee' + side][0] -= (leading ? 1.04 : .91) * tuck
    pose.angles['Ankle' + side][0] += .19 * tuck
    pose.angles['Shoulder' + side] = [(.42 + (leading ? .16 : 0)) * reach, 0, (leading ? -.36 : .36) * reach]
    pose.angles['Elbow' + side][0] += .40 * tuck
  }
  return pose
}

/** The cast moves the model root ballistically. Only the skeleton tucks in the air. */
export function visitorJump(seconds: number) {
  return bake('Jump', seconds, 'Pelvis', airborne)
}

// The standalone GLB includes anticipation, a 16-frame flight and recovery.
function jump(t: number): Pose {
  const frame = t * 42
  if (frame >= 12 && frame <= 28) {
    const u = (frame - 12) / 16
    const pose = airborne(u)
    pose.root[1] += 4 * .32 * u * (1 - u)
    return pose
  }
  const pose = standing()
  const preload = ease(frame, 0, 8) * (1 - ease(frame, 8, 12))
  const absorb = ease(frame, 28, 32) * (1 - ease(frame, 32, 42))
  const bend = preload + .85 * absorb
  pose.root[1] -= .081 * bend
  pose.root[2] += .045 * bend
  pose.angles.Chest[0] = -.23 * bend
  pose.angles.Head[0] = .13 * bend
  for (const side of sides) {
    plantLeg(pose, side, side === 'L' ? .018 : -.002, 0, 0)
    pose.angles['Shoulder' + side][0] += -.42 * preload + .51 * absorb
    pose.angles['Elbow' + side][0] += .16 * bend
  }
  return pose
}

function corgi(t: number, walking: boolean): Pose {
  const p = cycle * t, wave = Math.sin(p)
  const pose: Pose = {
    root: [0, .286 + (walking ? .005 * Math.sin(2 * p) - .004 : 0), .018],
    angles: {
      Body: [walking ? .022 * Math.sin(2 * p) : .008 * wave, 0, walking ? .027 * wave : 0],
      Head: [walking ? -.028 * Math.sin(2 * p) : .025 * wave, (walking ? .04 : .16) * wave, .025 * wave],
      Tail: [.06 * Math.sin(2 * p), .32 * Math.sin(2 * p - .20), .055 * wave],
    },
  }
  for (const end of ['Fore', 'Hind']) for (const side of sides) {
    const leg = end + side
    const phase = p + (side === 'L' ? 0 : Math.PI) + (end === 'Fore' ? 0 : .61 * cycle)
    pose.angles[leg] = [walking ? .48 * Math.cos(phase) : 0, 0, 0]
    pose.angles[leg + 'Paw'] = [walking ? -.33 * Math.cos(phase) - .22 * Math.max(0, -Math.sin(phase)) : 0, 0, 0]
  }
  return pose
}

export function characterActions(dog: boolean): T.AnimationClip[] {
  if (dog) return [
    bake('Idle', 4.4, 'Body', t => corgi(t, false)),
    bake('Walk', .78, 'Body', t => corgi(t, true)),
  ]
  return [
    bake('Idle', 4.4, 'Pelvis', idle),
    bake('Walk', 1.09, 'Pelvis', t => stride(t, false)),
    bake('Run', .70, 'Pelvis', t => stride(t, true)),
    bake('Wave', 2.5, 'Pelvis', wave),
    bake('Crouch', 3.1, 'Pelvis', crouch),
    bake('Jump', 1.4, 'Pelvis', jump),
    talk(),
    bake('Kneel', 4.4, 'Pelvis', t => kneel(t, false)),
    bake('Wipe', 6.0, 'Pelvis', t => kneel(t, true)),
    bake('Bow', 3.2, 'Pelvis', bow),
  ]
}
