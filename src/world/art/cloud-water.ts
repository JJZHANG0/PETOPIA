import * as T from 'three'
import { Workshop, buffered, randomSequence } from './workshop'

export interface WaterShelf {
  x:number; z:number; y:number; width:number; length:number; stream:number; drop:number
}

const tau = Math.PI*2
const weathered = ['#c2b39a','#d0c1a5','#a6a48e','#c4b69c','#b3ac91']

function terrace(w:Workshop,g:T.Group,s:WaterShelf,seed:number,rock:T.Material) {
  const rng=randomSequence(seed), n=72
  const front=s.z,center=front-s.length*.50
  const rim=Array.from({length:n},(_,i)=>{
    const a=tau*i/n,co=Math.cos(a),si=Math.sin(a)
    const nearLip=si>.25 && Math.abs(co)*s.width*.5<s.stream*.59
    const rx=Math.sign(co)*Math.pow(Math.abs(co),.84)
    const rz=Math.sign(si)*Math.pow(Math.abs(si),.76)
    const rough=1+.033*Math.sin(a*5+seed)+.028*Math.cos(a*9)
    return {dx:rx*s.width*.5*rough,dz:nearLip?s.length*.5:rz*s.length*.5*rough, h:nearLip?0:.2*Math.sin(a*4+seed)}
  })
  const bands=[[.0,1],[.07,1.025],[.15,1.00],[.27,1.015],[.34,.986],[.48,.965],[.65,.932],[.76,.925],[1,.84]]
  const depth=s.drop+2.3
  const colors:number[]=[],pos:number[]=[],tex:number[]=[],idx:number[]=[]
  for(const [j,[t,scale]] of bands.entries()) for(let i=0;i<=n;i++){
    const r=rim[i%n],a=i*tau/n
    const striation=.08*Math.sin(a*6+seed+t*2)+.09*Math.sin(a*11+t*.7)
    pos.push(s.x+r.dx*scale,s.y-t*depth+r.h+striation*Math.sin(t*Math.PI),center+r.dz*scale)
    tex.push(i/n*Math.PI*(s.width+s.length)*.5/3.8,-t*depth/3.8)
    const light=.90+.12*rng(),moss=Math.max(0,1-depth*t/(.52+.31*Math.cos(a*7+seed)))
    colors.push(light*(1-.23*moss),light*(1-.14*moss),light*(1-.40*moss))
    if(j&&i){const b=j*(n+1)+i,a=b-n-1;idx.push(a-1,a,b-1,a,b,b-1)}
  }
  const face=new T.Mesh(w.geometry(buffered(pos,idx,colors,tex)),rock)
  face.castShadow=face.receiveShadow=true;g.add(face)
  const top:number[]=[s.x,s.y-.02,center],uv:number[]=[0,0],tri:number[]=[]
  for(const [i,r] of rim.entries()){
    top.push(s.x+r.dx,s.y+r.h,center+r.dz);uv.push(r.dx/2,r.dz/2)
    tri.push(0,1+(i+1)%n,1+i)
  }
  const sod=w.material(w.grass.clone());sod.color.set('#a9b576')
  const skin=new T.Mesh(w.geometry(buffered(top,tri,undefined,uv)),sod)
  skin.receiveShadow=true;g.add(skin)
  const rubble=w.geometry(new T.DodecahedronGeometry(1,1))
  for(let i=0;i<38;i++) {
    const p=rim[Math.floor(rng()*n)],fall=.06+.86*rng(),sz=.16+.39*rng()
    if(p.dz>s.length*.4 && Math.abs(p.dx)<s.stream*.56)continue
    w.put(g,rubble,w.stone,weathered[i%5],[s.x+p.dx*(.975-fall*.13),s.y-fall*depth,center+p.dz*(.975-fall*.13)],
      [sz*(1.2+rng()),sz*.80,sz*(.67+rng())],[rng()*.24,rng()*tau,rng()*.18],false)
  }
  return skin
}

export function poolSection(s:WaterShelf,t:number){
  const z=s.z-s.length+.46+(s.length-.26)*t
  const width=s.stream*(.53+.16*Math.sin(t*Math.PI)+.03*Math.cos(t*tau))
  const cx=s.x+.14*Math.sin(t*tau)
  return {cx,width,z}
}

function pool(w:Workshop,g:T.Group,s:WaterShelf) {
  // Narrow plunge pool opens out towards the next lip, with an irregular waterline.
  const p:number[]=[],uv:number[]=[],i:number[]=[],rows=19,cols=9
  for(let r=0;r<=rows;r++) {
    const {cx,width,z}=poolSection(s,r/rows)
    for(let c=0;c<=cols;c++){
      const u=c/cols, x=cx+(u*2-1)*width
      p.push(x,s.y+.105,z);uv.push(x*.097,z*.097)
      if(c && r){const b=r*(cols+1)+c,a=b-cols-1;i.push(a-1,b-1,a,a,b-1,b)}
    }
  }
  const mesh=new T.Mesh(w.geometry(buffered(p,i,undefined,uv)),w.water)
  mesh.receiveShadow=true;g.add(mesh)
}

