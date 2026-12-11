// Capture the production viewer with fixed camera poses and the same aspect ratios as the design boards.
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { buildServer } from '../../server/index.mjs'

const output=process.argv[2]
if(!output)throw new Error('Usage: node scripts/art/capture-views.mjs OUTPUT_DIRECTORY')
await mkdir(output,{recursive:true})
const server=buildServer({dbPath:':memory:'})
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
const base='http://127.0.0.1:'+server.address().port
let browser
try {
  browser=await chromium.launch(process.env.PETOPIA_BROWSER?{executablePath:process.env.PETOPIA_BROWSER}:{channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1440,height:860},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  // Frame heights here refer to the scene below the header and above the footer.
  const views=[
    ['plaza-female','public',1560,490],['plaza-male','public',1560,490],['gate','gate',1200,645],
    ['cloud','cemetery',1100,620],['city','city',1100,666],['moon','moonlake',1100,704],
    ['memorial','lawn/cloud-A-03-03',910,710],['lawn','lawn',850,690],
  ]
  for(const [name,route,width,height] of views){
    await page.goto(base+'/#/'+route)
    if(name==='plaza-male'||name==='gate'){
      await page.evaluate(name=>localStorage.setItem('petopia-visitor',name==='gate'?'female':'male'),name)
      await page.reload()
    }
    await page.setViewportSize({width,height:height+118})
    const chrome=await page.locator('#world').evaluate(c=>innerHeight-c.getBoundingClientRect().height)
    await page.setViewportSize({width,height:Math.round(height+chrome)})
    await page.waitForSelector('.garden-ui[data-webgl=true]')
    await page.waitForFunction(()=>!document.querySelector('.messages .toast'))
    await page.waitForLoadState('networkidle')
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    const style=await page.addStyleTag({content:'#ui{visibility:hidden !important}'})
    await page.locator('#world').screenshot({path:join(resolve(output),name+'.jpg'),type:'jpeg',quality:94,timeout:60000})
    await style.evaluate(el=>el.remove())
    console.log(name,width+'×'+height)
  }
  if(errors.length)throw new Error(errors.join('\n'))
}finally{
  await browser?.close()
  await new Promise(done=>server.close(done))
}
