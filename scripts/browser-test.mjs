import assert from 'node:assert/strict'
import { access, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { PerspectiveCamera, Vector3 } from 'three'
import { buildServer } from '../server/index.mjs'
import { checkBoot } from './boot-browser-checks.mjs'
import { observeGardenPlayer, checkMemorialActions } from './player-browser-checks.mjs'

const screenshotDir = process.env.PETOPIA_SCREENSHOTS
const browserOptions = process.env.PETOPIA_BROWSER
  ? { executablePath: process.env.PETOPIA_BROWSER }
  : { channel: 'chrome' }
const poses = {
  gate: { eye: [.2,2.05,34.45], target: [0,3.36,23] },
  public: { eye: [0,55,67], target: [0,0,5] },
  cemetery: { eye: [5.3,2.22,9.8], target: [11.3,3.84,-12.8] },
  lawn: { eye: [.05,16.8,6.8], target: [0,0,-8] },
}
const companion = { name: '棉花', tribute: '一起听过雨。' }

async function screenshot(page, name) {
  if (!screenshotDir) return
  await page.evaluate(() => Promise.all(Array.from(document.images, image => image.decode())))
  await page.screenshot({ path: join(screenshotDir, name + '.png'), timeout: 60000 })
}

function observeErrors(page, errors, { fallback = false } = {}) {
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() !== 'error') return
    const text = message.text()
    // The fallback test deliberately makes Three.js context creation fail.
    if (fallback && /^(THREE\.WebGLRenderer|PETOPIA scene initialization)/.test(text) && /WebGL context/i.test(text)) return
    errors.push(text)
  })
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
}

// Project a point on visible geometry. The pointer must reach the canvas and trigger
// the application's raycaster. Reduced motion gives the camera a deterministic pose.
async function clickWorld(page, stage, point) {
  const bounds = await page.locator('#world').boundingBox()
  assert(bounds?.width && bounds.height, 'Expected a visible 3D canvas')
  const camera = new PerspectiveCamera(46, bounds.width / bounds.height, 0.1, 580)
  camera.position.set(...poses[stage].eye)
  camera.lookAt(...poses[stage].target)
  camera.updateMatrixWorld()
  const projected = new Vector3(...point).project(camera)
  const x = bounds.x + (projected.x + 1) * bounds.width / 2
  const y = bounds.y + (1 - projected.y) * bounds.height / 2
  const target = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y])
  assert.equal(target, 'world', 'Expected the 3D object to be visible and free of UI occlusion')
  await page.mouse.click(x, y)
}

async function renderingBaseline(page) {
  return page.evaluate(async () => {
    const canvas = document.querySelector('#world')
    const gl = canvas.getContext('webgl2')
    if (!gl) throw new Error('WebGL 2 is required for the rendering baseline')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    // Sample only animation frames in which this canvas issued draw calls. The app
    // can skip animation callbacks. These intervals include scheduling/presentation
    // effects and are not a GPU timer query.
    const methods = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']
    const originals = new Map(methods.map(method => [method, gl[method]]))
    let drew = false
    let raf
    let timeout
    try {
      for (const [method, original] of originals) {
        gl[method] = function (...args) {
          drew = true
          return original.apply(this, args)
        }
      }
      const samples = await new Promise((resolve, reject) => {
        let previous
        const samples = []
        const sample = time => {
          if (drew) {
            drew = false
            if (previous !== undefined) samples.push(time - previous)
            previous = time
          }
          if (samples.length === 60) resolve(samples)
          else raf = requestAnimationFrame(sample)
        }
        timeout = setTimeout(() => reject(new Error('Timed out sampling 60 rendered frame intervals')), 90000)
        raf = requestAnimationFrame(sample)
      })
      samples.sort((a, b) => a - b)
      const percentile = percent => samples[Math.ceil(samples.length * percent) - 1]
      const software = /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer)
      return {
        renderer,
        rendererType: software ? 'software' : debug ? 'no known software signature' : 'unidentified',
        drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        renderedIntervals: samples.length,
        p50Ms: +percentile(0.50).toFixed(2),
        p95Ms: +percentile(0.95).toFixed(2),
        meanMs: +(samples.reduce((sum, span) => sum + span, 0) / samples.length).toFixed(2),
      }
    } finally {
      cancelAnimationFrame(raf)
      clearTimeout(timeout)
      for (const [method, original] of originals) gl[method] = original
    }
  })
}

