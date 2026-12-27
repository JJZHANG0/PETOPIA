import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { buildServer } from '../index.mjs'
import { createPresence } from '../presence.mjs'

const spawn = { x: -.6, y: .018, z: 14.87, yaw: .06, style: 'female', gait: 'Idle' }

async function fixture(t) {
  const server = buildServer({ dbPath: ':memory:' })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    const stopped = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await stopped
  })
  const url = 'http://127.0.0.1:' + server.address().port
  async function visitor() {
    const response = await fetch(url + '/api/session')
    assert.deepEqual(await response.json(), { pets: [] })
    return response.headers.get('set-cookie').split(';')[0]
  }
  const endpoint = url + '/api/presence'
  const post = (cookie, data, headers) => fetch(endpoint, {
    method: 'POST', headers: { Origin: url, Cookie: cookie, 'Content-Type': 'application/json', ...headers },
    body: typeof data === 'string' ? data : JSON.stringify(data),
  })
  return { url, endpoint, visitor, post }
}

test('the Vite development proxy preserves same-origin plaza writes and rejects other origins', async t => {
  const { url, visitor } = await fixture(t)
  const { createServer } = await import('vite')
  const config = (await import('../../vite.config.mjs')).default({mode:'development'})
  // Use the actual project proxy, pointing only its upstream at the in-memory fixture.
  config.server.proxy['/api'].target=url
  const vite=await createServer({...config, configFile:false, logLevel:'error',
    server:{...config.server, port:0, hmr:false}, optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  await vite.listen()
  const base= new URL(vite.resolvedUrls.local[0])
  const cookie=await visitor()
  const send=origin=>fetch(new URL('api/presence',base), {
    method:'POST', headers:{origin, cookie, 'Content-Type':'application/json'}, body:JSON.stringify(spawn)
  })
  assert.equal((await send(base.origin)).status,200)
  assert.equal((await send('https://outside.example')).status,403)
})

test('presence uses the existing session, same-origin JSON checks and a small body cap', async t => {
  const { endpoint, visitor, post } = await fixture(t)
  const cookie = await visitor()
  const get = await fetch(endpoint, { headers: { Cookie: cookie } })
  assert.equal(get.status, 405)
  assert.equal(get.headers.get('allow'), 'POST')
  assert.equal((await post('', spawn)).status, 401)
  assert.equal((await post('petopia_session=' + 'f'.repeat(64), spawn)).status, 401)
  assert.equal((await post(cookie, spawn, { Origin: 'https://other.example' })).status, 403)
  assert.equal((await post(cookie, spawn, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await post(cookie, spawn, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post(cookie, { photo: { rgba: 'a'.repeat(512) } })).status, 413)
  for (const malformed of ['{', 'null', '[]']) assert.equal((await post(cookie, malformed)).status, 400)
  for (const invalid of [
    {}, { leave: false }, { ...spawn, leave: true }, { ...spawn, stage: 'lawn' }, { ...spawn, id: 'forged' },
    { ...spawn, x: '1' }, { ...spawn, z: null }, { ...spawn, y: -1 }, { ...spawn, y: 2.01 },
    { ...spawn, x: 32, z: 32 }, { ...spawn, z: 45 }, { ...spawn, yaw: undefined },
    { ...spawn, style: 'unknown' }, { ...spawn, gait: 'Wipe' }, JSON.stringify(spawn).replace('0.06', '1e999'),
  ]) {
    const response = await post(cookie, invalid)
    assert.equal(response.status, 422)
    assert.equal((await response.json()).code, 'INVALID_PRESENCE')
  }
  assert.deepEqual(await (await post(await visitor(), spawn)).json(), { peers: [] })
})

test('concurrent tabs share one anonymous pose and leaving removes it immediately', async t => {
  const { visitor, post } = await fixture(t)
  const [alice, bob] = await Promise.all([visitor(), visitor()])
  const update = async (cookie, data) => {
    const response = await post(cookie, data)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.has('set-cookie'), false)
    return (await response.json()).peers
  }
  const jump = { ...spawn, x: 0, z: 3.8, y: 1.842, style: 'male', gait: 'Jump' }
  assert.deepEqual(await update(alice, jump), [])
  const peers = await update(bob, spawn)
  const id = peers[0].id
  assert.match(id, /^[\w-]{16}$/)
  assert.deepEqual(peers, [{ id, ...jump }])
  const tabs = await Promise.all([update(alice, spawn), update(alice, spawn)])
  assert.deepEqual(tabs[0], tabs[1])
  assert.equal(tabs[0].length, 1)
  assert.notEqual(tabs[0][0].id, id)
  assert.deepEqual(await update(bob, spawn), [{ id, ...spawn }])
  assert.deepEqual(await update(alice, { leave: true }), [])
  assert.deepEqual(await update(bob, spawn), [])
  await update(alice, spawn)
  assert.notEqual((await update(bob, spawn))[0].id, id)
})

test('closest eight on the plaza and its three bridges are ordered by horizontal distance', t => {
  const presence = createPresence()
  t.after(presence.close)
  for (const [x, z] of [[46.8, 0], [-46.8, 0], [0, -46.8]]) {
    presence.update('bridge' + x, { ...spawn, x, z, y: .05, gait: 'Run' })
  }
  for (let i = 10; i >= 1; i--) presence.update('visitor' + i, { ...spawn, x: i, y: i === 1 ? 2 : .018 })
  const { peers } = presence.update('viewer', { ...spawn, x: 0 })
  assert.deepEqual(peers.map(p => p.x), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(new Set(peers.map(p => p.id)).size, 8)
})

test('expiry is per owner and per server, with a fresh peer identity on return', t => {
  let time = 0
  const a = createPresence(() => time)
  const b = createPresence(() => time)
  t.after(a.close)
  t.after(b.close)
  a.update('alice', { ...spawn, yaw: 8 * Math.PI + 1 })
  const [first] = a.update('bob', spawn).peers
  assert.ok(Math.abs(first.yaw - 1) < 1e-12)
  assert.deepEqual(b.update('bob', spawn), { peers: [] })
  time = 5999
  assert.equal(a.update('bob', spawn).peers[0].id, first.id)
  time = 6000
  assert.deepEqual(a.update('bob', spawn), { peers: [] })
  assert.equal(a.update('alice', spawn).peers.length, 1)
  assert.notEqual(a.update('bob', spawn).peers[0].id, first.id)
})

test('rate limit permits parallel 5 Hz pages, is isolated by owner and survives leave/rejoin', t => {
  let time = 0
  const presence = createPresence(() => time)
  t.after(presence.close)
  for (let tick = 0; tick < 40; tick++) {
    for (let page = 0; page < 3; page++) presence.update('normal', spawn)
    time += 200
  }
  for (let i = 0; i < 20; i++) presence.update('busy', spawn)
  const tooFast = () => assert.throws(() => presence.update('busy', spawn), { status: 429, code: 'PRESENCE_RATE_LIMIT' })
  tooFast()
  assert.equal(presence.update('normal', spawn).peers.length, 1)
  presence.update('busy', { leave: true })
  tooFast()
  assert.equal(presence.update('normal', spawn).peers.length, 0)
  time += 50
  assert.equal(presence.update('busy', spawn).peers.length, 1)
})
