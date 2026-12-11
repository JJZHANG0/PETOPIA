import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const tau = 2 * Math.PI
const ink = {
  chalk: '#f6dfb4', cornice: '#e4bd83', gold: '#e6ad53', bronze: '#84573d',
  slate: '#355762', aqua: '#60cbb9', terracotta: '#dc754b', pale: '#fff2cd',
}
const materials = new Map()
const geometries = new Map()
const V = xyz => new T.Vector3(...xyz)
function random(seed) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296)
}
function mat(color, metal = 0, rough = .73) {
  const key = color + '/' + metal + '/' + rough
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({color,metalness:metal,roughness:rough}))
  return materials.get(key)
}
function primitive(name, make) {
  if (!geometries.has(name)) geometries.set(name,make())
  return geometries.get(name)
}
function mesh(parent, geometry, material, position, size = [1,1,1]) {
  const obj = new T.Mesh(geometry, material)
  obj.position.set(...position)
  obj.scale.set(...size)
  obj.castShadow = obj.receiveShadow = true
  parent.add(obj)
  return obj
}
function group(parent,x=0,y=0,z=0,yaw=0) {
  const g=new T.Group()
  g.position.set(x,y,z)
  g.rotation.y=yaw
  parent.add(g)
  return g
}
function tile(g,x,y,z,w,h,d,col,bevel=.04) {
  return mesh(g,primitive('box'+bevel,()=>new RoundedBoxGeometry(1,1,1,2,bevel)),mat(col),[x,y,z],[w,h,d])
}
function drum(g,x,y,z,rt,rb,h,col,sides=40,metal=0) {
  return mesh(g,primitive(['drum',rt,rb,sides].join(),()=>new T.CylinderGeometry(rt,rb,1,sides)),mat(col,metal),[x,y,z],[1,h,1])
}
function oval(g,x,y,z,rx,ry,rz,col) {
  return mesh(g,primitive('oval',()=>new T.SphereGeometry(1,14,10)),mat(col),[x,y,z],[rx,ry,rz])
}
function path(g,coords,r,color,metal=0,closed=false){
  const c=new T.CatmullRomCurve3(coords.map(V),closed)
  return mesh(g,new T.TubeGeometry(c,Math.max(closed?56:9,coords.length*2),r,8,closed),mat(color,metal),[0,0,0])
}
function ellipse(g,x,y,z,rx,rz,r,col,metal=0){
  const pts=Array.from({length:48},(_,i)=>[x+rx*Math.cos(i*tau/48),y,z+rz*Math.sin(i*tau/48)])
  return path(g,pts,r,col,metal,true)
}
function limb(g,a,b,r0,r1,color){
  const av=V(a),bv=V(b),delta=bv.clone().sub(av)
  const m=drum(g,...av.add(bv).multiplyScalar(.5).toArray(),r1,r0,delta.length(),color,8)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
}
let soft
function shade(g,x,y,z,rx,rz,opacity=.31){
  if(!soft){
    const c=document.createElement('canvas');c.width=c.height=128
    const ctx=c.getContext('2d'),p=ctx.createRadialGradient(64,64,0,64,64,64)
    p.addColorStop(0,'rgba(19,41,40,1)');p.addColorStop(.48,'rgba(19,41,40,.63)');p.addColorStop(1,'rgba(19,41,40,0)')
    ctx.fillStyle=p;ctx.fillRect(0,0,128,128)
    soft=new T.CanvasTexture(c);soft.colorSpace=T.SRGBColorSpace
  }
  const obj=mesh(g,primitive('shadow',()=>new T.PlaneGeometry(2,2)),new T.MeshBasicMaterial({map:soft,opacity,transparent:true,depthWrite:false}),[x,y,z],[rx,rz,1])
  obj.rotation.x=-Math.PI*.5;obj.castShadow=obj.receiveShadow=false
  obj.renderOrder=2
}
function relief(g,rx,rz,depth,colors,seed) {
  const rng=random(seed), n=64
  const outline=Array.from({length:n},(_,i)=>{
    const a=i/n*tau
    return 1+.077*Math.cos(3*a+.7)+.055*Math.sin(5*a+.3)+.017*Math.cos(11*a)+rng()*.022
  })
  const at=(i,f,y=0)=>{
    const angle=(i%n)/n*tau, k=outline[i%n]*f
    return [rx*k*Math.cos(angle),y,rz*k*Math.sin(angle)]
  }
  // The underside is stratified and eroded, with a broad grassy crown.
  const tiers=[
    [.11,-1.16,colors[0]],[.63,-1.04,colors[0]],[.83,-.77,colors[0]],
    [.89,-.57,colors[1]],[.96,-.34,colors[1]],[.98,-.18,colors[2]],
    [1,-.105,colors[1]],[1.012,-.053,colors[3]],[1,-.005,colors[3]],
    [.93,0,colors[4]],[.50,0,colors[4]],[.001,0,colors[4]]
  ]
  const positions=[],tints=[]
  const rings=tiers.map(([f,level],j)=>outline.map((_,i)=>{
    const roughness=j<6?(.053*Math.sin(i*.63+j*.62)+.028*Math.cos(i*.92)):0
    const p=at(i,f+roughness,depth*(level+(j<6?.053*Math.sin(i*.49+j*.41):0)))
    return p
  }))
  function triangle(a,b,c,colour,variation) {
    positions.push(...a,...b,...c)
    const shade=new T.Color(colour).multiplyScalar(variation)
    for(let k=0;k<3;k++)tints.push(shade.r,shade.g,shade.b)
  }
  for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const q=(i+1)%n, lower=rings[j-1],upper=rings[j]
    const variation=j<8?.80+.29*rng():.976+.039*rng()
    triangle(lower[i],upper[i],upper[q],tiers[j][2],variation)
    triangle(lower[i],upper[q],lower[q],tiers[j][2],variation*(j<7?.93+.11*rng():1))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.computeVertexNormals()
  mesh(g,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.92}),[0,0,0])
  // Intermittent outcrops and vines break the cut edge of the island.
  for(let i=1;i<n;i+=3){
    const [x,,z]=at(i,.95)
    const vineLength=.040+rng()*.11
    oval(g,x,-vineLength*.4,z,.10+rng()*.15,vineLength,.08+rng()*.10,colors[3])
    if(i%2)oval(g,x*.97,-depth*.33,z*.95,.12+rng()*.2,.07+rng()*.11,.12,colors[2])
  }
  shade(g,0,-depth*1.16-0.10,.08,rx*1.16,rz*1.22,.45)
}
function tree(g,x,z,h,rng,style='cedar',base=0) {
  const stem='#73553b', bark=group(g,x,base,z)
  shade(g,x,base+.011,z,h*.33,h*.27,.33)
  drum(bark,0,.23*h,0,.033*h,.065*h,.47*h,stem,8)
  if(style==='cedar'){
    const trim=['#306448','#2b6155','#27533e'][Math.floor(rng()*3)]
    for(let i=0;i<3;i++){
      const level=drum(bark,0,(.42+i*.2)*h,0,.010*h,(.27-i*.057)*h,(.45-i*.026)*h,i===2?'#4b845b':trim,11)
      level.rotation.y=i*.46
    }
  } else if(style==='cypress'){
    oval(bark,0,.57*h,0,.185*h,.48*h,.17*h,'#53834d')
    oval(bark,-.054*h,.63*h,.060*h,.12*h,.32*h,.11*h,'#749950')
  } else {
    const tone=style==='bloom'?['#c9828d','#e6a29e','#f5c6ad']:['#619054','#8cac59','#abb964']
    for(let i=0;i<6;i++){
      const a=i*2.4,r=(i===0?0:.18)*h
      const x=r*Math.cos(a),z=r*Math.sin(a),y=(i===0?.79:.55+rng()*.16)*h
      if(i%2)limb(bark,[0,h*.25,0],[x,y,z],h*.038,h*.019,stem)
      oval(bark,x,y,z,h*.23,h*(.21+rng()*.045),h*.22,tone[i%3])
    }
  }
}
function flowers(g,x,y,z,r,n,rng,palette){
  for(let i=0;i<n;i++){
    const a=rng()*tau,d=r*Math.sqrt(rng()),x1=x+Math.cos(a)*d,z1=z+.70*Math.sin(a)*d
    const h=.035+rng()*.044
    oval(g,x1,y+h*.27,z1,h*1.2,h*.65,h,'#56835c')
    oval(g,x1,y+h,z1,h*.74,h*.64,h*.74,palette[i%palette.length])
  }
}
const loader=new GLTFLoader()
async function landmark(g,id,pos,scale,yaw=0){
  const {scene}=await loader.loadAsync('/art/models/'+id+'.glb')
  scene.scale.setScalar(scale);scene.position.set(...pos);scene.rotation.y=yaw
  scene.traverse(node=>{
    if(node.isLight)node.visible=false
    if(node.isMesh){node.castShadow=node.receiveShadow=true}
  })
  g.add(scene)
  return scene
}
function arch(g,x,y,z,w,h,d,col) {
  const r=w*.38, spring=h*.56
  const shape=new T.Shape()
  shape.moveTo(-w/2,0);shape.lineTo(-r,0);shape.lineTo(-r,spring)
  shape.absarc(0,spring,r,Math.PI,0,true)
  shape.lineTo(r,0);shape.lineTo(w/2,0);shape.lineTo(w/2,h);shape.lineTo(-w/2,h);shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSize:.009,bevelThickness:.011,bevelSegments:2,curveSegments:10})
  mesh(g,geo,mat(col),[x,y,z-d/2])
}
function lamp(g,x,y,z,h){
  drum(g,x,y+.024,z,.068,.081,.05,ink.bronze,12)
  drum(g,x,y+h*.47,z,.018,.028,h*.87,ink.bronze,12)
  oval(g,x,y+h*.88,z,.071,.095,.071,'#ffe09b')
  drum(g,x,y+h,z,.01,.093,.073,ink.gold,8,.3)
}
function falls(g,x,z,width,drop){
  for(let k=0;k<8;k++){
    const dx=(k/7-.5)*width
    const pts=[[x+dx,.045,z-.32],[x+dx*.98,.044,z-.13],[x+dx*1.06,-.05,z+.042],[x+dx*1.08,-.26,z+.12],
      [x+dx*.94,-drop*.65,z+.167],[x+dx*1.17,-drop,z+.19]]
    path(g,pts,width*.09,['#95dfd3','#d4f0df','#7fc7c3'][k%3])
    if(k%2===0) {
      const [x,y,z]=pts[5]
      oval(g,x+.023*Math.sin(k),y+.026*Math.sin(k*4),z,.065,.046,.059,'#a8d7cc')
      oval(g,x-.018,y-.072-.035*Math.sin(k),z+.023,.021,.045,.022,'#91c9c7')
    }
  }
}
async function cloudIsland(g){
  const rng=random(47)
  relief(g,2.20,1.67,1.03,['#596356','#917d62','#b49b72','#5d833e','#92a85a'],5)
  const pavilion=group(g,-.15,.01,-.28,-.15)
  drum(pavilion,0,.15,0,1.23,1.36,.28,ink.cornice,36)
  drum(pavilion,0,.305,0,1.22,1.25,.09,ink.chalk)
  await landmark(pavilion,'cloud-garden-rotunda',[0,.34,0],.168,.15)
  shade(pavilion,0,.354,0,1.02,.88)
  // Arcaded retaining wall under the rotunda terrace.
  for(let i=-2;i<=2;i++)arch(g,i*.40-.17,.011,.62-.045*i*i,.405,.39,.18,ink.chalk)
  for(let i=0;i<5;i++)tile(g,-.14,.175-i*.035,.78+i*.083,.51,.046,.103,ink.chalk)
  // Twin pools feed streams that pass over the grassy fringe.
  const basin=drum(g,.42,.025,1.03,.55,.57,.05,'#d7cda9')
  basin.scale.z=.65
  drum(g,.42,.056,1.03,.51,.51,.014,'#65b9aa').scale.z=.63
  path(g,[[.62,.040,1.14],[.67,.035,1.35],[.56,.03,1.62]],.13,'#85c8ba')
  falls(g,.58,1.58,.29,1.10)
  for(const [x,z,h] of [[-1.7,-.35,1.08],[-1.27,-.91,1.24],[-.74,-1.16,1.06],[1.22,-.84,1.18],[1.69,-.37,.99],[-1.72,.35,.81],[1.37,.23,.70]])tree(g,x,z,h,rng,'cypress')
  for(const [x,z] of [[-.89,.51],[-1.23,.73],[1.20,.72],[.9,.94]])flowers(g,x,.008,z,.26,19,rng,['#d76d77','#b78cad','#f5d98c'])
  tree(g,-1.38,.08,.75,rng,'bloom')
  lamp(g,-.56,.01,1.07,.31)
  lamp(g,.21,.01,.89,.28)
}
function roof(g,x,y,z,w,d,h,color,peak=.46) {
  const a=[-w*.5,0,-d*.5],b=[w*.5,0,-d*.5],c=[w*.5,0,d*.5],e=[-w*.5,0,d*.5]
  const ridge1=[-w*peak,h,0],ridge2=[w*peak,h,0]
  const pts=[a,ridge1,ridge2,a,ridge2,b,b,ridge2,c,c,ridge2,ridge1,c,ridge1,e,e,ridge1,a]
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
  geo.computeVertexNormals()
  const surface=mat(color).clone();surface.side=T.DoubleSide
  mesh(g,geo,surface,[x,y,z])
}
function windowFrame(g,x,y,z,w,h,luminous=false){
  tile(g,x,y,z,w,h,.035,'#ddba88')
  tile(g,x,y,z+.022,w*.72,h*.78,.015,luminous?'#ffd681':'#42697a')
  tile(g,x,y,z+.034,.012,h*.77,.018,'#d6c4a2')
  tile(g,x,y-h*.46,z+.026,w*1.15,.034,.061,'#e4c99c')
}
function manor(g,x,y,z){
  const building=group(g,x,y,z,-.34)
  tile(building,0,.055,0,1.43,.11,.72,'#9a9690')
  tile(building,0,.31,0,1.23,.56,.60,'#b89576')
  roof(building,0,.596,0,1.40,.73,.31,'#374f63',.31)
  for(let i=-2;i<=2;i++)windowFrame(building,i*.238,.31,.30,.145,.237,true)
  for(const s of [-1,1]){
    drum(building,s*.576,.37,.16,.157,.17,.72,'#cec3a5',12)
    drum(building,s*.576,.739,.16,.182,.19,.046,'#e3c9a5',12)
    drum(building,s*.576,.94,.16,.010,.19,.38,'#365365',12)
    drum(building,s*.576,1.166,.16,.001,.025,.11,ink.gold,8)
    windowFrame(building,s*.576,.46,.30,.089,.188,true)
  }
  tile(building,0,.415,.215,.34,.76,.39,'#eee0c2')
  roof(building,0,.79,.215,.43,.48,.24,'#456778',0)
  windowFrame(building,0,.63,.421,.125,.142,true)
  tile(building,-.242,.82,-.085,.106,.38,.121,'#ad846f')
}
function crescent(g,x,y,z,r){
  // Closed lunette defined by its outer and inner circular arcs.
  const shape=new T.Shape(),a0=.87,a1=5.39
  shape.moveTo(r*Math.cos(a0),r*Math.sin(a0))
  shape.absarc(0,0,r,a0,a1,false)
  const shift=.46*r,L=r*Math.cos(a0)-shift,H=r*Math.sin(a0)
  const innerR=Math.hypot(L,H),angle=Math.atan2(H,L)
  shape.absarc(shift,0,innerR,-angle,angle,true)
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth:r*.16,bevelEnabled:true,bevelThickness:r*.045,bevelSize:r*.039,bevelSegments:3,curveSegments:32})
  const m=new T.MeshStandardMaterial({color:'#ffdb89',roughness:.32,metalness:.30,emissive:'#ef9e45',emissiveIntensity:.34})
  const obj=mesh(g,geo,m,[x,y,z])
  obj.rotation.set(-.07,-.19,-.40)
  return obj
}
async function lakeIsland(g){
  const rng=random(95)
  relief(g,1.92,1.49,1.05,['#344d58','#556e69','#738e84','#4c7564','#63846f'],33)
  const water=drum(g,.04,.044,.29,1.49,1.5,.043,'#83a99b',64)
  water.scale.z=.73
  const lake=drum(g,.04,.070,.295,1.445,1.445,.020,'#226d83',64)
  lake.scale.z=.72
  for(let i=0;i<25;i++){
    const x=rng()*2.4-1.15,z=rng()*1.40-.35
    if((x-.04)**2/1.446**2+(z-.29)**2/1.043**2>.83)continue
    const l=.052+rng()*.12
    path(g,[[x-l,.083,z],[x,.083,z+.011],[x+l,.083,z-.005]],.0065,['#b5d8c3','#72b6b6','#86c3c2'][i%3])
  }
  manor(g,-.43,.13,-.57)
  crescent(g,.64,1.56,-.61,.47)
  for(const [x,z,h] of [[-1.39,-.18,.74],[-1.35,-.59,.88],[-1.04,-.80,1.02],[-.32,-1.12,1.05],[.18,-1.10,1.00],[.57,-1.10,.96],[1.04,-.88,1.14],[1.39,-.62,.93],[1.59,-.25,.78],[1.48,.11,.53]])tree(g,x,z,h,rng)
  for(let i=0;i<9;i++)tile(g,-1.59+i*.075,.13,.30,.067,.055,.40,'#c39362')
  for(const x of [-1.52,-1.0])for(const z of [.13,.48])drum(g,x,.089,z,.029,.039,.24,'#715943',8)
  await landmark(g,'moonlake-rowboat',[-.48,.098,.49],.137,-.43)
  for(const [x,z,s] of [[-.65,1.33,.22],[.78,1.22,.20],[1.11,1.03,.17],[-1.67,.49,.20]])
    oval(g,x,s*.26,z,s,s*.43,s*.68,'#9aa392')
  lamp(g,-1.51,.16,.11,.34)
}
function edifice(g,x,z,w,h,d,tone,cap,kind,yaw=0) {
  const b=group(g,x,0,z,yaw)
  tile(b,0,.052,0,w*1.13,.10,d*1.12,ink.chalk)
  tile(b,0,h/2,0,w,h,d,tone)
  for(const floor of [.12,.59,.92])tile(b,0,h*floor,0,w*1.06,.042,d*1.07,ink.chalk)
  const stories=Math.max(1,Math.round(h/.33)),cols=w>.61?3:2
  for(let row=0;row<stories;row++)for(let col=0;col<cols;col++){
    const xx=(col-(cols-1)/2)*w/cols*.90, yy=(row+.5)/stories*h
    windowFrame(b,xx,yy,d*.503,.128,.185)
  }
  const side=group(b,w*.51,0,0,Math.PI/2)
  for(let row=0;row<stories;row++)for(let col=0;col<2;col++)windowFrame(side,(col-.5)*d*.48,(row+.5)/stories*h,.003,.11,.17)
  if(kind==='roof' && h<.7) {
    const stripes=['#c96b4f','#fbe5bd']
    for(let i=0;i<7;i++){
      const awning=tile(b,(i-3)*w/7,.36,d*.56,w/7+.004,.035,.195,stripes[i%2])
      awning.rotation.x=.28
      tile(b,(i-3)*w/7,.308,d*.56+.085,w/7+.002,.044,.022,stripes[i%2])
    }
  }
  if(kind==='spire'){
    drum(b,0,h+.089,0,w*.49,w*.53,.16,ink.chalk,8)
    drum(b,0,h+.30,0,w*.24,w*.54,.32,cap,8,.12)
    drum(b,0,h+.5,0,w*.22,w*.25,.13,ink.chalk,8)
    drum(b,0,h+.66,0,.01,w*.26,.22,cap,8,.15)
    oval(b,0,h+.792,0,.046,.059,.046,ink.gold)
    drum(b,0,h+.89,0,.001,.018,.18,ink.gold,8,.3)
  } else if(kind==='dome') {
    drum(b,0,h+.045,0,w*.55,w*.55,.073,ink.chalk)
    oval(b,0,h+.076,0,w*.54,w*.46,d*.55,cap)
    drum(b,0,h+w*.56,0,.010,.036,.17,ink.gold,8,.3)
  } else roof(b,0,h+.041,0,w*1.15,d*1.2,.21,cap,.26)
}
function trainTrack(g) {
  const rx=1.60,rz=.91,z0=.12,y=.45
  ellipse(g,0,y,z0,rx,rz,.069,'#a59070')
  ellipse(g,0,y+.062,z0,rx*.968,rz*.968,.014,'#e7ba71',.32)
  ellipse(g,0,y+.062,z0,rx*1.033,rz*1.033,.014,'#e7ba71',.32)
  for(let i=0;i<19;i++){
    const a=i*tau/19
    tile(g,rx*Math.cos(a),y/2,z0+rz*Math.sin(a),.086,y,.11,'#ae9477')
  }
  const cars=[]
  for(let i=0;i<3;i++) {
    const car=group(g,0,y+.08,0)
    cars.push(car)
    tile(car,0,.040,0,.392,.10,.21,'#34605e',.14)
    tile(car,0,.135,0,.443,.171,.228,'#e9bd68',.15)
    tile(car,0,.154,0,.411,.081,.234,'#45646c',.12)
    for(const k of [-1,0,1])tile(car,k*.122,.154,0,.013,.097,.238,'#f5dda3')
    tile(car,0,.232,0,.429,.047,.241,'#ee7950',.21)
  }
  // Equidistant samples keep the coupling gap constant around the oval.
  const route=new T.EllipseCurve(0,z0,rx,rz,0,tau)
  const lap=route.getLength()
  const move=fraction=>{
    for(const [i,car] of cars.entries()){
      const t=(1+.22+fraction-(i-1)*.468/lap)%1
      const p=route.getPointAt(t),v=route.getTangentAt(t)
      car.position.set(p.x,y+.08,p.y)
      car.rotation.y=Math.atan2(-v.y,v.x)
    }
  }
  move(0)
  return move
}
async function cityIsland(g) {
  const rng=random(17)
  relief(g,2.25,1.57,.96,['#67675e','#917861','#b59677','#738d53','#a1ae72'],21)
  const center=group(g,0,.03,-.09,-.31)
  edifice(center,-.70,-.42,.63,1.21,.56,'#e99a6c','#cc7152','roof',.07)
  edifice(center,.02,-.48,.51,1.61,.55,'#d58f74','#48878c','spire')
  edifice(center,.76,-.30,.67,1.12,.62,'#80afb0','#ecad64','dome',.04)
  edifice(center,-1.13,.13,.49,.55,.51,'#e5ba73','#6d9a93','roof')
  edifice(center,.93,.31,.52,.52,.46,'#dfa18b','#bb745a','roof')
  const moveTrain=trainTrack(g)
  await landmark(g,'city-animal-fountain',[0,.02,.20],.089,.12)
  for(const [x,z,h] of [[-1.72,-.35,.69],[-1.45,-.73,.61],[1.50,-.84,.75],[1.72,-.32,.66],[1.62,.50,.62],[-1.51,.62,.53]])tree(g,x,z,h,rng,'canopy')
  for(let i=0;i<5;i++)flowers(g,-1.14+i*.56,.01,1.08-.17*Math.abs(i-2),.15,8,rng,['#d98577','#e5b963','#efd3a6'])
  return moveTrain
}
async function plazaIsland(g) {
  const rng=random(72)
  relief(g,1.92,1.47,.92,['#5c6859','#8e7e62','#b79a79','#769451','#9faf62'],79)
  const paving=drum(g,0,.055,0,1.52,1.59,.112,'#b59870',64)
  paving.scale.z=.85
  drum(g,0,.124,0,1.51,1.53,.04,ink.chalk,64).scale.z=.85
  ellipse(g,0,.152,0,1.418,1.203,.018,ink.gold,.29)
  for(let i=0;i<32;i++){
    const a=i*tau/32
    path(g,[[1.04*Math.cos(a),.148,.87*Math.sin(a)],[1.41*Math.cos(a),.148,1.196*Math.sin(a)]],.006,'#bca57d')
  }
  await landmark(g,'golden-paw-fountain',[0,.146,-.27],.218,-.09)
  const leaf=['#eeb3a0','#e3c07b','#f1d596']
  for(const s of [-1,1]){
    tree(g,s*1.48,-.36,.74,rng,'canopy')
    tree(g,s*1.52,.22,.50,rng,'cypress')
    lamp(g,s*.89,.152,.832,.45)
    flowers(g,s*1.16,.157,.54,.174,12,rng,leaf)
    for(let i=0;i<4;i++)tile(g,s*.42,.121-i*.043,1.17+i*.064,.42,.041,.101,ink.chalk)
  }
  // The plaza visitors are the same skinned assets used in the game.
  for(const [name,x,z,scale] of [['female',-.26,.99,.30],['corgi',.10,1.02,.40]]) {
    const gltf=await loader.loadAsync('/assets/characters/'+name+'.glb')
    const figure=gltf.scene;figure.position.set(x,.146,z);figure.rotation.y=-.38;figure.scale.setScalar(scale);g.add(figure)
    figure.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
    const mixer=new T.AnimationMixer(figure)
    mixer.clipAction(gltf.animations.find(c=>c.name==='Walk')).play()
    mixer.update(.17)
  }
}
export const atlasSize={width:1320,height:880}
export async function buildBootAtlas(canvas){
  const {width,height}=atlasSize
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(width,height,false)
  renderer.setClearColor(0,0)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.88
  const scene=new T.Scene()
  const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
  scene.environment=pmrem.fromScene(studio,.08).texture
  scene.environmentIntensity=.31
  studio.dispose();pmrem.dispose()
  scene.add(new T.HemisphereLight(0xffeed7,0x81a5a4,.84))
  const key=new T.DirectionalLight(0xffe1b1,2.08)
  key.position.set(-7,13,6);key.castShadow=true
  key.shadow.mapSize.set(4096,4096)
  Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:42})
  key.shadow.normalBias=.012; key.shadow.bias=-.0002
  scene.add(key)
  const rim=new T.DirectionalLight(0xc6e9f1,1.14);rim.position.set(5,7,-8);scene.add(rim)
  const layers={
    moonlake:group(scene,.16,.10,-3.15,-.09),
    cloud:group(scene,-3.43,.08,.02,-.12),
    city:group(scene,3.5,.04,.03,.10),
    plaza:group(scene,.03,.02,3.10,.08)
  }
  const [,,moveTrain]=await Promise.all([lakeIsland(layers.moonlake),cloudIsland(layers.cloud),cityIsland(layers.city),plazaIsland(layers.plaza)])
  const hw=6.20,hh=hw*height/width
  const camera=new T.OrthographicCamera(-hw,hw,hh,-hh,.1,70)
  camera.position.set(0,12.2,19.5);camera.lookAt(0,.39,0)
  return {scene,camera,layers,renderer,moveTrain,render(layer){
    for(const [name,g] of Object.entries(layers))g.visible=!layer || layer===name
    renderer.render(scene,camera)
  }}
}
