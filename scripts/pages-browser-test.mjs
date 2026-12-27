// Run after pnpm build:pages. The optional first argument points at a prebuilt export.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, realpath } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { observeGardenPlayer, checkPlayerControls, checkWalkAfterTravel, checkSoloVisitor, watchCompanionRequests } from './player-browser-checks.mjs'

const prefix = '/PETOPIA/'
const dist = await realpath(process.argv[2] || fileURLToPath(new URL('../dist-pages', import.meta.url)))
const fixture = fileURLToPath(new URL('../server/assets/memories/portrait.png', import.meta.url))
const failures = new Set()
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.webp':'image/webp', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.glb':'model/gltf-binary'}

// Deliberately serve only actual files at the project-site prefix, including index.html at its root.
const server = createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    assert(['GET','HEAD'].includes(req.method) && pathname.startsWith(prefix) && !pathname.startsWith(prefix+'api/'))
    const subpath = pathname.slice(prefix.length) || 'index.html'
    assert(!subpath.split('/').some(part=>part.startsWith('.')))
    const file = await realpath(resolve(dist,subpath))
    assert(file.startsWith(dist+sep))
    const bytes = await readFile(file)
    res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream',
      'Content-Length':bytes.length, 'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff'})
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch {
    failures.add('Static file unavailable: '+req.method+' '+req.url)
    res.writeHead(404).end()
  }
})

async function watch(context, origin) {
  context.on('page', page => {
    page.on('pageerror', e => failures.add(e.message))
    page.on('console', m => { if (m.type() === 'error') failures.add(m.text()) })
  })
  context.on('request', req => {
    const url = new URL(req.url())
    if (/^https?:$/.test(url.protocol) && url.origin !== origin) failures.add('Unexpected external request: '+url.href)
  })
  // Observe a real draw to the canvas rather than just checking that WebGL is supported.
  await context.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype
    for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
      const original = proto[name]
      proto[name] = function (...args) {
        const result = original.apply(this,args)
        if (this.getParameter(this.FRAMEBUFFER_BINDING) === null) {
          this.canvas.dataset.rendered = 'true'
          proto[name] = original
        }
        return result
      }
    }
  })
}

async function gardenReady(page) {
  await page.locator('#boot-screen').waitFor({state:'detached'})
  await page.locator('.garden-ui[data-webgl=true]').waitFor()
  await page.locator('#world[data-rendered=true]').waitFor()
}

async function firstVisit(page, base) {
  // Hold scripts to verify the HTML, stylesheet and opening-map assets arrive without a runtime.
  const gate = Promise.withResolvers()
  const hold = async route => { await gate.promise; await route.continue() }
  await page.route('**/*.js', hold)
  try {
    await page.goto(base, {waitUntil:'commit'})
    await page.locator('#boot-progress').waitFor()
    assert(await page.locator('#app').evaluate(app=>app.inert))
    const images = page.locator('#boot-screen img')
    assert((await images.count()) > 0)
    await images.evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
  } finally {
    gate.resolve()
  }
  await gardenReady(page)
}

