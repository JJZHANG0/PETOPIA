import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const [url, destination] = process.argv.slice(2)
if (!url || !destination) throw Error('Pass the local character studio URL and capture directory.')
const output = resolve(destination)
await mkdir(output, {recursive:true})
const browser = await chromium.launch(process.env.PETOPIA_BROWSER
  ? {executablePath:process.env.PETOPIA_BROWSER} : {channel:'chrome'})
try {
  const page = await browser.newPage({viewport:{width:1240,height:760},reducedMotion:'reduce'})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(url)
  const renderFrame = () => page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  async function pose(clip,phase) {
    await page.locator('[data-clip="'+clip+'"]').click()
    await page.locator('#time').evaluate((input,phase)=>{
      input.value=String(phase*1000);input.dispatchEvent(new Event('input'))
    },phase)
    await renderFrame()
    assert.equal(await page.locator('#play').textContent(),'播放')
  }
  const options = await page.addStyleTag({content:'.views{visibility:hidden}'})
  async function capture(kind,view,action='Idle',phase=0) {
    await page.locator('[data-view="'+view+'"]').evaluate(b=>b.click())
    await pose(action,phase)
    await page.locator('.stage').screenshot({path:join(output,[kind,view,action].join('-')+'.png')})
  }
  for (const figure of ['female','male']) {
    await page.locator('[data-figure="'+figure+'"]').click()
    await page.waitForSelector('.status',{state:'hidden',timeout:30000})
    const actions = await page.locator('[data-clip]').evaluateAll(items=>items.map(item=>item.dataset.clip))
    for (const view of ['front','side','back','face']) await capture(figure,view)
    if(actions.includes('Wave')) {
      await capture(figure,'front','Wave',.52)
      await capture(figure,'side','Walk',.13)
      await capture(figure,'side','Run',.24)
      await capture(figure,'side','Crouch',.53)
      await page.check('#rig')
      await capture(figure,'front','Run',.18)
      await page.uncheck('#rig')
    }
    console.log(figure,actions)
  }
  await options.evaluate(el=>el.remove())
  await page.locator('[data-view="back"]').click()
  await pose('Idle',0)
  await page.setViewportSize({width:390,height:844})
  await renderFrame()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
  const download = page.waitForEvent('download')
  await page.locator('#download').click()
  assert.equal((await download).suggestedFilename(),'male.glb')
  await page.screenshot({path:join(output,'studio-mobile.png'),fullPage:true})
  assert.deepEqual(errors,[])
} finally { await browser.close() }
