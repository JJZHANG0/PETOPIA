import { createHash } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'

export const maxSide = 256
export const maxBase64Bytes = Math.ceil(maxSide * maxSide * 4 / 3) * 4
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

export class InvalidPortrait extends Error {}

function chunk(name, data) {
  const type = Buffer.from(name, 'ascii')
  const out = Buffer.allocUnsafe(data.length + 12)
  out.writeUInt32BE(data.length, 0)
  type.copy(out, 4)
  data.copy(out, 8)
  out.writeUInt32BE(crc32(data, crc32(type)), data.length + 8)
  return out
}

// The public image contains only RGBA scanlines and the three mandatory PNG chunks.
export function encodePortrait(photo) {
  if (!photo || typeof photo !== 'object' || Array.isArray(photo) ||
      Object.keys(photo).some(key => !['width', 'height', 'rgba'].includes(key))) {
    throw new InvalidPortrait('照片格式不正确，请重新选取。')
  }
  const { width, height, rgba } = photo
  if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= maxSide)) {
    throw new InvalidPortrait('照片的宽和高须为 1 到 256 像素。')
  }
  const stride = width * 4
  const length = height * stride
  if (typeof rgba !== 'string' || rgba.length !== Math.ceil(length / 3) * 4) {
    throw new InvalidPortrait('照片像素数据长度不匹配，请重新选择。')
  }
  const pixels = Buffer.from(rgba, 'base64')
  if (pixels.length !== length || pixels.toString('base64') !== rgba) {
    throw new InvalidPortrait('照片像素数据无效，请重新选择。')
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // truecolor with alpha
  const rows = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    pixels.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return {
    png: Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 3 })), chunk('IEND', Buffer.alloc(0))]),
    // Retries compare the original dimensions and pixels, independent of zlib version.
    digest: createHash('sha256').update(header).update(pixels).digest('hex'),
  }
}
