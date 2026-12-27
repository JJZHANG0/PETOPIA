import { randomBytes } from 'node:crypto'
import { ApiError } from './api-error.mjs'

const lifetime = 6000
const peerLimit = 8
// Leave headroom for several 5 Hz tabs sharing one session and for jitter.
const updatesPerSecond = 20

function validPose({ x, y, z, yaw, style, gait }) {
  if (![x, y, z, yaw].every(Number.isFinite)) return false
  if (style !== 'male' && style !== 'female') return false
  if (!['Idle', 'Walk', 'Run', 'Jump'].includes(gait)) return false
  // plazaFloor has a circular terrace and three narrow gallery bridges.
  // The highest fountain step is .972 m and jumpSpeed²/(2*gravity) is .87 m.
  const court = x*x + z*z <= 37.8**2
  const bridges = (Math.abs(z) <= 2 && Math.abs(x) <= 46.8) ||
                  (Math.abs(x) <= 2 && z >= -46.8 && z < 0)
  return (court || bridges) && y >= 0 && y <= 2
}

export function createPresence(now = () => performance.now()) {
  const visitors = new Map()

  // Reinsert updated entries at the end, so the first live one ends the sweep.
  function expire(time) {
    for (const [owner, entry] of visitors) {
      if (time - entry.time < lifetime) break
      visitors.delete(owner)
    }
  }
  const sweep = setInterval(() => expire(now()), 1000).unref()

  function update(owner, body) {
    const size = Object.keys(body).length
    const leave = size === 1 && body.leave === true
    if (!leave && (size !== 6 || !validPose(body))) {
      throw new ApiError(422, 'INVALID_PRESENCE', '公共广场角色的位置或动作有误。')
    }
    const time = now()
    expire(time)
    const previous = visitors.get(owner)
    // Remove the pose immediately, even if the sender exhausted its budget.
    // Preserve only the rate limit so rejoining cannot reset it.
    if (leave) {
      if (previous) previous.pose = null
      return { peers: [] }
    }
    const available = previous
      ? Math.min(updatesPerSecond, previous.credit + (time - previous.time) * updatesPerSecond / 1000)
      : updatesPerSecond
    if (available < 1) throw new ApiError(429, 'PRESENCE_RATE_LIMIT', '位置更新过快，请稍后重试。')
    const { x, y, z, style, gait } = body
    const yaw = Math.abs(body.yaw) <= Math.PI ? body.yaw : Math.atan2(Math.sin(body.yaw), Math.cos(body.yaw))
    const id = previous?.pose?.id ?? randomBytes(12).toString('base64url')
    const pose = { id, x, y, z, yaw, style, gait }
    visitors.delete(owner)
    visitors.set(owner, { time, credit: available - 1, pose })

    // Keep the shortlist bounded even when the plaza is busy.
    const peers = []
    const distance = peer => (peer.x - x)**2 + (peer.z - z)**2
    for (const entry of visitors.values()) {
      const peer = entry.pose
      if (!peer || peer === pose) continue
      const d = distance(peer)
      let i = peers.length
      while (i > 0 && distance(peers[i - 1]) > d) i--
      if (i < peerLimit) {
        peers.splice(i, 0, peer)
        if (peers.length > peerLimit) peers.pop()
      }
    }
    return { peers }
  }

  return {
    update,
    close() {
      clearInterval(sweep)
      visitors.clear()
    },
  }
}
