import './visitor-touch.css'

/** Each control owns one pointer. Other fingers still reach OrbitControls on the canvas. */
export function touchControls(canvas: HTMLCanvasElement, enabled: () => boolean, signal: AbortSignal) {
  const coarse = matchMedia('(any-pointer: coarse)')
  const pad = document.createElement('div')
  pad.className = 'visitor-touch'
  pad.hidden = true
  pad.setAttribute('role', 'group')
  pad.setAttribute('aria-label', '角色操控')
  pad.innerHTML = `
    <div class="touch-stick" role="group" aria-label="移动摇杆，按住方向或拖动，松开停止" aria-keyshortcuts="W A S D">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="m44 16 6-5 6 5M84 44l5 6-5 6M44 84l6 5 6-5M16 44l-5 6 5 6"/>
      </svg>
      <span></span>
    </div>
    <button type="button" class="touch-jump" aria-keyshortcuts="Space">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17V3m-6 6 6-6 6 6M4 18q8 5 16 0"/></svg>
      跳跃
    </button>`
  canvas.after(pad)

  const stick = pad.querySelector<HTMLElement>('.touch-stick')!
  const thumb = stick.querySelector('span')!
  const jump = pad.querySelector<HTMLButtonElement>('.touch-jump')!
  const axis = {x: 0, y: 0}
  let centerX = 0, centerY = 0, range = 1
  let moveId: number | undefined, jumpId: number | undefined
  let pending = false

  function steer(event: PointerEvent) {
    if (moveId !== event.pointerId) return
    const dx = event.clientX - centerX, dy = event.clientY - centerY
    const distance = Math.hypot(dx, dy)
    // A resting thumb can drift slightly. Outside the dead zone, pushing
    // further changes a careful walk into a jog without a diagonal speed boost.
    const strength = Math.min(1, Math.max(0, (distance - 6) / (range - 6)))
    axis.x = strength * dx / (distance || 1)
    axis.y = strength * dy / (distance || 1)
    thumb.style.transform = `translate(${axis.x * range}px, ${axis.y * range}px)`
  }
  function release(control: HTMLElement, id: number) {
    if (control === stick) {
      moveId = undefined
      axis.x = axis.y = 0
      thumb.style.transform = ''
    } else jumpId = undefined
    control.removeAttribute('data-held')
    if (control.hasPointerCapture(id)) control.releasePointerCapture(id)
  }
  for (const control of [stick, jump]) {
    control.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !enabled()) return
      event.preventDefault()
      if ((control === stick ? moveId : jumpId) !== undefined) return
      control.setPointerCapture(event.pointerId)
      control.toggleAttribute('data-held', true)
      if (control === stick) {
        const bounds = stick.getBoundingClientRect()
        centerX = bounds.left + bounds.width / 2
        centerY = bounds.top + bounds.height / 2
        range = bounds.width * .29
        moveId = event.pointerId
        steer(event)
      } else {
        jumpId = event.pointerId
        pending = true
      }
    }, {signal})
    const finish = (event: PointerEvent) => {
      if (event.pointerId !== (control === stick ? moveId : jumpId)) return
      if (control === jump && event.type !== 'pointerup') pending = false
      release(control, event.pointerId)
    }
    control.addEventListener('pointerup', finish, {signal})
    control.addEventListener('pointercancel', finish, {signal})
    control.addEventListener('lostpointercapture', finish, {signal})
  }
  stick.addEventListener('pointermove', steer, {signal})
  pad.addEventListener('contextmenu', event => event.preventDefault(), {signal})
  // Keyboard and assistive activation do not send a pointerdown.
  jump.addEventListener('click', event => {
    if (event.detail === 0 && enabled()) pending = true
  }, {signal})

  function clear() {
    if (moveId !== undefined) release(stick, moveId)
    if (jumpId !== undefined) release(jump, jumpId)
    pending = false
    if (!pad.hidden && (!coarse.matches || !enabled())) pad.hidden = true
  }
  window.addEventListener('resize', clear, {signal})
  coarse.addEventListener('change', clear, {signal})
  canvas.addEventListener('webglcontextlost', () => { clear(); pad.hidden = true }, {signal})
  signal.addEventListener('abort', () => { clear(); pad.remove() }, {once:true})

  return {
    clear,
    read() {
      if (coarse.matches && pad.hidden && enabled()) pad.hidden = false
      return axis
    },
    takeJump() {
      const pressed = pending
      pending = false
      return pressed
    }
  }
}
