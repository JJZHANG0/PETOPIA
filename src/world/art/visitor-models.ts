import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { sitePath } from '../../site-path'
import { releaseTree } from '../plots'
import type { MemorialAction } from './visitor-care'
import { followTorsoInRun, matchRunPhase, smoothBodyTransition, smoothForwardMotion, softenVisitorLighting, stabilizeVisibleDepth, steadyForwardLean, syncLocomotionStops, visitorScale } from './visitor-pace'

export type VisitorStyle = 'female' | 'male'
export type Gait = 'Idle' | 'Walk' | 'Run' | 'Jump'
export interface Walker {
  style: VisitorStyle
  model: T.Group
  mixer: T.AnimationMixer
  actions: Map<Gait | MemorialAction, T.AnimationAction>
  gait?: Gait
  blendTime: number
  phaseSamples?: Map<Gait, { time: number, pose: T.Vector3[], pelvisDepth?: number, surfaces?: T.Vector3[] }[]>
  easedBlend?: { from: T.AnimationAction, to: T.AnimationAction, duration: number }
  forwardFilter?: ForwardJoint[]
  lightingMaterials?: T.Material[]
}

type ForwardJoint = {
  bone: T.Object3D
  original: T.Vector3
  first?: number
  second?: number
  runCenter?: number
  offset?: number
  offsetFrom?: number
  surface?: T.Vector3
}

const upperSurface = {
  Chest: new T.Vector3(0, .11, -.09),
  Head: new T.Vector3(0, .14, -.08),
}

export const jumpSpeed = 4.9
export const gravity = 13.8
const jumpDuration = 2 * jumpSpeed / gravity

function locomotionPose(model: T.Group, sampleSurface = false) {
  model.updateWorldMatrix(true, true)
  const names = smoothBodyTransition ? ['AnkleL', 'AnkleR', 'Chest', 'Head'] : ['AnkleL', 'AnkleR']
  return names.map(name => {
    const bone = model.getObjectByName(name)!
    const surface = sampleSurface ? upperSurface[name as keyof typeof upperSurface] : undefined
    return model.worldToLocal(surface ? bone.localToWorld(surface.clone()) : bone.getWorldPosition(new T.Vector3()))
  })
}

function gaitPhases(model: T.Group, mixer: T.AnimationMixer, actions: Walker['actions']) {
  const phases: NonNullable<Walker['phaseSamples']> = new Map()
  for (const gait of ['Walk', 'Run'] as const) {
    const action = actions.get(gait)!
    action.reset().play()
    const samples = Array.from({ length: 24 }, (_, index) => {
      const time = action.getClip().duration * index / 24
      mixer.setTime(time)
      const pose = locomotionPose(model)
      const surfaces = stabilizeVisibleDepth && gait === 'Run' ? locomotionPose(model, true) : undefined
      const pelvisDepth = followTorsoInRun
        ? model.worldToLocal(model.getObjectByName('Pelvis')!.getWorldPosition(new T.Vector3())).z
        : undefined
      return { time, pose, pelvisDepth, surfaces }
    })
    phases.set(gait, samples)
    action.stop()
  }
  mixer.setTime(0)
  return phases
}

export function resetForwardMotion(actor: Walker) {
  for (const joint of actor.forwardFilter ?? []) {
    joint.bone.position.copy(joint.original)
    joint.first = joint.second = undefined
    joint.offset = joint.offsetFrom = undefined
  }
}

