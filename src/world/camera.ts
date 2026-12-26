import { MathUtils, Object3D, PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { MemorialAction } from './art/visitor-care'
import type { Landmark } from './landmarks'
import { lawnOrigins } from './places'
import type { IslandId, Plot, Stage } from '../types'

export type CameraCommand = 'zoomIn' | 'zoomOut' | 'reset' | 'rotateLeft' | 'rotateRight'
type View = { eye: Vector3; target: Vector3 }
// The nearest diagonal monument is three metres away on both axes.
const visitDistanceScale=.77
const vector = (x: number, y: number, z: number) => new Vector3(x, y, z)

export class GardenCamera {
  readonly camera = new PerspectiveCamera(46, 1, 0.1, 580)
  readonly controls: OrbitControls
  private stage: Stage = 'public'
  private island:IslandId = 'cloud-garden'
  private plot?: Plot
  private landmark?: Landmark
  private subject?: Object3D
  private visitorFeet?: Vector3
  private gesture?: MemorialAction
  private beforeVisit?: View
  private lastSubject = new Vector3()
  private delta = new Vector3()
  private narrow = false
  private aspect = 1
  private flight?: { start: number; duration: number; from: View; to: View }

  constructor(canvas: HTMLCanvasElement) {
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.1
    this.controls.minDistance = 1.65
    this.controls.maxDistance = 83
    this.controls.minPolarAngle = 0.08
    this.controls.maxPolarAngle = Math.PI * 0.55
    this.controls.panSpeed = 0.65
    this.controls.rotateSpeed = 0.62
    this.controls.addEventListener('start', () => { this.flight = undefined })
    this.focus('public', undefined, true)
  }

  private view(): View {
    const origin = new Vector3(...lawnOrigins[this.island])
    if(this.landmark) {
      const target=vector(...this.landmark.target)
      const offset=vector(...this.landmark.eye).sub(target)
      if(this.subject)target.add(this.lastSubject)
      // Keep wide elevations legible in portrait without cropping the subject's sides.
      if(this.narrow)offset.multiplyScalar(Math.min(1.8,1/Math.max(.5,this.aspect)))
      return {target,eye:target.clone().add(offset)}
    }
    if (this.plot) {
      const {x,y,z,memorial}=this.plot
      if(this.gesture){
        const wipe=this.gesture==='Wipe'
        const target=vector(x,y+.91,z+(wipe?-.63:.51)).add(origin)
        const offset=wipe?vector(-2.72,.67,-2.06):vector(2.76,.82,2.12)
        return {target,eye:target.clone().addScaledVector(offset,visitDistanceScale)}
      }
      const target=vector(x,y+(memorial?1.06:.20),z).add(origin)
      const offset=memorial?vector(-.23,.23,3.23):vector(1.12,2.9,3.95)
      return {target,eye:target.clone().add(offset.multiplyScalar(this.narrow?1.2:1))}
    }
    if(this.stage==='lawn'){
      const target=vector(0,0,-8).add(origin)
      const offset=this.narrow?vector(0,.86,.51).normalize().multiplyScalar(Math.max(27,23.2/this.aspect)):vector(.05,16.8,14.8)
      return {target,eye:target.clone().add(offset)}
    }
    if(this.stage==='cemetery')return {target:vector(11.3,3.84,-12.8),eye:vector(5.3,2.22,9.8)}
    if(this.stage==='moonlake')return {target:vector(.5,2.8,-12),eye:vector(-7.3,4.8,21.8)}
    if(this.stage==='city')return {target:vector(0,2.63,-1.5),eye:vector(.6,2.78,12.8)}
    if(this.stage==='gate')return {target:vector(0,3.36,23),eye:vector(.2,2.05,this.narrow?43.5:34.45)}
    const scale=Math.max(1,1.42/this.aspect)
    return {target:vector(0,0,5),eye:vector(0,55,62).multiplyScalar(scale).add(vector(0,0,5))}
  }

  resize(width: number, height: number) {
    this.aspect = width / Math.max(height, 1)
    this.camera.aspect = this.aspect
    this.camera.updateProjectionMatrix()
    const narrow = this.camera.aspect < 0.9
    if (this.gesture){
      this.narrow=narrow
      this.beforeVisit=undefined
      this.visit(this.gesture)
    }else if (narrow !== this.narrow) {
      this.narrow = narrow
      if (!this.visitorFeet) this.focus(this.stage,this.plot,true,this.island,this.landmark,this.subject)
    }
  }

  private move(to: View, instant = false, duration = 850) {
    // Flush residual orbit damping before taking control of the pose.
    this.controls.enableDamping = false
    this.controls.update()
    this.controls.enableDamping = true
    if (instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.flight = undefined
      this.camera.position.copy(to.eye)
      this.controls.target.copy(to.target)
      this.controls.update()
      return
    }
    this.flight = { start: performance.now(), duration, from: { eye: this.camera.position.clone(), target: this.controls.target.clone() }, to }
  }

  focus(stage: Stage, plot?: Plot, instant = false, island: IslandId = this.island, landmark?:Landmark, subject?:Object3D) {
    const restore=this.beforeVisit
    this.beforeVisit=undefined
    this.camera.zoom=1
    this.gesture=undefined
    this.visitorFeet = undefined
    this.controls.enablePan = true
    this.controls.maxDistance = stage==='public' ? Math.max(105,140/this.aspect) : 83
    this.stage = stage
    this.island = island
    this.landmark=landmark
    this.subject=subject
    if(subject)subject.getWorldPosition(this.lastSubject)
    this.plot = plot
    if (this.narrow && plot) this.camera.setViewOffset(1000,1000,0,155,1000,1000)
    else this.camera.clearViewOffset()
    this.camera.aspect = this.aspect
    this.camera.updateProjectionMatrix()
    this.move(restore??this.view(), instant)
  }

  visit(name:MemorialAction){
    if(!this.gesture)this.beforeVisit=this.flight?.to??{eye:this.camera.position.clone(),target:this.controls.target.clone()}
    this.gesture=name
    this.camera.clearViewOffset()
    // Widen the lens on phones instead of placing the camera behind the next plot.
    this.camera.zoom=visitDistanceScale*MathUtils.clamp(this.aspect/.90,.4,1)
    this.camera.aspect=this.aspect
    this.camera.updateProjectionMatrix()
    // Cut to the reverse when wiping so the camera never travels through the stone.
    this.move(this.view(),true)
  }

  get followingVisitor() { return !!this.visitorFeet }

  followVisitor(feet: Vector3) {
    if (this.visitorFeet) return
    const bearing = this.controls.getAzimuthalAngle()
    const distance = this.narrow ? 5.4 : 4.5
    const target = feet.clone()
    target.y += .95
    const eye = target.clone().add(vector(Math.sin(bearing) * distance, 1.55, Math.cos(bearing) * distance))
    this.subject = undefined
    this.visitorFeet = feet
    this.lastSubject.copy(feet)
    this.controls.enablePan = false
    this.move({eye, target}, false, 320)
  }

  command(action: CameraCommand) {
    if (action === 'reset') return this.focus(this.stage,this.plot,false,this.island)
    const target = this.controls.target.clone()
    const offset = this.camera.position.clone().sub(target)
    if (action === 'rotateLeft' || action === 'rotateRight') {
      offset.applyAxisAngle(vector(0, 1, 0), action === 'rotateLeft' ? -0.28 : 0.28)
    } else {
      offset.setLength(MathUtils.clamp(offset.length() * (action === 'zoomIn' ? 0.8 : 1.25), this.controls.minDistance, this.controls.maxDistance))
    }
    this.move({ target, eye: offset.add(target) }, false, 260)
  }

  update(now: number, dt: number) {
    if (this.visitorFeet || this.subject) {
      if (this.visitorFeet) this.delta.copy(this.visitorFeet)
      else this.subject?.getWorldPosition(this.delta)
      this.delta.sub(this.lastSubject)
      // Let the visitor rise within the frame while the camera eases over changes in height.
      if (this.visitorFeet) this.delta.y *= 1 - Math.exp(-3.5 * dt)
      this.lastSubject.add(this.delta)
      if (this.flight) {
        if (this.visitorFeet) {
          this.flight.from.eye.add(this.delta)
          this.flight.from.target.add(this.delta)
        }
        this.flight.to.eye.add(this.delta)
        this.flight.to.target.add(this.delta)
      } else {
        this.camera.position.add(this.delta)
        this.controls.target.add(this.delta)
      }
    }
    if (this.flight) {
      const { start, duration, from, to } = this.flight
      const t = Math.min(1, (now - start) / duration)
      const blend = t * t * (3 - 2 * t)
      this.camera.position.lerpVectors(from.eye, to.eye, blend)
      this.controls.target.lerpVectors(from.target, to.target, blend)
      if (t >= 1) this.flight = undefined
    }
    const target = this.controls.target
    const x = MathUtils.clamp(target.x, -48, 48), z = MathUtils.clamp(target.z, -63, 46)
    const y = MathUtils.clamp(target.y, 0, 20)
    this.camera.position.set(this.camera.position.x + x - target.x, this.camera.position.y + y - target.y, this.camera.position.z + z - target.z)
    target.set(x, y, z)
    this.controls.update()
    if(this.camera.position.y<.32){this.camera.position.y=.32;this.camera.lookAt(target)}
  }
  dispose() { this.controls.dispose() }
}
