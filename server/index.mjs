import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { ApiError, openStore } from './store.mjs'
import { createPresence } from './presence.mjs'
import { encodePortrait, InvalidPortrait, maxBase64Bytes } from './portrait.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const cookieName = 'petopia_session'
const bodyLimit = 16_384
const mediaTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.avif': 'image/avif', '.wasm': 'application/wasm',
}

function reply(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

function validateOrigin(req) {
  const origin = req.headers.origin
  const fetchSite = req.headers['sec-fetch-site']
  const expected = (req.socket.encrypted ? 'https://' : 'http://') + req.headers.host
  const crossOrigin = origin !== undefined && origin !== expected
  const foreignSite = fetchSite !== undefined && fetchSite !== 'same-origin' && fetchSite !== 'none'
  if (crossOrigin || foreignSite) {
    throw new ApiError(403, 'ORIGIN_FORBIDDEN', '请在当前花园页面内提交。')
  }
}

function validateWrite(req) {
  validateOrigin(req)
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError(415, 'JSON_REQUIRED', '请使用 JSON 格式提交。')
  }
}

async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) {
    req.resume()
    throw new ApiError(413, 'BODY_TOO_LARGE', '提交的内容太长。')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) {
      req.resume()
      throw new ApiError(413, 'BODY_TOO_LARGE', '提交的内容太长。')
    }
    chunks.push(chunk)
  }
  let data
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { /* Handle malformed and non-object bodies consistently. */ }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const photoLength = typeof data.photo?.rgba === 'string' ? data.photo.rgba.length : 0
    if (size - photoLength > bodyLimit) throw new ApiError(413, 'BODY_TOO_LARGE', '提交的内容太长。')
    return data
  }
  throw new ApiError(400, 'INVALID_BODY', '提交内容格式有误。')
}

function field(body, key, label, max, required = false) {
  const value = body[key] ?? ''
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw new ApiError(422, 'INVALID_FIELD', label + '格式不正确，请检查后重试。')
  }
  return value.trim()
}

function dateField(body, key, label) {
  const value = field(body, key, label, 10)
  if (!value) return ''
  const date = new Date(value + 'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(422, 'INVALID_DATE', label + '应为有效的年月日。')
  }
  return value
}

function petData(body) {
  const name = field(body, 'name', '伙伴名字', 60, true)
  const species = field(body, 'species', '宠物种类', 40, true)
  const birthDate = dateField(body, 'birthDate', '出生日期')
  const memorialDate = dateField(body, 'memorialDate', '纪念日期')
  if (birthDate && memorialDate && birthDate > memorialDate) {
    throw new ApiError(422, 'DATE_ORDER', '纪念日期须在出生日期当天或之后。')
  }
  return { name, species, birthDate, memorialDate, tribute: field(body, 'tribute', '纪念寄语', 1200) }
}

function requestKey(req) {
  const key = req.headers['idempotency-key'] ?? null
  if (key !== null && !/^[a-zA-Z0-9_.:-]{1,128}$/.test(key)) {
    throw new ApiError(400, 'INVALID_KEY', '保存请求标识格式有误。')
  }
  return key
}

function checkedImage(photo) {
  try { return encodePortrait(photo) }
  catch(error) {
    if(error instanceof InvalidPortrait) throw new ApiError(422,'INVALID_PHOTO',error.message)
    throw error
  }
}

function memoryChange(store,id,visitor,action,body,key) {
  switch(action) {
    case 'visibility':
      if(!['public','private'].includes(body.visibility)) throw new ApiError(422,'INVALID_FIELD','请选择有效的公开范围。')
      store.setVisibility(id, visitor, body.visibility)
      break
    case 'album':
      store.addAlbumImage(id, visitor, checkedImage(body.photo).png, field(body,'caption','相片说明',200), key)
      break
    case 'diary':
      store.addDiary(id, visitor, field(body,'text','日记',3000,true), key)
      break
    case 'request':
      store.requestAccess(id, visitor, field(body,'message','申请留言',320))
      break
    case 'decision':
      if(typeof body.approve !== 'boolean') throw new ApiError(422,'INVALID_FIELD','请选择通过或拒绝访问申请。')
      store.decideAccess(id, visitor, field(body,'requestId','访问申请',100,true),body.approve)
      break
  }
}

