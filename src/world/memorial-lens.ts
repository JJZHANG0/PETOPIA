import * as T from 'three'

/** Keep the inscription and its sculpture in focus while softening the landscape behind them. */
export function memorialLens(renderer:T.WebGLRenderer) {
  let target:T.WebGLRenderTarget|undefined
  const size=new T.Vector2(), screen=new T.Scene(), screenCamera=new T.Camera()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const mat=new T.ShaderMaterial({
    uniforms:{picture:{value:null},depth:{value:null},pixel:{value:new T.Vector2()},focus:{value:3},nearClip:{value:.1},farClip:{value:580},radius:{value:5}},
    vertexShader:`varying vec2 uvScreen;
      void main(){uvScreen=position.xy*.5+.5;gl_Position=vec4(position,1.);}`,
    fragmentShader:`
      #include <packing>
      varying vec2 uvScreen; uniform sampler2D picture,depth;
      uniform float focus,nearClip,farClip,radius;uniform vec2 pixel;
      float distanceAt(vec2 uv){return -perspectiveDepthToViewZ(texture2D(depth,uv).x,nearClip,farClip);}
      void main(){
        float here=distanceAt(uvScreen);
        float coc=smoothstep(.09,.83,(here-focus)/max(here,.01));
        vec3 sum=texture2D(picture,uvScreen).rgb;float weight=1.;
        if(coc>.01){
          for(int i=1;i<=18;i++){
            float k=float(i),angle=k*2.399963;
            vec2 uv=clamp(uvScreen+vec2(cos(angle),sin(angle))*sqrt(k/18.)*radius*coc*pixel,vec2(0.),vec2(1.));
            float valid=smoothstep(focus+.18,focus+.9,distanceAt(uv));
            sum+=texture2D(picture,uv).rgb*valid;weight+=valid;
          }
        }
        gl_FragColor=vec4(sum/weight,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,depthTest:false,depthWrite:false,
  })
  const triangle=new T.Mesh(geo,mat)
  triangle.frustumCulled=false;screen.add(triangle)
  return {
    draw(scene:T.Scene,camera:T.PerspectiveCamera,focus:number) {
      renderer.getDrawingBufferSize(size)
      if(!target){
        target=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,depthBuffer:true})
        target.texture.colorSpace=T.LinearSRGBColorSpace
        target.depthTexture=new T.DepthTexture(size.x,size.y,T.UnsignedIntType)
        mat.uniforms.picture.value=target.texture;mat.uniforms.depth.value=target.depthTexture
      }else if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
      mat.uniforms.pixel.value.set(1/size.x,1/size.y)
      mat.uniforms.radius.value=Math.min(8.5,size.y*.009)
      mat.uniforms.focus.value=focus;mat.uniforms.nearClip.value=camera.near;mat.uniforms.farClip.value=camera.far
      renderer.setRenderTarget(target);renderer.render(scene,camera)
      renderer.setRenderTarget(null);renderer.render(screen,screenCamera)
    },
    dispose(){target?.dispose();mat.dispose();geo.dispose()}
  }
}