async function studio(page, base, companions) {
  await page.click('.top-nav [data-cmd=explore]')
  assert.equal(await page.locator('[data-cmd=presence]').count(),0, 'The static site has no online plaza')
  await page.locator('.studio-link').click()
  await page.waitForURL(base+'characters.html?figure=female')
  await page.locator('[data-clip=Idle]').waitFor()
  await page.locator('canvas[data-rendered=true]').waitFor()
  await page.locator('#reference').evaluate(image=>image.decode())
  await page.locator('[data-figure=male]').click()
  await page.locator('.status').waitFor({state:'hidden'})
  await page.locator('#reference').evaluate(image=>image.decode())
  assert.deepEqual(await page.locator('[data-clip]').evaluateAll(buttons=>buttons.map(b=>b.dataset.clip)),
    ['Idle','Walk','Run','Jump','Wave','Crouch','Talk','Kneel','Wipe','Bow'])
  for (const name of ['Jump','Talk','Kneel','Wipe','Bow']) {
    await page.locator('[data-clip='+name+']').click()
    await page.locator('#time').evaluate(input=>{
      input.value='500'
      input.dispatchEvent(new Event('input'))
    })
    assert.equal(await page.locator('#play').textContent(),'播放')
    assert.equal(await page.locator('[data-clip][aria-pressed=true]').getAttribute('data-clip'),name)
    if (name==='Talk'||name==='Wipe')
      assert.equal(await page.locator('[data-view][aria-pressed=true]').getAttribute('data-view'),name==='Talk'?'face':'side')
  }
  const selected=new URL(page.url())
  assert.equal(selected.searchParams.get('clip'),'Bow')
  await page.reload()
  await page.locator('[data-clip=Bow][aria-pressed=true]').waitFor()
  assert.equal(await page.locator('#time').inputValue(),'500')
  await page.locator('#rig').check()
  assert.deepEqual(companions, [], 'The studio should wait for an explicit Crouch preview before loading the dog')
  const dog = page.waitForResponse(r=>r.url()===base+'assets/characters/corgi.glb' && r.ok())
  await page.locator('[data-clip=Crouch]').click()
  await dog
  const downloaded = page.waitForEvent('download')
  await page.locator('#download').click()
  const model = await downloaded
  assert.equal(model.url(),base+'assets/characters/male.glb')
  assert.equal((await readFile(await model.path())).toString('ascii',0,4),'glTF')
  await page.locator('a.return').click()
  await page.waitForURL(base+'#/public')
  await gardenReady(page)
  await checkSoloVisitor(page)
}

async function visitLawns(page, base) {
  // Each island uses different textures and selection links. Exercise all three as an actual visitor.
  for (const stage of ['cemetery','moonlake','city']) {
    await page.click('.top-nav [data-cmd=explore]')
    await page.locator('.atlas-row[data-cmd='+stage+']').click()
    await page.waitForURL(base+'#/'+stage)
    await checkWalkAfterTravel(page)
    await page.click('[data-cmd=introduction]')
    const images = page.locator('.island-panorama img, .landmark-grid img')
    await images.evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
    await page.click('.side-panel [data-cmd=lawn]')
    const lawn = stage==='cemetery'?'lawn':stage+'/lawn'
    await page.waitForURL(base+'#/'+lawn)
    await checkWalkAfterTravel(page)
    await page.locator('.destination-card').click()
    await page.locator('.plot-cell').first().waitFor()
    assert.equal(await page.locator('.plot-cell').count(),25)
  }
}

async function createMemorial(page) {
  await page.locator('.plot-cell:not(.occupied)').first().click()
  await page.click('[data-cmd=begin]')
  const nameField = page.locator('input[name=name]')
  await nameField.focus()
  await page.keyboard.type('wasd ')
  assert.equal(await nameField.inputValue(),'wasd ', 'Movement keys must work as text inside garden forms')
  await page.fill('input[name=name]','星星')
  await page.fill('textarea[name=tribute]','谢谢你陪我看云。')
  await page.locator('input[name=portrait]').setInputFiles(fixture)
  await page.locator('.photo-preview').waitFor()
  await page.click('[data-form=pet] button[type=submit]')
  await page.click('[data-form=claim] button[type=submit]')
  await page.getByRole('heading',{name:'星星',exact:true}).waitFor()
  const url = page.url()
  await page.click('[data-cmd=memorial]')
  await page.getByRole('tab',{name:'纪念日记'}).click()
  await page.getByRole('button',{name:'写日记'}).click()
  await page.getByLabel('日记内容').fill('还记得第一次散步。')
  await page.getByRole('button',{name:'保存日记'}).click()
  await page.getByText('还记得第一次散步。',{exact:true}).waitFor()
  await page.getByRole('tab',{name:'纪念相册'}).click()
  await page.getByRole('button',{name:'添加照片'}).click()
  await page.getByLabel('选择照片').setInputFiles(fixture)
  await page.getByLabel('照片说明').fill('阳光里的星星')
  await page.getByRole('button',{name:'保存照片'}).click()
  await page.getByRole('button',{name:/查看照片.*阳光里的星星/}).waitFor()

  await page.reload()
  await gardenReady(page)
  assert.equal(page.url(),url)
  await page.getByRole('img',{name:'星星的照片'}).evaluate(img=>img.decode())
  await page.click('[data-cmd=memorial]')
  await page.getByRole('tab',{name:'纪念日记'}).click()
  await page.getByText('还记得第一次散步。',{exact:true}).waitFor()
  await page.getByRole('tab',{name:'纪念相册'}).click()
  await page.getByRole('button',{name:/查看照片.*阳光里的星星/}).click()
  await page.locator('.memory-expanded-photo').evaluate(img=>img.decode())
  return url
}

