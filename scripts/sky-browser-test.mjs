// Run with Node 24. Pass --screenshots to keep a set of previews in the OS temp folder.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { daylight } from '../src/world/daylight.ts'

const sample=(month,hour,minute=0)=>daylight(new Date(2026,month-1,21,hour,minute))
for(const hour of [6,18]) {
  assert(sample(6,hour).sun.y>0 && sample(12,hour).sun.y<0,'Seasonal sunrise / sunset')
}
for(const month of [3,6,9,12]){
  let prior=sample(month,0)
  for(let minute=1;minute<=1440;minute++){
    const next=sample(month,0,minute)
    assert(next.sun.distanceTo(prior.sun)<.01 && next.moon.distanceTo(prior.moon)<.01)
    assert(next.key.distanceTo(prior.key)<.04 && next.key.y>0)
    assert(Math.abs(prior.keyPower-next.keyPower)<.04)
    prior=next
  }
}

const cacheDir=await mkdtemp(join(tmpdir(),'petopia-sky-vite-'))
const output=process.argv.includes('--screenshots')?await mkdtemp(join(tmpdir(),'petopia-sky-previews-')):null
const server=await createServer({mode:'pages',cacheDir,
  server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser
const errors=[]
try{
  await server.listen()
  const base=server.resolvedUrls.local[0]
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1180,height:740},timezoneId:'Asia/Shanghai',reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addInitScript(()=>{
    // Observe actual frames without adding a clock override to the application.
    const devtools=window.__THREE_DEVTOOLS__=new EventTarget()
    devtools.addEventListener('observe',({detail:renderer})=>{
      if(!renderer.isWebGLRenderer)return
      const draw=renderer.render
      renderer.render=function(scene,camera){
        const result=draw.apply(this,arguments)
        if(scene.name==='PETOPIA'){
          const sky=scene.getObjectByName('园区天空')
          const key=scene.children.find(node=>node.isDirectionalLight&&node.castShadow)
          const lamps=scene.getObjectByName('广场路灯 · 暖光')
          const {sunDir,stars,moonVisible}=sky.material.uniforms
          window.skyFrame={
            time:Date.now(),sun:sunDir.value.toArray(),stars:stars.value,moon:moonVisible.value,
            power:key.intensity,fog:scene.fog.color.getHex(),lamps:lamps.visible,
            probe:!renderer.extensions.has('EXT_color_buffer_float')||!!scene.environment,
            textures:renderer.info.memory.textures
          }
        }
        return result
      }
    })
  })
  const at=async(route,hour,mobile=false)=>{
    const stamp=Date.UTC(2026,2,21,Math.floor(hour)-8,hour%1*60)
    await page.clock.setFixedTime(stamp)
    await page.waitForFunction(t=>window.skyFrame?.time===t,stamp)
    const frame=await page.evaluate(()=>window.skyFrame)
    const sky=sample(3,Math.floor(hour),hour%1*60)
    assert(Math.abs(sky.sun.y-frame.sun[1])<.0001)
    assert(Math.abs(sky.keyPower-frame.power)<.0001)
    assert.equal(sky.fog.getHex(),frame.fog)
    assert.equal(sky.stars,frame.stars)
    assert.equal(sky.moonVisibility,frame.moon)
    assert.equal(frame.lamps,route==='public'&&sky.lanterns>.001)
    assert(frame.probe)
    if(output){
      // The planar reflection intentionally reuses the previous image for 160ms.
      if(route==='moonlake')await page.waitForTimeout(240)
      const filename=route.replaceAll('/','-')+(mobile?'-mobile':'')+'-'+hour+'.jpg'
      await page.screenshot({path:join(output,filename),quality:94})
    }
    return frame
  }
  for(const route of ['public','moonlake','cemetery','city','lawn/cloud-A-03-03']){
    // Full navigation ensures each island's asynchronous assets finish loading
    // before measuring texture counts across time-only changes.
    await page.goto(base+'?preview='+route.split('/')[0]+'#/'+route)
    await page.locator('#boot-screen').waitFor({state:'detached'})
    await page.locator('.garden-ui[data-stage='+route.split('/')[0]+']').waitFor()
    await page.waitForFunction(()=>!!window.skyFrame)
    const initial=await at(route,12)
    const times=route==='public'||route==='moonlake'?[5.5,6.5,17.5,18.5,19,22,0]:[22]
    for(const hour of times)await at(route,hour)
    const final=await at(route,12)
    assert(final.textures<=initial.textures+1,route+' leaked textures across time changes ('+initial.textures+' to '+final.textures+')')
    if(route==='moonlake'){
      await page.setViewportSize({width:390,height:844})
      for(const hour of [6.5,17.5,22])await at(route,hour,true)
      await page.setViewportSize({width:1180,height:740})
    }
  }
  assert.deepEqual(errors,[])
  console.log('Seasonal sky and local lighting passed.',output??'')
}finally{
  await browser?.close()
  await server.close()
  await rm(cacheDir,{recursive:true,force:true})
}
