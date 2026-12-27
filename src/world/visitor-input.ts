import { Vector3 } from 'three'
import { touchControls } from './visitor-touch'

const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'])

export function visitorInput(canvas: HTMLCanvasElement, enabled: () => boolean, signal: AbortSignal) {
  const held = new Set<string>()
  const direction = new Vector3()
  const touch = touchControls(canvas, enabled, signal)
  let jump = false
  function clear() {
    held.clear()
    jump = false
    touch.clear()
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
      const stick = touch.read()
      const right = Number(held.has('KeyD')) - Number(held.has('KeyA')) + stick.x
      const back = Number(held.has('KeyS')) - Number(held.has('KeyW')) + stick.y
      const sin = Math.sin(azimuth), cos = Math.cos(azimuth)
      return direction.set(right * cos + back * sin, 0, back * cos - right * sin).clampLength(0, 1)
    },
    takeJump() {
      const pressed = touch.takeJump() || jump
      jump = false
      return pressed
    }
  }
}
