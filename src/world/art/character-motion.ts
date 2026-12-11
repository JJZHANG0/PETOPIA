import * as T from 'three'
import type { Point } from './workshop'

type Pose = { angles: Record<string, Point>; root: Point }
type PoseAt = (t: number) => Pose

const cycle = Math.PI * 2
const sides = ['L', 'R'] as const
const smooth = (t: number) => t * t * (3 - 2 * t)
const ease = (time: number, from: number, to: number) =>
  smooth(T.MathUtils.clamp((time - from) / (to - from), 0, 1))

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
      const [lean, twist, tilt] = angles.Chest
      angles.Spine = [lean * .32, twist * .25, tilt * .35]
      angles.Chest = [lean * .68, twist * .75, tilt * .65]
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
  const blinkAt:Record<string,number> = {Idle:2.73,Wave:.49,Crouch:1.87}
  if(root==='Pelvis' && name in blinkAt) {
    const start=blinkAt[name]
    for(const side of sides) {
      const time=start+(side==='L'?0:.009)
      tracks.push(new T.VectorKeyframeTrack('Eye'+side+'.scale',
        [0,time,time+.045,time+.072,time+.097,time+.155,time+.21,seconds],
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

/** The cast moves the model root ballistically. Only the skeleton tucks in the air. */
export function visitorJump(seconds: number) {
  return bake('Jump', seconds, 'Pelvis', t => {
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
  })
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
  ]
}
