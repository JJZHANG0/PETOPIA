import * as T from 'three'
import type { IslandId, Plot, Stage } from '../../types'
import { releaseTree } from '../plots'
import { canPassMemorials, groundAt, spawnFor } from '../walk-surface'
import { cleaningCloth, wipeReach, type MemorialAction } from './visitor-care'
import { animate, gravity, jumpSpeed, removeWalker, resetForwardMotion, visitorModels, type Walker, type VisitorStyle } from './visitor-models'
import { jogSpeed, runReferenceSpeed } from './visitor-pace'
export type { VisitorStyle } from './visitor-models'

type Actor = Walker & { cloth: ReturnType<typeof cleaningCloth> }

function face(actor: Actor, dx: number, dz: number, dt: number) {
  if (Math.hypot(dx, dz) < .00001) return
  // Both exported figures face local -Z.
  const angle = Math.atan2(-dx, -dz) - actor.model.rotation.y
  actor.model.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-18 * dt))
}

export function loadCast(parent: T.Group, initial: VisitorStyle, shadowChanged: () => void, currentPlots: () => readonly Plot[]) {
  const models = visitorModels()
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const position = new T.Vector3()
  let stage: Stage, island: IslandId, ground = 0
  let person: Actor | undefined
  let requestedStyle: VisitorStyle | undefined
  let visit: {name: MemorialAction, origin: T.Vector3, done: (ok:boolean)=>void, action?:T.AnimationAction} | undefined
  let closed = false, version = 0, shadowAge = 0, shadowDirty = false
  let yaw = 0, speed = 0, verticalSpeed = 0, airborne = false, introLeft = 0

  function placeVisitor() {
    if(!visit?.action)person?.model.position.copy(position)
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
    yaw = stage==='public' || stage==='gate' ? 0 : .06
    verticalSpeed = speed = 0
    airborne = false
    if (person) person.model.rotation.y = yaw
    placeVisitor()
    shadowChanged()
  }

  function stepTo(x: number, z: number) {
    const height = groundAt(stage, island, x, z)
    if (height === null || !canPassMemorials(stage,island,currentPlots(),position,x,z)) return false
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

  function stopVisit() {
    if(!visit)return
    visit=undefined
    if(person){
      person.cloth()
      person.mixer.stopAllAction()
      person.gait=undefined
      person.model.rotation.y=yaw
      animate(person,'Idle',1,0,false)
    }
    placeVisitor()
    shadowChanged()
  }

  function updateVisit(dt:number) {
    if(!visit)return
    if(!person){
      if(!requestedStyle)visit.done(false)
      return
    }
    const {name,origin,done}=visit
    if(!visit.action){
      const action=person.actions.get(name)
      if(!action){done(false);return}
      resetForwardMotion(person)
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
    if(name==='Wipe')person.cloth(action.time/action.getClip().duration)
    shadowAge+=dt
    if(shadowAge>=.10){shadowChanged();shadowAge=0}
    if(action.paused)done(true)
  }

  function update(dt: number, direction: T.Vector3, jump: boolean,
    guided?:{dx:number,dz:number,stride:number,brisk:boolean}) {
    dt = T.MathUtils.clamp(dt, 0, .10)
    if(visit)return updateVisit(dt)
    const x = position.x, z = position.z, y = position.y
    if (jump || direction.lengthSq() || motion.matches) introLeft = 0
    if (jump && !airborne) {
      airborne = true
      verticalSpeed = jumpSpeed
    }
    if (guided) {
      speed = introLeft = 0
      const distance = Math.hypot(guided.dx,guided.dz)
      if (distance && guided.stride) {
        const fraction = Math.min(1,guided.stride/distance)
        move(guided.dx*fraction,guided.dz*fraction)
      }
    } else if (direction.lengthSq()) {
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
    placeVisitor()

    const pace = dt > 0 ? Math.hypot(position.x - x, position.z - z) / dt : 0
    if (person) {
      face(person, guided?.dx ?? position.x - x, guided?.dz ?? position.z - z, dt)
      if (guided && yaw!==person.model.rotation.y) shadowDirty=true
      yaw = person.model.rotation.y
      const gait = airborne ? 'Jump' : pace < .02 ? 'Idle' : (guided?.brisk ?? pace > .88) ? 'Run' : 'Walk'
      const scale = gait === 'Run' ? pace / runReferenceSpeed : gait === 'Walk' ? pace * 1.09 / (.4 * 1.08) : 1
      animate(person, gait, scale, dt, motion.matches)
    }
    shadowAge += dt
    if (pace > 0 || y !== position.y) shadowDirty = true
    if (shadowDirty && shadowAge >= .10) {
      shadowChanged()
      shadowDirty = false
      shadowAge = 0
    }
  }

  function remove(actor:Actor) {
    const cloth = actor.model.getObjectByName('CleaningCloth')
    if (cloth) releaseTree(cloth)
    removeWalker(actor)
  }

  async function load(kind: VisitorStyle, epoch: number) {
    const walker = await models.create(kind,'PlayerVisitor')
    if (closed || epoch !== version) { removeWalker(walker); return }
    const {model}=walker
    model.rotation.y = yaw
    const cloth = cleaningCloth(model)
    if (person) remove(person)
    if (visit) visit.action = undefined
    person = {...walker, cloth}
    parent.add(model)
    animate(person, 'Idle', 1, 0, false)
    placeVisitor()
    shadowChanged()
  }

  function style(name: VisitorStyle) {
    if (name === requestedStyle) return
    requestedStyle = name
    const epoch = ++version
    void load(name, epoch).catch(error => {
      if (closed || epoch !== version) return
      requestedStyle = undefined
      console.error('PETOPIA character model', name, error)
    })
  }
  enter('public', 'cloud-garden')
  style(initial)
  return {
    position, stage: enter, style, update, stopVisit, models,
    get airborne() { return airborne },
    // Only the newcomer yields the shared spawn. Never reposition someone already exploring.
    spaceAtEntrance(peers:readonly {x:number,z:number}[]) {
      const spawn=spawnFor(stage,island)
      if (airborne || position.x!==spawn.x || Math.abs(position.z-spawn.z)>.67 || speed>0) return
      if (!peers.some(p=>Math.hypot(p.x,p.z-spawn.z)<.90)) return
      // Stagger arrivals along the path, above the thumb controls on phones.
      for (const [x,forward] of [[.84,2.1],[-.84,2.1],[0,3.45],[1.18,3.7],[-1.18,3.7]]) {
        const z=spawn.z-forward
        if (peers.some(p=>Math.hypot(p.x-x,p.z-z)<.90)) continue
        if (stepTo(x,z)) {
          position.y=ground
          introLeft=0
          placeVisitor()
          shadowChanged()
          break
        }
      }
    },
    pose() {
      if (stage!=='public' || visit || !person?.gait) return
      const {x,y,z}=position
      return {x,y,z,yaw,style:person.style,gait:person.gait}
    },
    visit(name:MemorialAction,origin:T.Vector3,done:(ok:boolean)=>void){
      stopVisit()
      visit={name,origin,done}
      updateVisit(0)
    },
    dispose() {
      closed = true
      if (person) remove(person)
      models.dispose()
    },
  }
}
