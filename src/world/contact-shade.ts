import * as T from 'three'
import type { IslandId, Stage } from '../types'
import { groundAt } from './walk-surface'

/** The directional map spans the courtyard. Add soft, short-range occlusion
 * under the visitors where their soles are smaller than a few shadow texels. */
export function contactShade(visitors:T.Group){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 local;
      varying float strength;
      void main(){
        local=uv*2.-1.;
        strength=instanceColor.r;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float strength;
      void main(){
        float shape=max(0.,1.-dot(local,local));
        gl_FragColor=vec4(.041,.025,.035,shape*shape*strength);
      }`,
  })
  const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,2)
  shade.name='访客脚下 · 接触阴影'
  shade.frustumCulled=false
  shade.renderOrder=1
  visitors.add(shade)
  const transform=new T.Matrix4(),scale=new T.Vector3(),amount=new T.Color()
  return {
    update(stage:Stage,island:IslandId){
      shade.count=0
      for(const actor of visitors.children){
        if(!actor.visible)continue
        const visitor=actor.name==='PlayerVisitor'
        if(!visitor && actor.name!=='CompanionCorgi')continue
        const {x,y,z}=actor.position
        const floor=groundAt(stage,island,x,z)
        if(floor===null)continue
        const lift=T.MathUtils.smoothstep(y-floor,0,.45)
        const spread=1+.40*lift
        scale.set((visitor?.80:.91)*spread,1,(visitor?.74:1.02)*spread)
        transform.makeRotationY(actor.rotation.y).scale(scale).setPosition(x,floor+.014,z)
        shade.setMatrixAt(shade.count,transform)
        shade.setColorAt(shade.count++,amount.setScalar(.38-.31*lift))
      }
      shade.visible=shade.count>0
      shade.instanceMatrix.needsUpdate=true
      if(shade.instanceColor)shade.instanceColor.needsUpdate=true
    },
    dispose(){shade.removeFromParent();shade.dispose();shade.geometry.dispose();material.dispose()}
  }
}
