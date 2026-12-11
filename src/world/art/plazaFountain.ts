import * as T from 'three'
import { Workshop, buffered, type Point } from './workshop'
import { castCapitals, lathe, shades, strap, type PlazaParts } from './plazaDetails'

// Section through the shallow collecting pool, the spillway and the raised flower bed.
const copingProfile: [number,number][] = [
  [4.08,.53],[4.92,.53],[4.99,.59],[5.02,.70],[4.97,.76],[4.93,.78],[4.86,.75],[4.84,.68],[4.08,.64],
]
const islandProfile: [number,number][] = [
  [0,.63],[4.34,.63],[4.40,.72],[4.33,.83],[4.19,1.16],[4.06,1.54],[4.04,1.64],
  [4.12,1.69],[4.13,1.75],[3.96,1.81],[3.94,1.97],[4.01,2.02],[4,2.09],[3.93,2.13],[0,2.13],
]

function waterfallPanels(w:Workshop, g:T.Group, parts:PlazaParts) {
  const verts:number[]=[],uv:number[]=[],indices:number[]=[]
  const columns=8,rows=10,panels=26,half=Math.PI/panels-.012
  for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
    const t=row/rows,s=col/columns,a=(s*2-1)*half
    const r=4.06+.33*Math.sin(t*Math.PI/2)+.018*Math.cos(s*Math.PI*6)*t
    verts.push(Math.sin(a)*r,1.70-.98*t*t,Math.cos(a)*r)
    uv.push(s,1-t)
    if(row&&col){const b=row*(columns+1)+col,p=b-columns-1;indices.push(p-1,b-1,p,p,b-1,b)}
  }
  const mapCanvas=document.createElement('canvas')
  mapCanvas.width=128;mapCanvas.height=128
  const ctx=mapCanvas.getContext('2d')!
  const base=ctx.createLinearGradient(0,0,128,0)
  base.addColorStop(0,'#a4e5e1');base.addColorStop(.22,'#51acba');base.addColorStop(.6,'#80cdd2');base.addColorStop(1,'#bcf2e8')
  ctx.fillStyle=base;ctx.fillRect(0,0,128,128)
  for(let i=0;i<180;i++){
    const x=w.rng()*128,y=w.rng()*128,h=6+w.rng()*41
    ctx.fillStyle='rgba(240,255,248,'+(.06+w.rng()*.24)+')'
    ctx.fillRect(x,y,.5+w.rng()*1.8,h);ctx.fillRect(x,y-128,1.2,h)
  }
  const map=w.texture(new T.CanvasTexture(mapCanvas))
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
  const water=w.material(new T.MeshPhysicalMaterial({map,side:T.DoubleSide,roughness:.19,metalness:.12,
    clearcoat:.7,clearcoatRoughness:.16}))
  const panel=w.geometry(buffered(verts,indices,undefined,uv))
  for(let i=0;i<panels;i++) {
    const a=i*Math.PI*2/panels
    w.put(g,panel,water,'#ffffff',[0,0,0],[1,1,1],[0,a,0],false)
    const edge=a+Math.PI/panels
    w.beam(g,[Math.sin(edge)*4.06,1.69,Math.cos(edge)*4.06],
      [Math.sin(edge)*4.39,.73,Math.cos(edge)*4.39],.052,parts.alloy,shades.gold)
  }
  return map
}

function machinedHoop(w:Workshop,major:number,halfWidth:number,depth:number) {
  const inR=major-halfWidth,outR=major+halfWidth,bevel=Math.min(.023,halfWidth*.35)
  const g=lathe(w,[[inR,-depth+bevel],[inR+bevel,-depth],[outR-bevel,-depth],[outR,-depth+bevel],
    [outR,depth-bevel],[outR-bevel,depth],[inR+bevel,depth],[inR,depth-bevel],[inR,-depth+bevel]],96)
  g.rotateX(Math.PI/2)
  return g
}

