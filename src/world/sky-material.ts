import * as T from 'three'
import { sitePath } from '../site-path'
import type { daylight } from './daylight'

export function skyMaterial() {
  const loader = new T.TextureLoader()
  // Keep the panorama in its encoded space. The original bake's clear-sky
  // gradient is subtracted in the shader to recover the cloud coverage.
  const clouds = loader.load(sitePath('assets/sky/day.webp'))
  clouds.wrapS=T.RepeatWrapping
  const moon = loader.load(sitePath('assets/moonlake/moon-face.webp'))
  moon.colorSpace=T.SRGBColorSpace
  const uniforms={
    bank:{value:clouds},face:{value:moon},time:{value:0},capture:{value:false},
    sunDir:{value:new T.Vector3()},moonDir:{value:new T.Vector3()},
    zenith:{value:new T.Color()},sky:{value:new T.Color()},horizon:{value:new T.Color()},
    brightCloud:{value:new T.Color()},cloudShade:{value:new T.Color()},
    sunColor:{value:new T.Color()},stars:{value:0},night:{value:0},
    sunVisible:{value:0},moonVisible:{value:0},sunGlow:{value:0}
  }
  const material = new T.ShaderMaterial({
    name:'Garden atmosphere',
    uniforms, side:T.BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      #include <common>
      varying vec3 ray;
      uniform sampler2D bank,face;
      uniform float time,stars,night,sunVisible,moonVisible,sunGlow;
      uniform vec3 sunDir,moonDir,zenith,sky,horizon,brightCloud,cloudShade,sunColor;
      uniform bool capture;

      vec3 randomCell(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yxz+33.33);
        return fract((h.xxy+h.yzz)*h.zyx);
      }

      // Use a fixed angular grid so stars remain still when the camera pans.
      float starlight(vec2 p){
        vec3 seed=randomCell(floor(p));
        vec2 d=(fract(p)-.16-.68*seed.xy);
        float size=mix(.018,.052,seed.z*seed.z);
        float width=max(.025,min(.20,fwidth(p.y)));
        float a=length(d);
        float dotLight=1.-smoothstep(max(0.,size-width*.5),size+width*.6,a);
        float glint=exp(-a*11.)+.42*exp(-min(abs(d.x),abs(d.y))*36.-a*6.);
        float pulse=.91+.09*sin(seed.x*167.+time*(.60+.75*seed.y));
        return step(.82,seed.z)*pulse*(dotLight*mix(.10,.82,seed.x)+step(.991,seed.z)*glint);
      }

      // Same clear gradient as scripts/art/bake-sky.py. Filter across the
      // longitude seam with the local derivative, not a full panorama mip.
      vec2 bankLayer(vec2 uv){
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        dx.x-=round(dx.x);dy.x-=round(dy.x);
        vec3 sampleRGB=textureGrad(bank,uv,dx,dy).rgb;
        uv.y=clamp(uv.y,.5,1.);
        float alt=sin(PI*(uv.y-.5));
        // Solve the bake's two-component mixture (density, sunlit fraction)
        // from red and blue. This separates shaded cloud from blue air.
        vec2 air=(vec2(167.,242.)-vec2(128.,41.)*pow(max(alt,0.),.48))/255.;
        vec2 shadow=vec2(142.,201.)/255.-air;
        vec2 slope=vec2(116.,54.)/255.;
        vec2 change=sampleRGB.rb-air;
        float det=shadow.x*slope.y-shadow.y*slope.x;
        float density=(change.x*slope.y-change.y*slope.x)/det;
        float lit=(shadow.x*change.y-shadow.y*change.x)/det;
        float mask=mix(change.x/(1.-air.x),density,.62);
        float shade=mix(sampleRGB.r,lit/max(.10,density),.66);
        return clamp(vec2(mask,shade),0.,1.);
      }

      void main(){
        vec3 dir=normalize(ray);
        vec2 uv=vec2(atan(dir.z,dir.x)*RECIPROCAL_PI2,asin(clamp(dir.y,-1.,1.))*RECIPROCAL_PI)+.5;
        float alt=max(dir.y,0.);
        vec3 base=mix(horizon,sky,1.-exp(-alt*9.2));
        base=mix(base,zenith,smoothstep(.12,.80,alt));
        float solar=distance(dir,sunDir),lunar=distance(dir,moonDir);
        float skyGlow=exp(-solar*solar*2.15);
        float rays=exp(-solar*7.);
        float scattering=sunGlow*(1.-night);
        base+=sunColor*scattering*(.58*skyGlow+1.3*rays);
        base+=vec3(.40,.46,.82)*moonVisible*(.085*exp(-lunar*3.7)+.48*exp(-lunar*14.));
        if(stars>.001 && !capture){
          vec2 field=uv*vec2(272.,136.);
          float lights=starlight(field)+.33*starlight(field*2.+.33);
          base+=vec3(.83,.89,1.)*lights*stars*smoothstep(.025,.24,alt);
        }
        float px=max(.00025,length(fwidth(dir))*.39);
        float sunDisc=1.-smoothstep(.030-px,.030+px,solar);
        base+=sunVisible*sunColor*(24.*sunDisc+1.7*exp(-solar*26.));
        if(moonVisible>.001 && lunar<.085){
          vec3 right=normalize(cross(moonDir,vec3(0.,1.,0.)));
          vec3 up=cross(right,moonDir);
          vec2 xy=vec2(dot(dir,right),dot(dir,up));
          vec3 moonTex=texture2D(face,.5+xy*8.05).rgb;
          float disc=1.-smoothstep(.059-px,.059+px,lunar);
          base=mix(base,moonTex*1.32,moonVisible*disc);
        }

        vec2 drift=uv+vec2(time*.00021,0.);
        vec2 low=bankLayer(drift);
        vec2 high=bankLayer(vec2(uv.x+.39+time*.00008,.521+(uv.y-.5)*1.85));
        vec2 detail=bankLayer(vec2(drift.x*4.-.023,.53+(uv.y-.5)*1.9));
        float contour=low.x*(1.-low.x)*4.;
        low.x=smoothstep(.09,.94,low.x+contour*(detail.x-.36)*.30);
        low.y=smoothstep(.28,.97,low.y+.11*(detail.y-.45));
        float veil=high.x*.22*(1.-smoothstep(.30,.62,alt));
        float cover=smoothstep(.002,.115,alt);
        base=mix(base,brightCloud,veil*cover*(1.-.24*night));
        float silver=(1.-low.x)*low.x*4.;
        vec3 cloud=mix(cloudShade,brightCloud,low.y);
        cloud+=sunColor*scattering*(silver*.86+.32*low.y)*(.34+skyGlow+rays);
        cloud+=moonVisible*vec3(.25,.34,.54)*silver*exp(-lunar*6.);
        base=mix(base,cloud,low.x*cover*(1.-.34*night));
        // The lower hemisphere contributes a subdued ground bounce to PBR
        // surfaces, while the visible floating islands fade into open air.
        if(capture)base=mix(base,vec3(.19,.145,.09)*(1.-.8*night),smoothstep(.0,.17,-dir.y));
        else base*=1.-.18*smoothstep(.0,.65,-dir.y);
        gl_FragColor=vec4(base,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  return {
    material,uniforms,
    setLight(light:ReturnType<typeof daylight>){
      uniforms.sunDir.value.copy(light.sun)
      uniforms.moonDir.value.copy(light.moon)
      uniforms.zenith.value.copy(light.zenith)
      uniforms.sky.value.copy(light.sky)
      uniforms.horizon.value.copy(light.horizon)
      uniforms.brightCloud.value.copy(light.cloud)
      uniforms.cloudShade.value.copy(light.shade)
      uniforms.sunColor.value.copy(light.keyColor)
      uniforms.stars.value=light.stars
      uniforms.night.value=light.night
      uniforms.sunVisible.value=light.sunVisibility
      uniforms.moonVisible.value=light.moonVisibility
      uniforms.sunGlow.value=light.solarGlow
    },
    dispose(){material.dispose();clouds.dispose();moon.dispose()}
  }
}
