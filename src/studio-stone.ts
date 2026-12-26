import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { wipeReach } from './world/art/visitor-care'

/** An uninscribed practice stone, facing +Z, at the same contact plane as the lawn. */
export function studioStone() {
  const group=new T.Group()
  group.name='PracticeStone'
  group.position.set(.09,0,-wipeReach)
  const arch=new T.Shape()
  arch.moveTo(-.31,0)
  arch.lineTo(.31,0)
  arch.lineTo(.31,.70)
  arch.absarc(0,.70,.31,0,Math.PI,false)
  arch.closePath()
  const stone=new T.MeshStandardMaterial({color:0xd8bb94,roughness:.91})
  const brass=new T.MeshStandardMaterial({color:0xb48041,metalness:.47,roughness:.49})
  const slab=new T.Mesh(new T.ExtrudeGeometry(arch,{depth:.12,bevelThickness:.016,
    bevelSize:.016,bevelSegments:4,curveSegments:32}),stone)
  slab.position.set(0,.052,-.136)
  const base=new T.Mesh(new RoundedBoxGeometry(.74,.09,.245,3,.025),stone)
  base.position.set(0,.045,-.075)
  const disc=new T.Mesh(new T.SphereGeometry(1,24,16),brass)
  disc.scale.set(.041,.032,.009)
  disc.position.set(0,.861,0)
  group.add(slab,base,disc)
  for(const x of [-.048,-.017,.017,.048]){
    const toe=disc.clone()
    toe.position.set(x,Math.abs(x)>.03?.895:.915,0)
    toe.scale.set(.014,.019,.008)
    toe.rotation.z=-x*8
    group.add(toe)
  }
  group.children.forEach(part=>part.castShadow=part.receiveShadow=true)
  group.visible=false
  return group
}
