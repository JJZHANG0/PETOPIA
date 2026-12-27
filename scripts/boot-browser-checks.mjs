import assert from 'node:assert/strict'
import { observeGardenPlayer, checkSoloVisitor, watchCompanionRequests } from './player-browser-checks.mjs'

// Hold real production requests, then release the original responses. This also
// disables the browser cache for each isolated page during these cold starts.
async function hold(page, pattern) {
  const latch = Promise.withResolvers()
  await page.route(pattern, async route => {
    await latch.promise
    await route.continue()
  })
  return latch.resolve
}

async function checkScreen(page) {
  await page.locator('#boot-screen').waitFor()
  const state = await page.evaluate(() => {
    const bar = document.querySelector('#boot-progress')
    const status = document.querySelector('#boot-status')
    const box = bar.getBoundingClientRect(), label = status.getBoundingClientRect()
    return {
      inert: document.querySelector('#app').inert,
      text: status.textContent.trim(),
      progress: bar.getAttribute('aria-valuenow'),
      role: bar.getAttribute('role'),
      visible: [box, label].every(rect => rect.width > 0 && rect.height > 0 &&
        rect.left >= -1 && rect.top >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1),
      covered: !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('#boot-screen')
    }
  })
  assert(state.inert && state.covered, 'The opening should own the viewport until entry')
  assert(state.text && state.visible, 'Loading status and progress must be readable in the viewport')
  assert.equal(state.role, 'progressbar')
  assert(state.progress !== null && Number.isFinite(+state.progress) && +state.progress >= 0 && +state.progress < 100)
  return Number(state.progress)
}

async function entered(page) {
  await page.locator('#boot-screen').waitFor({state: 'detached'})
  assert.equal(await page.locator('#app').evaluate(app => app.inert), false)
}

async function desktop(browser, base, capture, errors) {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, reducedMotion: 'no-preference'})
  await observeGardenPlayer(page)
  const companions = watchCompanionRequests(page)
  const releaseApp = await hold(page, '**/*.js')
  const releaseVisitor = await hold(page, '**/characters/female.glb')
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(base, {waitUntil: 'commit'})
    const initial = await checkScreen(page)
    assert.equal(await page.locator('#ui').innerHTML(), '', 'Opening should render before the app bundle executes')
    const artwork = page.locator('#boot-screen img')
    assert((await artwork.count()) > 0, 'The opening should include the local island artwork')
    await artwork.evaluateAll(images => Promise.all(images.map(image => image.decode())))
    const animated = await page.locator('#boot-screen').evaluate(screen => screen.getAnimations({subtree:true}).some(
      clip => clip.playState === 'running' && clip.effect?.getTiming().iterations === Infinity
    ))
    assert(animated, 'The map should animate while the application bundle is pending')
    assert.match(await page.locator('.boot-city img').evaluate(img => img.currentSrc), /\/city-live\.webp$/)
    await capture(page, 'boot-desktop')
    const visitorRequested = page.waitForRequest('**/characters/female.glb')
    releaseApp()
    await visitorRequested
    // Exceed a short cinematic transition while the actual foreground asset is pending.
    await page.waitForTimeout(2400)
    assert((await checkScreen(page)) >= initial, 'Reported progress should advance monotonically')
    releaseVisitor()
    await entered(page)
    await page.locator('.garden-ui[data-webgl=true]').waitFor()
    await checkSoloVisitor(page)
    assert.deepEqual(await page.evaluate(()=>window.plazaWalks()), {faces:200,lit:true,shared:true,clear:true},
      'All four 25-slab walks receive shadows, with trim confined to the edges')
    assert(Math.abs(await page.evaluate(()=>window.readGardenPlayer().screen[0]))<.01, 'Center the arriving visitor')
    assert.deepEqual(companions, [], 'Cold entry should not request a companion')
    // Observe all additions, including a short-lived replay during navigation.
    await page.evaluate(() => {
      window.bootReplayed = false
      new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          if (node.nodeType === 1 && (node.id === 'boot-screen' || node.querySelector('#boot-screen'))) window.bootReplayed = true
        }
      }).observe(document.body, {childList: true, subtree: true})
    })
    await page.locator('.destination-card[data-cmd=cemetery]').click()
    await page.waitForURL(base + '/#/cemetery')
    await page.locator('.destination-card[data-cmd=lawn]').click()
    await page.waitForURL(base + '/#/lawn')
    await checkSoloVisitor(page)
    assert.deepEqual(companions, [], 'Travelling to a lawn should not request a companion')
    assert.equal(await page.evaluate(() => window.bootReplayed), false)
    console.log('Passed first HTML paint, blocking foreground GLB, and in-app navigation without a second opening')
  } finally {
    releaseApp()
    releaseVisitor()
    await page.close()
  }
}

