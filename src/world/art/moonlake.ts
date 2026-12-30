import * as T from 'three'
import { bankHeight as ground, insideManorSlope, manorSite, shore } from '../ground-shapes'
import { Workshop, buffered, randomSequence, type Point } from './workshop'
import { CloudArchitecture } from './cloud-architecture'
import { plazaParts } from './plazaDetails'
import { glowMap, moonWater } from './moonlake-water'
import { moonBoat } from './moonlake-boat'
import { moonManor } from './moonlake-manor'
import { visitorScale } from './visitor-pace'
import { lawnOrigins } from '../places'
import { gardenPlants } from './garden-plants'
import { moonGateLanding, moonGateTop, moonRoadBankHeight, moonWalkRows,
  moonPavilion, moonPavilionApproach, moonRail, arcadeGate, arcadePath, arcadeRim, gardenCap,
  nearMoonWalk, westWalkReplaces, excludeMoonLandscape } from '../moonlake-walk'

const tau=2*Math.PI
const bankUvScale=.30

function banks(w:Workshop,g:T.Group) {
  const angles:number[]=[]
  for(let i=0;i<304;i++){
    const subdivisions=i>=106&&i<=183?4:1
    for(let j=0;j<subdivisions;j++)angles.push((i+j/subdivisions)/304*tau)
  }
  const cols=angles.length
  angles.push(tau)
  const rings=[-4,-3.5,-3,-2.7,-2.4,-2.1,-1.8,-1.55,-1.3,-1,-.75,-.55,-.3,-.05,
    .30,.65,1,1.3,1.65,1.95,2.25,2.55,2.9,3.2,3.5,4.4,5.2,6.15,7.1,9.3,12,15.4,19,23,28]
  const p:number[]=[],uv:number[]=[],idx:number[]=[],c:number[]=[]
  for(const [j,off] of rings.entries())for(let i=0;i<=cols;i++){
    const [x,,z]=shore(angles[i],off)
    const y=moonRoadBankHeight(x,z,ground(x,z,off))
    p.push(x,y,z);uv.push(x*bankUvScale,z*bankUvScale)
    const color=new T.Color(off<0&&y<.5?'#968571':'#869064').multiplyScalar(.91+.08*Math.sin(x*.71+z*.49))
    c.push(color.r,color.g,color.b)
    if(i&&j){const b=j*(cols+1)+i,a=b-cols-1;idx.push(a-1,a,b-1,a,b,b-1)}
  }
  const turf=w.material(w.grass.clone());turf.vertexColors=true;turf.side=T.DoubleSide
  const mesh=new T.Mesh(w.geometry(buffered(p,idx,c,uv)),turf);mesh.receiveShadow=true;g.add(mesh)
  w.put(g,w.box,w.stone,'#bfae90',[-30,1.70,-6],[16.38,.47,16.37])
  const lawn=w.geometry(new T.PlaneGeometry(16.13,16.13)),tc=lawn.getAttribute('uv')
  for(let i=0;i<tc.count;i++)tc.setXY(i,tc.getX(i)*7,tc.getY(i)*7)
  w.put(g,lawn,w.grass,'#9eaa75',[-30,1.947,-6],[1,1,1],[-Math.PI/2,0,0],false)
  lakeWalk(w,g)
  mesh.name='Moonlake bank turf'
  return mesh
}

