import * as T from 'three'
import type { IslandId, Stage } from '../types'
import { groundAt } from './walk-surface'

/** Keep each visitor grounded where the soles are smaller than a few shadow texels. */
export function contactShade(visitors:T.Group){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{strength:{value:.38}},
    vertexShader:`
      varying vec2 local;
      void main(){
        local=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 local;
      uniform float strength;
      void main(){
        float shape=max(0.,1.-dot(local,local));
        gl_FragColor=vec4(.041,.025,.035,shape*shape*strength);
      }`,
  })
  const shade=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material)
  shade.name='访客脚下 · 接触阴影'
  shade.visible=false
  shade.renderOrder=1
  visitors.add(shade)
  return {
    update(stage:Stage,island:IslandId,model?:T.Object3D){
      const actor=model ?? visitors.children.find(child=>child.name==='PlayerVisitor' && child.visible)
      if(!actor?.visible){shade.visible=false;return}
      const {x,y,z}=actor.position
      const floor=groundAt(stage,island,x,z)
      if(floor===null){shade.visible=false;return}
      const lift=T.MathUtils.smoothstep(y-floor,0,.45)
      const spread=1+.40*lift
      shade.visible=true
      shade.scale.set(.80*spread,1,.74*spread)
      shade.rotation.y=actor.rotation.y
      shade.position.set(x,floor+.014,z)
      material.uniforms.strength.value=.38-.31*lift
    },
    dispose(){shade.removeFromParent();shade.geometry.dispose();material.dispose()}
  }
}
