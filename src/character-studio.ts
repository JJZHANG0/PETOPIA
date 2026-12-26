import { sitePath } from './site-path'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cleaningCloth } from './world/art/visitor-care'
import { studioStone } from './studio-stone'
import { StudioSkeleton } from './studio-skeleton'
import { releaseTree } from './world/plots'
import './character-studio.css'

type Figure = 'female' | 'male'
type View = 'front' | 'back' | 'side' | 'face'
const element = <E extends HTMLElement>(selector:string) => document.querySelector<E>(selector)!
const labels:Record<string,string> = {
  Idle:'待机',Walk:'行走',Run:'小跑',Jump:'跳跃',Wave:'挥手',
  Crouch:'蹲下招呼',Talk:'说话口型',Kneel:'单膝跪地',Wipe:'擦拭墓碑',Bow:'鞠躬默哀',
}
const canvas = element<HTMLCanvasElement>('canvas')
const status = element('.status')
const scrub = element<HTMLInputElement>('#time')
const play = element<HTMLButtonElement>('#play')
const timecode = element<HTMLOutputElement>('#timecode')
const rig = element<HTMLInputElement>('#rig')

function openStudio() {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setClearColor(0,0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.VSMShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.012
  const scene = new T.Scene()
  const softboxes = new RoomEnvironment()
  const reflection = new T.PMREMGenerator(renderer)
  scene.environment = reflection.fromScene(softboxes,.04).texture
  scene.environmentIntensity = .51
  softboxes.dispose()
  reflection.dispose()
  const camera = new T.PerspectiveCamera(28,1,.03,20)
  const orbit = new OrbitControls(camera,canvas)
  orbit.enablePan = false
  orbit.minDistance = .62
  orbit.maxDistance = 7.0
  orbit.maxPolarAngle = Math.PI*.51
  scene.add(new T.HemisphereLight(0xfff5e7,0xc5d1d1,.97))
  const key = new T.DirectionalLight(0xffebd3,2.15)
  key.position.set(-3.2,5.2,-2.8)
  key.target.position.y=.7
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  key.shadow.radius=20
  key.shadow.blurSamples=12
  Object.assign(key.shadow.camera,{left:-1.35,right:1.35,top:1.6,bottom:-1.6,near:.5,far:12})
  key.shadow.normalBias=.003
  key.shadow.bias=-.00013
  scene.add(key,key.target)
  const rim = new T.DirectionalLight(0xffead3,1.85)
  rim.position.set(1.6,2.4,2.2)
  scene.add(rim)
  const shadow = new T.Mesh(new T.PlaneGeometry(16,16),new T.ShadowMaterial({opacity:.20}))
  shadow.rotation.x = -Math.PI/2
  shadow.receiveShadow = true
  scene.add(shadow)
  const contact = document.createElement('canvas')
  contact.width=contact.height=128
  const context=contact.getContext('2d')!
  const gradient=context.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'rgba(61,47,38,.29)')
  gradient.addColorStop(.32,'rgba(67,56,42,.17)')
  gradient.addColorStop(1,'rgba(69,58,45,0)')
  context.fillStyle=gradient
  context.fillRect(0,0,128,128)
  const footShadow=new T.Mesh(new T.PlaneGeometry(.78,.52),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(contact),transparent:true,depthWrite:false,toneMapped:false}))
  footShadow.rotation.x=-Math.PI/2
  footShadow.position.y=.0005
  scene.add(footShadow)
  const stone=studioStone()
  scene.add(stone)
  let cloth:ReturnType<typeof cleaningCloth>|undefined
  const loader = new GLTFLoader()
  let model:T.Group|undefined, mixer:T.AnimationMixer|undefined, skeleton:StudioSkeleton|undefined
  let clips:T.AnimationClip[] = [], action:T.AnimationAction|undefined
  let playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let loadId = 0, last = 0, dirty = true
  orbit.addEventListener('change',()=>{dirty=true})
  const presets:Record<View,[number,number,number,number]> = {
    front:[.50,1.19,-3.65,.77], side:[3.65,1.12,-.08,.77],
    back:[-.51,1.18,3.65,.77], face:[.24,1.34,-1.74,1.23],
  }
  const setPressed = (selector:string,attribute:string,value:string) => {
    document.querySelectorAll<HTMLButtonElement>(selector).forEach(button=>button.setAttribute('aria-pressed',String(button.getAttribute(attribute)===value)))
  }
  let activeView:View|undefined
  function view(name:View) {
    activeView=name
    const [x,y,z,target] = presets[name]
    orbit.target.set(0,target,0)
    camera.position.set(x,y,z)
    if(name==='side' && stone.visible){
      orbit.target.z-=.13
      camera.position.z+=.52
    }
    // Frame both the apex and landing without moving the camera during a jump.
    if(name!=='face'){
      if(action?.getClip().name==='Jump'){
        orbit.target.y+=.17
        camera.position.y+=.17
        camera.position.x*=1.23
        camera.position.z*=1.23
      }
      const aspect=camera.aspect/camera.zoom
      if(aspect<.68){
        const scale=Math.min(1.66,.68/aspect)
        camera.position.x*=scale
        camera.position.z*=scale
      }
    }
    orbit.update()
    setPressed('[data-view]','data-view',name)
  }
  function playback() {
    play.textContent=playing?'暂停':'播放'
    play.setAttribute('aria-label',playing?'暂停动作':'播放动作')
    if(action) {
      const end=action.getClip().duration
      scrub.value=String(Math.round(1000*action.time/end))
      timecode.value=action.time.toFixed(2)+' s'
    }
  }
  let companion:T.Group|undefined, companionMixer:T.AnimationMixer|undefined
  let companionRequest:Promise<void>|undefined
  function previewCompanion(wanted:boolean) {
    if(companion)companion.visible=wanted
    if(!wanted || companionRequest)return
    companionRequest=loader.loadAsync(sitePath('assets/characters/corgi.glb')).then(gltf=>{
      companion=gltf.scene
      companion.position.set(.62,0,-.26)
      companion.rotation.y=1.89
      companion.traverse(part=>{if(part instanceof T.Mesh)part.castShadow=part.receiveShadow=true})
      scene.add(companion)
      companionMixer=new T.AnimationMixer(companion)
      const idle=gltf.animations.find(c=>c.name==='Idle')
      if(idle)companionMixer.clipAction(idle).play()
      companion.visible=action?.getClip().name==='Crouch'
      dirty=true
    }).catch(()=>{companionRequest=undefined})
  }
  function choose(name:string,progress=0) {
    const clip=clips.find(entry=>entry.name===name)
    if(!clip || !mixer)return
    dirty=true
    const previous=action?.getClip().name
    mixer.stopAllAction()
    action=mixer.clipAction(clip).reset().play()
    previewCompanion(name==='Crouch')
    stone.visible=name==='Wipe'
    if(name==='Wipe')view('side')
    else if(name==='Talk')view('face')
    else if(previous==='Talk' && activeView==='face')view('front')
    else if(previous==='Wipe' && activeView==='side')view('side')
    else if(name==='Jump'||previous==='Jump')view(activeView==='face'||!activeView?'front':activeView)
    if(!['Idle','Walk','Run'].includes(name)) {
      action.setLoop(T.LoopOnce,1)
      action.clampWhenFinished=true
    }
    action.time=progress*clip.duration
    mixer.update(0)
    setPressed('[data-clip]','data-clip',name)
    playback()
  }
  async function figure(kind:Figure) {
    const id=++loadId
    status.hidden=false
    status.textContent='正在载入角色…'
    setPressed('[data-figure]','data-figure',kind)
    const uri=sitePath(`assets/characters/${kind}`)
    const ref=element<HTMLImageElement>('#reference')
    ref.src=uri+'-front.png'
    ref.alt=(kind==='male'?'男':'女')+'访客正面全身设定'
    element<HTMLAnchorElement>('#download').href=uri+'.glb'
    try {
      const gltf=await loader.loadAsync(uri+'.glb')
      if(id!==loadId){releaseTree(gltf.scene);return}
      if(skeleton){skeleton.removeFromParent();skeleton.dispose()}
      mixer?.stopAllAction()
      if(model){mixer?.uncacheRoot(model);releaseTree(model)}
      model=gltf.scene
      scene.add(model)
      model.traverse(part=>{if(part instanceof T.Mesh)part.castShadow=part.receiveShadow=true})
      cloth=cleaningCloth(model)
      skeleton=new StudioSkeleton(model)
      skeleton.visible=rig.checked
      scene.add(skeleton)
      mixer=new T.AnimationMixer(model)
      mixer.addEventListener('finished',()=>{playing=false;playback()})
      clips=gltf.animations
      const order=Object.keys(labels)
      const buttons=clips.sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name)).map(clip=>{
        const button=document.createElement('button')
        button.textContent=labels[clip.name]??clip.name
        button.dataset.clip=clip.name
        button.onclick=()=>{
          playing=true
          choose(clip.name)
          const url=new URL(location.href)
          url.searchParams.set('clip',clip.name)
          history.replaceState(null,'',url)
        }
        return button
      })
      element('.clips').replaceChildren(...buttons)
      const requested=new URLSearchParams(location.search).get('clip')
      const name=clips.find(clip=>clip.name===requested)?.name??'Idle'
      // Compare figures at the same paused frame. A reduced-motion deep link
      // should still show the gesture without starting playback.
      const progress=action ? Number(scrub.value)/1000
        : !playing && name!=='Idle' ? (name==='Talk'? .25 : .5) : 0
      choose(name,progress)
      status.hidden=true
    } catch(error) {
      if(id===loadId)status.textContent='角色载入失败，点选访客可重试。'
      console.error(error)
    }
  }
  rig.onchange=()=>{if(skeleton)skeleton.visible=rig.checked;dirty=true}
  play.onclick=()=>{
    if(!action)return
    if(!playing && action.time>=action.getClip().duration-.0001)action.reset().play()
    playing=!playing
    playback()
  }
  scrub.oninput=()=>{
    if(!mixer || !action)return
    playing=false
    dirty=true
    action.paused=false
    action.time=Number(scrub.value)/1000*action.getClip().duration
    mixer.update(0)
    playback()
  }
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button=>button.onclick=()=>view(button.dataset.view as View))
  orbit.addEventListener('start',()=>{activeView=undefined;setPressed('[data-view]','data-view','')})
  document.querySelectorAll<HTMLButtonElement>('[data-figure]').forEach(button=>button.onclick=()=>{
    const kind=button.dataset.figure as Figure
    const url=new URL(location.href)
    url.searchParams.set('figure',kind)
    history.replaceState(null,'',url)
    void figure(kind)
  })
  const resize=()=>{
    const {width,height}=canvas.getBoundingClientRect()
    dirty=true
    renderer.setSize(width,height,false)
    // Leave space for the view selector while shadows continue below it.
    camera.zoom=Math.max(.5,1-68/height)
    camera.setViewOffset(width,height,0,34,width,height)
    camera.updateProjectionMatrix()
    if(activeView)view(activeView)
  }
  new ResizeObserver(resize).observe(canvas.parentElement!)
  resize()
  view('front')
  void figure(new URLSearchParams(location.search).get('figure')==='male'?'male':'female')
  renderer.setAnimationLoop((ms:number)=>{
    if(!document.hidden && playing && mixer) {
      const delta=Math.min((ms-last)/1000,.10)
      mixer.update(delta)
      if(companion?.visible)companionMixer?.update(delta)
      playback()
      dirty=true
    }
    last=ms
    if(dirty && !document.hidden){
      if(action){
        const clip=action.getClip()
        cloth?.(clip.name==='Wipe'?action.time/clip.duration:undefined)
      }
      if(skeleton?.visible)skeleton.pose()
      renderer.render(scene,camera)
      dirty=false
    }
  })
}

try {openStudio()}
catch(error) {
  status.textContent='当前设备无法开启 3D 预览，可下载 GLB 查看模型。'
  const kind=new URLSearchParams(location.search).get('figure')==='male'?'male':'female'
  element<HTMLAnchorElement>('#download').href=sitePath(`assets/characters/${kind}.glb`)
  element<HTMLImageElement>('#reference').src=sitePath(`assets/characters/${kind}-front.png`)
  console.error(error)
}
