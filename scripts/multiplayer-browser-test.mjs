// Build dist first. Pass --screenshots to save both views in the OS temp directory.
import assert from 'node:assert/strict'
import { access, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { buildServer } from '../server/index.mjs'

const presence = request => new URL(request.url()).pathname === '/api/presence'
const errors = []
const output = process.argv.includes('--screenshots') ? await mkdtemp(join(tmpdir(), 'petopia-multiplayer-')) : null

// Observe the GLBs in the main camera's rendered scene, independently of the
// server responses. A hidden visitor at an overlapping spawn is not a peer on screen.
function observePlaza(style) {
  localStorage.setItem('petopia-visitor', style)
  const devtools = window.__THREE_DEVTOOLS__ = new EventTarget()
  let garden, camera
  devtools.addEventListener('observe', ({ detail: renderer }) => {
    if (!renderer.isWebGLRenderer) return
    const draw = renderer.render
    renderer.render = function (scene, view) {
      const result = draw.apply(this, arguments)
      if (scene.name === 'PETOPIA' && renderer.getRenderTarget() === null) {
        garden = scene
        camera = view
      }
      return result
    }
  })
  function pose(model) {
    for (let node = model; node; node = node.parent) if (!node.visible) return null
    let skinned = false
    model.traverseVisible(node => { if (node.isSkinnedMesh && node.material.visible) skinned = true })
    if (!skinned) return null
    const point = model.getWorldPosition(model.position.clone())
    const screen = point.clone()
    screen.y += .8
    const onScreen = screen.project(camera).toArray().every(n => Math.abs(n) <= 1)
    return { x: point.x, y: point.y, z: point.z, onScreen }
  }
  window.localVisitor = () => {
    const model = garden?.getObjectByName('PlayerVisitor')
    return model && pose(model)
  }
  window.remoteVisitors = () => garden.getObjectsByProperty('name', 'RemoteVisitor').map(pose).filter(Boolean)
  window.entrancePose = name => {
    const model = garden.getObjectByName(name)
    const canvas = document.querySelector('#world').getBoundingClientRect()
    const project = bone => {
      const p = bone.getWorldPosition(model.position.clone()).project(camera)
      return [canvas.x + (1 + p.x) * canvas.width / 2, canvas.y + (1 - p.y) * canvas.height / 2]
    }
    const shoulders = ['ShoulderL', 'ShoulderR'].map(key => model.getObjectByName(key).quaternion.toArray())
    const legs = ['KneeL', 'KneeR', 'AnkleL', 'AnkleR'].map(key => project(model.getObjectByName(key)))
    return { shoulders, legs }
  }
}

async function openVisitor(browser, base, style, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1080, height: 700 }, reducedMotion: 'reduce', ...options })
  await context.addInitScript(observePlaza, style)
  const page = await context.newPage()
  const posts = []
  page.on('request', request => {
    if (presence(request)) posts.push(request.postDataJSON())
  })
  page.on('pageerror', error => errors.push(style + ' ' + error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().includes('net::ERR_INTERNET_DISCONNECTED'))
      errors.push(style + ' ' + message.text())
  })
  await page.goto(base + '/#/public')
  await page.locator('#boot-screen').waitFor({ state: 'detached' })
  await page.locator('.garden-ui[data-stage=public][data-webgl=true]').waitFor()
  await page.waitForFunction(() => window.localVisitor()?.onScreen)
  return { page, style, posts }
}

const local = visitor => visitor.page.evaluate(() => window.localVisitor())
async function walk(visitor, key, metres) {
  const { page } = visitor
  const start = await local(visitor)
  await page.locator('#world').focus()
  await page.keyboard.down(key)
  try {
    await page.waitForFunction(({ start, metres }) => {
      const now = window.localVisitor()
      return now && Math.hypot(now.x - start.x, now.z - start.z) >= metres
    }, { start, metres })
  } finally {
    await page.keyboard.up(key)
  }
}