function filterForwardMotion(actor: Walker, dt: number, blendWeight?: number) {
  const joints = actor.forwardFilter
  if (!joints) return
  const model = actor.model
  model.updateWorldMatrix(true, true)
  const gain = 1 - Math.exp(-dt / .095)
  const point = new T.Vector3()
  function sample(joint: ForwardJoint) {
    const { bone, surface } = joint
    return model.worldToLocal(surface ? bone.localToWorld(point.copy(surface)) : bone.getWorldPosition(point)).z
  }

  // Sample the uncompensated pose before moving any of its parent joints.
  for (const joint of joints) {
    joint.original.copy(joint.bone.position)
    const z = sample(joint)
    // Keep the clip's mean running lean but reject most of the recurring
    // forward pulse at each step. The cascade still eases into and out of it.
    const goal = actor.gait === 'Run' && joint.runCenter !== undefined
      ? T.MathUtils.lerp(joint.runCenter, z, followTorsoInRun ? 0 : .10) : z
    if (syncLocomotionStops && blendWeight !== undefined) {
      // Match the animation blend, including when standing still. An
      // independent head filter would keep moving after the torso has settled.
      joint.offset = T.MathUtils.lerp(joint.offsetFrom ?? 0, goal - z, blendWeight)
      joint.first = joint.second = z + joint.offset
    } else if (syncLocomotionStops && actor.gait === 'Idle') {
      joint.offset = 0
      joint.first = joint.second = z
    } else {
      joint.first = T.MathUtils.lerp(joint.first ?? z, goal, gain)
      joint.second = T.MathUtils.lerp(joint.second ?? z, joint.first, gain)
      joint.offset = joint.second - z
    }
  }
  if (followTorsoInRun && actor.gait === 'Run' && blendWeight === undefined) {
    const [, chest, head] = joints
    if (chest.runCenter !== undefined && head.runCenter !== undefined) {
      head.second = chest.second! + head.runCenter - chest.runCenter
      head.offset = head.second - sample(head)
    }
  }
  // Apply only a model-forward offset. Keep the mixer's height and the original
  // rotations, even when a parent has already been compensated.
  for (const joint of joints) {
    const delta = joint.second! - sample(joint)
    model.worldToLocal(joint.bone.getWorldPosition(point))
    point.z += delta
    joint.bone.position.copy(joint.bone.parent!.worldToLocal(model.localToWorld(point)))
    joint.bone.updateWorldMatrix(false, true)
  }
}

function lightVisitor(model: T.Group) {
  const materials = new Map<T.Material, T.Material>()
  const soften = (source: T.Material) => {
    let material = materials.get(source)
    if (material) return material
    material = source.clone()
    if (material instanceof T.MeshStandardMaterial) {
      material.roughness = Math.max(material.roughness, .88)
      material.metalness *= .35
      material.normalScale.multiplyScalar(.55)
    }
    materials.set(source, material)
    return material
  }
  model.traverse(node => {
    if (!(node instanceof T.Mesh)) return
    node.castShadow = false
    node.receiveShadow = false
    node.material = Array.isArray(node.material) ? node.material.map(soften) : soften(node.material)
  })
  return [...materials.values()]
}

// Frames 12–28 of the 30 fps Jump are airborne. Resample even constant,
// optimised tracks at both boundaries, leaving vertical travel to physics.
function airborneClip(source:T.AnimationClip) {
  const clip=source.clone()
  clip.duration=jumpDuration
  for(const track of clip.tracks){
    const sample=track.InterpolantFactoryMethodLinear()
    const width=track.getValueSize()
    track.times=new Float32Array(17)
    track.values=new Float32Array(17*width)
    for(let i=0;i<=16;i++){
      track.times[i]=i*jumpDuration/16
      track.values.set(sample.evaluate((12+i)/30),i*width)
      if(track.name==='Pelvis.position')track.values[i*width+1]=track.values[1]
    }
  }
  return clip
}

export function animate(actor: Walker, gait: Gait, pace: number, dt: number, reduceMotion: boolean) {
  if (actor.forwardFilter) {
    if (gait === 'Jump' || actor.gait === 'Jump') resetForwardMotion(actor)
    else for (const joint of actor.forwardFilter) joint.bone.position.copy(joint.original)
  }
  const action = actor.actions.get(gait)!
  if (actor.gait !== gait) {
    const previous = actor.gait && actor.actions.get(actor.gait)
    const walkingAndRunning = actor.gait === 'Walk' && gait === 'Run' || actor.gait === 'Run' && gait === 'Walk'
    const groundedStopOrStart = syncLocomotionStops && (actor.gait === 'Idle' && gait !== 'Jump' ||
      gait === 'Idle' && actor.gait !== 'Jump')
    const phases = walkingAndRunning || groundedStopOrStart ? actor.phaseSamples?.get(gait) : undefined
    if (actor.easedBlend) {
      actor.easedBlend.from.stop()
      actor.easedBlend.to.setEffectiveWeight(1)
      actor.easedBlend = undefined
    }
    action.reset().setEffectiveWeight(1).play()
    if (phases) {
      const pose = locomotionPose(actor.model)
      let closest = Infinity
      for (const { time, pose: sample } of phases) {
        const error = sample.reduce((sum, point, i) => sum + point.distanceToSquared(pose[i]) * (i < 2 ? 1 : 3), 0)
        if (error < closest) {
          closest = error
          action.time = time
        }
      }
    }
    actor.blendTime = previous ? (groundedStopOrStart ? .24 : phases ? (smoothBodyTransition ? .24 : .20) : .13) : 0
    if (previous && (phases || groundedStopOrStart) && smoothBodyTransition) {
      previous.stopFading().setEffectiveWeight(1)
      action.setEffectiveWeight(0)
      actor.easedBlend = { from: previous, to: action, duration: actor.blendTime }
      for (const joint of actor.forwardFilter ?? []) joint.offsetFrom = joint.offset
    } else if (previous) action.crossFadeFrom(previous, actor.blendTime, false)
    else if (reduceMotion && gait==='Idle') actor.mixer.update(0)
    actor.gait = gait
  }
  action.setEffectiveTimeScale(pace)
  const blend = actor.easedBlend
  let blendWeight: number | undefined
  if (blend) {
    const progress = Math.min(1, (blend.duration - actor.blendTime + dt) / blend.duration)
    const weight = progress * progress * (3 - 2 * progress)
    blendWeight = weight
    blend.from.setEffectiveWeight(1 - weight)
    blend.to.setEffectiveWeight(weight)
    if (progress === 1) {
      blend.from.stop()
      actor.easedBlend = undefined
    }
  }
  if (gait !== 'Idle' || !reduceMotion || actor.blendTime > 0) actor.mixer.update(dt)
  if (gait !== 'Jump') filterForwardMotion(actor, dt, blendWeight)
  actor.blendTime = Math.max(0, actor.blendTime - dt)
}

