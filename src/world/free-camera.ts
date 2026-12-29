import { Euler, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { CameraCommand } from './camera'

const keys = new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'])

/** Keep inspection independent of the normal orbit, including its target and lens. */
export function freeCamera(canvas:HTMLCanvasElement, source:PerspectiveCamera,
  available:()=>boolean, switched:(active:boolean)=>void, signal:AbortSignal) {
  const held = new Set<string>()
  const angles = new Euler(0,0,0,'YXZ')
  const step = new Vector3()
  let lens:PerspectiveCamera|undefined
  let drag:{id:number,x:number,y:number}|undefined

  function clear(){
    held.clear()
    if(drag && canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id)
    drag=undefined
  }
  function stop(){
    if(!lens)return
    clear()
    lens=undefined
    delete canvas.dataset.freeCamera
    switched(false)
  }
  function look(yaw:number,pitch:number){
    angles.y+=yaw
    angles.x=MathUtils.clamp(angles.x+pitch,-Math.PI/2,Math.PI/2)
    lens!.quaternion.setFromEuler(angles)
  }
  function zoom(factor:number){
    if(!lens)return
    lens.zoom=MathUtils.clamp(lens.zoom*factor,.35,15)
    lens.updateProjectionMatrix()
  }
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.isComposing || !available())return
    if(e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input,textarea,select,[role=textbox]')))return
    if(e.code==='KeyF' && e.shiftKey){
      e.preventDefault()
      if(e.repeat)return
      if(lens)return stop()
      lens=source.clone()
      lens.clearViewOffset()
      lens.near=.025
      lens.updateProjectionMatrix()
      angles.setFromQuaternion(lens.quaternion,'YXZ')
      canvas.dataset.freeCamera='true'
      switched(true)
      canvas.focus({preventScroll:true})
    }else if(lens && keys.has(e.code)){
      e.preventDefault()
      if(!e.repeat)held.add(e.code)
    }
  },{signal})
  document.addEventListener('keyup',e=>held.delete(e.code),{signal})
  window.addEventListener('blur',clear,{signal})
  document.addEventListener('visibilitychange',clear,{signal})
  document.addEventListener('focusin',e=>{if(e.target!==canvas)clear()},{signal})
  canvas.addEventListener('pointerdown',e=>{
    if(!lens || !available() || !e.isPrimary || e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    if(!lens || !drag || drag.id!==e.pointerId || !available())return
    const speed=.0035/lens.zoom
    look((drag.x-e.clientX)*speed,(drag.y-e.clientY)*speed)
    drag.x=e.clientX
    drag.y=e.clientY
  },{signal})
  canvas.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=undefined},{signal})
  canvas.addEventListener('wheel',e=>{
    if(!lens || !available())return
    e.preventDefault()
    zoom(Math.exp(-MathUtils.clamp(e.deltaY*(e.deltaMode?16:1),-240,240)*.0015))
  },{signal,passive:false})

  const axis=(a:string,b:string)=>Number(held.has(a))-Number(held.has(b))
  return {
    get lens(){return lens},
    stop,
    command(action:CameraCommand){
      if(action==='reset')return stop()
      if(action==='rotateLeft'||action==='rotateRight')look(action==='rotateLeft' ? .28 : -.28,0)
      else zoom(action==='zoomIn'?1.25:.8)
    },
    update(dt:number){
      if(!lens)return
      if(!available())return clear()
      const fast=held.has('ShiftLeft')||held.has('ShiftRight')
      step.set(axis('KeyD','KeyA'),0,axis('KeyS','KeyW')).applyQuaternion(lens.quaternion)
      step.y+=axis('KeyE','KeyQ')
      lens.position.addScaledVector(step.clampLength(0,1),dt*(fast?18:5))
    }
  }
}
