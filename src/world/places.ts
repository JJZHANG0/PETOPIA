import { findLandmark } from './landmarks'
import type { IslandId, Stage } from '../types'

export const islandStages: Record<IslandId, Stage> = {
  'cloud-garden':'cemetery',moonlake:'moonlake','petopia-city':'city'
}
export const stageIslands: Partial<Record<Stage, IslandId>> = {
  cemetery:'cloud-garden', moonlake:'moonlake', city:'petopia-city'
}
// Plot coordinates are expressed in the lawn's own frame, with the central row at z=-8.
export const lawnOrigins: Record<IslandId, [number,number,number]> = {
  'cloud-garden':[0,0,0],moonlake:[-30,2,2],'petopia-city':[16.3,0,6]
}
interface GardenLocation {
  stage:Stage
  island:IslandId
  selectedId:string|null
  landmarkId:string|null
}
export function locationFromHash(hash:string):GardenLocation {
  const [place,section,plot]=hash.replace(/^#\/?/,'').split('/')
  const known:Stage[]=['public','gate','cemetery','moonlake','city','lawn']
  const top=known.includes(place as Stage)?place as Stage:'public'
  const island: IslandId = stageIslands[top] || 'cloud-garden'
  if(top==='lawn') return {stage:top,island,selectedId:section||null,landmarkId:null}
  if(stageIslands[top] && section==='lawn') return {stage:'lawn' as Stage,island,selectedId:plot||null,landmarkId:null}
  const landmarkId=stageIslands[top] && section==='view' ? findLandmark(island,plot)?.id ?? null : null
  return {stage:top,island,selectedId:null,landmarkId}
}
export function locationHash(stage:Stage,island:IslandId,id:string|null,landmarkId?:string|null) {
  const prefix=stage==='lawn' && island!=='cloud-garden'?islandStages[island]+'/':''
  return '#/'+prefix+stage+(id?'/'+encodeURIComponent(id):landmarkId?'/view/'+encodeURIComponent(landmarkId):'')
}
