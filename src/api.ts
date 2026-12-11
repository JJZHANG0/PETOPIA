import type { CemeterySummary, IslandId, MemoryView, Pet, PetDraft, WorldData } from './types'
import { RequestError } from './request-error'
import { sitePath } from './site-path'
import { staticGarden } from './static-garden'

export { RequestError }
export const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true'

async function request<T>(path: string, payload?: unknown, key?: string, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(signal ? 15000 : 12000)
  const response = await fetch(sitePath('api/' + path), {
    method: payload === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: payload === undefined ? undefined : { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout
  })
  if (!response.ok) {
    const details = await response.json().catch(() => ({}))
    throw new RequestError(details.error || '暂时无法连接花园，请稍后重试。', response.status)
  }
  return response.json()
}

const serverApi = {
  world: (island:IslandId='cloud-garden') => request<WorldData>('world?cemetery='+encodeURIComponent(island)),
  cemeteries: () => request<{cemeteries:CemeterySummary[]}>('cemeteries'),
  session: () => request<{pets:Pet[]}>('session'),
  createPet: (draft:PetDraft, key:string) => request<Pet>('pets',draft,key),
  claim: (plotId:string, petId:string) => request<{ok:boolean}>('plots/'+encodeURIComponent(plotId)+'/claim',{petId}),
  memories: (petId:string, action?:string, body?:unknown, key?:string, signal?:AbortSignal) =>
    request<MemoryView>('pets/'+encodeURIComponent(petId)+'/memories'+(action?'/'+encodeURIComponent(action):''),body,key,signal)
}

export const api: typeof serverApi = isStaticDemo ? staticGarden : serverApi
