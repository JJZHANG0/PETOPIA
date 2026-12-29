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

// Retain the authored sight line while orbiting a nearby point on the path.
// A distant point of interest must not become a long camera boom on rotation.
function pathView(eye: Vector3, toward: Vector3): View {
  return { eye, target: eye.clone().add(toward.sub(eye).clampLength(0, 8.5)) }
}

export class GardenCamera {
  private readonly orbit = new PerspectiveCamera(46, 1, 0.1, 580)
  inspection?: PerspectiveCamera
  get camera(){return this.inspection??this.orbit}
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
    this.controls.screenSpacePanning = false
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
      if(this.narrow)offset.multiplyScalar(1.2).clampLength(0,18)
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
      const target=vector(0,0,-6.8).add(origin)
      const offset=vector(.05,16.8,10.8)
      return {target,eye:target.clone().add(offset)}
    }
    if(this.stage==='cemetery')return pathView(vector(4.70,1.85,12.2),vector(11.3,3.55,-12.8))
    if(this.stage==='moonlake')return pathView(vector(-7.7,3.1,24.7),vector(.5,2.8,-12))
    if(this.stage==='city')return pathView(vector(.6,2.38,15.35),vector(0,2.70,-1.5))
    if(this.stage==='gate')return pathView(vector(.2,2.05,this.narrow?37:35.7),vector(0,3.36,23))
    return pathView(vector(0,2.24,21.4),vector(0,1.90,9))
  }

  // OrbitControls applies these same bounds to wheel, pinch, middle-button
  // dolly, commands and scripted moves. Only the plot grid needs a high view.
  private limits(center: Vector3) {
    const controls = this.controls
    const follow = !!this.visitorFeet
    const grid = this.stage === 'lawn' && !this.plot && !follow
    controls.maxDistance = this.gesture ? 3.4 : follow ? 8 : this.plot ? 6.5 : grid ? 20.25 : this.landmark ? 18 : 11.5
    controls.minPolarAngle = grid ? .46 : this.landmark ? 1.16 : .98
    controls.maxPolarAngle = grid ? 1.45 : Math.PI * .55
    controls.enablePan = !follow && !this.subject && !this.gesture
    controls.cursor.copy(center)
    controls.maxTargetRadius = controls.enablePan ? (grid ? 7 : this.plot ? 1 : 3.5) : Infinity
  }

  private frame() {
    // Cap horizontal coverage on ultrawide displays. Keep the visitor's feet
    // in the lower part of the entrance view when vertical space is cropped.
    const wide = Math.max(1, this.aspect / 2.5)
    const path = this.stage !== 'lawn' && !this.landmark && !this.visitorFeet
    const shift = path ? Math.min(.45, (wide - 1) * .45) : this.narrow && this.plot && !this.gesture ? .155 : 0
    if (shift) this.camera.setViewOffset(1, 1, 0, shift, 1, 1)
    else this.camera.clearViewOffset()
    this.camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(23)) / wide))
    // Widen the lens on phones instead of placing the camera behind the next plot.
    this.camera.zoom = this.gesture ? visitDistanceScale * MathUtils.clamp(this.aspect / .90, .4, 1) : 1
    this.camera.aspect = this.aspect
    this.camera.updateProjectionMatrix()
  }

  resize(width: number, height: number) {
    this.aspect = Math.max(width, 1) / Math.max(height, 1)
    const wasNarrow = this.narrow
    this.narrow = this.aspect < 0.9
    if(this.inspection){
      this.inspection.aspect=this.aspect
      this.inspection.updateProjectionMatrix()
      return
    }
    if (this.gesture){
      this.beforeVisit=undefined
      this.visit(this.gesture)
    }else if (wasNarrow !== this.narrow && !this.visitorFeet) {
      this.focus(this.stage,this.plot,true,this.island,this.landmark,this.subject)
    }else this.frame()
  }

  private move(to: View, instant = false, duration = 850, center?: Vector3) {
    // Flush residual orbit damping before taking control of the pose.
    this.controls.enableDamping = false
    this.controls.update()
    this.controls.enableDamping = true
    if (center) this.limits(center)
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
    this.gesture=undefined
    this.visitorFeet = undefined
    this.stage = stage
    this.island = island
    this.landmark=landmark
    this.subject=subject
    if(subject)subject.getWorldPosition(this.lastSubject)
    this.plot = plot
    this.frame()
    const view = this.view()
    this.move(restore??view, instant, 850, view.target)
  }

  visit(name:MemorialAction){
    if(!this.gesture)this.beforeVisit=this.flight?.to??{eye:this.camera.position.clone(),target:this.controls.target.clone()}
    this.gesture=name
    this.frame()
    // Cut to the reverse when wiping so the camera never travels through the stone.
    const view = this.view()
    this.move(view,true,850,view.target)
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
    this.frame()
    this.move({eye, target}, false, 320, target)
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
      // The current pose can still be outside the destination's orbit. Applying
      // its constraints mid-flight would snap a lawn view straight to a grave.
      if (t < 1) {
        this.camera.lookAt(this.controls.target)
        return
      }
      this.flight = undefined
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
