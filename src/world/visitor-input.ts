import { Vector3 } from 'three'

const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'])

export function visitorInput(canvas: HTMLCanvasElement, enabled: () => boolean, signal: AbortSignal) {
  const held = new Set<string>()
  const direction = new Vector3()
  let jump = false
  function clear() {
    held.clear()
    jump = false
  }

  document.addEventListener('keydown', event => {
    if (!movementKeys.has(event.code) || event.defaultPrevented || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || !enabled()) return
    const target = event.target
    if (target instanceof HTMLElement) {
      if (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]')) return
      if (event.code === 'Space' && target.closest('button, a[href], summary, [role="button"]')) return
    }
    event.preventDefault()
    if (event.repeat || held.has(event.code)) return
    canvas.focus({preventScroll: true})
    held.add(event.code)
    if (event.code === 'Space') jump = true
  }, {signal})
  document.addEventListener('keyup', event => held.delete(event.code), {signal})
  document.addEventListener('focusin', event => {
    if (event.target !== canvas) clear()
  }, {signal})
  document.addEventListener('visibilitychange', clear, {signal})
  window.addEventListener('blur', clear, {signal})
  window.addEventListener('pagehide', clear, {signal})

  return {
    clear,
    direction(azimuth: number) {
      const right = Number(held.has('KeyD')) - Number(held.has('KeyA'))
      const back = Number(held.has('KeyS')) - Number(held.has('KeyW'))
      const sin = Math.sin(azimuth), cos = Math.cos(azimuth)
      return direction.set(right * cos + back * sin, 0, back * cos - right * sin).normalize()
    },
    takeJump() {
      const pressed = jump
      jump = false
      return pressed
    }
  }
}
