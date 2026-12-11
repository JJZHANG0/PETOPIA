import { spawn } from 'node:child_process'
import { createServer } from 'vite'

const backend = spawn(process.execPath, ['server/index.mjs'], { stdio: 'inherit' })
const frontend = await createServer()
let closing = false

async function close(code) {
  if (closing) return
  closing = true
  backend.kill()
  await frontend.close()
  process.exit(code)
}

backend.on('exit', code => close(code ?? 1))
process.on('SIGINT', () => close(0))
process.on('SIGTERM', () => close(0))
try {
  await frontend.listen()
  frontend.printUrls()
} catch (error) {
  console.error(error)
  await close(1)
}