// Two colors and a known aspect ratio let us check the complete upload and
// server-side image encoding path without embedding or storing a fixture file.
async function selectPortrait(page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#b03551'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = '#4c709f'
    ctx.fillRect(256, 0, 256, 256)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  const file = { name: 'portrait.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
  const input = page.locator('input[name=portrait]')
  const preview = page.locator('.photo-preview')
  await input.setInputFiles(file)
  await preview.waitFor()
  await page.click('[data-cmd=remove-photo]')
  assert.equal(await preview.count(), 0)
  await input.setInputFiles(file)
  await preview.waitFor()
  const selected = await preview.getAttribute('src')
  await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: file.buffer.subarray(0, 12) })
  await page.locator('.photo-field [role=alert]').waitFor()
  assert.equal(await preview.getAttribute('src'), selected, 'A failed replacement should keep the last good portrait')
  assert.equal(await page.locator('input[name=name]').inputValue(), companion.name)
  assert.equal(await page.locator('textarea[name=tribute]').inputValue(), companion.tribute)
}

async function checkPortrait(page) {
  const pixels = await page.getByRole('img', { name: companion.name + '的照片' }).evaluate(async image => {
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    return {
      size: [canvas.width, canvas.height],
      left: [...ctx.getImageData(32, 32, 1, 1).data],
      right: [...ctx.getImageData(224, 32, 1, 1).data],
    }
  })
  assert.deepEqual(pixels, { size: [256,128], left: [176,53,81,255], right: [76,112,159,255] })
}

async function runDesktop(browser, base, errors) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  try {
    observeErrors(page, errors)
    await observeGardenPlayer(page)
    await page.goto(base)
    await page.waitForSelector('.destination-card[data-cmd=cemetery]')
    await page.waitForFunction(() => document.querySelector('#world')?.width >= 1000)
    const response = await page.request.get(base + '/api/world')
    assert(response.ok(), 'Expected the seeded garden')
    const { plots } = await response.json()
    assert.equal(plots.length, 25)
    const example = plots.find(plot => plot.memorial?.isExample)
    const empty = plots.find(plot => !plot.memorial && plot.row === example?.row && plot.column === example.column - 1)
    assert(example && empty, 'Expected the sample memorial and an adjacent empty plot')
    console.log('Rendered frame intervals (public square)', JSON.stringify(await renderingBaseline(page)))
    await screenshot(page, 'public')
    for (const [x,z,destination] of [[-40,0,'moonlake'],[40,0,'city'],[0,-40,'cemetery']]) {
      await page.waitForFunction(()=>window.gardenHasBridges())
      await clickWorld(page,'public',[x,.05,z])
      await page.waitForURL(base+'/#/'+destination)
      await page.click('.brand[data-cmd=public]')
      await page.waitForURL(base+'/#/public')
    }
    await page.click('.top-nav [data-cmd=explore]')
    const male=page.waitForResponse(response => response.url().endsWith('/male.glb') && response.ok())
    await page.click('[data-cmd=visitor-male]')
    await male
    await page.click('.top-nav [data-cmd=explore]')
    await page.click('[data-cmd=gate]')
    await page.waitForURL(base + '/#/gate')
    await clickWorld(page, 'gate', [0,6.42,23.87])
    await page.waitForURL(base + '/#/public')
    await clickWorld(page, 'public', [0,4.98,.3])
    await page.waitForURL(base + '/#/cemetery')
    await clickWorld(page, 'cemetery', [3.15, 0.98, 1.42])
    await page.waitForURL(base + '/#/lawn')
    await screenshot(page, 'lawn')

    await clickWorld(page, 'lawn', [example.x, example.y + 1.05, example.z])
    await page.waitForURL(base + '/#/lawn/' + example.id)
    await page.getByRole('heading', { name: example.memorial.name, exact: true }).waitFor()
    await screenshot(page, 'memorial')
    await checkMemorialActions(page)
    await page.getByRole('button', { name: '关闭面板' }).click()
    await clickWorld(page, 'lawn', [empty.x, empty.y + 0.16, empty.z])
    await page.waitForURL(base + '/#/lawn/' + empty.id)
    await page.click('[data-cmd=begin]')
    await page.fill('input[name=name]', companion.name)
    await page.fill('textarea[name=tribute]', companion.tribute)
    await selectPortrait(page)
    await page.click('[data-form=pet] button[type=submit]')
    await page.click('[data-form=claim] button[type=submit]')
    const assertCompanion = async () => {
      await page.getByRole('heading', { name: companion.name, exact: true }).waitFor()
      assert.equal(await page.locator('.side-panel blockquote').innerText(), companion.tribute)
      await checkPortrait(page)
    }
    await assertCompanion()
    await page.reload()
    await assertCompanion()
    console.log('Passed real 3D entrance, lawn, both plot states, portrait resize/replace/remove and persisted memorial pixels')

    await page.setViewportSize({ width: 375, height: 812 })
    await page.getByRole('button', { name: '关闭面板' }).click()
    await page.locator('.destination-card').click()
    await page.locator('.plot-cell').first().waitFor()
    const ids = await page.locator('.plot-cell').evaluateAll(buttons => buttons.map(b => b.dataset.id))
    assert.equal(ids.length, 25)
    assert.equal(new Set(ids).size, 25)
    assert.equal(await page.locator('.plot-cell.occupied').count(), 2)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await screenshot(page, 'mobile-directory')
    console.log('Passed mobile directory with 25 unique plots')
    await page.click('[data-cmd=close]')
    for(const [stage,id] of [['city','petopia-city'],['moonlake','moonlake']]){
      await page.locator('.top-nav [data-cmd=explore]').click()
      await page.locator('.side-panel [data-cmd='+stage+']').first().click()
      await page.waitForURL(base+'/#/'+stage)
      await page.click('[data-cmd=introduction]')
      await page.locator('.side-panel [data-cmd=lawn]').click()
      await page.waitForURL(base+'/#/'+stage+'/lawn')
      await page.click('.destination-card')
      await page.locator('.plot-cell').first().waitFor()
      const plots=await page.locator('.plot-cell').evaluateAll(buttons=>buttons.map(b=>b.dataset.id))
      const payload=await (await page.request.get(base+'/api/world?cemetery='+id)).json()
      assert.deepEqual(plots,payload.plots.map(p=>p.id))
      assert.equal(plots.length,25)
      assert.equal(await page.locator('.plot-cell.occupied').count(),0)
      await page.locator('.plot-cell').nth(12).click()
      await page.waitForURL(base+'/#/'+stage+'/lawn/'+plots[12])
      await page.reload()
      await page.locator('[data-cmd=begin]').waitFor()
      await page.locator('[data-cmd=close]').click()
    }
    console.log('Passed two other island introductions, mobile directories, unique IDs and cross-island deep links')
    await page.setViewportSize({width:1440,height:900})
    for(const [stage,subjects] of [['cemetery',['rotunda','cloister','cascades']],['city',['fountain','shops','rail']],['moonlake',['boat','manor','pavilion']]]){
      await page.goto(base+'/#/'+stage)
      await page.waitForSelector('.garden-ui[data-webgl=true]')
      await page.waitForLoadState('networkidle')
      if(process.env.PETOPIA_PROFILE_ISLANDS)console.log('Rendered frame intervals ('+stage+')',JSON.stringify(await renderingBaseline(page)))
      for(const subject of subjects){
        await page.click('.destination [data-cmd=introduction]')
        await page.click('.side-panel [data-cmd=landmark][data-id='+subject+']')
        await page.waitForURL(base+'/#/'+stage+'/view/'+subject)
        await page.locator('[data-cmd=leave-landmark]').waitFor()
        await page.keyboard.press('Escape')
        await page.waitForURL(base+'/#/'+stage)
      }
    }
    console.log('Passed nine island viewpoints and return to overview')
  } finally {
    await page.close()
  }
}

