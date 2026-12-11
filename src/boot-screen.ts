import { locationFromHash } from './world/places'

export function createBootScreen() {
  const root=document.getElementById('boot-screen')!
  const app=document.getElementById('app')!
  const bar=document.getElementById('boot-progress')!
  const number=document.getElementById('boot-number')!
  const status=document.getElementById('boot-status')!
  const destination=document.getElementById('boot-destination')!
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const destinations={public:'公共广场',gate:'广场入口',cemetery:'云端花园岛',city:'奇趣城市岛',moonlake:'月光湖畔岛',lawn:'纪念草坪'}
  let done=false
  let completed=0
  function readDestination() {
    const {stage,island}=locationFromHash(location.hash)
    destination.textContent=destinations[stage]
    root.dataset.port=stage==='public'||stage==='gate'?'plaza':island
  }
  readDestination()
  window.addEventListener('hashchange',readDestination)

  // Different travel distances keep near and far islands on separate planes.
  root.addEventListener('pointermove', event=>{
    if(done || motion.matches || event.pointerType!=='mouse')return
    root.style.setProperty('--look-x',((event.clientX/innerWidth-.5)*13).toFixed(1)+'px')
    root.style.setProperty('--look-y',((event.clientY/innerHeight-.5)*7).toFixed(1)+'px')
  },{passive:true})
  root.addEventListener('pointerleave',()=>{
    root.style.removeProperty('--look-x')
    root.style.removeProperty('--look-y')
  })

  function update(percent:number,message:string) {
    if(done)return
    completed=Math.min(100,Math.max(completed,Math.round(percent)))
    bar.style.setProperty('--filled',completed+'%')
    bar.setAttribute('aria-valuenow',String(completed))
    number.textContent=String(completed)
    if(status.textContent!==message)status.textContent=message
  }
  function finish(){
    if(done)return
    update(100,'准备就绪')
    done=true
    window.removeEventListener('hashchange',readDestination)
    // Fast starts get a single establishing shot; long loads exit immediately.
    // The time origin is the document navigation, before application JS arrives.
    const hold=motion.matches?0:Math.max(0,1200-performance.now())
    window.setTimeout(()=>{
      root.classList.add('boot-departing')
      const remove=()=>{
        root.remove()
        app.inert=false
        document.querySelector('meta[name=theme-color]')?.setAttribute('content','#f4f2e8')
      }
      if(motion.matches)remove()
      else window.setTimeout(remove,620)
    },hold)
  }
  return {update,finish}
}
