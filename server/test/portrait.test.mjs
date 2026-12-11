import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32, inflateSync } from 'node:zlib'
import { encodePortrait, InvalidPortrait } from '../portrait.mjs'

test('encoded portrait has valid PNG signature, checksums, dimensions, RGBA rows and alpha', () => {
  const pixels = Buffer.from([255, 0, 0, 255, 23, 62, 18, 127, 0, 0, 0, 0, 209, 179, 144, 255])
  const input = { width: 2, height: 2, rgba: pixels.toString('base64') }
  const { png, digest } = encodePortrait(input)
  assert.equal(encodePortrait(input).digest, digest)
  assert.notEqual(encodePortrait({ ...input, width: 1, height: 4 }).digest, digest)
  assert.deepEqual(png.subarray(0,8), Buffer.from('89504e470d0a1a0a', 'hex'))
  const chunks = new Map()
  for (let i = 8; i < png.length;) {
    const size = png.readUInt32BE(i)
    const name = png.toString('ascii', i+4, i+8)
    const data = png.subarray(i+8,i+8+size)
    const checksum = png.readUInt32BE(i+8+size)
    assert.equal(crc32(png.subarray(i+4,i+8+size)), checksum)
    chunks.set(name, data)
    i += size + 12
  }
  assert.deepEqual([...chunks.keys()], ['IHDR','IDAT','IEND'])
  assert.deepEqual(chunks.get('IHDR'), Buffer.from('00000002000000020806000000','hex'))
  assert.equal(chunks.get('IEND').length, 0)
  assert.deepEqual(inflateSync(chunks.get('IDAT')), Buffer.concat([Buffer.from([0]),pixels.subarray(0,8),Buffer.from([0]),pixels.subarray(8)]))
})

test('rejects invalid dimension, byte count, base64 padding and extra metadata', () => {
  const valid = {width: 1, height: 1, rgba: 'AAAAAA=='}
  const changes = [{width: 0}, {height: 257}, {width: 1.2}, {height: '1'}, {rgba: '*AAAAA=='},
    {rgba: 'AAAAAB=='}, {rgba: 'AAAAAAA='}, {rgba: 'AAAAAA'}, {rgba: []}, {name: 'input.jpg'}]
  for (const change of changes) assert.throws(() => encodePortrait({...valid,...change}), InvalidPortrait)
  for (const invalid of [null,'data:image/png;base64,AAAA',[]]) assert.throws(() => encodePortrait(invalid), InvalidPortrait)
})