async function runMemoryVisits(browser,base,errors) {
  const opts={viewport:{width:390,height:844},reducedMotion:'reduce'}
  const owner=await browser.newContext(opts), guest=await browser.newContext(opts)
  try {
    const o=await owner.newPage(),g=await guest.newPage()
    for(const p of [o,g])observeErrors(p,errors)
    await owner.request.get(base+'/api/session')
    const response=await owner.request.post(base+'/api/pets',{data:{name:'灰灰',species:'猫'}})
    assert(response.ok())
    const pet=await response.json()
    const claim=await owner.request.post(base+'/api/plots/cloud-A-05-05/claim',{data:{petId:pet.id}})
    assert(claim.ok())
    for(const p of [o,g]){
      await p.goto(base+'/#/lawn/cloud-A-05-05')
      await p.getByRole('heading',{name:'灰灰',exact:true}).waitFor()
      await p.click('[data-cmd=memorial]')
    }
    await o.getByRole('tab',{name:'纪念相册'}).click()
    await o.getByRole('button',{name:'添加照片'}).click()
    await o.getByLabel('选择照片').setInputFiles(fileURLToPath(new URL('../server/assets/memories/portrait.png',import.meta.url)))
    await o.getByLabel('照片说明').fill('春日合影')
    await o.getByRole('button',{name:'保存照片'}).click()
    await o.getByRole('button',{name:/查看照片.*春日合影/}).waitFor()
    await o.getByRole('tab',{name:'纪念日记'}).click()
    await o.getByRole('button',{name:'写日记'}).click()
    await o.getByLabel('日记内容').fill('黄昏时一起回家。')
    await o.getByRole('button',{name:'保存日记'}).click()
    await o.getByText('黄昏时一起回家。',{exact:true}).waitFor()
    await g.getByRole('tab',{name:'纪念相册'}).click()
    await g.getByRole('button',{name:'申请访问'}).click()
    await g.getByLabel('申请留言').fill('想看看合影。')
    await screenshot(g,'mobile-privacy')
    await g.getByRole('button',{name:'提交访问申请'}).click()
    await g.getByText('访问申请已提交').waitFor()
    await o.getByRole('button',{name:/访问设置/}).click()
    await o.getByRole('button',{name:'刷新申请'}).click()
    await o.getByText('想看看合影。').waitFor()
    await o.getByRole('button',{name:'通过',exact:true}).click()
    await o.getByText('已通过',{exact:true}).waitFor()
    await g.getByRole('button',{name:'刷新申请状态'}).click()
    await g.getByRole('button',{name:/查看照片.*春日合影/}).click()
    await g.locator('.memory-expanded-photo').evaluate(img=>img.decode())
    await g.getByRole('tab',{name:'纪念日记'}).click()
    await g.getByText('黄昏时一起回家。').waitFor()
    await o.getByLabel('相册和日记的公开范围').selectOption('public')
    await o.getByText('公开范围已更新。').waitFor()
    await o.goto(base+'/#/lawn/cloud-A-03-03')
    await o.click('[data-cmd=memorial]')
    await o.getByRole('tab',{name:'纪念相册'}).click()
    await o.getByRole('button',{name:/查看照片/}).first().waitFor()
    await screenshot(o,'mobile-album')
    await g.goto(base+'/#/public')
    await g.click('.top-nav [data-cmd=explore]')
    await g.locator('.atlas-pin').first().waitFor()
    await screenshot(g,'mobile-atlas')
    console.log('Passed two independent WebGL visitors: private album and diary, upload, request, owner approval, full-size photograph, visibility change')
  } finally {
    await owner.close()
    await guest.close()
  }
}

