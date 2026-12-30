import * as T from 'three'
export { trackInitialAssets } from './initial-assets'
import { GardenCamera, type CameraCommand } from './camera'
import { buildEnvironment } from './environment'
import { buildPlots, releaseTree } from './plots'
import { gardenSky } from './sky'
import { contactShade } from './contact-shade'
import { findLandmark } from './landmarks'
import { memorialLens } from './memorial-lens'
import { lawnOrigins } from './places'
import type { MemorialAction } from './art/visitor-care'
import { loadCast, type VisitorStyle } from './art/cast'
import { plazaExit } from './plaza-map'
import { mountShopHint } from './shop-trigger'
import { shopVisit } from './shop-visit'
import { joinPlaza, type PresenceStatus } from './plaza-presence'
import { freeCamera } from './free-camera'
import { visitorInput } from './visitor-input'
import type { IslandId, Plot, Stage } from '../types'

type Pick = { kind:'island'; island:IslandId } | { kind: 'entrance' | 'plaza' | 'lawn' } | { kind: 'plot'; id: string } | {kind:'landmark'; id:string}
interface Handlers {
  pick(hit: Pick): void
  fail(): void
  presence(state:PresenceStatus): void
  canWalk(): boolean
}

export function createViewer(canvas: HTMLCanvasElement, handlers: Handlers) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.99
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  scene.name = 'PETOPIA'
  const sky = gardenSky(renderer,scene)
  const camera = new GardenCamera(canvas)
  const portrait=memorialLens(renderer)
  let hasMemorialFocus=false
  const env = buildEnvironment(scene,()=>{renderer.shadowMap.needsUpdate=true})
  const cast = new T.Raycaster()
  const pointer = new T.Vector2()
  let stage: Stage = 'public', data: Plot[] = [], selected: string | null = null
  let island:IslandId='cloud-garden'
  let plots: ReturnType<typeof buildPlots> | undefined
  let down: { x: number; y: number; id: number } | undefined
  const listeners = new AbortController()
  const listen = { signal: listeners.signal }
  const visitors = new T.Group()
  visitors.name = '园区访客'
  scene.add(visitors)
  const shade=contactShade(visitors)
  let style: VisitorStyle = 'female'
  let party: ReturnType<typeof loadCast> | undefined
  let plaza:ReturnType<typeof joinPlaza>|undefined
  function leavePlaza() {
    plaza?.dispose()
    plaza=undefined
  }
  let visitDone: ((ok:boolean)=>void) | undefined
  function endVisit(ok=true) {
    if(!visitDone)return
    const done=visitDone
    visitDone=undefined
    party?.stopVisit()
    visitors.visible=false
    camera.focus(stage,data.find(plot=>plot.id===selected),true,island)
    done(ok)
  }
  let shopping=false
  const available=()=>!shopping && visitors.visible && !visitDone && !document.hidden &&
    !canvas.closest('[inert]') && handlers.canWalk()
  const input=visitorInput(canvas,()=>!camera.inspection && available(),listeners.signal)
  const shopHint=mountShopHint(canvas)
  const fly=freeCamera(canvas,camera.camera,available,active=>{
    input.clear()
    down=undefined
    hovered.visible=false
    camera.controls.enabled=!active
    camera.inspection=fly.lens
    if(!active)camera.resize(canvas.clientWidth,canvas.clientHeight)
  },listeners.signal)
  const hovered = new T.Mesh(new T.RingGeometry(1.20, 1.26, 56), new T.MeshBasicMaterial({ color: 0xffe2a4, transparent: true, opacity: 0.87, depthWrite: false, side: T.DoubleSide }))
  hovered.rotation.x = -Math.PI / 2
  hovered.visible = false
  scene.add(hovered)
  const shopPlayer=()=> (stage==='public' || stage==='gate') && !fly.lens && available() &&
    !party?.airborne ? party?.position : undefined
  const shop=shopVisit(canvas,listeners.signal,shopPlayer,active=>{
    shopping=active
    camera.controls.enabled=!active
    input.clear()
    down=undefined
    hovered.visible=false
    shopHint.update()
  })
  function resize() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 700 ? 1.3 : 1.55))
    renderer.setSize(width, height, false)
    camera.resize(width, height)
  }
  const size = new ResizeObserver(resize)
  size.observe(canvas)
  resize()

  const landmarkBounds=new WeakMap<T.Object3D,T.Box3>()
  function mayHitLandmark(node:T.Object3D) {
    let box=landmarkBounds.get(node)
    if(!box){
      box=new T.Box3().setFromObject(node).expandByScalar(.25)
      landmarkBounds.set(node,box)
    }
    return cast.ray.intersectsBox(box)
  }
  function hitObjects():T.Object3D[] {
    const area=env.active
    if(!area)return []
    if(area.key==='public')return [area.entrance,area.fountain,...(area.bridges??[])].filter(
      (node):node is T.Object3D=>!!node && mayHitLandmark(node)
    )
    const walk=stage==='lawn'?[]:(area.landmarks ?? []).filter(mayHitLandmark)
    return [area.lawn!, ...(plots?[plots.group]:[]), ...walk]
  }
  function pick(event: PointerEvent): Pick | undefined {
    const rect = canvas.getBoundingClientRect()
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2)
    camera.camera.updateMatrixWorld()
    cast.setFromCamera(pointer, camera.camera)
    for (const hit of cast.intersectObjects(hitObjects(), true)) {
      const plotId = plots?.identify(hit)
      if (plotId) return { kind: 'plot', id: plotId }
      for (let node: T.Object3D | null = hit.object; node; node = node.parent) {
        if (node.userData.plazaIsland) return {kind:'island',island:node.userData.plazaIsland}
        if(typeof node.userData.landmark==='string')return {kind:'landmark',id:node.userData.landmark}
        if (node === env.active?.entrance) return { kind: 'plaza' }
        if (node === env.active?.fountain) return { kind: 'entrance' }
        if (node === env.active?.lawn) return { kind: 'lawn' }
      }
    }
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0 && handlers.canWalk()) canvas.focus({preventScroll:true})
    if(fly.lens)return
    down = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY, id: event.pointerId } : undefined
    hovered.visible = false
  }, listen)
  canvas.addEventListener('pointerup', event => {
    const click = down && down.id === event.pointerId && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 6
    down = undefined
    if (click && !visitDone) { const hit = pick(event); if (hit) handlers.pick(hit) }
  }, listen)
  canvas.addEventListener('pointercancel', () => { down = undefined }, listen)
  canvas.addEventListener('pointermove', event => {
    if (fly.lens || visitDone || event.buttons || event.pointerType !== 'mouse') return
    const hit = pick(event)
    canvas.style.cursor = hit ? 'pointer' : 'grab'
    hovered.visible = !!hit && hit.kind!=='landmark' && hit.kind!=='island'
    if (hit?.kind === 'plot') {
      const plot = data.find(plot => plot.id === hit.id)
      if (plot) hovered.position.set(plot.x, plot.y + 0.10, plot.z).add(plots!.group.position)
      hovered.scale.setScalar(0.97)
    } else if (hit?.kind === 'entrance') {
      hovered.position.set(0, 0.09, 0)
      hovered.scale.setScalar(5.13)
    } else if(hit?.kind==='plaza') {
      hovered.position.set(0,.09,23);hovered.scale.setScalar(2.45)
    } else if (hit?.kind==='lawn') {
      hovered.position.set(0, 0.145, -8).add(new T.Vector3(...lawnOrigins[island]))
      hovered.scale.setScalar(6.2)
    }
  }, listen)
  canvas.addEventListener('pointerleave', () => { hovered.visible = false }, listen)
  canvas.addEventListener('webglcontextlost', event => {
    shop.exit()
    event.preventDefault()
    renderer.setAnimationLoop(null)
    shopHint.update()
    endVisit(false)
    leavePlaza()
    handlers.fail()
  }, listen)

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let nextFrame = 0
  let previousFrame = 0
  function draw(now: number) {
    const dt = previousFrame ? Math.min(.1, Math.max(0, (now - previousFrame) / 1000)) : 0
    previousFrame = now
    if (party && visitors.visible) {
      if (shopping || fly.lens || !handlers.canWalk()) input.clear()
      const direction = input.direction(camera.controls.getAzimuthalAngle())
      const jump = input.takeJump()
      if (jump || direction.lengthSq()) camera.followVisitor(party.position)
      party.update(dt, direction, jump, shop.step(dt,party.position))
      shade.update(stage,island)
      if ((stage==='public' || stage==='gate') && direction.lengthSq()) {
        const destination = plazaExit(party.position.x,party.position.z)
        if (destination) handlers.pick({kind:'island',island:destination})
      }
    }
    shopHint.update(shopPlayer())
    plaza?.update(dt,motion.matches)
    env.active?.update(motion.matches ? 0 : now / 1000)
    sky.update(motion.matches ? 0 : dt)
    if(fly.lens)fly.update(dt)
    else camera.update(now, dt)
    if(hasMemorialFocus && canvas.clientWidth>=700 && renderer.extensions.has('EXT_color_buffer_float'))
      portrait.draw(scene,camera.camera,camera.camera.position.distanceTo(camera.controls.target))
    else renderer.render(scene,camera.camera)
  }
  return {
    start() {
      if (renderer.getContext().isContextLost()) return
      // Commit a frame with the actual route, data and loaded cast before revealing the garden.
      draw(performance.now())
      renderer.setAnimationLoop(now => {
        if (document.hidden || now + 0.5 < nextFrame) return
        nextFrame = now + 1000 / 60
        draw(now)
      })
    },
    setData(loaded: Plot[]) {
      if (plots) releaseTree(plots.group)
      data = loaded
      plots = data.length?buildPlots(data):undefined
      if(!plots)return
      plots.group.position.set(...lawnOrigins[island])
      plots.group.visible=env.active?.key===island
      scene.add(plots.group)
      renderer.shadowMap.needsUpdate = true
      plots.select(data.find(p => p.id === selected))
    },
    focus(next: Stage, id: string | null, instant = false, activeIsland:IslandId = 'cloud-garden', landmarkId?:string|null) {
      if(next!==stage || island!==activeIsland || id || landmarkId)shop.exit()
      endVisit()
      if(next!==stage || island!==activeIsland || id || landmarkId)fly.stop()
      const keepFollowing = camera.followingVisitor && stage === next && island === activeIsland && !id && !landmarkId
      island=activeIsland
      const changed=env.show(next,island)
      if(plots){plots.group.visible=env.active?.key===island;plots.group.position.set(...lawnOrigins[island])}
      if (next!=='public' || id || landmarkId) leavePlaza()
      stage = next
      selected = id
      const plot = data.find(p => p.id === id)
      hasMemorialFocus=next==='lawn' && !!plot?.memorial
      sky.focus(env.active?.key ?? 'public',next==='lawn'?lawnOrigins[island]:[0,0,0],hasMemorialFocus)
      plots?.select(plot)
      hovered.visible = false
      const landmark=stage==='lawn'||env.active?.key==='public'?undefined:findLandmark(island,landmarkId)
      visitors.visible = !id && !landmark
      if (visitors.visible) {
        party ??= loadCast(visitors, style, () => {renderer.shadowMap.needsUpdate = true}, () => data)
        party.stage(stage, island)
      }
      if (!keepFollowing && !fly.lens) {
        input.clear()
        camera.focus(stage,plot,instant||changed,island,landmark,landmark?env.active?.follows?.get(landmark.id):undefined)
      }
    },
    visit(name:MemorialAction,done:(ok:boolean)=>void){
      const plot=data.find(p=>p.id===selected)
      if(!hasMemorialFocus || !plot?.memorial){done(false);return}
      endVisit()
      input.clear()
      party ??= loadCast(visitors, style, () => {renderer.shadowMap.needsUpdate=true}, () => data)
      party.stage(stage,island)
      party.style(style)
      const origin=new T.Vector3(...lawnOrigins[island]).add(new T.Vector3(plot.x,plot.y,plot.z))
      visitors.visible=true
      visitDone=done
      hovered.visible=false
      camera.visit(name)
      party.visit(name,origin,endVisit)
    },
    endVisit,
    togglePresence() {
      if (import.meta.env.VITE_STATIC_DEMO==='true' || stage!=='public' || !visitors.visible || !party) return
      if (plaza) leavePlaza()
      else plaza=joinPlaza(scene,party,()=>{renderer.shadowMap.needsUpdate=true},handlers.presence)
    },
    visitor(nextStyle:VisitorStyle){
      style=nextStyle
      party?.style(style)
    },
    camera(action: CameraCommand) { if(fly.lens)fly.command(action); else camera.command(action) },
    dispose() {
      shopHint.dispose()
      renderer.setAnimationLoop(null)
      endVisit()
      fly.stop()
      listeners.abort()
      leavePlaza()
      party?.dispose()
      size.disconnect()
      portrait.dispose()
      camera.dispose()
      env.dispose()
      if (plots) releaseTree(plots.group)
      releaseTree(hovered)
      shade.dispose()
      sky.dispose()
      renderer.dispose()
    }
  }
}