// One geometry/texture set per style per viewer, with separate bones and clocks.
export function visitorModels() {
  const loader = new GLTFLoader()
  const sources = new Map<VisitorStyle,Promise<GLTF>>()
  async function create(style:VisitorStyle, name:'PlayerVisitor'|'RemoteVisitor'):Promise<Walker> {
    let pending = sources.get(style)
    if (!pending) {
      pending = loader.loadAsync(sitePath('assets/characters/' + style + '.glb'))
      sources.set(style,pending)
      pending.catch(() => sources.delete(style))
    }
    const {scene,animations} = await pending
    const model = clone(scene) as T.Group
    model.name = name
    model.scale.setScalar(visitorScale)
    model.traverse(node => { if (node instanceof T.Mesh) node.castShadow = node.receiveShadow = true })
    const mixer = new T.AnimationMixer(model)
    const actions: Walker['actions'] = new Map()
    for (const gait of ['Idle','Walk','Run','Jump'] as const) {
      const clip = animations.find(c => c.name === gait)
      if (!clip) throw Error('角色资源缺少 ' + gait + ' 动画。')
      const action = mixer.clipAction(gait==='Jump'?airborneClip(clip):clip)
      if (gait==='Jump') {
        action.setLoop(T.LoopOnce,1)
        action.clampWhenFinished = true
      }
      actions.set(gait, action)
    }
    if (name==='PlayerVisitor') for (const action of ['Wipe','Kneel','Bow'] as const) {
      const clip=animations.find(c=>c.name===action)
      if (clip) actions.set(action,mixer.clipAction(clip))
    }
    const phaseSamples = matchRunPhase && name === 'PlayerVisitor' ? gaitPhases(model, mixer, actions) : undefined
    const runPhases = steadyForwardLean ? phaseSamples?.get('Run') : undefined
    const forwardFilter = smoothForwardMotion && name === 'PlayerVisitor' ? ['Pelvis', 'Chest', 'Head'].map((name, index) => {
      const bone = model.getObjectByName(name)!
      const surface = stabilizeVisibleDepth ? upperSurface[name as keyof typeof upperSurface] : undefined
      // Phase samples store ankles first, followed by chest and head.
      const runCenter = runPhases && (index > 0 || followTorsoInRun)
        ? runPhases.reduce((total, sample) => total + (index === 0 ? sample.pelvisDepth! :
          (sample.surfaces ?? sample.pose)[index + 1].z), 0) / runPhases.length
        : undefined
      return { bone, original: bone.position.clone(), runCenter, surface }
    }) : undefined
    const lightingMaterials = softenVisitorLighting && name === 'PlayerVisitor' ? lightVisitor(model) : undefined
    return {model, style, mixer, actions, blendTime:0, phaseSamples, forwardFilter, lightingMaterials}
  }
  return {
    create,
    dispose() {
      for (const pending of sources.values()) void pending.then(({scene})=>releaseTree(scene),()=>{})
      sources.clear()
    }
  }
}

export function removeWalker(actor:Walker) {
  actor.mixer.stopAllAction()
  actor.mixer.uncacheRoot(actor.model)
  actor.model.traverse(node=>{ if(node instanceof T.SkinnedMesh)node.skeleton.dispose() })
  actor.lightingMaterials?.forEach(material => material.dispose())
  actor.model.removeFromParent()
}
