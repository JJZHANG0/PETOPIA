import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { buildServer } from '../index.mjs'
import { openStore } from '../store.mjs'

const companion = { name: '阿布', species: '狗', birthDate: '2010-02-28', memorialDate: '2024-12-01', tribute: '每次散步，都记得你。' }

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'petopia-api-'))
  const dbPath = join(folder, 'data', 'petopia.sqlite')
  const distDir = join(folder, 'dist')
  await mkdir(distDir)
  await writeFile(join(distDir, 'index.html'), '<main>Petopia</main>')
  let server
  let url
  async function stop() {
    if (!server) return
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
    server = undefined
  }
  async function start() {
    server = buildServer({ dbPath, distDir })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    url = 'http://127.0.0.1:' + server.address().port
  }
  t.after(async () => {
    await stop()
    await rm(folder, { recursive: true, force: true })
  })
  await start()
  const get = (path, headers) => fetch(url + path, { headers })
  const post = (path, cookie, data, headers) => fetch(url + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url, Cookie: cookie, ...headers }, body: JSON.stringify(data),
  })
  async function visitor() {
    const response = await get('/api/session')
    assert.deepEqual(await response.json(), { pets: [] })
    const cookie = response.headers.get('set-cookie')
    assert.match(cookie, /HttpOnly/)
    assert.match(cookie, /SameSite=Strict/)
    return cookie.split(';')[0]
  }
  return { dbPath, get, post, visitor, restart: async () => { await stop(); await start() } }
}

test('structured world contains 25 stable plots and a single clearly identified sample', async t => {
  const f = await fixture(t)
  const { plots, lawn, cemetery } = await (await f.get('/api/world')).json()
  assert.equal(plots.length, 25)
  assert.equal(new Set(plots.map(p => p.id)).size, 25)
  assert.equal(plots.filter(p => p.status === 'EMPTY').length, 24)
  assert.equal(plots.filter(p => p.memorial?.isExample).length, 1)
  const example = plots.find(p => p.memorial?.isExample).memorial
  assert.equal(example.name, '小豆')
  assert.equal(example.species, '金毛寻回犬')
  assert.equal(example.photoUrl, '/assets/example-companion.webp')
  assert.deepEqual([lawn.rows, lawn.columns], [5, 5])
  for (const [index, p] of plots.entries()) {
    assert.deepEqual([p.row, p.column], [Math.floor(index / 5), index % 5])
    assert.deepEqual([p.x, p.y, p.z], [(p.column - 2) * 3, 0, -14 + p.row * 3])
    assert.deepEqual([p.cemeteryId, p.lawnId], [cemetery.id, lawn.id])
  }
})

test('claims are owner-checked, race-safe, repeatable and durable after restart', async t => {
  const f = await fixture(t)
  const a = await f.visitor()
  const b = await f.visitor()
  const profiles = await Promise.all([a, b].map(async cookie => {
    const response = await f.post('/api/pets', cookie, companion)
    assert.equal(response.status, 201)
    return response.json()
  }))
  assert.notEqual(profiles[0].id, profiles[1].id)
  const world = () => f.get('/api/world').then(r => r.json())
  const initial = await world()
  assert.ok(!JSON.stringify(initial).includes(profiles[0].id))
  const [first, second] = initial.plots
  const claim = (plot, cookie, petId) => f.post('/api/plots/' + plot.id + '/claim', cookie, { petId })
  assert.equal((await claim(first, b, profiles[0].id)).status, 404)
  const occupied = initial.plots.find(plot => plot.memorial)
  assert.equal((await claim(occupied, a, profiles[0].id)).status, 409)
  const cookies = [a, b]
  const results = await Promise.all(cookies.map((cookie, i) => claim(first, cookie, profiles[i].id)))
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
  const winner = results.findIndex(r => r.status === 200)
  const pet = profiles[winner]
  const cookie = cookies[winner]
  const repeated = await claim(first, cookie, pet.id)
  assert.equal(repeated.status, 200)
  assert.deepEqual(await repeated.json(), { ok: true })
  assert.equal((await claim(second, cookie, pet.id)).status, 409)
  await f.restart()
  const memorial = (await world()).plots.find(p => p.id === first.id).memorial
  assert.equal(memorial.petId, pet.id)
  assert.equal(memorial.isExample, false)
  assert.equal(memorial.tribute, companion.tribute)
  assert.ok(!('ownerId' in memorial))
  const session = await (await f.get('/api/session', { Cookie: cookie })).json()
  assert.deepEqual(session.pets, [{ ...companion, id: pet.id, plotId: first.id }])
})

