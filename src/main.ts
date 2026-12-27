import { createBootScreen } from './boot-screen'
import { mountUI, type UIState } from './ui'
import { api, RequestError } from './api'
import {findLandmark} from './world/landmarks'
import {islandStages,locationFromHash,locationHash,stageIslands} from './world/places'
import type { PortraitInput, Stage } from './types'
import type { createViewer } from './world/viewer'

const host = document.querySelector<HTMLElement>('#ui')!
const canvas = document.querySelector<HTMLCanvasElement>('#world')!
let viewer: ReturnType<typeof createViewer> | undefined
let busyLoads = 0
let version = 0
let sceneLoading = true
let lastLoaded = 0
let lastDraft: { signature: string; key: string } | undefined

const savedVisitor=(): 'male'|'female' => {
  try{return localStorage.getItem('petopia-visitor')==='male'?'male':'female'}catch{return 'female'}
}
const state: UIState = { ...locationFromHash(location.hash), visitor:savedVisitor(), presence:'off', cemeteries:[],world: null, pets: [], webgl: true, busy: true, notice: null, error: null }
function enterRoute(route:ReturnType<typeof locationFromHash>) {
  const changed=route.island!==state.island
  Object.assign(state,route)
  if(changed){state.world=null;viewer?.setData([])}
  state.notice=null
  viewer?.focus(state.stage,state.selectedId,false,state.island,state.landmarkId)
  render()
  if(changed) void sync()
}
function navigate(stage: Stage, id: string | null = null, landmarkId:string|null=null) {
  const island=stageIslands[stage]||(stage==='lawn'?state.island:'cloud-garden')
  if(state.stage===stage && state.selectedId===id && state.island===island && (state.landmarkId??null)===landmarkId)return
  history.pushState(null,'',locationHash(stage,island,id,landmarkId))
  enterRoute({stage,island,selectedId:id,landmarkId})
}

function visitLandmark(id:string) {
  if(id && !findLandmark(state.island,id))return
  navigate(islandStages[state.island],null,id||null)
}

const ui = mountUI(host, {
  landmark:visitLandmark,
  navigate(stage) { navigate(stage) },
  togglePresence(){viewer?.togglePresence()},
  visitor(style){state.visitor=style;try{localStorage.setItem('petopia-visitor',style)}catch{};viewer?.visitor(style);render()},
  selectPlot(id) { navigate('lawn', id) },
  camera(command) {
    if(command==='reset' && state.landmarkId)visitLandmark('')
    else viewer?.camera(command)
  },
  visit(name,done) {
    if(viewer)viewer.visit(name,done)
    else done(false)
  },
  endVisit(){viewer?.endVisit()},
  retry() { void sync() },
  async createPet(name, species, tribute = '', birthDate = '', memorialDate = '', photo?: PortraitInput) {
    const pet = { name, species, tribute, birthDate, memorialDate, photo }
    const signature = JSON.stringify(pet)
    if (lastDraft?.signature !== signature) lastDraft = { signature, key: crypto.randomUUID() }
    const saved = await api.createPet(pet, lastDraft.key)
    lastDraft = undefined
    const others = state.pets.filter(p => p.id !== saved.id)
    state.pets = [...others, saved]
    render()
    return saved
  },
  async claim(id, petId) {
    try {
      await api.claim(id, petId)
    } catch (error) {
      if (error instanceof RequestError && error.status === 409) await sync()
      throw error
    }
    state.notice = '纪念碑已安放。'
    await sync()
  }
})
function render() { ui.render({ ...state, busy: state.busy || sceneLoading }) }

