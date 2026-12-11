import { DefaultLoadingManager as manager } from 'three'

// GLTFLoader keeps its item open through parsing, including its embedded textures.
// Track only during the first garden build, then return the manager to ordinary use.
export async function trackInitialAssets(
  assemble: () => Promise<void>,
  progress: (fraction: number) => void,
  signal: AbortSignal,
) {
  const priorStart = manager.onStart
  const priorProgress = manager.onProgress
  let firstLoaded: number | undefined
  let pending = false
  let wake: (() => void) | undefined
  manager.onStart = (url, loaded, total) => {
    firstLoaded ??= loaded
    pending = true
    priorStart?.(url, loaded, total)
  }
  manager.onProgress = (url, loaded, total) => {
    pending = loaded < total
    priorProgress?.(url, loaded, total)
    const baseline = firstLoaded ?? 0
    progress((loaded - baseline) / Math.max(1, total - baseline))
    if (!pending) wake?.()
  }
  try {
    await assemble()
    if (!pending || signal.aborted) return
    await new Promise<void>(resolve => {
      // A stalled optional asset can still join the scene when it eventually arrives.
      const deadline = window.setTimeout(finish, 20000)
      function finish() {
        clearTimeout(deadline)
        signal.removeEventListener('abort', finish)
        resolve()
      }
      wake = finish
      signal.addEventListener('abort', finish, { once: true })
    })
  } finally {
    manager.onStart = priorStart
    manager.onProgress = priorProgress
  }
}
