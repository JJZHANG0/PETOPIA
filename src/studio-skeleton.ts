import * as T from 'three'

/** Draw the bound joints at their evaluated world positions, including leaf joints. */
export class StudioSkeleton extends T.Group {
  private bones:T.Bone[]=[]
  private links:[T.Bone,T.Bone][]=[]
  private joints:T.InstancedMesh
  private segments:T.InstancedMesh
  private stamp=new T.Object3D()
  private start=new T.Vector3()
  private end=new T.Vector3()

  constructor(figure:T.Object3D) {
    super()
    figure.traverse(part=>{
      if(part instanceof T.Bone) {
        this.bones.push(part)
        if(part.parent instanceof T.Bone)this.links.push([part.parent,part])
      }
    })
    const material=new T.MeshBasicMaterial({depthTest:false,depthWrite:false,toneMapped:false})
    this.joints=new T.InstancedMesh(new T.SphereGeometry(1,12,8),material,this.bones.length)
    this.segments=new T.InstancedMesh(new T.CylinderGeometry(.23,1,1,6),material,this.links.length)
    const ink=(name:string)=>new T.Color(name.endsWith('L')?'#21756c':name.endsWith('R')?'#ad5d31':'#53644e')
    this.bones.forEach((bone,i)=>this.joints.setColorAt(i,ink(bone.name)))
    this.links.forEach(([,child],i)=>this.segments.setColorAt(i,ink(child.name)))
    this.joints.frustumCulled=this.segments.frustumCulled=false
    this.joints.renderOrder=6
    this.segments.renderOrder=5
    this.add(this.segments,this.joints)
  }

  pose() {
    this.stamp.quaternion.identity()
    this.stamp.scale.setScalar(.011)
    this.bones.forEach((bone,i)=>{
      bone.getWorldPosition(this.stamp.position)
      this.stamp.updateMatrix()
      this.joints.setMatrixAt(i,this.stamp.matrix)
    })
    this.links.forEach(([parent,child],i)=>{
      parent.getWorldPosition(this.start)
      child.getWorldPosition(this.end)
      this.stamp.position.lerpVectors(this.start,this.end,.5)
      this.end.sub(this.start)
      const length=this.end.length()
      this.stamp.quaternion.setFromUnitVectors(this.up,this.end.normalize())
      const radius=Math.min(.012,length*.075)
      this.stamp.scale.set(radius,length,radius)
      this.stamp.updateMatrix()
      this.segments.setMatrixAt(i,this.stamp.matrix)
    })
    this.segments.instanceMatrix.needsUpdate=this.joints.instanceMatrix.needsUpdate=true
  }

  dispose() {
    this.joints.geometry.dispose()
    this.segments.geometry.dispose()
    const material=this.joints.material as T.Material
    material.dispose()
    this.joints.dispose()
    this.segments.dispose()
  }
}
