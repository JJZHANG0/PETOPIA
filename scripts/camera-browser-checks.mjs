// Run directly with Node 24 for a standalone check against the source tree.
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { observeGardenPlayer, checkWalkAfterTravel, checkMemorialActions } from './player-browser-checks.mjs'

const frames = (page, count = 3) => page.evaluate(n => new Promise(resolve => {
  function tick() {
    if (--n) requestAnimationFrame(tick)
    else resolve()
  }
  requestAnimationFrame(tick)
}), count)

async function drag(page, rect, dx, dy, button = 'left') {
  const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down({ button })
  await page.mouse.move(x + dx * rect.height, y + dy * rect.height, { steps: 10 })
  await page.mouse.up({ button })
}

// Use the live desktop viewpoint, including any orbit and pan. The canvas must
// receive a real click and the application's raycaster must identify the object.
export async function clickWorld(page, point) {
  await frames(page)
  const rect = await page.locator('#world').boundingBox()
  const projected = await page.evaluate(p => window.projectGardenPoint(p), point)
  assert(projected.every(n => Math.abs(n) <= 1), 'Object outside camera view at ' + point)
  const x = rect.x + (projected[0] + 1) * rect.width / 2
  const y = rect.y + (1 - projected[1]) * rect.height / 2
  const target = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y])
  assert.equal(target, 'world', 'Expected the 3D object to be visible and free of UI occlusion')
  await page.mouse.click(x, y)
}

export async function checkBridges(page, base) {
  const rect = await page.locator('#world').boundingBox()
  for (const [x, z, destination] of [[-40,0,'moonlake'], [40,0,'city'], [0,-40,'cemetery']]) {
    await page.waitForFunction(() => window.gardenHasBridges() && window.readGardenPlayer())
    // Turn towards each bridge and pan past the trees or the central fountain.
    if (x) {
      await drag(page, rect, Math.sign(x) * .44, .042)
      await frames(page, 24)
      await drag(page, rect, Math.sign(x) * .8, 0, 'right')
    } else {
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2)
      await page.mouse.wheel(0, 1400)
      await drag(page, rect, -.75, 0, 'right')
      await drag(page, rect, -.13, .056)
    }
    await frames(page, 36) // Settle orbit damping before aiming at a distant bridge.
    await clickWorld(page, [x,.05,z])
    await page.waitForURL(base + '#/' + destination)
    await page.click('.brand[data-cmd=public]')
    await page.waitForURL(base + '#/public')
  }
}

async function checkInput(page) {
  const rect = await page.locator('#world').boundingBox()
  const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2
  const eye = async () => {
    await frames(page)
    return new Vector3(...await page.evaluate(() => window.readGardenPlayer().camera))
  }
  const reset = () => page.click('.camera-tools [data-cmd=reset]')
  const entry = await eye()
  assert(entry.y < 4 && Math.abs(entry.z) < 25, 'Enter the plaza at visitor height')
  await page.mouse.move(x, y)
  await page.mouse.wheel(0, 8000)
  const far = await eye()
  assert(far.distanceTo(entry) > 1 && far.distanceTo(entry) < 3.1, 'Wheel allows only a short pullback')
  for (let i=0; i<4; i++) await page.click('.camera-tools [data-cmd=zoomOut]')
  assert(far.distanceTo(await eye()) < .01, 'Buttons cannot bypass the wheel bound')
  await drag(page, rect, 0, .4)
  await drag(page, rect, .66, .4, 'right')
  await frames(page, 30)
  assert((await eye()).y < 8.6, 'Pan and vertical orbit must not lift the camera over the plaza')
  await reset()
  assert(entry.distanceTo(await eye()) < .01, 'Reset restores the initial pose')
  await page.setViewportSize({ width: 390, height: 844 })
  const mobile = await eye()
  assert(mobile.distanceTo(entry) < .01, 'Portrait layout should not pull the camera back')
  const touch = await page.context().newCDPSession(page)
  try {
    for (const radius of [125, 100, 70, 40, 20, 10, 0]) {
      const touchPoints = radius ? [{x:195-radius,y:390,id:1}, {x:195+radius,y:390,id:2}] : []
      await touch.send('Input.dispatchTouchEvent', { type: !radius ? 'touchEnd' : radius===125 ? 'touchStart' : 'touchMove', touchPoints })
    }
  } finally {
    await touch.detach()
  }
  assert(far.distanceTo(await eye()) < .03, 'Two-finger pinch and wheel reach the same limit')
  await page.setViewportSize({ width: 1920, height: 600 })
  await reset()
  await frames(page)
  const feet = await page.evaluate(() => {
    const { x, y, z } = window.readGardenPlayer()
    return window.projectGardenPoint([x,y,z])
  })
  assert(feet.every(n => Math.abs(n) <= 1), 'An ultrawide entrance must still show the player’s feet')
  await page.setViewportSize({ width: 1440, height: 900 })
  await reset()
  await checkWalkAfterTravel(page)
  await page.mouse.move(x,y)
  await page.mouse.wheel(0,8000)
  const followed = await eye()
  const player = await page.evaluate(() => window.readGardenPlayer())
  assert(Math.abs(followed.distanceTo(new Vector3(player.x,player.y+.95,player.z))-8)<.02, 'Walking has its own follow bound')
  await reset()
  assert(entry.distanceTo(await eye()) < .01, 'Reset exits follow mode')
}