// A continuous mask follows the existing ground mesh, including steep banks.
// The meadow albedo, blade relief and the other grass materials stay intact.
function blendForestFloor(w:Workshop,material:T.MeshStandardMaterial,
  bushes:{x:number,z:number,r:number}[],mats:{x:number,z:number,size:number}[]){
  const resolution=1024,span=96,step=span/resolution
  const pixels=new Uint8Array(resolution*resolution)
  const [lx,,lz]=lawnOrigins.moonlake
  function stamp(x:number,z:number,r:number,strength:number){
    const cx=(x-2)/step+resolution/2-.5,cz=(z+10)/step+resolution/2-.5
    const extent=Math.ceil(1.25*r/step)
    for(let j=Math.max(0,Math.floor(cz)-extent);j<=Math.min(resolution-1,cz+extent);j++){
      for(let i=Math.max(0,Math.floor(cx)-extent);i<=Math.min(resolution-1,cx+extent);i++){
        const u=(i-cx)*step,v=(j-cz)*step,d=Math.hypot(u,v)
        if(d>=r*1.2)continue
        const px=x+u,pz=z+v
        const edge=1+.11*Math.sin(px*3.7+pz*1.6)+.07*Math.cos(pz*5.3-px*2.1)
        const falloff=1-T.MathUtils.smoothstep(d/r,.08,edge)
        if(!falloff)continue
        const lawn=Math.max(Math.abs(px-lx),Math.abs(pz-lz+8))
        const platform=Math.hypot((px-gardenCap.x)/gardenCap.rx,(pz-gardenCap.z)/gardenCap.rz)
        const fade=T.MathUtils.smoothstep(lawn,8.55,9.65)*T.MathUtils.smoothstep(platform,1.06,1.21)
        const k=j*resolution+i
        // Merge neighbouring roots gradually, limiting darkening in dense beds.
        pixels[k]+=Math.round((255-pixels[k])*strength*falloff*fade)
      }
    }
  }
  for(const b of bushes)stamp(b.x,b.z,.64+b.r*1.55,.72)
  for(const m of mats)stamp(m.x,m.z,.35+m.size*.83,.48)
  const mask=w.texture(new T.DataTexture(pixels,resolution,resolution,T.RedFormat))
  mask.magFilter=T.LinearFilter
  mask.minFilter=T.LinearMipmapLinearFilter
  mask.generateMipmaps=true
  mask.needsUpdate=true
  material.onBeforeCompile=shader=>{
    shader.uniforms.bankRoots={value:mask}
    shader.fragmentShader='uniform sampler2D bankRoots;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec2 rootUV = (vMapUv / ${bankUvScale} - vec2(2., -10.)) / ${span.toFixed(1)} + 0.5;
      float roots = texture2D(bankRoots, rootUV).r;
      diffuseColor.rgb *= mix(vec3(1.), vec3(.65, .79, .69), roots);`)
  }
}

function lakeWalk(w:Workshop,parent:T.Group) {
  const group=w.group('Ring walk and cemetery approaches',parent)
  const stone=w.material(w.stone.clone())
  stone.vertexColors=true
  stone.side=T.DoubleSide
  const p:number[]=[],uv:number[]=[],indices:number[]=[],colors:number[]=[]
  const shades=['#d7c5b5','#cfbbab','#dfccba','#cdbbad'].map(color=>new T.Color(color))
  function face(points:T.Vector3[],color:T.Color) {
    const start=p.length/3
    points.forEach(point=>{
      p.push(point.x,point.y,point.z)
      uv.push(point.x*.8,(point.z+point.y)*.8)
      colors.push(color.r,color.g,color.b)
    })
    indices.push(start,start+1,start+2,start+1,start+3,start+2)
  }
  const wall=new T.Color('#b6a28e')
  for(let i=1;i<moonWalkRows.length;i++){
    const [a,b]=moonWalkRows[i-1],[c,d]=moonWalkRows[i]
    const seam=Math.floor(i/5)
    face([a,b,c,d],shades[(seam*7)%shades.length])
    for(const [start,end] of [[a,c],[b,d]]){
      const lower=(v:T.Vector3)=>new T.Vector3(v.x,.22,v.z)
      face([start,end,lower(start),lower(end)],wall)
    }
  }
  const mesh=new T.Mesh(w.geometry(buffered(p,indices,colors,uv)),stone)
  mesh.name='Moonlake continuous paving'
  mesh.receiveShadow=true
  group.add(mesh)
  const {west,east,north,south,gates}=moonGateLanding
  const sections=[north,...gates.flatMap(z=>[z-.8,z+.8]),south]
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i]
    w.put(group,w.box,w.stone,i%2?'#cdbbad':'#e1ceba',[(west+east)/2,moonGateTop-.25,(a+b)/2],
      [east-west,.5,b-a])
  }
  const rail=new CloudArchitecture(w,group)
  rail.group.name='Continuous quay balustrade'
  for(let i=1;i<moonRail.length;i++){
    if(i===arcadeGate+1)continue
    rail.railing(moonRail[i-1].toArray(),moonRail[i].toArray(),i>1&&i!==arcadeGate+2)
  }
  p.length=uv.length=indices.length=colors.length=0
  for(const rows of [arcadePath,arcadeRim])for(let i=1;i<rows.length;i++){
    const [a,b]=rows[i-1],[c,d]=rows[i]
    face([a,b,c,d],shades[Math.floor((i-1)/3)%shades.length])
    if(rows===arcadeRim&&(i===1||i===rows.length-1)){
      const [u,v]=i===1?[a,b]:[c,d]
      face([u,v,new T.Vector3(u.x,.45,u.z),new T.Vector3(v.x,.45,v.z)],wall)
    }
    for(const [start,end] of [[a,c],[b,d]]){
      const lower=(v:T.Vector3)=>new T.Vector3(v.x,.45,v.z)
      face([start,end,lower(start),lower(end)],wall)
    }
  }
  const path=new T.Mesh(w.geometry(buffered(p,indices,colors,uv)),stone)
  path.name='Wisteria garden path'
  path.receiveShadow=true
  group.add(path)
}

function ridges(w:Workshop,g:T.Group) {
  for(let layer=0;layer<2;layer++) {
    const p:number[]=[],c:number[]=[],idx:number[]=[],n=196
    for(let j=0;j<5;j++)for(let i=0;i<=n;i++){
      const a=i/n*tau,d=48+layer*25+j*4.2
      const crags=5+2.5*Math.sin(a*9+layer)+2.1*Math.cos(a*14+.4)+Math.sin(a*31+layer)*1.1
      const h=[.7,2.9,crags+2.6,crags+4.1+layer*1.5,.5][j]
      p.push(Math.cos(a)*d,h,-10+Math.sin(a)*d)
      const col=new T.Color(layer?'#777b98':'#5e706d').multiplyScalar(.84+.11*Math.sin(a*17+j*.78))
      c.push(col.r,col.g,col.b)
      if(i&&j){const b=j*(n+1)+i,prev=b-n-1;idx.push(prev-1,prev,b-1,prev,b,b-1)}
    }
    const mat=w.material(new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}))
    g.add(new T.Mesh(w.geometry(buffered(p,idx,c)),mat))
  }
}

function bankSampler(turf:T.Mesh){
  // Bin the bank triangles once during construction. Grounding each blade
  // against the entire shoreline would scan tens of millions of triangles.
  const vertices=turf.geometry.getAttribute('position'),indices=turf.geometry.getIndex()!
  const bins=new Map<string,number[]>()
  const cell=(v:number)=>Math.floor(v/2)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3()
  function triangle(i:number){
    a.fromBufferAttribute(vertices,indices.getX(i))
    b.fromBufferAttribute(vertices,indices.getX(i+1))
    c.fromBufferAttribute(vertices,indices.getX(i+2))
  }
  for(let i=0;i<indices.count;i+=3){
    triangle(i)
    for(let u=cell(Math.min(a.x,b.x,c.x));u<=cell(Math.max(a.x,b.x,c.x));u++){
      for(let v=cell(Math.min(a.z,b.z,c.z));v<=cell(Math.max(a.z,b.z,c.z));v++){
        const key=u+','+v
        if(!bins.has(key))bins.set(key,[])
        bins.get(key)!.push(i)
      }
    }
  }
  const bankRay=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
  function groundOnBank(x:number,z:number){
    bankRay.origin.set(x,20,z)
    let top=-Infinity
    for(const i of bins.get(cell(x)+','+cell(z))??[]){
      triangle(i)
      if(bankRay.intersectTriangle(a,b,c,false,hit))top=Math.max(top,hit.y)
    }
    return top===-Infinity?undefined:top
  }
  return groundOnBank
}

export function buildMoonlake(w:Workshop,parent:T.Group,changed:()=>void) {
  const g=w.group('Moonlake · the lantern garden',parent)
  const landscape=w.group('Lake shores and garden path',g)
  const turf=banks(w,landscape)
  ridges(w,landscape)
  // Two standing visitors. Keep the original foot, glass and roof proportions.
  const lampScale=.74
  const shaftExtension=2*1.56*visitorScale/lampScale-(2.12+.455+.424)
  const parts=plazaParts(w,shaftExtension)
  const garden=gardenPlants(w,g,513,excludeMoonLandscape)
  const groundOnBank=bankSampler(turf)
  const [moorX,,moorZ]=shore(1.856,-.06)
  const bankY=groundOnBank(moorX,moorZ)!
  // Sink the foot into the sloping strip of earth between the water and paving.
  const post=w.group('Shore mooring post',g)
  post.position.set(moorX,bankY,moorZ)
  w.put(post,w.tube,w.brass,'#7e6040',[0,.12,0],[.22,.60,.22])
  w.put(post,w.orb,w.brass,'#b1996b',[0,.43,0],[.31,.14,.31])
  const boat=moonBoat(w,g,parts,[moorX,bankY+.31,moorZ])
  const animateWater=moonWater(w,g,boat.group)
  moonManor(w,g)
  const balcony=new CloudArchitecture(w,g)

  const spit=w.geometry(new T.CylinderGeometry(1,1.12,.88,72))
  w.put(g,spit,w.stone,'#bbad97',[-15.25,-.03,3.50],[6.64,1.04,8.35])
  const cap=w.group('Arcade lawn',g)
  w.put(cap,w.disc,w.grass,'#89965e',[gardenCap.x,.425,gardenCap.z],[2*gardenCap.rx,.10,2*gardenCap.rz])
  const rim=(angle:number):Point=>[-15.25+6.04*Math.cos(angle),.475,3.50+7.73*Math.sin(angle)]
  // One spring line lets adjacent arches share a capital. Shorter spans
  // lower the crowns as the arcade turns away from the quay.
  const columns=[.57,0,-.50,-.94,-1.32].map(rim)
  balcony.arcade(columns,2.65,.48,'Wisteria arcade')
  for(let i=1;i<columns.length;i++){
    const [x,y,z]=columns[i-1],end=columns[i]
    garden.add('moon-wisteria',x,y,z,.90,Math.atan2(z-end[2],end[0]-x))
  }

  // Broad drifts behind the path, tapering to low pockets at the entrance.
  const bedding=randomSequence(701)
  type GardenKind=Parameters<typeof garden.add>[0]
  function drift(kind:GardenKind,x:number,z:number,height:number,n=1,spread=0,angle=0){
    for(let i=0;i<n;i++){
      const phase=i*2.4,r=spread*Math.sqrt(i/n)
      const u=r*Math.cos(phase),v=.66*r*Math.sin(phase)
      garden.add(kind,x+u*Math.cos(angle)-v*Math.sin(angle),.465,z+u*Math.sin(angle)+v*Math.cos(angle),
        height*(.91+.18*bedding()),bedding()*tau)
    }
  }
  for(const [x,z,h] of [[-16.24,.04,1.28],[-15.56,-.69,.86],[-16.46,1.32,.72],
    [-15.64,3.56,.88],[-15.65,4.43,.52],[-12.74,1.43,.56],[-12.09,6.68,.46],
    [-16.24,2.95,.75],[-16.56,1.01,.64],[-15.11,4.53,.45],[-15.53,5.33,.41],
    [-14.53,2.39,.53],[-14.14,2.17,.35],[-15.95,-1.36,.59],[-15.39,-1.7,.42],
    [-12.42,7.42,.39],[-12.17,5.69,.36]])
    garden.add('botanical/boxwood',x,.465,z,h)
  for(const [x,z,h] of [[-15.25,.23,1.22],[-14.08,.6,.93],[-15.74,2.76,1.06],
    [-12.23,6.16,.66]])drift('pink',x,z,h,3,.51)
  for(const [x,z,h,a] of [[-16.38,2.12,.96,1],[-14.64,-.92,.9,.3],
    [-13.39,1.16,.71,.52],[-15.18,3.93,.61,1],[-11.82,5.37,.48,1.3]]){
    drift('botanical/astilbe',x,z,h,7,.59,a)
    drift('botanical/maidenhair',x-.23,z+.32,.37,5,.52,a)
  }
  for(const [x,z,h,a] of [[-14.48,1.63,1.14,.24],[-15.08,3.17,1,1.4],
    [-15.8,4.96,.83,.9],[-12.59,6.63,.81,1],[-13.68,-.12,.98,.5]]){
    drift('lavender',x,z,h,9,.58,a)
    drift('botanical/heuchera',x+.12,z+.43,.39,4,.43,a)
  }
  drift('botanical/spirea',-15.58,1.54,.87,3,.65)
  drift('botanical/spirea',-13.56,1.91,.49,3,.43)
  drift('botanical/spirea',-12.23,7.19,.44,3,.45)
  for(const [x,z,a] of [[-16.21,-.78,1.2],[-16.41,2.58,1.4],[-15.28,4.83,1],
    [-14.79,2.42,.2],[-12.62,7.14,1.1],[-15.01,-1.49,.1]]){
    drift('botanical/heuchera',x,z,.43,6,.55,a)
    drift('botanical/maidenhair',x+.18,z+.24,.32,6,.56,a)
  }
  // The principal rotunda stands on a planted promontory opposite the quay.
  const east=w.group('Pavilion promontory',g)
  const baseRock=w.geometry(new T.CylinderGeometry(1,1.08,.96,60))
  w.put(east,baseRock,w.stone,'#bdad98',[18.7,-.08,-17.0],[5.2,.93,4.15])
  w.put(east,w.disc,w.grass,'#91a273',[18.7,.395,-17.0],[10.48,.08,8.36])
  const [a,b,c,d]=moonPavilionApproach
  const ramp=w.group('East pavilion approach',east)
  const stone=w.material(w.stone.clone());stone.side=T.DoubleSide;stone.color.set('#d7c5b5')
  const deck=new T.Mesh(w.geometry(buffered([a,b,c,d].flatMap(v=>v.toArray()),[0,1,2,1,3,2],
    undefined,[0,0,0,1,4,0,4,1])),stone)
  deck.name='Pavilion ramp paving'
  deck.receiveShadow=true
  ramp.add(deck)
  for(const [start,end] of [[a,c],[b,d]]){
    const below=(p:T.Vector3)=>[p.x,.14,p.z]
    const face=new T.Mesh(w.geometry(buffered([...start.toArray(),...end.toArray(),...below(start),...below(end)],
      [0,1,2,1,3,2],undefined,[0,1,4,1,0,0,4,0])),stone)
    ramp.add(face)
  }
  const temple=new CloudArchitecture(w,east)
  temple.group.position.set(moonPavilion.x,moonPavilion.y,moonPavilion.z)
  temple.group.scale.setScalar(moonPavilion.scale);temple.rotunda(0,0,0)
  const bulb=w.material(new T.MeshBasicMaterial({color:0xffce83,toneMapped:false}))
  const halos=w.material(new T.SpriteMaterial({map:glowMap(w),color:0xffcf90,transparent:true,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending}))
  const addHalo=(x:number,y:number,z:number,scale:number,group:T.Group=g)=>{
    const sprite=new T.Sprite(halos);sprite.position.set(x,y,z);sprite.scale.set(scale,scale,1);group.add(sprite)
  }
  {
    const {x,y,z}=moonPavilion,s=1
    w.put(g,w.orb,bulb,'#fff3d8',[x,y+2.1*s,z],[.34*s,.60*s,.34*s])
    addHalo(x,y+2.1*s,z,3.3*s)
    const light=new T.PointLight(0xffc376,72*s,12*s,2)
    light.position.set(x,y+2.25*s,z);g.add(light)
  }

  const lampBase=w.group('Lakeside lantern posts',g)
  const lamps:{x:number,z:number}[]=[]
  function shoreLamp(a:number,s:number){
    const [x,,z]=shore(a,4.45)
    if(nearMoonWalk(x,z,.55))return
    let y=Infinity
    for(let i=0;i<=24;i++){
      const angle=i*tau/24,r=i===24?0:.22*s
      const bank=groundOnBank(x+r*Math.cos(angle),z+r*Math.sin(angle))
      if(bank===undefined)return
      y=Math.min(y,bank)
    }
    const base=w.group('Landward lantern',lampBase)
    base.position.set(x,y,z)
    parts.lamp(base,0,0,s)
    lamps.push({x,z})
    addHalo(x,y+(2.43+shaftExtension)*s,z,2.3*s)
  }
  for(let i=0;i<36;i++){
    const a=(i+.30)/36*tau
    // End the regular row before the west terrace approach.
    if(westWalkReplaces(a)||i===12)continue
    shoreLamp(a,lampScale)
  }
  addHalo(.52,.58,7.28,1.2)
  // The quay, its mooring ring and the rowboat occupy the middle of this bay.
  // Keep the pads on the water side and the red flowers on the sloping shelf
  // below the curb. None of the clumps occupy the four courses of paving.
  for(const [i,a] of [1.19,1.46,1.72,1.95,2.82,4.94].entries()){
    const [x,,z]=shore(a,-2.34)
    garden.add(i%2?'botanical/white-lily':'botanical/pink-lily',x,0,z,1.32)
    for(const sign of [-1,1]){
      const [u,,v]=shore(a+sign*.052,-2.17+sign*.41)
      garden.add('botanical/pads',u,0,v,sign>0?.84:1.08)
    }
  }
  for(const a of [1.24,1.54,1.99,2.86,4.97]){
    for(const [da,h] of [[-.017,.85],[.012,1.21]]){
      const [x,,z]=shore(a+da,-.32)
      garden.add('botanical/canna',x,ground(x,z,-.32)-.035,z,h)
    }
  }
  // Retain the pavilion's earlier size and rotation sequences.
  const pavilionSize=randomSequence(4139502645),pavilionYaw=randomSequence(3628906113)
  for(let j=0;j<24;j++){
    const a=j*tau/24
    const x=18.7+4.45*Math.cos(a),z=-17+3.39*Math.sin(a),size=.9+pavilionSize()*.36
    if(x>=moonPavilionApproach[0].x-.4&&Math.abs(z-moonPavilion.z)<1.45)continue
    const bloom=j%3!==1
    garden.add(bloom?'moon-azalea':'moon-abelia',x,.44,z,size*(bloom?.45:.38),pavilionYaw()*tau)
  }
  const planted:{x:number,z:number,spacing:number,kind:GardenKind}[]=[]
  const rng=randomSequence(1742701185)
  const [lawnX,,lawnZ]=lawnOrigins.moonlake
  // Muted greens in shade, lighter tips at the meadow edge. Use continuous
  // variation across each stand rather than independent per-leaf noise.
  function bankTone(kind:GardenKind,x:number,z:number){
    const light=.5+.25*Math.cos(.56*x+.17*z)+.25*Math.sin(.74*z-.21*x)
    if(kind==='moon-cherry'||kind==='moon-ginkgo'||kind==='maple'||kind==='pink')
      return new T.Color(.99,.97,.98)
    if(kind==='moon-camellia'||kind==='moon-abelia'||kind==='botanical/heuchera')
      return new T.Color(.94,.96,.99)
    if(kind==='botanical/grass'||kind==='botanical/maidenhair'||kind==='botanical/boxwood')
      return new T.Color(.72+.2*light,.83+.14*light,.94+.06*light)
    return new T.Color(.85+.09*light,.91+.08*light,.99)
  }
  function clearBank(x:number,z:number,r:number){
    if(Math.abs(x-lawnX)<8.6+r&&Math.abs(z-lawnZ+8)<8.6+r)return false
    if(insideManorSlope(x,z,r)||excludeMoonLandscape(x,z)||nearMoonWalk(x,z,r+.25))return false
    return !lamps.some(p=>Math.hypot(x-p.x,z-p.z)<r+.85)
  }
  function tree(kind:GardenKind,angle:number,offset:number,height:number,unit:number,spacing:number){
    const crown=height*(kind==='moon-juniper'?.22:kind==='moon-cherry'?.39:kind==='moon-ginkgo'?.53:.67)
    for(const shift of [0,1,2,3]){
      const [x,,z]=shore(angle,offset+shift)
      if(!clearBank(x,z,Math.max(crown,spacing)))continue
      if(Math.abs(x-manorSite.x)<6&&z>manorSite.z&&z<manorSite.z+13)continue
      if(planted.some(p=>Math.hypot(x-p.x,z-p.z)<spacing+p.spacing))continue
      plantTree(kind,x,z,height,unit,spacing)
      return
    }
  }
  function plantTree(kind:Parameters<typeof garden.add>[0],x:number,z:number,height:number,unit:number,spacing:number){
    // Sample the actual bank triangles at the trunk and around the root flare.
    // The ring walk ends before offset 2.9. All tree anchors start at 5.4 or farther inland.
    const radius=Math.min(.34,height*.065)
    let groundY=Infinity
    for(const [dx,dz] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]]){
      const y=groundOnBank(x+dx,z+dz)
      if(y===undefined)return
      groundY=Math.min(groundY,y)
    }
    if((groundOnBank(x,z)??Infinity)-groundY>.4)return
    garden.add(kind,x,groundY-.03,z,height/unit,rng()*tau,bankTone(kind,x,z))
    planted.push({x,z,spacing,kind})
  }
  // Keep the approved cemetery flower rotations independent of roadside planting.
  garden.lawn(lawnOrigins.moonlake,true,{
    hedge:'botanical/boxwood',flowers:['moon-azalea','moon-camellia'],flowerScale:.32,flowerSeed:1773028303,
  })
  // Local heights in the source assets, then the desired mature height range.
  const canopy={
    willow:['moon-willow',6,5.8,7.2], elm:['botanical/zelkova',1,4.5,7.4],
    cherry:['moon-cherry',5,5,7], maple:['maple',4,4,5.6],
    gold:['moon-ginkgo',6,5.2,7.6], pine:['moon-juniper',5,7,11],
    green:['moon-evergreen',5,4.5,6.9],
  } as const
  type Species=keyof typeof canopy
  // Irregular stands around the east bay, southern arrival and cemetery flanks.
  // Keep the middle of the manor approach and the two gates clear.
  const stands:[number,number,Species[]][]=[
    [.06,8,['willow','elm','elm']], [.55,8,['elm','elm','green','elm','pine']],
    [.98,9,['maple','elm','maple']], [1.38,8,['elm','green','pine','elm']],
    [1.72,8,['cherry','cherry','cherry']], [2.06,9,['willow','cherry']],
    [2.32,8,['gold','gold','gold','gold']], [3.64,9,['gold','gold','gold','gold']],
    [3.91,8,['pine','pine','pine','green']], [4.5,8,['pine','pine','elm','pine']],
    [4.89,10,['green','pine','elm','pine','pine']], [5.32,8,['elm','maple','elm']],
    [5.78,8,['elm','pine','elm','willow']],
  ]
  function grow(species:Species,a:number,off:number){
    const [kind,unit,min,max]=canopy[species]
    tree(kind,a,off,min+(max-min)*rng(),unit,species==='pine'?1.48:1.82)
  }
  for(const [angle,depth,mix] of stands){
    const side=rng()<.5?-1:1
    for(const [j,species] of mix.entries()){
      const phase=j*2.4+angle,r=3.8*Math.sqrt(j)
      grow(species,angle+side*r*Math.sin(phase)/32,depth+r*(.55+.55*Math.cos(phase)))
    }
  }
  for(let j=0;j<42;j++){
    const a=Math.PI+Math.PI*(j+rng()*.6)/42
    grow(j%4===0?'pine':j%4===2?'elm':'green',a,14+rng()*6)
  }

  // Each thicket starts beside a real trunk. Grow outward in overlapping lobes
  // with a tall core and low satellites, leaving unplanted gaps between stands.
  const understory=randomSequence(8104)
  const bushes:{x:number,z:number,h:number,r:number}[]=[]
  const shrubs:{x:number,z:number,r:number}[]=[]
  function patchPlant(kind:GardenKind,x:number,z:number,h:number,unit:number,r:number){
    if(!clearBank(x,z,r)||planted.some(p=>Math.hypot(x-p.x,z-p.z)<.33+r*.48))return false
    if(shrubs.some(p=>Math.hypot(x-p.x,z-p.z)<(r+p.r)*.65))return false
    const y=groundOnBank(x,z)
    if(y===undefined)return false
    const yaw=understory()*tau
    // Thin only the outer fringe of southern groundcover. Keep the candidate
    // spacing and seed sequence stable for subsequent beds on the north bank.
    const groundcover=kind==='botanical/grass'||kind==='botanical/heuchera'||kind==='botanical/maidenhair'
    const isolated=z> -10&&groundcover&&
      !planted.some(p=>Math.hypot(x-p.x,z-p.z)<.94)&&
      !shrubs.some(p=>p.r>.29&&Math.hypot(x-p.x,z-p.z)<p.r+.48)
    if(!isolated&&kind!=='botanical/grass'){
      if(!groundcover)bushes.push({x,z,h,r})
      garden.add(kind,x,y-Math.min(.08,h*.09),z,h/unit,yaw,bankTone(kind,x,z))
    }
    shrubs.push({x,z,r})
    return true
  }
  const centers:{x:number,z:number}[]=[]
  for(const {x,z,kind} of planted){
    if(!nearMoonWalk(x,z,9)||centers.some(c=>Math.hypot(c.x-x,c.z-z)<5.5))continue
    const heading=Math.atan2(-10-z,2-x)+(understory()-.5)*1.5
    const cx=x+2.25*Math.cos(heading),cz=z+2.25*Math.sin(heading)
    centers.push({x:cx,z:cz})
    const pink=kind==='moon-cherry'||kind==='maple'
    const shade=kind==='moon-juniper'||kind==='moon-evergreen'
    const count=9+Math.floor(understory()*11)
    const start=shrubs.length
    for(let j=0;j<count*4&&shrubs.length-start<count;j++){
      const a=understory()*tau,t=Math.sqrt(understory())
      const lobe=1+.28*Math.sin(3*a+heading)
      const u=Math.cos(a)*t*lobe*2.45,v=Math.sin(a)*t*lobe*1.68
      const px=cx+u*Math.sin(heading)+v*Math.cos(heading)
      const pz=cz-u*Math.cos(heading)+v*Math.sin(heading)
      const h=(.56+(1-t)*1.12)*(shade?1.17:1)*(.87+understory()*.28)
      if(t<.5||understory()<.21)patchPlant('moon-camellia',px,pz,h,1.6,h*.49)
      else if(pink)patchPlant('pink',px,pz,h,1.1,h*.53)
      else if(shade)patchPlant('botanical/boxwood',px,pz,h,1,h*.58)
      else patchPlant('moon-abelia',px,pz,h,1.4,h*.56)
    }
    const anchors=shrubs.slice(start)
    if(!anchors.length)continue
    for(let j=0;j<4;j++){
      const base=j===0?{x,z}:anchors[Math.floor(understory()*anchors.length)]
      const a=understory()*tau
      for(let k=0;k<8;k++){
        const r=.38+understory()*.85,b=a+understory()*1.9
        const h=.25+understory()*.29
        const low=j===2?'botanical/grass':j===3&&pink?'botanical/heuchera':'botanical/maidenhair'
        patchPlant(low,base.x+r*Math.cos(b),base.z+r*Math.sin(b),h,1,h*.52)
      }
    }
  }
  // Recess the southern skyline behind the flowering trees. Separate clumps
  // leave sightlines between them and keep new trunks clear of the front beds.
  const south=randomSequence(9157)
  const backdrop:[number,number,Species[]][]=[
    [.26,15,['elm','pine','green']], [.55,17,['pine','green','pine','elm']],
    [.91,14,['green','elm','pine']], [1.22,16,['elm','pine','green']],
    [1.55,15,['pine','elm','green','pine']], [1.88,17,['green','pine','elm','pine']],
    [2.21,14,['elm','green','pine']], [2.46,17,['pine','green','elm']],
  ]
  for(const [angle,depth,mix] of backdrop){
    for(const [j,species] of mix.entries()){
      const [kind,unit]=canopy[species]
      const a=angle+[0,-.096,.091,.018][j]+(south()-.5)*.028
      const off=depth+[0,2.2,1.4,4.6][j]
      const h=species==='pine'?8.2+south()*2.7:5.9+south()*1.6
      tree(kind,a,off,h,unit,species==='pine'?1.55:1.95)
    }
  }
  // Evergreen shoulders on the landward side of the blossom groups.
  for(const {x,z,kind} of planted){
    if(kind!=='moon-cherry')continue
    const out=Math.atan2(z+10,x-2)
    for(let i=0;i<15;i++){
      const angle=out+(south()-.5)*2.6,d=1.15+south()*2.05
      const px=x+d*Math.cos(angle),pz=z+d*Math.sin(angle)
      const h=1.65-(d-1.15)*.42+south()*.19
      if(i%3===0)patchPlant('moon-camellia',px,pz,h,1.6,h*.49)
      else patchPlant('botanical/boxwood',px,pz,h,1,h*.58)
    }
  }
  // Break up the forest floor with short, branching drifts. Work from the
  // trunks and outer shrubs towards the light, never from a road interval.
  const detail=randomSequence(9641)
  const pockets:{x:number,z:number}[]=[]
  const tufts:{x:number,z:number,h:number,kind:GardenKind,yaw:number}[]=[]
  function nearPlatform(x:number,z:number,pad:number){
    return ((x-gardenCap.x)/(gardenCap.rx+pad))**2+((z-gardenCap.z)/(gardenCap.rz+pad))**2<1
  }
  function floorPocket(x:number,z:number,axis:number,shade:boolean){
    if(!clearBank(x,z,.46)||pockets.some(p=>Math.hypot(x-p.x,z-p.z)<2.15))return
    if(nearPlatform(x,z,1))return
    const span=.75+detail()*1.04,depth=.41+detail()*.48
    const count=Math.round(14*span*depth+7)
    const before=tufts.length
    const bend=detail()-.5
    for(let i=0;i<count*2&&tufts.length-before<count;i++){
      const angle=detail()*tau,t=Math.sqrt(detail())
      const u=span*t*Math.cos(angle),v=depth*t*Math.sin(angle)+bend*u*u
      const px=x+u*Math.cos(axis)-v*Math.sin(axis),pz=z+u*Math.sin(axis)+v*Math.cos(axis)
      const fern=shade&&t<.67&&detail()<.36
      const h=(fern?.48:.32)*(1-.51*t)*(.84+.43*detail())
      const r=h*.59
      if(tufts.some(p=>Math.hypot(px-p.x,pz-p.z)<.17)||
        planted.some(p=>Math.hypot(px-p.x,pz-p.z)<.42)||
        shrubs.some(p=>Math.hypot(px-p.x,pz-p.z)<p.r*.8+.08)||
        !clearBank(px,pz,r+.24))continue
      const kind=fern?'botanical/maidenhair':'botanical/grass'
      tufts.push({x:px,z:pz,h,kind,yaw:axis+detail()*tau})
    }
    if(tufts.length>before)pockets.push({x,z})
  }
  for(const {x,z} of planted){
    if(!nearMoonWalk(x,z,10)||detail()<.24)continue
    const a=detail()*tau
    floorPocket(x+Math.cos(a),z+Math.sin(a),a+Math.PI/2,true)
  }
  for(const {x,z,r} of shrubs){
    if(r<.36||detail()>.27)continue
    const a=Math.atan2(-10-z,2-x)+detail()*2-1
    floorPocket(x+(r+.63)*Math.cos(a),z+(r+.63)*Math.sin(a),a+1.1+detail(),false)
  }
  const fringe=tufts.filter(p=>!nearPlatform(p.x,p.z,p.h*.6+.35))
  for(const tuft of fringe){
    const {x,z,h,kind,yaw}=tuft
    if(!fringe.some(p=>p!==tuft&&Math.hypot(x-p.x,z-p.z)<.85))continue
    // Preserve the original neighbour test and fern sequence only.
    if(kind==='botanical/grass')continue
    const y=groundOnBank(x,z)
    if(y!==undefined)garden.add(kind,x,y-.023,z,h,yaw,bankTone(kind,x,z))
  }
  // Start beneath the visible side of each shrub. Extend along exposed
  // flanks only after the road-facing roots have first choice of coverage.
  const meadow=randomSequence(26019)
  const mats:{x:number,z:number,size:number}[]=[]
  const blades:{x:number,z:number}[]=[]
  function grassBelow(plants:typeof bushes){
    const fronts=plants.map(b=>{
      let distance=Infinity,heading=0
      for(const [edge] of moonWalkRows){
        const d=Math.hypot(edge.x-b.x,edge.z-b.z)
        if(d<distance){
          distance=d
          heading=Math.atan2(edge.z-b.z,edge.x-b.x)
        }
      }
      return {...b,heading:heading+(meadow()-.5)*.74,side:meadow()<.5?-1:1}
    })
    for(const pass of [0,1,-1,2])for(const bush of fronts){
      const infill=pass===2
      if(infill&&mats.some(m=>Math.hypot(m.x-bush.x,m.z-bush.z)<.65))continue
      if(pass===-1&&bush.h<1)continue
      const yaw=infill?bush.heading:bush.heading+pass*bush.side*(1.06+.56*meadow())
      const reach=infill?.12:Math.min(.63,bush.r*(pass===0?.62:.96))
      const x=bush.x+reach*Math.cos(yaw),z=bush.z+reach*Math.sin(yaw)
      if(Math.abs(pass)===1&&bushes.some(b=>b!==bush&&Math.hypot(x-b.x,z-b.z)<b.r*.88))continue
      const size=infill?.76:Math.min(1.25,.68+.36*bush.h+meadow()*.19)
      const radius=.66*size
      if(mats.some(m=>Math.hypot(m.x-x,m.z-z)<.275*(m.size+size)))continue
      if(nearPlatform(x,z,radius+.45)||!clearBank(x,z,radius+.24))continue
      const y=groundOnBank(x,z)
      if(y===undefined)continue
      const d=size*.34
      const dx=((groundOnBank(x+d,z)??y)-(groundOnBank(x-d,z)??y))/(2*d)
      const dz=((groundOnBank(x,z+d)??y)-(groundOnBank(x,z-d)??y))/(2*d)
      let error=0
      for(let j=0;j<12;j++){
        const u=.56*size*Math.cos(j*tau/12),v=.56*size*Math.sin(j*tau/12)
        error=Math.max(error,Math.abs((groundOnBank(x+u,z+v)??Infinity)-y-u*dx-v*dz))
      }
      if(error>.034)continue
      mats.push({x,z,size})
      const tone=bankTone('botanical/grass',x,z)
      garden.sward(x,y-.009-error*.5,z,size,yaw,tone,dx,dz)
      // A low broken arc masks the stems without overtopping the flowers.
      const height=Math.min(.54,bush.h*(.38+.15*meadow()))
      const count=4+Math.floor(meadow()*4)
      for(let j=0;j<count;j++){
        const t=2*(j+meadow())/count-1,a=yaw+t*.72
        const d=Math.min(.78,bush.r*(.68+.32*meadow())+.04)
        const px=bush.x+Math.cos(a)*d,pz=bush.z+Math.sin(a)*d
        const scale=height*(1-.34*Math.abs(t))*(.86+.22*meadow())
        if(Math.hypot(px-x,pz-z)>Math.min(.5,.47*size)||blades.some(b=>Math.hypot(px-b.x,pz-b.z)<.12))continue
        if(planted.some(p=>Math.hypot(px-p.x,pz-p.z)<.35)||
          bushes.some(b=>b!==bush&&Math.hypot(px-b.x,pz-b.z)<b.r*.48))continue
        const root=groundOnBank(px,pz)
        if(root===undefined)continue
        garden.add('botanical/grass',px,root-.018,pz,scale,a+meadow()*tau,tone)
        blades.push({x:px,z:pz})
      }
    }
  }
  grassBelow(bushes)
  // Frame the three inland edges. Leave the gate axes, sign and lake view open.
  const perimeter:[Species,number,number,number][]=[
    ['elm',-23.6,-17.6,4.8],['pine',-27.6,-21.8,8.6],['gold',-29.8,-18.1,5.7],
    ['pine',-35.7,-16.9,7.9],['elm',-37.5,-20.4,5.2],
    ['gold',-42,-15.3,6.1],['pine',-40.4,-6,8.4],['elm',-43.5,-3.2,5.4],
    ['pine',-40.8,.6,7.6],['gold',-42.1,5.5,6.3],
    ['elm',-36.1,5.9,5.1],['pine',-33.5,9,8.1],['gold',-29.8,5.7,5.8],
    ['elm',-24.5,6.1,5.3],['pine',-22.7,9.5,7.8],
  ]
  const firstTree=planted.length,firstBush=bushes.length
  for(const [species,x,z,h] of perimeter){
    const [kind,unit]=canopy[species]
    const radius=h*(species==='pine'?.22:species==='gold'?.52:.59)
    if(!clearBank(x,z,radius)||planted.some(p=>Math.hypot(x-p.x,z-p.z)<1.55+p.spacing))continue
    plantTree(kind,x,z,h,unit,1.55)
  }
  // Plant only under successfully grounded trees, in uneven crescents on
  // the lawn-facing side. Leave the extensions of the gate paths open.
  const edgePlants=randomSequence(7127)
  for(const tree of planted.slice(firstTree)){
    const facing=Math.atan2(lawnZ-8-tree.z,lawnX-tree.x)+(edgePlants()-.5)*1.35
    const count=4+Math.floor(edgePlants()*4),start=bushes.length
    const pine=tree.kind==='moon-juniper'
    for(let i=0;i<24&&bushes.length-start<count;i++){
      const a=facing+(edgePlants()-.5)*4.2,d=.76+edgePlants()*1.18
      const x=tree.x+d*Math.cos(a),z=tree.z+d*Math.sin(a)
      const h=(1.34-.35*d)*(.84+.34*edgePlants())
      if(i%3===1)patchPlant('moon-camellia',x,z,h,1.6,h*.49)
      else if(pine)patchPlant('botanical/boxwood',x,z,h,1,h*.58)
      else patchPlant('moon-abelia',x,z,h,1.4,h*.56)
    }
    const anchors=bushes.slice(start)
    for(const base of [tree,...anchors.slice(0,3)]){
      const angle=facing+edgePlants()*Math.PI
      for(let i=0;i<6;i++){
        const a=angle+edgePlants()*2.1,d=.46+edgePlants()*.57
        const h=.26+edgePlants()*.28
        patchPlant('botanical/maidenhair',base.x+d*Math.cos(a),base.z+d*Math.sin(a),h,1,h*.52)
      }
    }
  }
  grassBelow(bushes.slice(firstBush))
  blendForestFloor(w,turf.material,bushes,mats)
  garden.finish(changed)
  // Warm translucent paper around a glowing candle, with an open bottom and wire rim.
  const paper=w.material(new T.MeshStandardMaterial({color:0xffb275,emissive:0xff8732,emissiveIntensity:.71,roughness:.91,side:T.DoubleSide}))
  const shade=w.geometry(new T.LatheGeometry([[.21,0],[.28,.08],[.41,.70],[.38,.82],[.25,.89]]
    .map(([r,y])=>new T.Vector2(r,y)),12))
  const lanterns:T.Group[]=[]
  for(const [x,y,z,s] of [[-.9,7.9,-9.5,.75],[9.9,9.1,-14.8,1.05],[-7.4,8.2,-17.5,.62],[3.5,7.0,-31,.56],[25,12,-41,.61]]){
    const lamp=w.group('Floating paper lantern',g);lamp.position.set(x,y,z);lamp.scale.setScalar(s)
    w.put(lamp,shade,paper,'#ffdfa6',[0,0,0],[1,1,1])
    w.put(lamp,w.torus,w.brass,'#a07a47',[0,0,0],[.214,.214,.42],[Math.PI/2,0,0])
    w.put(lamp,w.orb,bulb,'#fff7cd',[0,.07,0],[.18,.18,.18])
    addHalo(0,.27,0,1.73,lamp);lanterns.push(lamp)
  }
  const baseHeights=lanterns.map(lamp=>lamp.position.y)
  return {update(elapsed:number){
    boat.update(elapsed);animateWater(elapsed)
    lanterns.forEach((lamp,i)=>{lamp.position.y=baseHeights[i]+Math.sin(elapsed*.25+i)*.15;lamp.rotation.z=Math.sin(elapsed*.29+i)*.04})
  }}
}
