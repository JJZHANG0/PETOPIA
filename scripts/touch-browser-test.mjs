// Run after the production build. An optional argument selects an isolated build directory.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { buildServer } from '../server/index.mjs'
import { observeGardenPlayer, checkSoloVisitor } from './player-browser-checks.mjs'

const sample = page => page.evaluate(() => window.readGardenPlayer())
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const frames = (page, count=5) => page.evaluate(n => new Promise(resolve => {
  const tick = () => --n ? requestAnimationFrame(tick) : resolve()
  requestAnimationFrame(tick)
}), count)

async function center(page, selector, id) {
  const box = await page.locator(selector).boundingBox()
  return {id, x:box.x+box.width/2, y:box.y+box.height/2}
}

async function stopped(page) {
  await frames(page, 3)
  const before = await sample(page)
  await frames(page, 9)
  assert(distance(before, await sample(page)) < .001, 'The visitor should stop immediately after release')
  assert.equal(await page.locator('.visitor-touch [data-held]').count(), 0)
}

// Dispatch real touch contacts. The stick, jump button and canvas must be able
// to capture independent fingers without forwarding taps to a plaza landmark.
async function play(page, session) {
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', {type:'touch'+type, touchPoints})
  const centerPoint = await center(page,'.touch-stick',1)
  const up = {...centerPoint, y:centerPoint.y-72}
  const jump = await center(page,'.touch-jump',2)
  const turn = {id:3, x:272, y:280}
  const before = await sample(page)
  await touch('Start', centerPoint)
  await touch('Move', {...centerPoint, x:centerPoint.x+3})
  await frames(page)
  assert(distance(before,await sample(page)) < .001, 'Finger drift at the center must not move the player')
  await touch('Move', up)
  await page.waitForFunction(z => window.readGardenPlayer().z < z-.22, before.z)
  const moving = await sample(page)
  await touch('Start', up, jump)
  await page.waitForFunction(y => window.readGardenPlayer().y > y+.20, before.y)
  await touch('Start', up, jump, turn)
  await touch('Move', up, jump, {...turn, x:118})
  await page.waitForFunction(() => window.readGardenPlayer().direction[0] < -.35)
  await page.waitForFunction(y => Math.abs(window.readGardenPlayer().y-y) < .01, before.y)
  await frames(page, 9)
  const landed = await sample(page)
  assert(Math.abs(landed.y-before.y)<.01, 'Holding jump should produce a single jump')
  assert(landed.x<moving.x-.08 && landed.z<moving.z-.15, 'The player should turn with the moving camera')
  await touch('End', jump)
  await touch('End', {...turn, x:118})
  await frames(page, 9)
  assert(distance(landed,await sample(page))>.10, 'Releasing the other fingers must not reset the stick')
  await touch('Cancel')
  await stopped(page)
  await touch('Start', centerPoint)
  await touch('Move', up)
  await frames(page)
  await touch('End')
  await stopped(page)
  await touch('Start', centerPoint)
  await touch('Move', up)
  await page.locator('.guide-toggle').focus()
  await page.keyboard.press('Enter')
  await page.locator('.visitor-touch').waitFor({state:'hidden'})
  await touch('End')
  await page.keyboard.press('Escape')
  await page.locator('.touch-stick').waitFor()
  await stopped(page)
  await page.locator('.bag-open').tap()
  await page.locator('.visitor-touch').waitFor({state:'hidden'})
  await page.locator('.bag-main .bag-close').tap()
  await page.locator('.touch-stick').waitFor()
}

async function layout(page, session) {
  for (const [width,height,left=0,bottom=0] of [
    [320,568], [375,667], [390,844,0,34], [430,932], [568,320], [667,375], [844,390,47,21],
    [768,1024], [1024,768]
  ]) {
    await page.setViewportSize({width,height})
    const insets = {left,right:left,bottom,top:width===390 ? 47 : 0}
    await session.send('Emulation.setSafeAreaInsetsOverride', {insets})
    await frames(page, 3)
    const errors = await page.evaluate(safe => {
      const errors = []
      const hud = '.masthead,.world-footer,.destination-card,.island-intro,.camera-tools,.location-title'
      for (const name of ['.touch-stick','.touch-jump']) {
        const control = document.querySelector(name)
        const a = control.getBoundingClientRect()
        if (Math.min(a.width,a.height)<48 || a.left<safe.left+8 || a.right>innerWidth-safe.right-8 ||
            a.top<safe.top+8 || a.bottom>innerHeight-safe.bottom-8) errors.push(name+' outside usable bounds')
        if (!control.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2))) errors.push(name+' blocked')
        for (const node of document.querySelectorAll(hud)) {
          const b = node.getBoundingClientRect()
          if (Math.max(a.left-b.right,b.left-a.right,a.top-b.bottom,b.top-a.bottom)<8) errors.push(name+' close to '+node.className)
        }
      }
      return errors
    }, insets)
    assert.deepEqual(errors, [], width+'×'+height+' touch layout')
  }
}

const server = buildServer({dbPath:':memory:',distDir:resolve(process.argv[2] || 'dist')})
let browser
try {
  await new Promise((ok,fail) => server.once('error',fail).listen(0,'127.0.0.1',ok))
  const base = 'http://127.0.0.1:'+server.address().port+'/'
  browser = await chromium.launch({args:['--enable-unsafe-swiftshader'],
    ...(process.env.PETOPIA_BROWSER ? {executablePath:process.env.PETOPIA_BROWSER} : {channel:'chrome'})})
  const page = await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  await observeGardenPlayer(page)
  await page.goto(base)
  await page.locator('.touch-stick').waitFor()
  await checkSoloVisitor(page)
  const session = await page.context().newCDPSession(page)
  await play(page,session)
  console.log('Passed three-finger steering, jumping, camera orbit, release, cancellation, guide and bag')
  await page.goto(base+'#/moonlake/view/boat')
  await page.locator('.visitor-touch').waitFor({state:'hidden'})
  await page.locator('[data-cmd=leave-landmark]').tap()
  await page.locator('.touch-stick').waitFor()
  await layout(page,session)
  await page.goto(base+'#/lawn/cloud-A-03-03')
  await page.locator('.visitor-touch').waitFor({state:'hidden'})
  await page.locator('[data-cmd=memorial]').tap()
  await page.locator('[data-action=Kneel]').tap()
  await page.locator('.garden-ui.visiting').waitFor()
  assert(!await page.locator('.touch-stick').isVisible())
  await page.locator('[data-cmd=end-visit]').tap()
  await page.getByRole('button',{name:'关闭面板'}).tap()
  await page.locator('.touch-stick').waitFor()
  assert.deepEqual(errors,[])
  await session.detach()
  console.log('Passed small phones, notched safe areas, landscape, tablets, landmarks and memorials')
  const desktop = await browser.newPage({viewport:{width:1366,height:768}})
  await desktop.goto(base)
  await desktop.locator('#boot-screen').waitFor({state:'detached'})
  assert(!await desktop.locator('.visitor-touch').isVisible(), 'No touch overlay on a mouse-only desktop')
} finally {
  await browser?.close()
  await new Promise(resolve=>server.close(resolve))
}
