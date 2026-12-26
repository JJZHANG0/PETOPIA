import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sitePath } from '../../site-path'
import type { IslandId, Plot, Stage } from '../../types'
import { releaseTree } from '../plots'
import { canPassMemorials, groundAt, spawnFor } from '../walk-surface'
import { cleaningCloth, wipeReach, type MemorialAction } from './visitor-care'

export type VisitorStyle = 'female' | 'male'
type Gait = 'Idle' | 'Walk' | 'Run' | 'Jump'
interface Actor {
  model: T.Group
  mixer: T.AnimationMixer
  actions: Map<Gait | MemorialAction, T.AnimationAction>
  cloth?: ReturnType<typeof cleaningCloth>
  gait?: Gait
  blendTime: number
}

const jumpSpeed = 4.9
const gravity = 13.8
const jogSpeed = 1.65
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

function face(actor: Actor, dx: number, dz: number, dt: number) {
  if (Math.hypot(dx, dz) < .00001) return
  // Both exported figures face local -Z.
  const angle = Math.atan2(-dx, -dz) - actor.model.rotation.y
  actor.model.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-18 * dt))
}

function animate(actor: Actor, gait: Gait, pace: number, dt: number, reduceMotion: boolean) {
  const action = actor.actions.get(gait)!
  if (actor.gait !== gait) {
    const previous = actor.gait && actor.actions.get(actor.gait)
    action.reset().setEffectiveWeight(1).play()
    actor.blendTime = previous ? .13 : 0
    if (previous) action.crossFadeFrom(previous, actor.blendTime, false)
    actor.gait = gait
  }
  action.setEffectiveTimeScale(pace)
  if (gait !== 'Idle' || !reduceMotion || actor.blendTime > 0) actor.mixer.update(dt)
  actor.blendTime = Math.max(0, actor.blendTime - dt)
}