async function api(req, res, url, store, presence) {
  const path = url.pathname
  if (req.method === 'GET' && path === '/api/cemeteries') return reply(res,200,{cemeteries:store.cemeteries()})
  if (req.method === 'GET' && path === '/api/world') return reply(res,200,store.world(url.searchParams.get('cemetery') ?? undefined))
  const token = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1)
  let owner = store.session(token)
  if (req.method === 'GET' && path === '/api/session') {
    validateOrigin(req)
    let activeToken = token
    if (!owner) {
      const session = store.createSession()
      owner = session.id
      activeToken = session.token
    }
    res.setHeader('Set-Cookie', cookieName + '=' + activeToken + '; Path=/; Max-Age=31536000; HttpOnly; SameSite=Strict')
    return reply(res, 200, { pets: store.listPets(owner) })
  }
  const imageRoute = /^\/api\/pets\/([^/]+)\/photo$/.exec(path)
  const albumImage = /^\/api\/pets\/([^/]+)\/memories\/album\/([^/]+)\/image$/.exec(path)
  if (imageRoute || albumImage) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD')
      throw new ApiError(405, 'METHOD_NOT_ALLOWED', '请求方式不正确。')
    }
    const png = albumImage ? store.albumImage(albumImage[1],albumImage[2],owner) : store.portrait(imageRoute[1],owner)
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': png.byteLength,
      'Cache-Control': 'private, no-store', Vary: 'Cookie', 'Cross-Origin-Resource-Policy': 'same-origin' })
    return res.end(req.method === 'HEAD' ? undefined : png)
  }
  const memories = /^\/api\/pets\/([^/]+)\/memories$/.exec(path)
  if(memories) {
    if(req.method !== 'GET') {
      res.setHeader('Allow','GET')
      throw new ApiError(405,'METHOD_NOT_ALLOWED','请求方式不正确。')
    }
    res.setHeader('Vary','Cookie')
    return reply(res,200,store.memories(memories[1],owner))
  }
  const actionRoute = /^\/api\/pets\/([^/]+)\/memories\/(visibility|album|diary|request|decision)$/.exec(path)
  const claim = /^\/api\/plots\/([^/]+)\/claim$/.exec(path)
  const plaza = path === '/api/presence'
  if (path !== '/api/pets' && !claim && !actionRoute && !plaza) {
    throw new ApiError(404, 'NOT_FOUND', '未找到此资源。')
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    throw new ApiError(405, 'METHOD_NOT_ALLOWED', '请求方式不正确。')
  }
  validateWrite(req)
  if (!owner) throw new ApiError(401, 'SESSION_REQUIRED', '请刷新页面以连接本机访客身份。')
  if (plaza) {
    const body = await readBody(req, 512)
    return reply(res, 200, presence.update(owner, body))
  }
  if(actionRoute) {
    const [,id,action] = actionRoute
    if(action !== 'request') store.requireMemoryOwner(id,owner)
    const body = await readBody(req,action === 'album' ? bodyLimit + maxBase64Bytes : bodyLimit)
    memoryChange(store,id,owner,action,body,requestKey(req))
    return reply(res,action === 'album' || action === 'diary' ? 201 : 200,store.memories(id,owner))
  }
  const body = await readBody(req, claim ? bodyLimit : bodyLimit + maxBase64Bytes)
  if (claim) {
    store.claim(owner, claim[1], field(body, 'petId', '伙伴资料', 100, true))
    return reply(res, 200, { ok: true })
  }
  const key = requestKey(req)
  const pet = petData(body)
  const portrait = Object.hasOwn(body,'photo') ? checkedImage(body.photo) : null
  const result = store.createPet(owner, pet, key, portrait)
  return reply(res, result.status, result.pet)
}

