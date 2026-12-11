import type { PortraitInput } from './types'
import { mediaPath, sitePath } from './site-path'

const maxSourceBytes = 12 * 1024 * 1024
const maxSide = 256

export interface PortraitPreview {
  input: PortraitInput
  previewUrl: string
}

function supportedSignature(bytes: Uint8Array) {
  const startsWith = (sequence: number[], offset = 0) =>
    sequence.every((byte, i) => bytes[offset + i] === byte)
  const jpeg = startsWith([0xff, 0xd8, 0xff])
  const png = startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const webp = startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)
  return jpeg || png || webp
}

function base64(bytes: Uint8ClampedArray) {
  const chunks: string[] = []
  for (let i = 0; i < bytes.length; i += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)))
  }
  return btoa(chunks.join(''))
}

export async function preparePortrait(file: File): Promise<PortraitPreview> {
  if (file.size > maxSourceBytes) throw new Error('请选择 12 MB 以内的照片。')
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (!supportedSignature(signature)) throw new Error('请选择 JPG、PNG 或 WebP 照片。')

  let image: ImageBitmap
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('无法读取这张照片，请重新选择。')
  }
  try {
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    const width = canvas.width = Math.max(1, Math.round(image.width * scale))
    const height = canvas.height = Math.max(1, Math.round(image.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('当前设备暂时无法处理照片。')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, width, height)
    const rgba = base64(ctx.getImageData(0, 0, width, height).data)
    const preview = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('暂时无法生成照片预览。')), 'image/png')
    })
    return { input: { width, height, rgba }, previewUrl: URL.createObjectURL(preview) }
  } finally {
    image.close()
  }
}


export function safePhotoUrl(path?: string | null): string | null {
  if (!path) return null
  if (import.meta.env.VITE_STATIC_DEMO === 'true' && path.startsWith('data:')) {
    return path.length < 512_000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(path) ? path : null
  }
  try {
    const url = new URL(mediaPath(path), document.baseURI)
    const base = new URL(sitePath(''), document.baseURI)
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) || !url.pathname.startsWith(base.pathname)) return null
    const relative = url.pathname.slice(base.pathname.length)
    const asset = /^assets\/[\w./%-]+\.(?:webp|png|jpe?g)$/i.test(relative)
    const petPhoto = /^api\/pets\/[\w-]+\/(?:photo|memories\/album\/[\w-]+\/image)$/.test(relative)
    const devSample = import.meta.env.DEV && /^server\/assets\/memories\/[a-z]+\.png$/.test(relative)
    return asset || petPhoto || devSample ? url.href : null
  } catch {
    return null
  }
}
