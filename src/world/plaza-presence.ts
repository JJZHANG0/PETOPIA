import * as T from 'three'
import { sitePath } from '../site-path'
import type { loadCast } from './art/cast'
import { animate, removeWalker, type Walker } from './art/visitor-models'
import { contactShade } from './contact-shade'

type Cast = ReturnType<typeof loadCast>
type Pose = NonNullable<ReturnType<Cast['pose']>>
type Peer = Pose & { id:string }
type Guest = { target:Peer; walker?:Walker; shade?:ReturnType<typeof contactShade> }
export type PresenceStatus = 'off' | 'connecting' | 'retrying' | number

async function exchange(body:Pose | {leave:true}, signal?:AbortSignal):Promise<Peer[]> {
  const response = await fetch(sitePath('api/presence'), {
    method:'POST', credentials:'same-origin', cache:'no-store',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
    keepalive:'leave' in body, signal:signal && AbortSignal.any([signal,AbortSignal.timeout(3000)])
  })
  if (!response.ok) throw Error('Plaza unavailable')
  const {peers}=await response.json()
  if (!Array.isArray(peers)) throw Error('Missing plaza visitors')
  return peers
}

// Runs only after opting in. The local simulation never waits for the network.
export function joinPlaza(scene:T.Scene, party:Cast, shadowChanged:()=>void, status:(state:PresenceStatus)=>void) {
  const group=new T.Group()
  group.name='PublicVisitors'
  scene.add(group)
  const guests=new Map<string,Guest>()
  const lifecycle=new AbortController()
  let session:AbortController|undefined
  let timer=0, first=true, shadowAge=0, shadowDirty=false
  const destination=new T.Vector3()

  function remove(id:string) {
    const guest=guests.get(id)
    if (!guest) return
    guests.delete(id)
    guest.shade?.dispose()
    if (guest.walker) {
      removeWalker(guest.walker)
      shadowChanged()
    }
  }
  function sync(peers:Peer[]) {
    for (const id of guests.keys()) if (!peers.some(p=>p.id===id)) remove(id)
    for (const peer of peers) {
      const guest=guests.get(peer.id)
      if (guest?.target.style===peer.style) {
        guest.target=peer
        continue
      }
      if (guest) remove(peer.id)
      const entry:Guest={target:peer}
      guests.set(peer.id,entry)
      void party.models.create(peer.style,'RemoteVisitor').then(walker=>{
        if (guests.get(peer.id)!==entry) { removeWalker(walker); return }
        entry.walker=walker
        entry.shade=contactShade(group)
        const {x,y,z,yaw}=entry.target
        walker.model.position.set(x,y,z)
        walker.model.rotation.y=yaw
        group.add(walker.model)
        shadowChanged()
      }).catch(()=>{
        if (guests.get(peer.id)===entry) remove(peer.id)
      })
    }
  }
  function pause() {
    if (!session) return
    session.abort()
    session=undefined
    clearTimeout(timer)
    sync([])
    void exchange({leave:true}).catch(()=>{}) // The server also expires disconnected visitors.
  }
  function resume() {
    if (session || document.hidden || lifecycle.signal.aborted) return
    session=new AbortController()
    const {signal}=session
    let retry=800
    status('connecting')
    async function poll() {
      const pose=party.pose()
      let delay=200
      if (pose) {
        try {
          const peers=await exchange(pose,signal)
          if (signal.aborted) return
          if (first) {
            party.spaceAtEntrance(peers)
            first=false
          }
          sync(peers)
          status(peers.length)
          retry=800
          if (!peers.length && pose.gait==='Idle') delay=850
        } catch {
          if (signal.aborted) return
          sync([])
          status('retrying')
          delay=retry
          retry=Math.min(8000,retry*2)
        }
      }
      if (!signal.aborted) timer=window.setTimeout(poll,delay)
    }
    void poll()
  }
  const options={signal:lifecycle.signal}
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume(),options)
  window.addEventListener('pagehide',pause,options)
  window.addEventListener('pageshow',resume,options)
  resume()
  return {
    update(dt:number,reduceMotion:boolean) {
      shadowAge+=dt
      for (const {target,walker,shade} of guests.values()) {
        if (!walker) continue
        const {model}=walker
        const {x,y,z,yaw,gait}=target
        const pos=model.position
        // Interpolate between samples along the shortest arc, including across ±π.
        const delta=yaw-model.rotation.y
        const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
        const gap=pos.distanceToSquared(destination.set(x,y,z))
        const blend=gap>9 ? 1 : 1-Math.exp(-14*dt)
        pos.lerp(destination,blend)
        model.rotation.y+=turn*blend
        const visible=pos.distanceToSquared(party.position)>.49
        if (model.visible!==visible || gap>1e-6 || Math.abs(turn)>.001 || walker.gait!==gait) shadowDirty=true
        model.visible=visible
        animate(walker,gait,gait==='Run'?1.52:gait==='Walk'?1.1:1,dt,reduceMotion)
        shade?.update('public','cloud-garden',model)
      }
      if (shadowDirty && shadowAge>=.1) { shadowChanged();shadowAge=0;shadowDirty=false }
    },
    dispose() {
      lifecycle.abort()
      pause()
      group.removeFromParent()
      status('off')
    }
  }
}