// Raised glass pad. Successive contour rings make the relief convex across the
// face, which preserves the highlight when the observer moves around the seal.
function convexPad(w:Workshop) {
  const shape=new T.Shape()
  shape.moveTo(0,.19)
  shape.bezierCurveTo(-.12,.193,-.18,.08,-.246,-.023)
  shape.bezierCurveTo(-.336,-.17,-.303,-.301,-.18,-.298)
  shape.bezierCurveTo(-.080,-.291,-.045,-.250,0,-.252)
  shape.bezierCurveTo(.065,-.25,.132,-.31,.214,-.294)
  shape.bezierCurveTo(.35,-.268,.31,-.15,.25,-.047)
  shape.bezierCurveTo(.177,.087,.124,.19,0,.19)
  const pts=shape.getSpacedPoints(54),v:number[]=[],ii:number[]=[]
  const layers=[[1,0],[1.005,.022],[.972,.055],[.87,.079],[.66,.100],[.32,.122],[.001,.128]]
  for(let j=0;j<layers.length;j++)for(let i=0;i<pts.length;i++){
    const [s,z]=layers[j],p=pts[i]
    v.push(p.x*s,(p.y+.04)*s-.04,z)
    if(i&&j){const b=j*pts.length+i,a=b-pts.length;ii.push(a-1,a,b,a-1,b,b-1)}
  }
  return w.geometry(buffered(v,ii))
}

function pedestalBadge(w:Workshop,g:T.Group,parts:PlazaParts) {
  const span=.243
  const profile:[number,number][]=[[4.94,.50],[5.011,.50],[5.038,.55],[5.038,.936],[5.014,.968],[4.95,.968]]
  function sector(p:[number,number][]) {
    return w.geometry(new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),32,-span,span*2))
  }
  w.put(g,sector(profile),parts.alloy,'#88633b',[0,0,0],[1,1,1])
  for(const y of [.518,.942]){
    w.put(g,sector([[5.024,y],[5.05,y+.009],[5.051,y+.025],[5.03,y+.032]]),parts.alloy,'#ffcb71',[0,0,0],[1,1,1])
  }
  const glyphs=castCapitals(w),letters=[['P',.78],['E',.75],['T',.80],['O',.90],['P',.78],['I',.205],['A',.95]] as const
  const cap=.295,space=.078,rad=5.048
  let x=-(letters.reduce((n,a)=>n+a[1]*cap,0)+(letters.length-1)*space)*.5
  for(const [letter,width] of letters){
    const a=x/rad
    w.put(g,glyphs.get(letter)!,parts.alloy,'#ffe1a2',[Math.sin(a)*rad,.579,Math.cos(a)*rad],
      [cap,cap,cap*1.35],[0,a,0])
    x+=width*cap+space
  }
  for(const s of [-1,1]){
    const a=s*.226
    w.put(g,w.orb,parts.alloy,shades.paleGold,[Math.sin(a)*5.038,.73,Math.cos(a)*5.038],[.073,.073,.043],[0,a,0])
  }
}