async function panelAction(page, selector, preview) {
  await page.locator('.top-nav [data-cmd=explore]').click()
  const action = page.locator('.side-panel ' + selector)
  if (selector === '[data-cmd=presence]') {
    const sharing = await page.locator('.render-status').getAttribute('data-sharing') === 'true'
    assert.equal(await action.innerText(), sharing ? '退出同屏' : '加入同屏')
    await action.scrollIntoViewIfNeeded()
    assert(await action.evaluate(button => {
      const { x, y, width, height } = button.getBoundingClientRect()
      const hit = (u, v) => button.contains(document.elementFromPoint(x + u * width, y + v * height))
      return height >= 44 && hit(.1, .5) && hit(.5, .5) && hit(.9, .5)
    }), 'The sharing button should be reachable and unobstructed')
    if (preview && output) await page.screenshot({ path: join(output, preview + '.png') })
  }
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await action.tap()
  else await action.click()
  await page.locator('.side-panel').waitFor({ state: 'hidden' })
}

const nextUpdate = page => page.waitForResponse(response => {
  const request = response.request()
  return presence(request) && request.method() === 'POST' && !request.postDataJSON().leave
})

async function enable({ page, style }, preview) {
  const [response] = await Promise.all([nextUpdate(page), panelAction(page, '[data-cmd=presence]', preview)])
  assert.equal(response.status(), 200)
  assert.equal(response.request().postDataJSON().style, style)
  return (await response.json()).peers
}

async function seePeer(observer, other) {
  await observer.page.waitForFunction(expected => {
    const visible = window.remoteVisitors()
    const peer = visible[0]
    return visible.length === 1 && peer.onScreen &&
      Math.hypot(peer.x - expected.x, peer.y - expected.y, peer.z - expected.z) < .12
  }, await local(other))
}

async function leave(visitor, observer, travel, preview) {
  const { page, posts } = visitor
  const selector = travel ? '.atlas-pin[data-cmd=cemetery]' : '[data-cmd=presence]'
  // Require an explicit departure rather than waiting out the server's idle timeout.
  await Promise.all([
    page.waitForRequest(request => presence(request) && request.postDataJSON().leave === true),
    panelAction(page, selector, preview),
  ])
  if (travel) await page.locator('.garden-ui[data-stage=cemetery]').waitFor()
  await Promise.all([page, observer.page].map(p => p.waitForFunction(() => window.remoteVisitors().length === 0)))
  const response = await nextUpdate(observer.page)
  assert.deepEqual((await response.json()).peers, [])
  assert.deepEqual(posts.at(-1), { leave: true }, 'Sharing resumed after leaving the plaza')
}

async function checkIdlePoses(wide, phone) {
  const [desktop, mobile] = await Promise.all([wide, phone].map(({ page }) => page.evaluate(() => ({
    local: window.entrancePose('PlayerVisitor'), remote: window.entrancePose('RemoteVisitor'),
  }))))
  // With reduced motion, the first idle pose still needs to replace the GLB bind pose.
  for (const [owner, viewer] of [[desktop, mobile], [mobile, desktop]]) {
    for (const [i, q] of owner.local.shoulders.entries()) {
      const other = viewer.remote.shoulders[i]
      const dot = q.reduce((sum, v, k) => sum + v * other[k], 0)
      assert(Math.abs(other[2]) > .03 && Math.abs(dot) > Math.cos(.025), 'Remote shoulders should match the idle pose')
    }
  }
  const controls = await phone.page.locator('.touch-stick, .touch-jump').evaluateAll(nodes =>
    nodes.map(node => node.getBoundingClientRect().toJSON()))
  assert.equal(controls.length, 2)
  for (const { x, y, width, height } of controls) {
    assert(width > 0 && height > 0)
    for (const [u, v] of [...mobile.local.legs, ...mobile.remote.legs]) {
      assert(Math.hypot(u - x - width / 2, v - y - height / 2) > width / 2 + 8,
        'A touch control covers a visitor’s leg at the entrance')
    }
  }
}