let browser
try {
  await new Promise((done,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',done)})
  const origin = 'http://127.0.0.1:'+server.address().port, base = origin+prefix
  browser = await chromium.launch({
    headless:true, args:['--enable-unsafe-swiftshader'],
    ...(process.env.PETOPIA_BROWSER ? {executablePath:process.env.PETOPIA_BROWSER} : {channel:'chrome'})
  })
  const owner = await browser.newContext({viewport:{width:1366,height:820},reducedMotion:'reduce'})
  await watch(owner,origin)
  await observeGardenPlayer(owner)
  const page = await owner.newPage()
  const companions = watchCompanionRequests(page)
  await firstVisit(page,base)
  await checkSoloVisitor(page)
  await checkPlayerControls(page)
  assert.deepEqual(companions, [], 'The local visitor should enter, walk and jump without requesting a dog')
  console.log('Passed camera-relative WASD, normalized diagonal speed, follow camera, jumping and panel keyboard focus')
  await studio(page,base,companions)
  console.log('Passed project-site opening, WebGL view, studio entry and return, animations and GLB download')
  await visitLawns(page,base)
  const memorial = await createMemorial(page)
  assert.deepEqual(companions, [base+'assets/characters/corgi.glb'], 'Only the explicit studio preview should load the dog')
  console.log('Passed all three islands, 25 plots per lawn, local portrait, album, diary and refresh')
  await owner.close()

  const guest = await browser.newContext({viewport:{width:390,height:844},isMobile:true,reducedMotion:'reduce'})
  await watch(guest,origin)
  await observeGardenPlayer(guest)
  const mobile = await guest.newPage()
  const guestCompanions = watchCompanionRequests(mobile)
  await mobile.goto(memorial)
  await gardenReady(mobile)
  await mobile.locator('[data-cmd=begin]').waitFor()
  await mobile.goto(base+'#/lawn/cloud-A-03-03')
  await mobile.click('[data-cmd=memorial]')
  await mobile.click('[data-action=Kneel]')
  await mobile.locator('.garden-ui.visiting').waitFor()
  await checkSoloVisitor(mobile)
  await mobile.click('[data-cmd=end-visit]')
  await mobile.locator('.side-panel').waitFor()
  await mobile.getByRole('tab',{name:'纪念相册'}).click()
  await mobile.getByRole('button',{name:/查看照片/}).first().click()
  await mobile.locator('.memory-expanded-photo').evaluate(img=>img.decode())
  assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(guestCompanions, [], 'Mobile memorial actions should not request a companion')
  assert.deepEqual([...failures],[])
  console.log('Passed isolated guest data and sample album on mobile. Static Pages acceptance passed.')
} finally {
  await browser?.close()
  if (server.listening) await new Promise(done=>server.close(done))
  if (failures.size) console.error([...failures].join('\n'))
}