async function sync() {
  const load = ++version
  busyLoads++
  state.busy = true
  state.error = null
  render()
  try {
    const [worldResult, sessionResult, directory] = await Promise.allSettled([api.world(state.island), api.session(),api.cemeteries()])
    if (load !== version) return
    if(directory.status==='fulfilled')state.cemeteries=directory.value.cemeteries
    if (sessionResult.status === 'fulfilled') state.pets = sessionResult.value.pets
    if (worldResult.status === 'rejected') throw worldResult.reason
    const world = worldResult.value
    const plotsChanged = JSON.stringify(state.world?.plots) !== JSON.stringify(world.plots)
    state.world = world
    if (state.selectedId && !world.plots.some(p => p.id === state.selectedId)) {
      state.selectedId = null
      history.replaceState(null, '', locationHash('lawn',state.island,null))
    }
    if (plotsChanged) {
      viewer?.setData(world.plots)
      viewer?.focus(state.stage, state.selectedId, true,state.island,state.landmarkId)
    }
    if (sessionResult.status === 'rejected') state.error = '个人访客资料未能载入，请重试。'
    lastLoaded = Date.now()
  } catch (error) {
    if (load === version) state.error = error instanceof RequestError ? error.message : '花园资料未能载入，请重试。'
  } finally {
    state.busy = --busyLoads > 0
    render()
  }
}

function lostRenderer() {
  state.webgl = false
  render()
}

// Let compositor animations and the initial HTML paint before the synchronous
// geometry build or the first shader compilation takes the main thread.
function afterPaint() {
  return new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}

interface InitialScene {
  data: Promise<void>
  progress(value: number, message: string): void
}

async function openScene(initial?: InitialScene) {
  sceneLoading = true
  const lifecycle = new AbortController()
  let created: ReturnType<typeof createViewer> | undefined
  try {
    const { createViewer, trackInitialAssets } = await import('./world/viewer')
    if (initial) {
      initial.progress(20, '正在搭建园区')
      await afterPaint()
    }
    const assemble = () => {
      created = createViewer(canvas, {
        canWalk: ui.canWalk,
        presence(value) {
          if (state.presence===value) return
          state.presence=value
          render()
        },
        pick(hit) {
          if (hit.kind === 'plot') navigate('lawn', hit.id)
          else if(hit.kind==='island')navigate(islandStages[hit.island])
          else if(hit.kind==='landmark')visitLandmark(hit.id)
          else navigate(hit.kind==='plaza'?'public':hit.kind==='entrance'?'cemetery':'lawn')
        },
        fail() {
          lifecycle.abort()
          lostRenderer()
        }
      })
      viewer = created
      // Set the saved visitor before constructing the plaza so only the selected GLB loads.
      viewer.visitor(state.visitor)
      if (state.world) viewer.setData(state.world.plots)
      viewer.focus(state.stage, state.selectedId, true,state.island,state.landmarkId)
      state.webgl = true
    }
    if (initial) {
      await trackInitialAssets(async () => {
        assemble()
        initial.progress(46, '正在载入园区资源')
        await initial.data
      }, fraction => initial.progress(46 + Math.round(30 * fraction), '正在载入园区资源'), lifecycle.signal)
      initial.progress(78, '正在绘制园区')
      await afterPaint()
    } else {
      assemble()
    }
    if (created && viewer === created && !lifecycle.signal.aborted) created.start()
  } catch (error) {
    console.error('PETOPIA scene initialization', error)
    if (created && created === viewer) {
      created.dispose()
      viewer = undefined
    }
    lostRenderer()
  } finally {
    sceneLoading = false
    render()
  }
}

async function enterGarden() {
  const boot = createBootScreen()
  let sceneProgress = 4
  let dataProgress = 0
  let message = '正在读取园区'
  function progress(value: number, label: string) {
    sceneProgress = Math.max(sceneProgress, value)
    message = label
    boot.update(dataProgress + sceneProgress, message)
  }
  progress(sceneProgress, message)
  const data = sync().finally(() => {
    dataProgress = 20
    boot.update(dataProgress + sceneProgress, message)
  })
  try {
    await Promise.all([data, openScene({data, progress})])
  } finally {
    boot.finish()
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !busyLoads && Date.now() - lastLoaded > 30_000) void sync()
})
window.addEventListener('hashchange', () => {
  enterRoute(locationFromHash(location.hash))
})
canvas.addEventListener('webglcontextrestored', () => {
  viewer?.dispose()
  viewer = undefined
  void openScene()
})
void enterGarden()
