import { manorSite } from './ground-shapes'
import { rotunda } from './cloud-architecture-layout'
import type { IslandId } from '../types'
import type { Point } from './art/workshop'

export interface Landmark {
  id:string
  name:string
  // Names belong to groups assembled by the corresponding island builder.
  groups:readonly string[]
  eye:Point
  target:Point
  // For a moving subject, eye and target are offsets from its current position.
  follow?:string
}
const landmarks:Record<IslandId,readonly Landmark[]>={
  'cloud-garden':[
    {id:'rotunda',name:'中央古典花园亭',groups:['Domed rotunda'],
      eye:[13.6,10.45,rotunda.z+16.8],target:[rotunda.x,12.55,rotunda.z]},
    {id:'cloister',name:'欧式石砌拱廊',groups:['Cloud promenade loggia'],
      eye:[8.38,2.12,12.77],target:[2.08,2.05,7.13]},
    {id:'cascades',name:'层叠瀑布与水池',groups:['Stepped cascade and lily pools'],
      eye:[10.45,4.68,2.4],target:[17.4,3.18,-10.85]},
  ],
  moonlake:[
    {id:'boat',name:'湖上游船',groups:['Moored clinker-built rowboat'],
      eye:[-3.76,2.22,12.35],target:[.39,.34,7.24]},
    {id:'manor',name:'湖畔庄园',groups:['Illuminated lakeside manor'],
      eye:[manorSite.x+3.95,8.28,manorSite.z+16.85],target:[manorSite.x,7.62,manorSite.z]},
    {id:'pavilion',name:'湖心亭',groups:['Domed rotunda'],
      eye:[13.4,2.77,-7.15],target:[18.2,3.49,-17.25]},
  ],
  'petopia-city':[
    {id:'fountain',name:'中央宠物雕塑广场',groups:['友爱广场 · 伙伴雕像与石泉'],
      eye:[2.08,2.57,7.96],target:[0,2.31,0]},
    {id:'shops',name:'动物街区',groups:['西商街 · 彩篷橱窗','东商街 · 彩篷橱窗'],
      eye:[.62,2.07,7.18],target:[-6.29,1.69,2.28]},
    {id:'rail',name:'环岛轻轨',groups:['City elevated railway'],follow:'轻轨 · 流线车头',
      eye:[4.20,3.18,5.82],target:[0,.47,0]},
  ],
}
export function landmarksFor(island:IslandId) { return landmarks[island] }
export function findLandmark(island:IslandId,id?:string|null) { return landmarks[island].find(item=>item.id===id) }