test('profile retries share a record, reject changed payloads and stay isolated by session', async t => {
  const f = await fixture(t)
  const cookie = await f.visitor()
  const key = { 'Idempotency-Key': 'same-submit' }
  const create = data => f.post('/api/pets', cookie, data, key)
  const first = await create(companion)
  assert.equal(first.status, 201)
  const id = (await first.json()).id
  const retry = await create(companion)
  assert.equal(retry.status, 200)
  assert.equal((await retry.json()).id, id)
  assert.equal((await create({ ...companion, name: '豆子' })).status, 409)
  const other = await f.post('/api/pets', await f.visitor(), companion, key)
  assert.equal(other.status, 201)
  assert.notEqual((await other.json()).id, id)
})

test('write endpoints reject invalid fields and cross-origin or anonymous input', async t => {
  const f = await fixture(t)
  const cookie = await f.visitor()
  const submit = (changes, headers) => f.post('/api/pets', cookie, { ...companion, ...changes }, headers)
  assert.equal((await f.post('/api/pets', '', companion)).status, 401)
  assert.equal((await submit({}, { Origin: 'https://another.example' })).status, 403)
  assert.equal((await submit({}, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  const foreignSession = await f.get('/api/session', { 'Sec-Fetch-Site': 'cross-site' })
  assert.equal(foreignSession.status, 403)
  assert.equal(foreignSession.headers.has('set-cookie'), false)
  assert.equal((await submit({}, { 'Content-Type': 'text/plain' })).status, 415)
  for (const changes of [{ name: [] }, { species: ' ' }, { memorialDate: '2000-02-30' }, { memorialDate: '1999-02-01' }, { tribute: '字'.repeat(1201) }]) {
    assert.equal((await submit(changes)).status, 422)
  }
  assert.equal((await submit({ tribute: 'a'.repeat(20_000) })).status, 413)
  assert.deepEqual(await (await f.get('/api/session', { Cookie: cookie })).json(), { pets: [] })
})

// Recreate the pre-v4 database layout when exercising earlier upgrade paths.
function removeV4Schema(db) {
  db.exec(`DROP TABLE memory_requests; DROP TABLE memory_diary; DROP TABLE memory_album; DROP TABLE memory_privacy;
    DELETE FROM plots WHERE lawn_id <> 'cloud-A'; DELETE FROM lawns WHERE id <> 'cloud-A';
    DELETE FROM cemeteries WHERE id <> 'cloud-garden'; PRAGMA user_version = 3;`)
}

test('seed portrait upgrade preserves visitor profiles, owners and memorial links', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'petopia-upgrade-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const path = join(folder, 'garden.sqlite')
  const initial = openStore(path)
  const owner = initial.createSession()
  const { pet } = initial.createPet(owner.id, companion, null)
  initial.claim(owner.id, 'cloud-A-01-01', pet.id)
  initial.close()
  const legacy = new DatabaseSync(path)
  removeV4Schema(legacy)
  legacy.exec("DROP TABLE pet_photos; ALTER TABLE pets DROP COLUMN photo_url; UPDATE pets SET name = '栗子' WHERE is_example = 1; PRAGMA user_version = 1")
  legacy.close()
  const migrated = openStore(path)
  try {
    assert.equal(migrated.session(owner.token), owner.id)
    const plots = migrated.world().plots
    assert.equal(plots[0].memorial.petId, pet.id)
    assert.equal(plots[0].memorial.name, companion.name)
    assert.equal(plots[0].memorial.photoUrl, null)
    assert.equal(plots.find(p => p.memorial?.isExample).memorial.photoUrl, '/assets/example-companion.webp')
  } finally {
    migrated.close()
  }
})

test('built app is served with SPA fallback and proper missing-file responses', async t => {
  const f = await fixture(t)
  assert.match(await (await f.get('/')).text(), /Petopia/)
  const page = await f.get('/garden', { Accept: 'text/html' })
  assert.match(page.headers.get('content-type'), /text\/html/)
  assert.equal((await f.get('/missing.js', { Accept: 'text/html' })).status, 404)
  assert.equal((await f.get('/api/unknown', { Accept: 'text/html' })).status, 404)
})

test('uploaded portrait is owned privately, survives retries and restart, and is public after placement', async t => {
  const f = await fixture(t)
  const owner = await f.visitor(), other = await f.visitor()
  const photo = { width: 256, height: 256, rgba: Buffer.alloc(256 * 256 * 4, 91).toString('base64') }
  const submit = changes => f.post('/api/pets', owner, { ...companion, ...changes }, { 'Idempotency-Key': 'with-portrait' })
  const response = await submit({photo})
  assert.equal(response.status, 201)
  const created = await response.json()
  assert.equal(created.photoUrl, '/api/pets/' + created.id + '/photo')
  assert.ok(!('photo' in created))
  const image = await f.get(created.photoUrl, { Cookie: owner })
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('content-type'), 'image/png')
  assert.match(image.headers.get('cache-control'), /no-store/)
  assert.equal(image.headers.get('vary'), 'Cookie')
  const expected = Buffer.from(await image.arrayBuffer())
  assert.equal(expected.readUInt32BE(16), 256)
  assert.equal(expected.readUInt32BE(20), 256)
  assert.equal((await f.get(created.photoUrl)).status, 404)
  assert.equal((await f.get(created.photoUrl, {Cookie: other})).status, 404)
  assert.ok(!JSON.stringify(await (await f.get('/api/world')).json()).includes(created.id))
  const again = await submit({photo})
  assert.equal(again.status, 200)
  assert.deepEqual(await again.json(), created)
  assert.equal((await submit({})).status, 409)
  assert.equal((await submit({ photo: {width: 1,height: 1,rgba: 'AAAAAA=='} })).status, 409)
  await f.restart()
  const session = await (await f.get('/api/session', {Cookie: owner})).json()
  assert.equal(session.pets[0].photoUrl, created.photoUrl)
  assert.equal((await f.get(created.photoUrl)).status, 404)
  const claimed = await f.post('/api/plots/cloud-A-01-01/claim', owner, {petId: created.id})
  assert.equal(claimed.status, 200)
  const world = await (await f.get('/api/world')).json()
  assert.equal(world.plots[0].memorial.photoUrl, created.photoUrl)
  assert.deepEqual(Buffer.from(await (await f.get(created.photoUrl)).arrayBuffer()), expected)
  assert.equal((await f.get('/api/pets/example-pet/photo')).status, 404)
})

test('invalid and oversized photographs leave no pet, image or idempotency residue', async t => {
  const f = await fixture(t), owner = await f.visitor()
  const submit = photo => f.post('/api/pets', owner, {...companion,photo}, {'Idempotency-Key':'photo-validation'})
  const invalid = await submit({width: 1,height: 1,rgba:'!!!!aaaa'})
  assert.equal(invalid.status, 422)
  assert.equal((await invalid.json()).code, 'INVALID_PHOTO')
  assert.equal((await submit({width: 1,height: 1,rgba:'x'.repeat(370000)})).status, 413)
  assert.deepEqual((await (await f.get('/api/session', {Cookie:owner})).json()).pets, [])
  assert.equal((await submit({width: 1,height: 1,rgba:'AAAAAA=='})).status, 201)
})

test('a failure while storing the picture rolls the pet and request key back together', async t => {
  const f = await fixture(t), owner = await f.visitor()
  const db = new DatabaseSync(f.dbPath)
  t.after(() => db.close())
  db.exec("CREATE TRIGGER fail_image BEFORE INSERT ON pet_photos BEGIN SELECT RAISE(ABORT, 'simulated write error'); END")
  const submit = () => f.post('/api/pets', owner, {...companion,photo:{width:1,height:1,rgba:'AAAAAA=='}}, {'Idempotency-Key':'retry-write'})
  const log = t.mock.method(console, 'error', () => {})
  assert.equal((await submit()).status, 500)
  assert.equal(log.mock.callCount(), 1)
  log.mock.restore()
  assert.equal(db.prepare('SELECT count(*) AS n FROM pets WHERE request_key = ?').get('retry-write').n, 0)
  assert.equal(db.prepare('SELECT count(*) AS n FROM pet_photos').get().n, 0)
  db.exec('DROP TRIGGER fail_image')
  assert.equal((await submit()).status, 201)
})

test('v2 upgrade adds photo storage while preserving previous photos, pets and memorials', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'petopia-v2-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const path = join(folder,'v2.sqlite')
  const old = openStore(path)
  const owner = old.createSession()
  const existing = old.createPet(owner.id,companion,'v2-claim').pet
  old.claim(owner.id, 'cloud-A-01-01', existing.id)
  old.close()
  const db = new DatabaseSync(path)
  removeV4Schema(db)
  db.exec('DROP TABLE pet_photos; PRAGMA user_version = 2')
  db.close()
  const migrated = openStore(path)
  try {
    assert.equal(migrated.session(owner.token),owner.id)
    assert.equal(migrated.world().plots[0].memorial.petId,existing.id)
    assert.equal(migrated.createPet(owner.id,companion,'v2-claim').status,200)
    assert.equal(migrated.world().plots.find(p=>p.memorial?.isExample).memorial.photoUrl,'/assets/example-companion.webp')
  } finally { migrated.close() }
})