export function createPublicFountain(w:Workshop, parent:T.Group, parts:PlazaParts) {
  const g=w.group('中央广场 · 金色爪印浑仪喷泉',parent)
  const floor=w.geometry(new T.CylinderGeometry(5.04,5.18,.40,96))
  w.put(g,floor,w.stone,shades.cut,[0,.31,0],[1,1,1])
  w.put(g,lathe(w,copingProfile,96),w.stone,shades.edge,[0,0,0],[1,1,1])
  w.put(g,lathe(w,islandProfile,96),w.stone,shades.stone,[0,0,0],[1,1,1])
  w.put(g,w.disc,w.water,'#e5f9f2',[0,.645,0],[9.77,.045,9.77],[0,0,0],false)
  const spillMap=waterfallPanels(w,g,parts)
  // Four fan-shaped runs, as on the aerial reference. The landings between them carry planting.
  for(let i=0;i<3;i++) {
    const radius=6.24-i*.39,inner=4.91,angle=.74
    const stair=strap(w,inner,radius,.16,Math.PI/2-angle,Math.PI/2+angle)
    stair.rotateX(Math.PI/2)
    for(let k=0;k<4;k++)
      w.put(g,stair,w.stone,i%2?shades.stone:shades.sand,[0,.10+i*.16,0],[1,1,1],[0,k*Math.PI/2,0])
  }
  for(let i=0;i<56;i++){
    const a=i*Math.PI/28
    w.put(g,w.box,w.rough,'#c6ac85',[Math.sin(a)*4.93,.777,Math.cos(a)*4.93],[.017,.005,.155],[0,a,0],false)
  }

  pedestalBadge(w,g,parts)
  const polish=w.material(new T.MeshPhysicalMaterial({metalness:.83,roughness:.16,clearcoat:.82,clearcoatRoughness:.12}))
  const centralHeight=4.98,ringR=2.76
  w.put(g,w.disc,w.stone,shades.edge,[0,2.17,0],[2.65,.17,2.65])
  const turned=lathe(w,[[0,0],[.75,0],[.79,.07],[.74,.15],[.61,.19],[.54,.22],[.52,.29],
    [.46,.34],[.39,.39],[.43,.48],[.36,.56],[.26,.60],[.26,.64],[.31,.67],[.32,.74],[.24,.81],
    [.17,.84],[.16,1.37],[.22,1.42],[.19,1.49],[0,1.49]],48)
  w.put(g,turned,parts.alloy,shades.gold,[0,2.24,0],[1,1,1])
  w.put(g,machinedHoop(w,ringR,.161,.132),parts.alloy,'#df9733',[0,centralHeight,0],[1,1,1])
  // The broad band has a cast body, polished inner lip and finer outer rolled edge.
  for(const d of [-1,1])for(const [r,width,tint] of [[ringR-.143,.020,'#ffcb68'],[ringR+.137,.016,'#ffe2a3']] as const)
    w.put(g,machinedHoop(w,r,width,.017),polish,tint,[0,centralHeight,d*.132],[1,1,1])
  // The reference has one upright broad ring and two sheared-looking orbits.
  // In three dimensions both orbits are circles inclined to the viewer.
  for(const [tilt,roll,radius] of [[1.17,.36,3.51],[-1.15,-.47,3.47]]) {
    const hoop=machinedHoop(w,radius,.083,.078)
    hoop.rotateX(tilt);hoop.rotateZ(roll)
    w.put(g,hoop,polish,'#ffbc4d',[0,centralHeight,0],[1,1,1])
  }
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16, x=Math.sin(a)*ringR,y=centralHeight+Math.cos(a)*ringR
    w.put(g,w.box,parts.alloy,i%4?shades.brass:shades.paleGold,[x,y,.145],[.018,i%4?.133:.245,.012],[0,0,-a])
    if(i%2===0)w.put(g,w.orb,polish,shades.paleGold,[x,y,.149],[.033,.033,.021])
    if(i%4===0)w.put(g,w.orb,parts.alloy,shades.paleGold,[x,y,-.104],[.052,.052,.037])
  }
  const disk=lathe(w,[[0,-.28],[.91,-.27],[1.07,-.215],[1.15,-.12],[1.17,-.035],
    [1.17,.035],[1.15,.12],[1.07,.215],[.91,.27],[0,.28]],72)
  disk.rotateX(Math.PI/2)
  const amber=w.material(new T.MeshPhysicalMaterial({color:'#f3a34f',emissive:'#e78b29',emissiveIntensity:.47,metalness:.35,roughness:.31,clearcoat:.27}))
  w.put(g,disk,amber,'#ffffff',[0,centralHeight,0],[1,1,1])
  const glassRelief=w.material(new T.MeshPhysicalMaterial({color:'#ffe7a0',emissive:'#ffc152',emissiveIntensity:1.26,
    roughness:.25,metalness:.13,clearcoat:.56,clearcoatRoughness:.16,side:T.DoubleSide}))
  const pad=convexPad(w)
  for(const dir of [-1,1]) {
    const rot:Point=[0,dir<0?Math.PI:0,0]
    for(const [r,z,col] of [[1.135,.125,'#ffd383'],[1.064,.205,'#e7af5b'],[.971,.26,'#f5c776']] as const)
      w.put(g,w.torus,polish,col,[0,centralHeight,dir*z],[r,r,.56])
    const y=centralHeight-.077
    w.put(g,pad,parts.alloy,'#c78a37',[0,y,dir*.279],[1.97,1.97,1.13],rot)
    w.put(g,pad,glassRelief,'#ffffff',[0,y,dir*.311],[1.77,1.77,1.16],rot)
    for(let k=0;k<6;k++){
      const a=Math.PI*(.14+.72*k/5),x=Math.cos(a)*.786,yy=centralHeight+.035+Math.sin(a)*.613
      for(const [mult,offset,mat,color] of [[1.13,.272,polish,'#dea34b'],[1,.321,glassRelief,'#fff2cb']] as const)
        w.put(g,w.orb,mat,color,[x,yy,dir*offset],[.22*mult,.305*mult,.135],[0,0,(a-Math.PI/2)*.26])
    }
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    w.put(g,w.orb,parts.alloy,shades.paleGold,[Math.sin(a)*1.095,centralHeight+Math.cos(a)*1.095,.173],[.059,.059,.04])
  }

  const glass = w.material(new T.MeshPhysicalMaterial({color:0x81cfef,roughness:.15,metalness:.06,
    clearcoat:.94,emissive:0x306389,emissiveIntensity:.21}))
  const spout=lathe(w,[[0,0],[.19,0],[.16,.22],[.126,.49],[.137,.71],[.13,.82],[.097,.90],[.034,.96],[0,.97]],20)
  const foam=w.material(new T.MeshStandardMaterial({color:0xddf9ed,roughness:.19,metalness:.07}))
  const nozzle=w.group('前池 · 涌泉',g)
  nozzle.position.set(0,.68,4.34)
  for(const [x,z,s,h] of [[0,0,1.2,1.48],[-.23,.03,.9,.98],[.24,.03,.93,1.05],[-.36,.22,.74,.65],
    [.38,.19,.70,.67],[0,.23,.86,.76],[-.05,-.20,.96,1.20]]){
    w.put(nozzle,spout,glass,'#ffffff',[x,0,z],[s,h,s])
    w.put(nozzle,w.torus,foam,'#ffffff',[x,.034,z],[s*.21,s*.21,.69],[-Math.PI/2,0,0],false)
    w.put(nozzle,w.orb,foam,'#f6ffff',[x-.027*s,h*.86,z+.075*s],[.038*s,.095*h,.031*s],[0,0,-.12],false)
  }
  // Separate water droplets catch the sun above the continuous glassy jets.
  const vapor=document.createElement('canvas');vapor.width=vapor.height=96
  const ctx=vapor.getContext('2d')!,falloff=ctx.createRadialGradient(48,48,0,48,48,47)
  falloff.addColorStop(0,'rgba(255,255,255,1)');falloff.addColorStop(.18,'rgba(255,245,222,.66)')
  falloff.addColorStop(.52,'rgba(255,216,140,.17)');falloff.addColorStop(1,'rgba(255,204,128,0)')
  ctx.fillStyle=falloff;ctx.fillRect(0,0,96,96)
  const lightMap=w.texture(new T.CanvasTexture(vapor));lightMap.colorSpace=T.SRGBColorSpace
  const glow=w.material(new T.SpriteMaterial({map:lightMap,color:0xffcc71,blending:T.AdditiveBlending,opacity:.33,depthWrite:false}))
  for(const dir of [-1,1]){
    const halo=new T.Sprite(glow);halo.position.set(0,centralHeight,dir*.53);halo.scale.set(3.05,3.05,1);g.add(halo)
  }
  const seeds=Array.from({length:76},(_,i)=>({angle:i*2.4,r:.15+w.rng()*.49,t:w.rng(),height:.35+w.rng()*.81}))
  const droplet=w.geometry(new T.BufferGeometry())
  const sprayPositions=new T.Float32BufferAttribute(new Float32Array(seeds.length*3),3)
  sprayPositions.setUsage(T.DynamicDrawUsage);droplet.setAttribute('position',sprayPositions)
  const spray=new T.Points(droplet,w.material(new T.PointsMaterial({color:0xc8f4ff,map:lightMap,size:.058,transparent:true,opacity:.87,depthWrite:false})))
  spray.position.set(0,.74,4.34);spray.frustumCulled=false;g.add(spray)
  for(let i=0;i<34;i++){
    const a=i*Math.PI*2/34
    parts.flowers(g,Math.sin(a)*3.57,2.115,Math.cos(a)*3.57,.61,610+i)
  }
  return { fountain:g, update(elapsed:number) {
    spillMap.offset.y=(elapsed*.38)%1
    nozzle.scale.y=.98+.042*Math.sin(elapsed*2.2)
    seeds.forEach(({angle,r,t,height},i)=>{
      const phase=(t+elapsed*.85)%1
      sprayPositions.setXYZ(i,Math.cos(angle)*r*phase,4*height*phase*(1-phase),Math.sin(angle)*r*phase)
    })
    sprayPositions.needsUpdate=true
  }}
}
