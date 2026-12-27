// Observe the rendered GLB and camera through Three's devtools protocol, entirely on the test side.
import assert from 'node:assert/strict'

export function watchCompanionRequests(page) {
  const requests = []
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('/characters/corgi.glb')) requests.push(request.url())
  })
  return requests
}

export async function observeGardenPlayer(context) {
  await context.addInitScript(() => {
    const devtools = window.__THREE_DEVTOOLS__ = new EventTarget()
    let garden, camera, player, knee
    devtools.addEventListener('observe', ({detail: renderer}) => {
      if (!renderer.isWebGLRenderer) return
      const render = renderer.render
      renderer.render = function (scene, view) {
        // Water reflections render the same scene recursively with a mirrored camera.
        if (scene.name === 'PETOPIA' && renderer.getRenderTarget() === null) {
          garden = scene
          camera = view
        }
        return render.apply(this, arguments)
      }
    })
    window.projectGardenPoint = point => camera.position.clone().set(...point).project(camera).toArray()
    window.gardenHasBridges = () => {
      const plaza=garden?.getObjectByName('中央广场')
      return plaza?.children.filter(node=>node.userData.plazaIsland).length===3
    }
    window.plazaWalks = () => {
      const stone = garden.getObjectByName('中央广场 · 步道石砖')
      const borders = ['gate','north','east','west'].map(name => garden.getObjectByName('Plaza inlay / '+name).children[0])
      return {
        faces: stone.geometry.attributes.position.count / 3,
        lit: stone.receiveShadow && !stone.castShadow && stone.material.map.image.width > 0,
        shared: borders.every(b => b.material.map === borders[0].material.map),
        clear: borders.every(b => {
          const x=b.geometry.attributes.position, index=b.geometry.index
          for (let i=0; i<index.count; i+=3) {
            const triangle=[0,1,2].map(j=>x.getX(index.getX(i+j)))
            if (Math.min(...triangle)<1.8 && Math.max(...triangle)>-1.8) return false
          }
          return true
        })
      }
    }
    window.readLocalCast = () => {
      const visitors = garden.getObjectByName('园区访客')
      const shades = visitors.children.filter(node => node.visible && node.name === '访客脚下 · 接触阴影')
      return {
        players: visitors.getObjectsByProperty('name', 'PlayerVisitor').length,
        companions: visitors.getObjectsByProperty('name', 'CompanionCorgi').length,
        shadows: shades.reduce((sum, node) => sum + (node.isInstancedMesh ? node.count : 1), 0)
      }
    }
    window.readGardenPlayer = () => {
      if (!garden) return null
      if (!player?.parent) {
        player = garden.getObjectByName('PlayerVisitor')
        knee = player?.getObjectByName('KneeL')
      }
      if (!player) return null
      const point = player.getWorldPosition(player.position.clone())
      const screen = point.clone()
      screen.y += 1
      screen.project(camera)
      return {
        x: point.x, y: point.y, z: point.z, camera: camera.position.toArray(),
        visible: player.visible && player.parent.visible,
        cloth: player.getObjectByName('CleaningCloth')?.visible,
        direction: camera.getWorldDirection(point).toArray(), screen: screen.toArray(), knee: knee?.quaternion.x
      }
    }
  })
}

export async function checkSoloVisitor(page) {
  await page.waitForFunction(() => window.readGardenPlayer()?.visible)
  assert.deepEqual(await page.evaluate(() => window.readLocalCast()), {players:1, companions:0, shadows:1},
    'The garden should render one local visitor with one contact shadow and no companion')
}

const snapshot = page => page.evaluate(() => window.readGardenPlayer())
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