async function mobile(browser, base, capture, errors) {
  const page = await browser.newPage({
    viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    reducedMotion: 'reduce'
  })
  await observeGardenPlayer(page)
  const worldUrl = '**/api/world?cemetery=moonlake'
  const releaseWorld = await hold(page, worldUrl)
  page.on('pageerror', error => errors.push(error.message))
  const requestedCharacters = []
  page.on('request', request => {
    if (request.url().includes('/assets/characters/') && request.url().endsWith('.glb')) requestedCharacters.push(request.url())
  })
  try {
    const request = page.waitForRequest(worldUrl)
    const deepLink = base + '/#/moonlake/view/boat'
    await page.goto(deepLink, {waitUntil: 'commit'})
    await request
    await checkScreen(page)
    const loops = await page.locator('#boot-screen').evaluate(screen => screen.getAnimations({subtree:true}).filter(
      clip => clip.playState === 'running' && clip.effect?.getTiming().iterations === Infinity
    ).length)
    assert.equal(loops, 0, 'Reduced-motion visitors should get a still opening map')
    assert.match(await page.locator('.boot-city img').evaluate(img => img.currentSrc), /\/city\.webp$/)
    await page.keyboard.press('Escape')
    assert.equal(page.url(), deepLink, 'The opening should shield the underlying landmark from shortcuts')
    await capture(page, 'boot-mobile')
    releaseWorld()
    await entered(page)
    await page.locator('[data-cmd=leave-landmark]').waitFor()
    assert.equal(page.url(), deepLink)
    assert.deepEqual(requestedCharacters, [], 'An island deep link should only load its own scene')
    await page.locator('[data-cmd=leave-landmark]').tap()
    await checkSoloVisitor(page)
    assert.deepEqual(requestedCharacters, [base + '/assets/characters/female.glb'],
      'Returning to free movement on mobile should load only the visitor')
    console.log('Passed phone opening, reduced motion, delayed island data and solo return from a landmark')
  } finally {
    releaseWorld()
    await page.close()
  }
}

async function moduleRetry(browser, base, errors) {
  const page = await browser.newPage({reducedMotion: 'reduce'})
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.route('**/assets/garden-*.js', route => route.abort('failed'), {times:1})
    await page.goto(base)
    const retry = page.locator('#boot-retry')
    await retry.waitFor()
    await retry.focus()
    await page.keyboard.press('Enter')
    await entered(page)
    await page.locator('.garden-ui[data-webgl=true]').waitFor()
    console.log('Passed retry after an unavailable production entry bundle')
  } finally {
    await page.close()
  }
}

async function recovery(browser, base, errors) {
  const page = await browser.newPage({viewport: {width: 375, height: 812}, reducedMotion: 'reduce'})
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return /^(webgl2?|experimental-webgl)$/.test(type) ? null : original.call(this, type, ...args)
    }
  })
  try {
    await page.route('**/api/world?*', route => route.fulfill({
      status: 503, json: {error: '测试暂时无法读取花园'}
    }), {times:1})
    await page.goto(base + '/#/lawn')
    await entered(page)
    await page.locator('.garden-ui[data-webgl=false]').waitFor()
    const retry = page.locator('.side-panel [data-cmd=retry]')
    await retry.focus()
    await page.keyboard.press('Enter')
    await page.locator('.plot-cell').first().waitFor()
    assert.equal(await page.locator('.plot-cell').count(), 25)
    assert.equal(await page.locator('#boot-screen').count(), 0)
    console.log('Passed recovery after WebGL and world-data failure, including keyboard-accessible garden UI')
  } finally {
    await page.close()
  }
}

export async function checkBoot(browser, base, capture, errors) {
  await desktop(browser, base, capture, errors)
  await mobile(browser, base, capture, errors)
  await recovery(browser, base, errors)
  await moduleRetry(browser, base, errors)
}