async function runFallback(browser, base, errors) {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  try {
    observeErrors(page, errors, { fallback: true })
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return /^(webgl2?|experimental-webgl)$/.test(type) ? null : original.call(this, type, ...args)
      }
    })
    await page.goto(base + '/#/lawn')
    await page.locator('#boot-screen').waitFor({state:'detached'})
    await page.waitForSelector('.garden-ui[data-webgl=false]')
    await page.locator('.plot-cell').first().waitFor()
    assert.equal(await page.locator('.plot-cell').count(), 25)
    assert.equal(await page.locator('.camera-tools').isVisible(), false)
    await page.keyboard.press('Escape')
    const directory = page.locator('.top-nav [data-cmd=directory]')
    await directory.focus()
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-title')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.cmd), 'select')
    await page.keyboard.press('Enter')
    await page.locator('[data-cmd=begin]').focus()
    await page.keyboard.press('Enter')
    await page.fill('input[name=name]', '豆苗')
    await page.click('[data-form=pet] button[type=submit]')
    await page.click('[data-form=claim] button[type=submit]')
    await page.getByRole('heading', { name: '豆苗', exact: true }).waitFor()
    assert.equal(await page.locator('.pet-portrait').count(), 0)
    assert.equal(await page.locator('.memorial-mark').count(), 1)
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.side-panel').isVisible(), false)
    assert.equal(await page.evaluate(() => document.activeElement.dataset.cmd), 'directory')
    console.log('Passed automatic directory fallback, keyboard selection and focus restoration')
  } finally {
    await page.close()
  }
}

await access(new URL('../dist/index.html', import.meta.url)).catch(() => {
  throw new Error('Build PETOPIA before running the browser test')
})
if (screenshotDir) await mkdir(screenshotDir, { recursive: true })
const server = buildServer({ dbPath: ':memory:' })
let browser
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const base = 'http://127.0.0.1:' + server.address().port
  browser = await chromium.launch({ ...browserOptions, headless: true, args: ['--enable-unsafe-swiftshader'] })
  const errors = []
  await checkBoot(browser, base, screenshot, errors)
  await runDesktop(browser, base, errors)
  await runMemoryVisits(browser,base,errors)
  await runFallback(browser, base, errors)
  assert.deepEqual(errors, [], 'Unexpected page, console or HTTP errors')
  console.log('Browser acceptance passed')
} finally {
  try {
    await browser?.close()
  } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve))
  }
}
