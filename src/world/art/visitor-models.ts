import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { sitePath } from '../../site-path'
import { releaseTree } from '../plots'
import type { MemorialAction } from './visitor-care'

export type VisitorStyle = 'female' | 'male'
export type Gait = 'Idle' | 'Walk' | 'Run' | 'Jump'
export interface Walker {
  style: VisitorStyle
  model: T.Group
  mixer: T.AnimationMixer
  actions: Map<Gait | MemorialAction, T.AnimationAction>
  gait?: Gait
  blendTime: number
}

export const jumpSpeed = 4.9
export const gravity = 13.8
const jumpDuration = 2 * jumpSpeed / gravity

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
  const action = actor.actions.get(gait)!
  if (actor.gait !== gait) {
    const previous = actor.gait && actor.actions.get(actor.gait)
    action.reset().setEffectiveWeight(1).play()
    actor.blendTime = previous ? .13 : 0
    if (previous) action.crossFadeFrom(previous, actor.blendTime, false)
    else if (reduceMotion && gait==='Idle') actor.mixer.update(0)
    actor.gait = gait
  }
  action.setEffectiveTimeScale(pace)
  if (gait !== 'Idle' || !reduceMotion || actor.blendTime > 0) actor.mixer.update(dt)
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
    model.scale.setScalar(1.08)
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
    return {model, style, mixer, actions, blendTime:0}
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
  actor.model.removeFromParent()
}