function waterfallSkin(w:Workshop) {
  return w.material(new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying vec2 st;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){
      float t=clock*.83;float sway=.021*sin(st.y*5.+t)*sin(st.y*2.);
      float bands=noise(vec2((st.x+sway)*38.,st.y*3.9-t*1.7));
      float strands=noise(vec2((st.x+sway*.55)*139.,st.y*9.-t*4.3));
      float fine=noise(vec2(st.x*252.,st.y*18.-t*8.));
      float foam=smoothstep(.30,.83,bands*.43+strands*.45+fine*.12);
      float edges=smoothstep(0.,.022+bands*.016,min(st.x,1.-st.x));
      float lip=smoothstep(.81,1.,st.y)*.2;float splash=(1.-smoothstep(0.,.17,st.y))*.15;
      vec3 col=mix(vec3(.18,.47,.50),vec3(.90,.985,.98),min(1.,.16+foam*.95+lip+splash));
      gl_FragColor=vec4(col,(.46+.49*foam+lip)*edges);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
}

function veil(w:Workshop,g:T.Group,s:WaterShelf,width:number,offset:number,material:T.Material,seed:number) {
  const p:number[]=[],uv:number[]=[],idx:number[]=[],rows=24,cols=31
  for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
    const t=r/rows,u=c/cols
    const uneven=.11*Math.sin(u*8+seed)+.043*Math.cos(u*31)
    const z=s.z-.36+(1.58+uneven)*Math.sin(t*Math.PI*.5)
    const x=s.x+offset+(u-.5)*width*(1+.127*t)+.055*t*Math.sin(u*32+t*3)
    p.push(x,s.y+.138-t*t*(s.drop+.12)+uneven*.24,z)
    uv.push(u,1-t)
    if(r&&c){const b=r*(cols+1)+c,a=b-cols-1;idx.push(a-1,b-1,a,a,b-1,b)}
  }
  const m=new T.Mesh(w.geometry(buffered(p,idx,undefined,uv)),material)
  m.renderOrder=2;g.add(m)
}

function foamTexture(w:Workshop){
  const c=document.createElement('canvas');c.width=256;c.height=128
  const ctx=c.getContext('2d')!,rng=randomSequence(411)
  for(let i=0;i<2300;i++) {
    const x=rng()*256,y=rng()*128
    const fade=Math.pow(Math.max(0,1-Math.pow((x-128)/128,2)-Math.pow((y-64)/64,2)),.9)
    ctx.strokeStyle='rgba(236,249,239,'+(.15+rng()*.70)*fade+')'
    ctx.lineWidth=.7+rng()*1.7
    ctx.beginPath();ctx.ellipse(x,y,1+rng()*5,1+rng()*2,0,0,Math.PI*(.6+rng()));ctx.stroke()
  }
  const tex=w.texture(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace
  return tex
}

export const waterShelves:WaterShelf[]=[
  {x:17.4,z:-20,y:7.36,width:19,length:12,stream:4.7,drop:2.77},
  {x:17.45,z:-13.6,y:4.59,width:17.6,length:9.5,stream:6.0,drop:2.61},
  {x:17.60,z:-6.8,y:1.98,width:17.0,length:9.1,stream:7.0,drop:2.84},
  {x:17.84,z:.9,y:-.86,width:16.5,length:10.2,stream:7.7,drop:3.54},
  {x:18.08,z:11.5,y:-4.40,width:17.1,length:13.7,stream:8.4,drop:7.6},
]

export function cloudWater(w:Workshop,parent:T.Group,rock:T.Material) {
  const g=w.group('Stepped cascade and lily pools',parent)
  const water=waterfallSkin(w), foam=w.material(new T.MeshBasicMaterial({
    map:foamTexture(w),transparent:true,opacity:.89,depthWrite:false,side:T.DoubleSide,
  }))
  const spray=w.geometry(new T.PlaneGeometry(1,1)),pad=w.geometry(new T.CircleGeometry(.5,22,.09,tau-.23))
  const petal=w.geometry(new T.SphereGeometry(.5,7,4))
  const rng=randomSequence(19412)
  const banks:T.Mesh[]=[]
  waterShelves.forEach((s,j)=>{
    banks.push(terrace(w,g,s,55+j*3,rock));pool(w,g,s)
    if(j%2===0) veil(w,g,s,s.stream,0,water,j)
    else{
      veil(w,g,s,s.stream*.55,-s.stream*.235,water,j)
      veil(w,g,s,s.stream*.38,s.stream*.27,water,j+3)
    }
    if(j>0){
      const upper=waterShelves[j-1]
      const plume=new T.Mesh(spray,foam);plume.rotation.x=-Math.PI/2
      plume.position.set(upper.x,s.y+.13,upper.z+1.59);plume.scale.set(upper.stream*1.28,2.28,1)
      plume.renderOrder=3;g.add(plume)
    }
    const count=j===4?44:8
    for(let k=0;k<count;k++) {
      const side=k%2?1:-1
      const x=s.x+side*s.stream*(.27+rng()*.25),z=s.z-s.length*(.14+.52*rng()),sz=.17+rng()*.34
      w.put(g,pad,w.rough,['#93a666','#6e986e','#97ab73'][k%3],[x,s.y+.125,z],[sz,sz,1],[-Math.PI/2,0,rng()*tau],false)
      if(k%8===2)for(let l=0;l<7;l++){
        const a=l*tau/7
        w.put(g,petal,w.rough,'#ebbfc9',[x+Math.sin(a)*sz*.13,s.y+.17,z+Math.cos(a)*sz*.13],[sz*.15,sz*.10,sz*.33],[.18,a,0],false)
      }
    }
  })
  return {banks,animateWater(time:number){water.uniforms.clock.value=time}}
}