async function collectFrames(page, count) {
  return page.evaluate(n => new Promise(resolve => {
    const frames = []
    function sample(t) {
      frames.push({...window.readGardenPlayer(), t})
      if (frames.length === n) resolve(frames)
      else requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  }), count)
}

async function move(page, keys, measureCruisingSpeed = false) {
  await page.waitForFunction(() => window.readGardenPlayer())
  for (const key of keys) await page.keyboard.down(key)
  let frames
  try {
    frames = await collectFrames(page, measureCruisingSpeed ? 40 : 20)
  } finally {
    for (const key of keys) await page.keyboard.up(key)
  }
  const first = frames[0], last = frames.at(-1)
  const length = distance(first, last)
  assert(length > .15, 'The visible visitor should move while holding '+keys.join('+'))
  const [fx,,fz] = last.direction
  const forward = Number(keys.includes('w')) - Number(keys.includes('s'))
  const right = Number(keys.includes('d')) - Number(keys.includes('a'))
  const dx = fx * forward - fz * right, dz = fz * forward + fx * right
  assert(((last.x-first.x)*dx + (last.z-first.z)*dz) / (length*Math.hypot(dx,dz)) > .9,
    'Visitor movement should match the camera-relative direction of '+keys.join('+'))
  const cruising = frames[Math.floor(frames.length*.7)]
  return {first,last,speed:distance(cruising,last)*1000/(last.t-cruising.t),kneeAngles:frames.map(frame=>frame.knee)}
}

export async function checkWalkAfterTravel(page) {
  const {last} = await move(page, ['w'])
  await checkSoloVisitor(page)
  assert(last.screen.every(value=>Math.abs(value) <= 1),
    'Walker outside camera after changing maps: '+page.url()+' '+JSON.stringify(last))
}

export async function checkPlayerControls(page) {
  const forward = await move(page, ['w'], true)
  assert(Math.max(...forward.kneeAngles)-Math.min(...forward.kneeAngles)>.025, 'Walking should animate the visitor’s leg bones')
  await move(page, ['s'])
  await move(page, ['a'])
  await move(page, ['d'])
  const diagonal = await move(page, ['w','d'], true)
  const speedRatio = diagonal.speed/forward.speed
  assert(speedRatio > .82 && speedRatio < 1.18, 'Equal speed for straight and diagonal walking, ratio '+speedRatio)
  assert(Math.hypot(diagonal.last.camera[0]-diagonal.first.camera[0], diagonal.last.camera[2]-diagonal.first.camera[2]) > .1,
    'The camera should follow the actual walking player')

  const canvas = page.locator('#world')
  const frame = await canvas.boundingBox()
  const x = frame.x+frame.width*.52, y = frame.y+frame.height*.46
  assert(await canvas.evaluate((c,{x,y})=>document.elementFromPoint(x,y)===c,{x,y}), 'Orbit drag must start on the canvas')
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+frame.width*.16,y,{steps:12})
  await page.mouse.up()
  const orbited = (await collectFrames(page, 20)).at(-1)
  assert(Math.hypot(orbited.direction[0]-diagonal.last.direction[0],orbited.direction[2]-diagonal.last.direction[2]) > .42,
    'Check forward movement from a different camera angle')
  await move(page,['w'])

  const floor = await snapshot(page)
  await page.keyboard.down('Space')
  try {
    await page.waitForFunction(before => {
      const current = window.readGardenPlayer()
      return current.y > before.y + .15 && Math.abs(current.knee-before.knee)>.02
    }, floor)
    await page.keyboard.down('Space') // Auto-repeat while held must still land.
    await page.waitForFunction(ground => Math.abs(window.readGardenPlayer().y-ground)<.015, floor.y)
    const grounded = await collectFrames(page, 15)
    assert(grounded.every(frame=>Math.abs(frame.y-floor.y)<.015), 'Holding space should produce a single jump')
  } finally {
    await page.keyboard.up('Space')
  }

  const guide = page.locator('.guide-toggle')
  await guide.focus()
  await page.keyboard.press('Space')
  await page.locator('.side-panel').waitFor()
  const stationary = await snapshot(page)
  await page.keyboard.down('w')
  await page.keyboard.down('Space')
  try {
    const paused = await collectFrames(page, 12)
    assert(paused.every(frame=>distance(stationary,frame)<.002 && Math.abs(stationary.y-frame.y)<.002),
      'Panel input must not walk or jump the visitor')
  } finally {
    await page.keyboard.up('w')
    await page.keyboard.up('Space')
  }
  await page.keyboard.press('Escape')
  await page.locator('.side-panel').waitFor({state:'hidden'})
  await move(page, ['s'])
}

export async function checkMemorialActions(page) {
  const before = await snapshot(page)
  for (const name of ['Wipe','Kneel','Bow']) {
    const trigger=page.locator('[data-action='+name+']')
    await trigger.click()
    await page.waitForFunction(wiping=>{
      const current=window.readGardenPlayer()
      return current?.visible && current.cloth===wiping
    },name==='Wipe')
    if(name==='Wipe'){
      const start=await snapshot(page)
      await page.waitForFunction(knee=>Math.abs(window.readGardenPlayer().knee-knee)>.1,start.knee)
      await page.keyboard.press('Escape')
    }
    if(name==='Kneel')await page.click('[data-cmd=end-visit]')
    // Bow should restore the previous view on its own.
    await page.locator('.side-panel').waitFor()
    const after=await snapshot(page)
    assert(!after.visible && !after.cloth && distance(before,after)<.001)
    assert(await trigger.evaluate(button=>document.activeElement===button))
  }
}
