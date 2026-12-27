import * as T from 'three'
import { plazaLayout } from './plaza-map'

/** Light the opal globes in the exported promenade-lantern GLB. Batch the
 * halos and pools of light together, avoiding a point light per lamp. */
export function lanternLight(scene:T.Scene) {
  const lamps=plazaLayout.filter(p=>p.asset==='promenade-lantern')
  const strength={value:0}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{strength},
    vertexShader:`
      varying vec2 local;
      varying float ground;
      void main(){
        vec4 center=instanceMatrix[3];
        ground=1.-step(.5,center.y);
        local=position.xy*2.;
        vec4 eye=modelViewMatrix*center;
        if(ground>.5)eye+=modelViewMatrix*vec4(position.x*5.,0.,-position.y*5.,0.);
        else eye.xyz+=vec3(position.xy*2.5,.26);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float ground;
      uniform float strength;
      void main(){
        float r2=dot(local,local);
        float halo=.21*exp(-6.*r2)+.23*exp(-36.*r2);
        float pool=.28*exp(-4.*r2);
        float fade=mix(halo,pool,ground)*(1.-smoothstep(.65,1.,r2));
        gl_FragColor=vec4(1.,.64,.29,fade*strength);
      }`
  })
  const glow=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,lamps.length*2)
  glow.name='广场路灯 · 暖光'
  glow.frustumCulled=false
  glow.visible=false
  const stamp=new T.Matrix4()
  for(const [i,p] of lamps.entries()){
    glow.setMatrixAt(2*i,stamp.makeTranslation(p.x,2.57,p.z))
    glow.setMatrixAt(2*i+1,stamp.makeTranslation(p.x,.038,p.z))
  }
  scene.add(glow)
  let glass:T.MeshStandardMaterial|undefined
  return {
    update(active:boolean,power:number){
      if(!active){glow.visible=false;glass=undefined;return}
      // The gallery and shop ceramics use the same finish name. Scope the
      // lookup to the exported lamp batch, which loads asynchronously.
      if(!glass){
        const lamp=scene.getObjectByName('中央广场')?.children.find(node=>
          node instanceof T.InstancedMesh && node.name.startsWith('promenade-lantern / ')
          && node.material.name.startsWith('Glazed ceramic'))
        if(lamp instanceof T.InstancedMesh){
          glass=lamp.material as T.MeshStandardMaterial
          glass.emissive.setHex(0xffb44d)
        }
      }
      if(glass)glass.emissiveIntensity=1.92*power
      glow.visible=!!glass&&power>.001
      strength.value=power
    },
    dispose(){glow.removeFromParent();glow.dispose();glow.geometry.dispose();material.dispose()}
  }
}
