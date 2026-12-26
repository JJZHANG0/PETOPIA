import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type MemorialAction = 'Kneel' | 'Wipe' | 'Bow'

// Distances in model space, with the visitor facing -Z.
export const wipeReach = .45

/** A folded cloth moves with the hand, flattening against the stone during contact. */
export function cleaningCloth(model:T.Object3D) {
  const wrist=model.getObjectByName('WristR')
  if(!wrist) throw Error('擦拭动作缺少右手腕关节')
  const cloth=new T.Group()
  cloth.name='CleaningCloth'
  const cotton=new T.MeshStandardMaterial({color:0xa6caba,roughness:1})
  const edge=new T.MeshStandardMaterial({color:0xf7ebc8,roughness:1})
  const fabric=new T.Mesh(new RoundedBoxGeometry(.135,.139,.021,3,.010),cotton)
  const seam=new T.Mesh(new RoundedBoxGeometry(.127,.007,.022,2,.003),edge)
  seam.position.y=-.052
  cloth.add(fabric,seam)
  model.add(cloth)
  cloth.visible=false
  // Both A poses share the same WristR → PalmR offset in bind space.
  const palm=new T.Vector3()
  return (time?:number)=>{
    cloth.visible=time!==undefined
    if(time===undefined)return
    wrist.localToWorld(palm.set(.039,-.059,-.008))
    model.worldToLocal(palm)
    const contact=T.MathUtils.smoothstep(time,.26,.35)*(1-T.MathUtils.smoothstep(time,.72,.81))
    const flush=-wipeReach+.011
    const depth=T.MathUtils.lerp(palm.z-.035,flush,contact)
    // The leading corner touches first as the wrist turns. Limit tilt by
    // the space left for the folded edge, including its in-plane rotation.
    const room=Math.max(0,depth-flush)
    const tilt=Math.min(.55*(1-contact),Math.asin(Math.min(1,room/.079)))
    cloth.position.copy(palm)
    cloth.position.z=Math.max(flush,depth)
    cloth.rotation.set(-tilt,0,.13*Math.sin(time*Math.PI*8))
  }
}
