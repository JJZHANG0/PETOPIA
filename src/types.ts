export type Stage = 'public' | 'gate' | 'cemetery' | 'moonlake' | 'city' | 'lawn'

export interface PortraitInput {
  width: number
  height: number
  rgba: string
}

export interface Pet {
  plotId?: string | null
  id: string
  name: string
  species: string
  birthDate: string | null
  memorialDate: string | null
  tribute: string
  photoUrl?: string | null
}

export interface Memorial extends Pet {
  petId: string
  isExample?: boolean
}

export interface Plot {
  id: string
  row: number
  column: number
  cemeteryId: string
  lawnId: string
  x: number
  y: number
  z: number
  memorial: Memorial | null
}

export interface WorldData {
  cemetery: { id: string; name: string; description: string }
  lawn: { id: string; name: string; rows: number; columns: number }
  plots: Plot[]
}

export type IslandId = 'cloud-garden' | 'moonlake' | 'petopia-city'
export interface CemeterySummary {
  id: IslandId
  name: string
  description: string
  plotCount: number
  occupiedCount: number
}

export type PetDraft = Pick<Pet, 'name' | 'species' | 'birthDate' | 'memorialDate' | 'tribute'> & { photo?: PortraitInput }

export interface MemoryView {
  owner: boolean
  visibility: 'public' | 'private'
  access: 'none' | 'pending' | 'granted' | 'denied'
  album: { id: string; url: string; caption: string; createdAt: string }[]
  diary: { id: string; text: string; createdAt: string }[]
  requests: { id: string; message: string; status: 'pending' | 'granted' | 'denied'; createdAt: string }[]
}
