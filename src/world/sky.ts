import * as T from 'three'
import { daylight } from './daylight'
import { lanternLight } from './lantern-light'
import { skyMaterial } from './sky-material'
import type { IslandId } from '../types'

// Layered cloud banks below the islands give the waterfalls a visible destination.
function cloudBanks() {
  let seed = 4133
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296 }
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < 78; i++) {
    const a = random() * Math.PI * 2, r = Math.sqrt(random())
    const x = 128 + 91 * Math.cos(a) * r, y = 67 + 23 * Math.sin(a) * r
    const size = 11 + random() * 23
    const grad = ctx.createRadialGradient(x, y, 0, x, y, size)
    grad.addColorStop(0, 'rgba(250,252,247,.31)')
    grad.addColorStop(.5, 'rgba(242,249,248,.19)')
    grad.addColorStop(1, 'rgba(229,241,244,0)')
    ctx.fillStyle = grad
    ctx.fillRect(x - size, y - size, size * 2, size * 2)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.84, depthWrite: false, side: T.DoubleSide, toneMapped: false })
  mat.forceSinglePass = true
  const geo = new T.PlaneGeometry(1, 1)
  const banks = new T.InstancedMesh(geo, mat, 44)
  const cloud = new T.Object3D()
  for (let i = 0; i < banks.count; i++) {
    const angle = i * 2.39996, radius = 29 + random() * 87
    cloud.position.set(Math.cos(angle) * radius, -6 - random() * 12, Math.sin(angle) * radius)
    cloud.rotation.y = Math.PI / 2 - angle
    cloud.scale.set(21 + random() * 30, 7 + random() * 7, 1)
    cloud.updateMatrix()
    banks.setMatrixAt(i, cloud.matrix)
  }
  return banks
}

export function gardenSky(renderer:T.WebGLRenderer,scene:T.Scene) {
  const atmosphere=skyMaterial()
  const lanterns=lanternLight(scene)
  const dome=new T.Mesh(new T.BoxGeometry(2,2,2),atmosphere.material)
  dome.name='园区天空'
  dome.frustumCulled=false
  dome.renderOrder=1000 // Shade only sky pixels left uncovered by opaque geometry.
  const banks=cloudBanks()
  banks.name='云端花园 · 云海'
  const fog=scene.fog=new T.FogExp2(0xb6d5ed)
  const key=new T.DirectionalLight()
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-37,right:37,top:38,bottom:-38,near:.5,far:120})
  key.shadow.normalBias=.015
  key.shadow.bias=-.00007
  const fill=new T.HemisphereLight()
  const bounce=new T.DirectionalLight()
  scene.add(dome,banks,key,key.target,fill,bounce)

  // Capture only the atmosphere at low resolution, never the garden meshes.
  // Three's material roughness filtering needs a renderable half-float target.
  const canProbe=renderer.extensions.has('EXT_color_buffer_float')
  const probe=canProbe?new T.PMREMGenerator(renderer):undefined
  const probeScene=new T.Scene()
  probeScene.add(dome.clone())
  let reflection:T.WebGLRenderTarget|undefined
  const lastDirection=new T.Vector3()
  let lastProbe=-Infinity,lastSecond=-Infinity,lastShadow=-Infinity
  let area:IslandId|'public'='public'
  let memorial=false
  function environment(){
    if(!probe)return
    const dirty=renderer.shadowMap.needsUpdate
    atmosphere.uniforms.capture.value=true
    atmosphere.material.depthTest=false
    try{
      const next=probe.fromScene(probeScene,0,.1,10,{size:64})
      scene.environment=next.texture
      reflection?.dispose()
      reflection=next
    }finally{
      renderer.shadowMap.needsUpdate=dirty
      atmosphere.material.depthTest=true
      atmosphere.uniforms.capture.value=false
    }
  }
  return {
    focus(place:typeof area,anchor:[number,number,number],readingMemorial:boolean){
      memorial=readingMemorial
      area=place
      banks.visible=area==='cloud-garden'
      key.target.position.set(anchor[0],anchor[1],anchor[2]-7)
      renderer.shadowMap.needsUpdate=true
      lastSecond=-Infinity
    },
    update(dt:number){
      atmosphere.uniforms.time.value+=dt
      banks.rotation.y+=.00045*dt
      const now=Math.floor(Date.now()/1000)
      if(now===lastSecond)return
      lastSecond=now
      const light=daylight(new Date(now*1000))
      atmosphere.setLight(light)
      lanterns.update(area==='public',light.lanterns)
      banks.material.color.copy(light.cloud)
      key.color.copy(light.keyColor)
      key.intensity=light.keyPower
      key.position.copy(key.target.position).addScaledVector(light.key,57)
      bounce.position.set(-light.key.x*10,11,18)
      bounce.color.copy(light.bounceColor)
      bounce.intensity=light.bouncePower+(memorial?.39*light.lanterns:0)
      fill.color.copy(light.fillColor)
      fill.groundColor.copy(light.groundColor)
      fill.intensity=light.fillPower+(canProbe?0:.60)
      fog.color.copy(light.fog)
      fog.density=(area==='public'?.0028:.0066)*(1+light.night*.25)
      renderer.toneMappingExposure=light.exposure
      scene.environmentIntensity=light.reflection
      // Moving visitors already request more frequent shadow updates. For a
      // still garden refresh as the light travels, including after tab sleep.
      if(Math.abs(now-lastShadow)>=20 || light.key.distanceToSquared(lastDirection)>.000004){
        renderer.shadowMap.needsUpdate=true
        lastShadow=now
        lastDirection.copy(light.key)
      }
      const cadence=light.day===1||light.night===1?300:60
      if(Math.abs(now-lastProbe)>=cadence){
        environment()
        lastProbe=now
      }
    },
    dispose(){
      scene.remove(dome,banks,key,key.target,fill,bounce)
      scene.fog=null
      scene.environment=null
      reflection?.dispose()
      probe?.dispose()
      key.shadow.dispose()
      atmosphere.dispose()
      lanterns.dispose()
      dome.geometry.dispose()
      banks.dispose()
      banks.geometry.dispose()
      banks.material.map?.dispose()
      banks.material.dispose()
    }
  }
}