// Exercise each actual preset at extreme aspect ratios in addition to the
// full-page pointer tests. No test hooks are installed in the application.
async function checkViews(page, base) {
  await page.evaluate(async base => {
    const { GardenCamera } = await import(base + 'src/world/camera.ts')
    const { landmarksFor } = await import(base + 'src/world/landmarks.ts')
    const { islandStages } = await import(base + 'src/world/places.ts')
    const rig = new GardenCamera(document.createElement('canvas'))
    const { camera, controls } = rig
    function verify(name, max, radius = 3.5) {
      const initial = controls.getDistance()
      for (let i = 0; i < 15; ++i) rig.command('zoomOut')
      if (!(initial <= max + .001 && Math.abs(controls.getDistance() - max) < .001))
        throw Error(name + ' zoom range ' + initial + ' to ' + controls.getDistance())
      if (controls.enablePan) {
        const start = controls.target.clone()
        controls.target.x += 100
        controls.update()
        if (start.distanceTo(controls.target) > radius + .001) throw Error(name + ' pan escaped')
      }
    }
    for (const [width, height] of [[390,844], [1440,782], [3200,800]]) {
      rig.resize(width,height)
      if (camera.aspect * Math.tan(camera.fov * Math.PI / 360) > 1.07) throw Error('Horizontal field too wide')
      for (const stage of ['gate','public',...Object.values(islandStages)]) {
        rig.focus(stage, undefined, true)
        if (camera.position.y > 3.2 || controls.minPolarAngle < .97) throw Error(stage + ' aerial entry')
        verify(stage,11.5)
      }
      for (const [island,stage] of Object.entries(islandStages)) {
        for (const landmark of landmarksFor(island)) {
          rig.focus(stage, undefined, true, island, landmark)
          verify(landmark.id,18)
        }
        rig.focus('lawn', undefined, true, island)
        verify(island + ' lawn',20.25,7)
        const plot = { x:0, y:0, z:-8, memorial:{} }
        rig.focus('lawn', plot, true, island)
        verify(island + ' plot',6.5,1)
        for (const action of ['Wipe','Kneel','Bow']) {
          rig.visit(action)
          verify(action,3.4)
          rig.focus('lawn', plot, true, island)
        }
      }
    }
    rig.dispose()
  },base)
}

if (import.meta.main) {
  const { createServer } = await import('vite')
  const { createServer: httpServer } = await import('node:http')
  const { mkdtemp, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { chromium } = await import('playwright-core')
  const cacheDir = await mkdtemp(join(tmpdir(), 'petopia-camera-'))
  const vite = await createServer({ mode: 'pages', cacheDir, server: { middlewareMode: true, hmr: false, watch: null } })
  const server = httpServer(vite.middlewares)
  let browser
  try {
    await new Promise((resolve, reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve))
    const base = 'http://127.0.0.1:' + server.address().port + '/PETOPIA/'
    browser = await chromium.launch({ ...(process.env.PETOPIA_BROWSER ? { executablePath: process.env.PETOPIA_BROWSER } : { channel: 'chrome' }), args: ['--enable-unsafe-swiftshader'] })
    const page = await browser.newPage({ viewport: { width:1440, height:900 }, reducedMotion:'reduce', hasTouch:true })
    await observeGardenPlayer(page)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(base + '#/public')
    await page.locator('#boot-screen').waitFor({ state:'detached' })
    await page.waitForFunction(() => window.readGardenPlayer() && window.gardenHasBridges())
    await checkViews(page, base)
    console.log('Passed entrances, landmarks, lawns and tribute views at portrait, desktop and ultrawide ratios')
    await checkInput(page)
    console.log('Passed real wheel, pinch, buttons, orbit, pan, reset and walking')
    await checkBridges(page, base)
    console.log('Passed three bridge crossings at street level')
    await page.click('.top-nav [data-cmd=explore]')
    await page.click('[data-cmd=gate]')
    await page.waitForURL(base + '#/gate')
    for (const [point, route] of [
      [[0,6.42,23.87],'public'], [[0,4.98,.3],'cemetery'], [[3.15,.98,1.42],'lawn'], [[0,1.05,-8],'lawn/cloud-A-03-03']
    ]) {
      await clickWorld(page, point)
      await page.waitForURL(base + '#/' + route)
    }
    await checkMemorialActions(page)
    await page.getByRole('button', { name: '关闭面板' }).click()
    await clickWorld(page, [-3,.16,-8])
    await page.waitForURL(base + '#/lawn/cloud-A-03-02')
    assert.deepEqual(errors, [])
    console.log('Passed gate, fountain, lawn, memorial visits and adjacent plot')
  } finally {
    await browser?.close()
    server.close()
    await vite.close()
    await rm(cacheDir, { recursive:true, force:true })
  }
}
