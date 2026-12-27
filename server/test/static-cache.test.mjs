import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rename, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { buildServer } from '../index.mjs'

const original = Buffer.from('glTF-0001')
const modified = new Date('2024-05-10T01:02:03Z')

async function fixture(t) {
  const distDir = await mkdtemp(join(tmpdir(), 'petopia-static-'))
  const file = join(distDir, 'visitor.glb')
  await writeFile(join(distDir, 'index.html'), '<main>Petopia</main>')
  await writeFile(file, original)
  await utimes(file, modified, modified)
  const server = buildServer({ dbPath: ':memory:', distDir })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
    await rm(distDir, { recursive: true, force: true })
  })
  const url = 'http://127.0.0.1:' + server.address().port
  const request = (path, headers, method = 'GET') => fetch(url + path, { method, headers })
  const model = (headers, method) => request('/visitor.glb', headers, method)
  return { file, url, request, model }
}

test('public models revalidate GET and HEAD with weak entity tags, lists and wildcard', async t => {
  const { model, request } = await fixture(t)
  const first = await model()
  assert.equal(first.status, 200)
  assert.equal(first.headers.get('content-type'), 'model/gltf-binary')
  assert.deepEqual(Buffer.from(await first.arrayBuffer()), original)
  const tag = first.headers.get('etag')
  assert.match(tag, /^W\/"[^"]+"$/)
  assert.equal(first.headers.get('last-modified'), modified.toUTCString())
  const head = await model(undefined, 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(head.headers.get('etag'), tag)
  assert.equal(head.headers.get('content-length'), String(original.length))
  assert.equal(await head.text(), '')
  for (const method of ['GET', 'HEAD']) {
    for (const value of [tag, '*', '"other,version", ' + tag.slice(2) + ', W/"old"', 'W/"old", ' + tag]) {
      const response = await model({ 'If-None-Match': value }, method)
      assert.equal(response.status, 304)
      assert.equal(response.headers.get('etag'), tag)
      assert.equal(response.headers.get('cache-control'), 'no-cache')
      assert.equal(response.headers.get('last-modified'), modified.toUTCString())
      assert.equal(response.headers.has('content-length'), false)
      assert.equal(response.headers.has('set-cookie'), false)
      assert.equal(await response.text(), '')
    }
  }
  const mismatch = await model({ 'If-None-Match': '"old", W/"unrelated"', 'If-Modified-Since': modified.toUTCString() })
  assert.equal(mismatch.status, 200)
  assert.deepEqual(Buffer.from(await mismatch.arrayBuffer()), original)
  assert.equal((await request('/missing.glb', { 'If-None-Match': '*' })).status, 404)
  assert.equal((await model({ 'If-None-Match': '*' }, 'POST')).status, 405)
})

test('an atomic replacement keeping size and mtime invalidates the previous ETag', async t => {
  const { model, file } = await fixture(t)
  const before = await model(undefined, 'HEAD')
  const previous = { 'If-None-Match': before.headers.get('etag'), 'If-Modified-Since': before.headers.get('last-modified') }
  const replacement = Buffer.from('glTF-0002')
  await writeFile(file + '.next', replacement)
  await utimes(file + '.next', modified, modified)
  await rename(file + '.next', file)
  const after = await model(previous)
  assert.equal(after.status, 200)
  assert.deepEqual(Buffer.from(await after.arrayBuffer()), replacement)
  const tag = after.headers.get('etag')
  assert.notEqual(tag, previous['If-None-Match'])
  assert.equal((await model({ 'If-None-Match': tag })).status, 304)
  await writeFile(file, 'newer model content')
  const changed = await model({ 'If-None-Match': tag }, 'HEAD')
  assert.equal(changed.status, 200)
  assert.notEqual(changed.headers.get('etag'), tag)
  assert.equal(changed.headers.get('content-length'), String('newer model content'.length))
})

test('date validation uses HTTP seconds and the SPA fallback validates its selected file', async t => {
  const { model, request } = await fixture(t)
  for (const method of ['GET', 'HEAD']) {
    const response = await model({ 'If-Modified-Since': modified.toUTCString() }, method)
    assert.equal(response.status, 304)
    assert.equal(await response.text(), '')
  }
  for (const date of [new Date(+modified - 1000).toUTCString(), 'not a date', '9999', [modified, modified].map(d => d.toUTCString()).join(', ')]) {
    const response = await model({ 'If-Modified-Since': date })
    assert.equal(response.status, 200)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), original)
  }
  const page = await request('/', undefined, 'HEAD')
  const response = await request('/garden', { Accept: 'text/html', 'If-None-Match': page.headers.get('etag') })
  assert.equal(response.status, 304)
})

test('API responses, session cookies and private portraits are never revalidated as static files', async t => {
  const { request, url, model } = await fixture(t)
  const validators = { 'If-None-Match': '*', 'If-Modified-Since': new Date().toUTCString() }
  function noStore(response, status = 200) {
    assert.equal(response.status, status)
    assert.match(response.headers.get('cache-control'), /no-store/)
    assert.equal(response.headers.has('etag'), false)
    assert.equal(response.headers.has('last-modified'), false)
  }
  const session = await request('/api/session', validators)
  noStore(session)
  const cookie = session.headers.get('set-cookie').split(';')[0]
  assert.deepEqual(await session.json(), { pets: [] })
  const world = await request('/api/world', validators)
  noStore(world)
  assert.ok((await world.json()).plots.length)
  const pet = await fetch(url + '/api/pets', {
    method: 'POST', headers: { Origin: url, Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '阿布', species: '狗', photo: { width: 1, height: 1, rgba: 'AAAAAA==' } }),
  })
  noStore(pet, 201)
  const { photoUrl } = await pet.json()
  for (const method of ['GET', 'HEAD']) {
    const image = await request(photoUrl, { ...validators, Cookie: cookie }, method)
    noStore(image)
    assert.equal(image.headers.get('vary'), 'Cookie')
    assert.equal(image.headers.get('content-type'), 'image/png')
    assert.equal((await image.arrayBuffer()).byteLength > 0, method === 'GET')
  }
  noStore(await request(photoUrl, validators), 404)
  const asset = await model({ Cookie: cookie }, 'HEAD')
  assert.equal(asset.headers.has('set-cookie'), false)
  assert.equal(asset.headers.get('etag'), (await model(undefined, 'HEAD')).headers.get('etag'))
})
