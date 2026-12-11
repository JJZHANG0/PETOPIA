import { sitePath } from '../../site-path'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { Workshop } from './workshop'

function moonDisc(w:Workshop,parent:T.Group){
  // The face is cropped from the moon in the supplied Moonlake cover.
  const tex=w.texture(new T.TextureLoader().load(sitePath('assets/moonlake/moon-face.webp')))
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const mat=w.material(new T.MeshBasicMaterial({map:tex,color:0xfffbf2,toneMapped:false,fog:false}))
  const globe=w.geometry(new T.SphereGeometry(4.1,64,40)),uv=globe.getAttribute('uv'),p=globe.getAttribute('position')
  for(let i=0;i<p.count;i++)uv.setXY(i,.50+p.getX(i)*.120,.50+p.getY(i)*.120)
  const moon=new T.Mesh(globe,mat)
  moon.position.set(36,26,-58);moon.lookAt(-6,3.65,16.8);parent.add(moon)
  return moon
}

export function glowMap(w:Workshop) {
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d')!,grad=ctx.createRadialGradient(64,64,1,64,64,63)
  grad.addColorStop(0,'rgba(255,254,224,1)');grad.addColorStop(.055,'rgba(255,233,174,.94)')
  grad.addColorStop(.14,'rgba(255,203,134,.40)');grad.addColorStop(.34,'rgba(255,175,104,.11)');grad.addColorStop(1,'rgba(255,180,105,0)')
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
  const tex=w.texture(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace
  return tex
}

export function moonWater(w:Workshop,parent:T.Group) {
  const moon=moonDisc(w,parent)
  const aura=w.material(new T.SpriteMaterial({map:glowMap(w),color:0xffd9b6,transparent:true,opacity:.42,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false}))
  const halo=new T.Sprite(aura);halo.scale.set(24,24,1);halo.position.copy(moon.position);parent.add(halo)
  const water=new Reflector(w.geometry(new T.CircleGeometry(1,144)),{
    textureWidth:640,textureHeight:448,multisample:0,clipBias:.004,
    shader:{
      name:'Moonlake rippled planar reflection',
      uniforms:{tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},time:{value:0}},
      vertexShader:`uniform mat4 textureMatrix;varying vec4 projection;varying vec3 world;
        void main(){projection=textureMatrix*vec4(position,1.);world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D tDiffuse;uniform float time;varying vec4 projection;varying vec3 world;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
        void main(){
          vec2 st=world.xz;float t=time*.72;vec3 eye=normalize(cameraPosition-world);
          float gust=noise(st*vec2(.17,.29)+vec2(t*.09,0.));
          float wiggle=sin(st.y*6.2+st.x*.91+t+gust*2.8)*.50+sin(st.y*12.4-st.x*2.7+t*1.4)*.26+sin(st.y*24.4+st.x*3.4-t*2.1)*.16;
          float tiny=noise(st*vec2(5.,22.)+vec2(t*.23,t*.9))-.5;
          vec2 offset=vec2(.0028*(wiggle+tiny),.0108*(wiggle+tiny*.72))*(.48+gust);
          vec2 uv=projection.xy/projection.w;vec3 refl=texture2D(tDiffuse,clamp(uv+offset,.001,.999)).rgb;
          refl*=mix(vec3(.59,.76,.97),vec3(1.),smoothstep(.40,1.40,max(refl.r,max(refl.g,refl.b))));
          float fresnel=.48+.37*pow(1.-max(.0,eye.y),3.);
          vec3 base=vec3(.026,.066,.11)+vec3(.016,.024,.031)*(wiggle+gust);
          float crest=smoothstep(.77,1.12,wiggle+gust*.48+tiny*.25);
          vec3 col=mix(base,refl,fresnel)+crest*vec3(.055,.067,.085);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }
  })
  water.name='Moonlake · reflected sky, boats and shoreline'
  water.rotation.x=-Math.PI/2;water.position.set(2,0,-10);water.scale.set(27.3,26,1);parent.add(water)
  // A still camera can reuse the previous planar reflection while the surface
  // waves keep moving. An orbit or a viewport change refreshes it immediately.
  const capture=water.onBeforeRender.bind(water)
  const lastView=new T.Matrix4(),lastProjection=new T.Matrix4()
  let lastCapture=-Infinity
  water.onBeforeRender=(renderer,scene,camera,geometry,mat,group)=>{
    const now=performance.now()
    if(now-lastCapture<160 && lastView.equals(camera.matrixWorld) && lastProjection.equals(camera.projectionMatrix))return
    capture(renderer,scene,camera,geometry,mat,group)
    lastCapture=now;lastView.copy(camera.matrixWorld);lastProjection.copy(camera.projectionMatrix)
  }
  const material=w.material(water.material as T.ShaderMaterial)
  material.addEventListener('dispose',()=>water.getRenderTarget().dispose())
  return (elapsed:number)=>{material.uniforms.time.value=elapsed}
}