async function checkEntrance(browser, base) {
  const [wide, phone] = await Promise.all([
    openVisitor(browser, base, 'female', { viewport: { width: 1440, height: 900 } }),
    openVisitor(browser, base, 'male', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
  ])
  const origin = await local(wide)
  const offset = ({ x, z }) => Math.hypot(x - origin.x, z - origin.z)
  assert(offset(await local(phone)) < .01, 'Both clients should start at the same entrance')
  assert.deepEqual(await enable(wide, 'wide-join'), [])
  await enable(phone, 'phone-join')
  await phone.page.waitForFunction(start => {
    const p = window.localVisitor()
    return Math.hypot(p.x - start.x, p.z - start.z) >= .90
  }, origin)
  await Promise.all([seePeer(wide, phone), seePeer(phone, wide)])
  assert(offset(await local(wide)) < .01, 'Only the new arrival should move')
  for (const [visitor, name] of [[wide, 'wide'], [phone, 'phone']]) {
    const status = visitor.page.locator('.render-status[data-sharing=true]')
    await status.waitFor()
    assert.equal(await status.innerText(), '附近 1 人')
    if (output) await visitor.page.screenshot({ path: join(output, name + '-entrance.png') })
  }
  await checkIdlePoses(wide, phone)
  console.log('Automatic entrance separation:', offset(await local(phone)).toFixed(2), 'm')
  await leave(phone, wide, false, 'phone-leave')
  await Promise.all([
    wide.page.waitForResponse(r => presence(r.request()) && r.request().postDataJSON().leave),
    panelAction(wide.page, '[data-cmd=presence]', 'wide-leave'),
  ])
  await Promise.all([wide, phone].map(visitor => visitor.page.context().close()))
}

await access(new URL('../dist/index.html', import.meta.url))
const server = buildServer({ dbPath: ':memory:' })
let browser
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const base = 'http://127.0.0.1:' + server.address().port
  const options = process.env.PETOPIA_BROWSER ? { executablePath: process.env.PETOPIA_BROWSER } : { channel: 'chrome' }
  browser = await chromium.launch({ ...options, args: ['--enable-unsafe-swiftshader'] })
  if (output) console.log('Plaza screenshots:', output)
  await checkEntrance(browser, base)
  const [a, b] = await Promise.all(['male', 'female'].map(style => openVisitor(browser, base, style)))
  await walk(a, 'd', 1.5)
  assert.deepEqual(a.posts, [], 'Walking must not opt in to sharing')
  assert.deepEqual(b.posts, [], 'Idle visitors must not send presence')
  assert.deepEqual(await enable(a), [])
  assert.deepEqual(b.posts, [], 'Another visitor opting in must not enable sharing here')
  const first = await enable(b)
  assert.equal(first.length, 1)
  assert.equal(first[0].style, a.style)
  await Promise.all([seePeer(a, b), seePeer(b, a)])
  if (output) {
    for (const { page, style } of [a, b]) await page.screenshot({ path: join(output, style + '.png') })
  }

  const mark = a.posts.length
  await walk(a, 'w', 1.1)
  await seePeer(b, a)
  assert(a.posts.slice(mark).some(body => ['Walk', 'Run'].includes(body.gait)), 'Missing movement update')
  const floor = (await local(a)).y
  await Promise.all([
    a.page.waitForFunction(y => window.localVisitor()?.y > y + .15, floor),
    b.page.waitForFunction(y => window.remoteVisitors()[0]?.y > y + .15, floor),
    a.page.keyboard.press('Space'),
  ])
  assert(a.posts.slice(mark).some(body => body.gait === 'Jump'), 'Missing jump update')
  await a.page.waitForFunction(y => Math.abs(window.localVisitor().y - y) < .015, floor)
  await seePeer(b, a)
  await leave(b, a, false)
  await enable(b)
  await Promise.all([seePeer(a, b), seePeer(b, a)])
  await leave(b, a, true)

  await a.page.context().setOffline(true)
  try {
    await a.page.locator('.render-status', { hasText: '同屏重连中' }).waitFor()
    await walk(a, 's', .85)
  } finally {
    await a.page.context().setOffline(false)
  }
  const resumed = await nextUpdate(a.page)
  assert.deepEqual((await resumed.json()).peers, [])
  await a.page.locator('.render-status', { hasText: '附近暂无其他访客' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Plaza opt-in, mutual visibility, motion, jump, opt-out, island travel and offline walking passed.')
} finally {
  try { await browser?.close() } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve))
  }
}
