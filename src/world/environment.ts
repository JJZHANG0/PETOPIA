import * as T from 'three'
import { Workshop } from './art/workshop'
import { buildPublicLandmarks } from './art/plaza'
import { buildPublicPark } from './art/public-park'
import { loadCast, type VisitorStyle } from './art/cast'
import { buildMoonlake } from './art/moonlake'
import { buildPetopiaCity } from './art/city'
import { buildCloudIsle } from './art/cloud-isle'
import { lawnFrame } from './art/lawn-frame'
import { landmarksFor } from './landmarks'
import { lawnOrigins } from './places'
import type { IslandId, Stage } from '../types'

interface Area {
  key: 'public'|IslandId
  entrance?: T.Object3D
  fountain?: T.Object3D
  lawn?: T.Object3D
  landmarks?: T.Object3D[]
  follows?: Map<string,T.Object3D>
  update(elapsed:number):void
  dispose():void
  style?(style:VisitorStyle):void
  stage?(atGate:boolean):void
}

export function buildEnvironment(scene:T.Scene, shadowChanged:()=>void) {
  let area:Area|undefined
  let style:VisitorStyle='female'
  function show(stage:Stage,island:IslandId) {
    const key=stage==='public'||stage==='gate'?'public':island
    if(area?.key===key){area.stage?.(stage==='gate');return false}
    area?.dispose()
    const w=new Workshop()
    scene.add(w.root)
    if(key==='public') {
      const park=buildPublicPark(w,w.root)
      const landmarks=buildPublicLandmarks(w,w.root)
      const cast=loadCast(w.root,style,shadowChanged)
      cast.stage(stage==='gate')
      area={key,stage:cast.stage,entrance:landmarks.entrance,fountain:landmarks.fountain,style:cast.style,
        update(time){landmarks.update(time);park.update(time);cast.update(time)},dispose(){cast.dispose();w.dispose()}}
    } else {
      const construct=key==='moonlake'?buildMoonlake:key==='petopia-city'?buildPetopiaCity:buildCloudIsle
      const environment=construct(w,w.root)
      const lawn=lawnFrame(w,w.root,lawnOrigins[key])
      const landmarks:T.Object3D[]=[], follows=new Map<string,T.Object3D>()
      for(const item of landmarksFor(key)){
        for(const name of item.groups){
          const node=w.root.getObjectByName(name)
          if(node){node.userData.landmark=item.id;landmarks.push(node)}
        }
        if(item.follow){
          const node=w.root.getObjectByName(item.follow)
          if(node)follows.set(item.id,node)
        }
      }
      area={key,lawn,landmarks,follows,update:environment.update,dispose:()=>w.dispose()}
    }
    w.finish()
    shadowChanged()
    return true
  }
  return {show,get active(){return area},style(s:VisitorStyle){if(style===s)return;style=s;area?.style?.(s)},dispose(){area?.dispose()}}
}