export function loadCast(parent: T.Group, initial: VisitorStyle, shadowChanged: () => void, currentPlots: () => readonly Plot[]) {
  const loader = new GLTFLoader()
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const position = new T.Vector3(), dogPosition = new T.Vector3()
  const trail: T.Vector2[] = []
  let trailLength = 0
  let stage: Stage, island: IslandId, ground = 0
  let person: Actor | undefined, dog: Actor | undefined
  let requestedStyle: VisitorStyle | undefined
  let visit: {name: MemorialAction, origin: T.Vector3, done: (ok:boolean)=>void, action?:T.AnimationAction} | undefined
  let closed = false, version = 0, shadowAge = 0, shadowDirty = false
  let yaw = .06, speed = 0, verticalSpeed = 0, airborne = false, introLeft = 0

  function placeModels() {
    if(!visit?.action)person?.model.position.copy(position)
    if (dog) {
      dog.model.position.copy(dogPosition)
      dog.model.position.y -= .010 * dog.model.scale.y
    }
  }

  function enter(nextStage: Stage, nextIsland: IslandId) {
    if (nextStage === stage && nextIsland === island) return
    stage = nextStage
    island = nextIsland
    const spawn = spawnFor(stage, island)
    const welcome = !motion.matches && (stage === 'public' || stage === 'gate')
    introLeft = welcome && groundAt(stage, island, spawn.x, spawn.z + .66) !== null ? .66 : 0
    ground = groundAt(stage, island, spawn.x, spawn.z + introLeft)!
    position.set(spawn.x, ground, spawn.z + introLeft)
    yaw = .06
    verticalSpeed = speed = 0
    airborne = false
    dogPosition.copy(position)
    // Place the companion beside the visitor on a continuous strip of solid ground.
    for (const sign of [1, -1]) {
      let valid = true
      for (let i = 1; i <= 12; i++) {
        const x=position.x + sign * 1.17 * i / 12, z=position.z - .17 * i / 12
        if (groundAt(stage, island, x,z) === null || !canPassMemorials(stage,island,currentPlots(),position,x,z)) {
          valid = false
          break
        }
      }
      if (valid) {
        dogPosition.x += sign * 1.17
        dogPosition.z -= .17
        dogPosition.y = groundAt(stage, island, dogPosition.x, dogPosition.z)!
        break
      }
    }
    trail.length = 0
    trail.push(new T.Vector2(position.x, position.z))
    trailLength = Math.hypot(dogPosition.x - position.x, dogPosition.z - position.z)
    if (person) person.model.rotation.y = yaw
    if (dog) dog.model.rotation.y = -.17
    placeModels()
    shadowChanged()
  }

  function stepTo(x: number, z: number) {
    const height = groundAt(stage, island, x, z)
    if (height === null || !canPassMemorials(stage,island,currentPlots(),position,x,z)) return false
    const distance = Math.hypot(x - position.x, z - position.z)
    if (distance > 0) {
      trail.push(new T.Vector2(x, z))
      trailLength += distance
    }
    position.x = x
    position.z = z
    ground = height
    return true
  }

  function move(dx: number, dz: number) {
    const steps = Math.ceil(Math.hypot(dx, dz) / .07)
    if (!steps) return
    const x = dx / steps, z = dz / steps
    for (let i = 0; i < steps; i++) {
      if (stepTo(position.x + x, position.z + z)) continue
      if (x) stepTo(position.x + x, position.z)
      if (z) stepTo(position.x, position.z + z)
    }
  }

  // Retrace the visitor's path so the dog also rounds fountains, buildings and shorelines.
  function follow(dt: number) {
    let advance = Math.min(Math.max(0, trailLength - 1.18), 2.5 * dt)
    while (advance > .00001 && trail.length) {
      const next = trail[0]
      const dx = next.x - dogPosition.x, dz = next.y - dogPosition.z
      const distance = Math.hypot(dx, dz)
      if (distance <= advance) {
        dogPosition.x = next.x
        dogPosition.z = next.y
        trail.shift()
      } else {
        dogPosition.x += dx * advance / distance
        dogPosition.z += dz * advance / distance
      }
      const covered = Math.min(distance, advance)
      advance -= covered
      trailLength -= covered
    }
    dogPosition.y = groundAt(stage, island, dogPosition.x, dogPosition.z) ?? dogPosition.y
  }

  function stopVisit() {
    if(!visit)return
    visit=undefined
    if(person){
      person.cloth?.()
      person.mixer.stopAllAction()
      person.gait=undefined
      person.model.rotation.y=yaw
      animate(person,'Idle',1,0,false)
    }
    if(dog)dog.model.visible=true
    placeModels()
    shadowChanged()
  }

  function updateVisit(dt:number) {
    if(!visit)return
    if(dog)dog.model.visible=false
    if(!person){
      if(!requestedStyle)visit.done(false)
      return
    }
    const {name,origin,done}=visit
    if(!visit.action){
      const action=person.actions.get(name)
      if(!action){done(false);return}
      person.mixer.stopAllAction()
      const actor=person.model
      actor.position.copy(origin)
      // The flat reverse stays clear of the carved animal, lanterns and flowers.
      actor.rotation.y=name==='Wipe'?Math.PI:0
      actor.position.z+=name==='Wipe'?-.493-wipeReach*actor.scale.z:1.12
      action.clampWhenFinished=true
      visit.action=action.reset().setLoop(T.LoopOnce,1).play()
      shadowChanged()
    }
    const action=visit.action
    person.mixer.update(dt)
    if(name==='Wipe')person.cloth?.(action.time/action.getClip().duration)
    shadowAge+=dt
    if(shadowAge>=.10){shadowChanged();shadowAge=0}
    if(action.paused)done(true)
  }

  function update(dt: number, direction: T.Vector3, jump: boolean) {
    dt = T.MathUtils.clamp(dt, 0, .10)
    if(visit)return updateVisit(dt)
    const x = position.x, z = position.z, y = position.y
    const dogX = dogPosition.x, dogZ = dogPosition.z
    if (jump || direction.lengthSq() || motion.matches) introLeft = 0
    if (jump && !airborne) {
      airborne = true
      verticalSpeed = jumpSpeed
    }
    if (direction.lengthSq()) {
      speed = Math.min(jogSpeed, speed + 6 * dt)
      move(direction.x * speed * dt, direction.z * speed * dt)
    } else {
      speed = 0
      if (person && introLeft > 0) {
        const stride = Math.min(introLeft, .44 * dt)
        move(0, -stride)
        introLeft -= stride
      }
    }
    if (airborne) {
      position.y += verticalSpeed * dt - .5 * gravity * dt * dt
      verticalSpeed -= gravity * dt
      if (verticalSpeed <= 0 && position.y <= ground) {
        airborne = false
        verticalSpeed = 0
      }
    }
    if (!airborne) position.y = ground
    follow(dt)
    placeModels()

    const pace = dt > 0 ? Math.hypot(position.x - x, position.z - z) / dt : 0
    const dogPace = dt > 0 ? Math.hypot(dogPosition.x - dogX, dogPosition.z - dogZ) / dt : 0
    if (person) {
      face(person, position.x - x, position.z - z, dt)
      yaw = person.model.rotation.y
      const gait = airborne ? 'Jump' : pace < .02 ? 'Idle' : pace > .88 ? 'Run' : 'Walk'
      // The baked stride advances .4 model units per walk cycle and .7 per run cycle.
      const scale = gait === 'Run' ? pace / 1.08 : gait === 'Walk' ? pace * 1.09 / (.4 * 1.08) : 1
      animate(person, gait, scale, dt, motion.matches)
    }
    if (dog) {
      face(dog, dogPosition.x - dogX, dogPosition.z - dogZ, dt)
      animate(dog, dogPace > .02 ? 'Walk' : 'Idle', dogPace > .02 ? Math.min(2.5, dogPace * .78 / (.38 * 1.13)) : 1, dt, motion.matches)
    }
    shadowAge += dt
    if (pace > 0 || dogPace > 0 || y !== position.y) shadowDirty = true
    if (shadowDirty && shadowAge >= .10) {
      shadowChanged()
      shadowDirty = false
      shadowAge = 0
    }
  }

  function remove(actor: Actor) {
    actor.mixer.stopAllAction()
    actor.mixer.uncacheRoot(actor.model)
    releaseTree(actor.model)
  }

  async function load(kind: VisitorStyle | 'corgi', epoch: number) {
    const {scene: model, animations} = await loader.loadAsync(sitePath('assets/characters/' + kind + '.glb'))
    const isDog = kind === 'corgi'
    if (closed || (!isDog && epoch !== version)) { releaseTree(model); return }
    const mixer = new T.AnimationMixer(model)
    const actions = new Map<Gait | MemorialAction,T.AnimationAction>()
    const gaits: Gait[] = isDog ? ['Idle', 'Walk'] : ['Idle', 'Walk', 'Run']
    for (const gait of gaits) {
      const clip = animations.find(clip => clip.name === gait)
      if (!clip) { releaseTree(model); throw new Error('角色资源缺少 ' + gait + ' 动画。') }
      actions.set(gait, mixer.clipAction(clip))
    }
    if (!isDog) {
      const jump=animations.find(clip=>clip.name==='Jump')
      if(!jump){releaseTree(model);throw Error('角色资源缺少 Jump 动画。')}
      const action = mixer.clipAction(airborneClip(jump)).setLoop(T.LoopOnce, 1)
      action.clampWhenFinished = true
      actions.set('Jump', action)
      for(const name of ['Wipe','Kneel','Bow'] as const){
        const clip=animations.find(c=>c.name===name)
        if(clip)actions.set(name,mixer.clipAction(clip))
      }
    }
    model.traverse(node => { if (node instanceof T.Mesh) node.castShadow = node.receiveShadow = true })
    model.name = isDog ? 'CompanionCorgi' : 'PlayerVisitor'
    model.scale.setScalar(isDog ? 1.13 : 1.08)
    model.rotation.y = isDog ? -.17 : yaw
    const actor: Actor = {model, mixer, actions, blendTime: 0}
    if (isDog) {dog=actor;model.visible=!visit}
    else {
      actor.cloth=cleaningCloth(model)
      if (person) remove(person)
      if(visit)visit.action=undefined
      person = actor
    }
    parent.add(model)
    animate(actor, 'Idle', 1, 0, false)
    placeModels()
    shadowChanged()
  }

  function start(kind: VisitorStyle | 'corgi', epoch: number) {
    void load(kind, epoch).catch(error => {
      if (closed || (kind !== 'corgi' && epoch !== version)) return
      if (kind !== 'corgi') requestedStyle = undefined
      console.error('PETOPIA character model', kind, error)
    })
  }
  function style(name: VisitorStyle) {
    if (name === requestedStyle) return
    requestedStyle = name
    start(name, ++version)
  }
  enter('public', 'cloud-garden')
  start('corgi', 0)
  style(initial)
  return {
    position, stage: enter, style, update, stopVisit,
    visit(name:MemorialAction,origin:T.Vector3,done:(ok:boolean)=>void){
      stopVisit()
      visit={name,origin,done}
      updateVisit(0)
    },
    dispose() {
      closed = true
      if (person) remove(person)
      if (dog) remove(dog)
    },
  }
}
