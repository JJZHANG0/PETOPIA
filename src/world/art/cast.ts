import { sitePath } from '../../site-path'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { releaseTree } from '../plots'

export type VisitorStyle='female'|'male'
interface Actor {
  model:T.Group
  mixer:T.AnimationMixer
  idle:T.AnimationAction
  walk:T.AnimationAction
  dog:boolean
  travel:number
  moving:boolean
}

export function loadCast(parent:T.Group,initial:VisitorStyle,shadowChanged:()=>void) {
  const loader=new GLTFLoader(),motion=window.matchMedia('(prefers-reduced-motion: reduce)')
  const actors=new Set<Actor>()
  let closed=false,version=0,gate=false,previous:number|undefined
  let person:Actor|undefined,shadowTime=0
  const duration=1.66, brakingTime=.28*duration
  const approachSpeed=.66/(duration-brakingTime/2)

  function place(a:Actor){
    const targetZ=a.dog?(gate?27.42:14.70):(gate?27.60:14.87)
    const remaining=a.moving?Math.max(0,duration-a.travel):0
    const speedFraction=Math.min(1,remaining/brakingTime)
    const distance=approachSpeed*(remaining>brakingTime?remaining-brakingTime/2:remaining*speedFraction/2)
    const x=a.dog?.57:-.60, z=targetZ+distance
    // The central promenade is below zero; the gate medallion has a raised
    // stone lip. Step up over a sole length while crossing the outer edge.
    const radius=Math.hypot(x,z-27)
    const step=gate?1-T.MathUtils.smoothstep(radius,1.11,1.35):0
    const ground=T.MathUtils.lerp(-.014,.060,step)
    const sole=a.dog?.010*a.model.scale.y:0
    a.model.position.set(x,ground-sole,z)
    if(a.moving){
      // The planted human foot sweeps .24 m during 60% of each walk cycle.
      const stride=a.dog?.38:.24/.60
      const clipSpeed=stride*a.model.scale.z/a.walk.getClip().duration
      a.walk.setEffectiveTimeScale(approachSpeed*speedFraction/clipSpeed)
    }
  }
  function arrive(a:Actor,walk:boolean){
    a.travel=walk?0:duration;a.moving=walk
    a.walk.stop();a.idle.stop()
    if(walk)a.walk.reset().setEffectiveWeight(1).play()
    else a.idle.reset().setEffectiveWeight(1).play()
    a.mixer.update(0);place(a);shadowChanged()
  }
  function remove(a:Actor){
    a.mixer.stopAllAction();a.mixer.uncacheRoot(a.model)
    actors.delete(a);releaseTree(a.model)
  }
  async function load(kind:VisitorStyle|'corgi',epoch:number){
    const {scene:model,animations}=await loader.loadAsync(sitePath(`assets/characters/${kind}.glb`))
    if(closed||(kind!=='corgi'&&epoch!==version)){releaseTree(model);return}
    const idle=animations.find(c=>c.name==='Idle'),walk=animations.find(c=>c.name==='Walk')
    if(!idle||!walk){releaseTree(model);throw new Error('角色资源缺少 Idle 或 Walk 动画。')}
    const isDog=kind==='corgi',replacing=!isDog&&!!person
    const mixer=new T.AnimationMixer(model)
    const a:Actor={model,mixer,idle:mixer.clipAction(idle),walk:mixer.clipAction(walk),dog:isDog,travel:0,moving:false}
    model.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
    model.rotation.y=isDog?-.17:.06;model.scale.setScalar(isDog?1.13:1.08)
    if(!isDog){if(person)remove(person);person=a}
    actors.add(a);parent.add(model)
    arrive(a,!motion.matches&&!replacing)
  }
  function start(name:VisitorStyle|'corgi',epoch:number){
    void load(name,epoch).catch(e=>console.error('PETOPIA character model',name,e))
  }
  function reduceMotion(){if(motion.matches)actors.forEach(a=>arrive(a,false))}
  motion.addEventListener('change',reduceMotion)
  start('corgi',0);start(initial,++version)
  return {
    stage(atGate:boolean){
      if(atGate===gate)return
      gate=atGate
      actors.forEach(a=>arrive(a,!motion.matches))
    },
    style(name:VisitorStyle){start(name,++version)},
    update(time:number){
      const dt=previous===undefined?0:Math.max(0,Math.min(.10,time-previous))
      previous=time
      if(motion.matches)return
      let walked=false
      for(const a of actors){
        if(a.moving){
          walked=true;a.travel=Math.min(duration,a.travel+dt)
          if(a.travel>=duration-.24&&!a.idle.isRunning()){
            a.idle.reset().setEffectiveWeight(1).play()
            a.idle.crossFadeFrom(a.walk,.24,false)
          }
          if(a.travel>=duration){a.moving=false;a.walk.stop();a.idle.setEffectiveWeight(1)}
          place(a)
        }
        a.mixer.update(dt)
      }
      if(walked&&time-shadowTime>.16){shadowTime=time;shadowChanged()}
    },
    dispose(){
      closed=true;motion.removeEventListener('change',reduceMotion)
      for(const a of [...actors])remove(a)
    }
  }
}