function notModified(headers, tag, modified) {
  const tags = headers['if-none-match']
  if (tags !== undefined) {
    if (tags.trim() === '*') return true
    // GET and HEAD use weak comparison. Commas inside quoted tags are data.
    const items = /(?:^|,)[ \t]*(?:W\/)?("[!#-~\x80-\xff]*")[ \t]*(?=,|$)/g
    for (const [, value] of tags.matchAll(items)) if (value === tag) return true
    return false
  }
  const since = headers['if-modified-since']
  if (!since) return false
  // Reject non-HTTP dates and lists that Date.parse might accept as a date.
  const httpDate = /^(?:\w{3}, \d{2} \w{3} \d{4}|\w+, \d{2}-\w{3}-\d{2}) \d{2}:\d{2}:\d{2} GMT$/
  const asctime = /^\w{3} \w{3} [ \d]\d \d{2}:\d{2}:\d{2} \d{4}$/
  if (asctime.test(since)) return modified <= Date.parse(since + ' GMT')
  return httpDate.test(since) && modified <= Date.parse(since)
}

async function staticFile(req, res, pathname, distDir) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    throw new ApiError(405, 'METHOD_NOT_ALLOWED', '请求方式不正确。')
  }
  let decoded
  try { decoded = decodeURIComponent(pathname) }
  catch { throw new ApiError(400, 'INVALID_PATH', '文件路径格式有误。') }
  if (decoded.includes('\0') || decoded.split('/').some(part => part.startsWith('.'))) {
    throw new ApiError(404, 'NOT_FOUND', '未找到此文件。')
  }
  const base = await realpath(distDir)
  let source = resolve(base, '.' + (decoded === '/' ? '/index.html' : decoded))
  try {
    source = await realpath(source)
  } catch (error) {
    if (error.code !== 'ENOENT' || extname(decoded) || !req.headers.accept?.includes('text/html')) throw error
    source = await realpath(resolve(base, 'index.html'))
  }
  if (!source.startsWith(base + sep)) throw new ApiError(404, 'NOT_FOUND', '未找到此文件。')
  // Stat and stream the same open file, even across an atomic deployment.
  const file = await open(source, 'r')
  try {
    const info = await file.stat({ bigint: true })
    if (!info.isFile()) throw new ApiError(404, 'NOT_FOUND', '未找到此文件。')
    // Include identity and change time for replacements preserving size and mtime.
    // A weak metadata validator avoids rereading large models on every refresh.
    const version = [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs].join(':')
    const tag = '"' + createHash('sha256').update(version).digest('base64url') + '"'
    const modified = Math.floor(Math.min(Number(info.mtimeMs), Date.now()) / 1000) * 1000
    const validators = { 'Cache-Control': 'no-cache', ETag: 'W/' + tag, 'Last-Modified': new Date(modified).toUTCString() }
    if (notModified(req.headers, tag, modified)) {
      res.writeHead(304, validators)
      return res.end()
    }
    res.writeHead(200, {
      ...validators,
      'Content-Type': mediaTypes[extname(source)] || 'application/octet-stream',
      'Content-Length': info.size.toString(),
    })
    if (req.method === 'HEAD') return res.end()
    await pipeline(file.createReadStream({ autoClose: false }), res)
  } finally {
    await file.close()
  }
}

export function buildServer({ dbPath = resolve(root, 'data/petopia.sqlite'), distDir = resolve(root, 'dist') } = {}) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 })
  const store = openStore(dbPath)
  const presence = createPresence()
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    try {
      const url = new URL(req.url, 'http://localhost')
      const path = url.pathname
      if (path === '/api' || path.startsWith('/api/')) await api(req, res, url, store, presence)
      else await staticFile(req, res, path, distDir)
    } catch (error) {
      if (res.headersSent || res.destroyed) return
      if (error instanceof ApiError) return reply(res, error.status, { error: error.message, code: error.code })
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return reply(res, 404, { error: '未找到此文件。', code: 'NOT_FOUND' })
      console.error('PETOPIA request failed', error)
      reply(res, 500, { error: '暂时无法读取花园，请稍后重试。', code: 'SERVER_ERROR' })
    }
  })
  server.on('close', store.close)
  server.on('close', presence.close)
  return server
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.PORT || 4174)
  const server = buildServer()
  server.listen(port, '127.0.0.1', () => console.log('PETOPIA http://127.0.0.1:' + server.address().port))
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close())
}
