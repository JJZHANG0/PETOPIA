import { nearestShop } from './shop-trigger'
import { renderCounter } from '../shop-counter'
import { icon } from '../icons'
import './shop-visit.css'

type Point = {x:number,z:number}
type Door = NonNullable<ReturnType<typeof nearestShop>>

export function shopVisit(canvas:HTMLCanvasElement, signal:AbortSignal,
  player:()=>Point|undefined, lock:(active:boolean)=>void) {
  const dialog=document.createElement('dialog')
  dialog.className='shop-visit'
  dialog.setAttribute('aria-labelledby','shop-title')
  dialog.innerHTML=`<h2 id="shop-title"></h2>
    <div class="shop-counter"></div>
    <button type="button" aria-label="离开商店" class="shop-exit"><span>离开商店</span> <kbd>Esc</kbd>${icon('close')}</button>`
  document.body.append(dialog)
  let door:Door|undefined
  let elapsed=0, settled=0, speed=0

  function exit() {
    if (!door) return
    door=undefined
    lock(false)
    dialog.close()
    canvas.focus({preventScroll:true})
  }
  dialog.querySelector('button')!.onclick=exit
  dialog.oncancel=e=>{e.preventDefault();exit()}
  dialog.onclose=()=>{if(!dialog.open)exit()}
  signal.addEventListener('abort',()=>{exit();dialog.remove()},{once:true})
  document.addEventListener('keydown',e=>{
    if (door) {
      if (e.key==='Escape' || ['KeyE','KeyB','KeyW','KeyA','KeyS','KeyD','Space','KeyF'].includes(e.code)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.key==='Escape') exit()
      }
      return
    }
    if (e.code!=='KeyE' || e.repeat || e.defaultPrevented || e.isComposing ||
        e.altKey || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]')) return
    if (e.target instanceof HTMLElement && (e.target.isContentEditable ||
        e.target.closest('input,textarea,select,[role=textbox]'))) return
    const pos=player()
    if (!pos) return
    door=nearestShop(pos)
    if (!door) return
    e.preventDefault()
    e.stopImmediatePropagation()
    elapsed=settled=0
    // Keep short approaches gentle, but cover the full radius in about a second.
    speed=Math.max(1.05,Math.hypot(door.x-pos.x,door.z-pos.z)/.95)
    try {
      lock(true)
      dialog.dataset.phase='entering'
      dialog.querySelector('h2')!.textContent=door.name
      dialog.classList.toggle('stocked',renderCounter(dialog.querySelector<HTMLElement>('.shop-counter')!,door.asset))
      dialog.showModal()
    } catch (error) {
      exit()
      console.error('PETOPIA shop',error)
    }
  },{capture:true,signal})

  return {
    exit,
    step(dt:number,pos:Point) {
      if (!door || dialog.dataset.phase==='inside') return
      elapsed+=dt
      const dx=door.x-pos.x, dz=door.z-pos.z
      // Turn before walking. Keep collision checks in the cast and allow
      // entry from the last safe spot if the path is obstructed.
      if (Math.hypot(dx,dz)>.005 && elapsed<1.55) {
        return {dx,dz,stride:elapsed<.16 ? 0 : dt*speed, brisk:speed>1.3}
      }
      settled+=dt
      if (settled>=.2) dialog.dataset.phase='inside'
      return {dx:-door.nx,dz:-door.nz,stride:0,brisk:false}
    }
  }
}