test('three independent islands keep disjoint plots, placement and occupancy counts', async t => {
  const f=await fixture(t), visitor=await f.visitor()
  const directory = async () => (await (await f.get('/api/cemeteries')).json()).cemeteries
  const before = await directory()
  assert.deepEqual(before.map(c=>[c.id,c.plotCount,c.occupiedCount]), [
    ['cloud-garden',25,1],['moonlake',25,0],['petopia-city',25,0],
  ])
  const worlds=await Promise.all(before.map(c=>f.get('/api/world?cemetery='+c.id).then(r=>r.json())))
  assert.equal(new Set(worlds.flatMap(w=>w.plots.map(p=>p.id))).size,75)
  assert.deepEqual(worlds[0].plots.map(p=>[p.x,p.y,p.z]),worlds[2].plots.map(p=>[p.x,p.y,p.z]))
  assert.equal((await f.get('/api/world?cemetery=missing')).status,404)
  for(const w of worlds.slice(1)) {
    const {id}=await (await f.post('/api/pets',visitor,companion)).json()
    assert.equal((await f.post('/api/plots/'+w.plots[0].id+'/claim',visitor,{petId:id})).status,200)
  }
  await f.restart()
  assert.deepEqual((await directory()).map(c=>c.occupiedCount),[1,1,1])
  assert.equal((await (await f.get('/api/world')).json()).plots[0].memorial,null)
})

test('memorial privacy protects album bytes and diaries; owners decide persistent access requests',async t=>{
  const f=await fixture(t), owner=await f.visitor(), guest=await f.visitor(), denied=await f.visitor()
  const {id}=await (await f.post('/api/pets',owner,companion)).json()
  const url='/api/pets/'+id+'/memories'
  const view=async cookie=>(await f.get(url,cookie?{Cookie:cookie}:{})).json()
  const change=(action,cookie,body)=>f.post(url+'/'+action,cookie,body)
  assert.equal((await f.get(url,{Cookie:guest})).status,404)
  const photo={width:1,height:2,rgba:Buffer.from([14,17,37,255,55,61,90,255]).toString('base64')}
  await f.post('/api/plots/moon-A-01-01/claim',owner,{petId:id})
  assert.equal((await change('album',guest,{photo})).status,403)
  assert.equal((await change('album','',{photo})).status,401)
  assert.equal((await change('decision',guest,{requestId:'any',approve:true})).status,403)
  assert.equal((await change('album',owner,{photo:{}})).status,422)
  const retryHeaders={'Idempotency-Key':'memory-upload-1'}
  for(let attempt=0;attempt<2;attempt++)assert.equal((await f.post(url+'/album',owner,{photo,caption:'海边'},retryHeaders)).status,201)
  assert.equal((await f.post(url+'/album',owner,{photo,caption:'变化'},retryHeaders)).status,409)
  for(let attempt=0;attempt<2;attempt++)assert.equal((await f.post(url+'/diary',owner,{text:'那一天，我们去了海边。'},retryHeaders)).status,201)
  assert.equal((await f.post(url+'/diary',owner,{text:'其他内容'},retryHeaders)).status,409)
  const theirs=await view(owner), image=theirs.album[0].url
  assert.equal(theirs.owner,true);assert.equal(theirs.access,'granted')
  assert.equal(theirs.album.length,1);assert.equal(theirs.album[0].caption,'海边')
  assert.equal(theirs.diary.length,1)
  assert.equal((await f.get(image,{Cookie:owner})).status,200)
  for(const cookie of [guest,denied,undefined]){
    const hidden=await view(cookie)
    assert.equal(hidden.visibility,'private'); assert.equal(hidden.access,'none')
    assert.deepEqual(hidden.album,[]);assert.deepEqual(hidden.diary,[]);assert.deepEqual(hidden.requests,[])
    assert.equal((await f.get(image,cookie?{Cookie:cookie}:{})).status,404)
  }
  await Promise.all([change('request',guest,{message:'想念'}),change('request',guest,{message:'想念'})])
  await change('request',denied,{message:'第二位'})
  assert.equal((await view(guest)).access,'pending')
  const requests=(await view(owner)).requests
  assert.equal(requests.length,2)
  for(const r of requests) {
    const allow=r.message === '想念'
    assert.equal((await change('decision',owner,{requestId:r.id,approve:allow})).status,200)
  }
  await f.restart()
  assert.equal((await view(guest)).diary[0].text,'那一天，我们去了海边。')
  assert.equal((await view(guest)).access,'granted')
  assert.equal((await f.get(image,{Cookie:guest})).status,200)
  assert.equal((await view(denied)).access,'denied')
  assert.equal((await f.get(image,{Cookie:denied})).status,404)
  await change('visibility',owner,{visibility:'public'})
  const publicImage=await f.get(image)
  assert.equal(publicImage.status,200)
  assert.equal(publicImage.headers.get('vary'),'Cookie')
  assert.match(publicImage.headers.get('cache-control'),/no-store/)
  assert.deepEqual((await view()).album,theirs.album)
  await change('visibility',owner,{visibility:'private'})
  assert.equal((await f.get(image)).status,404)
  const sample='/api/pets/example-pet/memories'
  const example=await (await f.get(sample)).json()
  assert.equal(example.visibility,'public')
  for(const pic of example.album) assert.equal((await f.get(pic.url)).status,200)
  assert.match(example.diary[0].text,/示例/)
  assert.equal((await f.post(sample+'/diary',owner,{text:'改写示例'})).status,403)
})

test('v3 transaction preserves portraits, sessions and memorials while adding islands and protected content', async t=>{
  const folder=await mkdtemp(join(tmpdir(),'petopia-v3-'))
  t.after(()=>rm(folder,{recursive:true,force:true}))
  const path=join(folder,'garden.sqlite'), initial=openStore(path)
  const identity=initial.createSession(), image=Buffer.from('old uploaded image')
  const {pet}=initial.createPet(identity.id, companion, 'legacy-photo',{digest:'legacy',png:image})
  initial.claim(identity.id,'cloud-A-01-01',pet.id);initial.close()
  const db=new DatabaseSync(path);removeV4Schema(db);db.close()
  const updated=openStore(path)
  try {
    assert.equal(updated.session(identity.token),identity.id)
    assert.deepEqual(Buffer.from(updated.portrait(pet.id,identity.id)),image)
    assert.equal(updated.world().plots[0].memorial.petId,pet.id)
    assert.equal(updated.world('moonlake').plots.length,25)
    assert.equal(updated.memories(pet.id,identity.id).visibility,'private')
    assert.equal(updated.cemeteries().length,3)
  } finally {updated.close()}
})
