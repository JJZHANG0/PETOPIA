import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Workshop, buffered, type Point } from './workshop'
import { curve, lathe, outline, shades, type PlazaParts } from './plazaDetails'

function glass(w:Workshop) {
  const c=document.createElement('canvas');c.width=256;c.height=384
  const ctx=c.getContext('2d')!
  const gradient=ctx.createLinearGradient(0,384,256,0)
  gradient.addColorStop(0,'#588aa6');gradient.addColorStop(.28,'#86aec0');gradient.addColorStop(.53,'#d4e2db')
  gradient.addColorStop(.555,'#bad2dc');gradient.addColorStop(.73,'#92b5c8');gradient.addColorStop(1,'#d9e7df')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,256,384)
  for(let row=0;row<18;row++)for(let col=0;col<12;col++) {
    ctx.fillStyle=w.rng()<.37?'rgba(249,232,180,.23)':'rgba(98,136,150,.12)'
    ctx.fillRect(col*22+1,row*22+1,20,20)
  }
  const tex=w.texture(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping
  return w.material(new T.MeshPhysicalMaterial({map:tex,roughness:.23,metalness:.25,clearcoat:.64,clearcoatRoughness:.22}))
}

const shopNames = [
  ['麦穗面包房', 'BAKERY', '#865642'], ['花间书屋', 'BOOKS', '#47696b'],
  ['蔷薇花房', 'FLORIST', '#617150'], ['琥珀茶室', 'TEA ROOM', '#76554b'],
] as const

function shopSign(w:Workshop,kind:number) {
  const [name,english,base]=shopNames[kind]
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=224
  const c=canvas.getContext('2d')!,paper='#ffedc5'
  c.fillStyle=base;c.fillRect(0,0,512,224)
  c.strokeStyle='#edc480';c.lineWidth=5;c.strokeRect(8,8,496,208)
  c.lineWidth=1.5;c.strokeRect(17,17,478,190)
  c.fillStyle=paper;c.textAlign='center';c.textBaseline='middle'
  c.font='bold 66px "Songti SC", "Noto Serif CJK SC", serif';c.fillText(name,256,91,445)
  c.font='bold 31px Georgia,serif';c.fillText(english,256,159)
  c.beginPath();c.moveTo(64,158);c.lineTo(121,158);c.moveTo(391,158);c.lineTo(448,158);c.stroke()
  const map=w.texture(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return w.material(new T.MeshStandardMaterial({map,roughness:.68,emissiveMap:map,emissive:0xfff2d6,emissiveIntensity:.16}))
}

function shopInterior(w:Workshop) {
  const sill='#985f3f',panel='#c69166',shadow='#815e46'
  const lit=w.material(new T.MeshStandardMaterial({color:'#fff3ce',emissive:'#ffba5c',emissiveIntensity:1.06,roughness:.42}))
  const backing=document.createElement('canvas');backing.width=448;backing.height=336
  const c=backing.getContext('2d')!
  c.fillStyle='#a48162';c.fillRect(0,0,448,336)
  for(const x of [87,358]){
    const pool=c.createRadialGradient(x,59,5,x,68,212)
    pool.addColorStop(0,'#ffe2a5');pool.addColorStop(.32,'#eac28a');pool.addColorStop(1,'#bf946900')
    c.fillStyle=pool;c.fillRect(0,0,448,336)
  }
  for(let x=8;x<448;x+=35){c.fillStyle='#5e442218';c.fillRect(x,0,2,336);c.fillStyle='#ffe1a421';c.fillRect(x+2,0,1,336)}
  const painted=w.texture(new T.CanvasTexture(backing));painted.colorSpace=T.SRGBColorSpace
  const wall=w.material(new T.MeshStandardMaterial({map:painted,roughness:.88,emissive:0xffe3b7,emissiveMap:painted,emissiveIntensity:.16}))
  const glass=document.createElement('canvas');glass.width=256;glass.height=192
  const g=glass.getContext('2d')!,tint=g.createLinearGradient(0,0,182,192)
  tint.addColorStop(0,'#e5effa24');tint.addColorStop(.24,'#eef9fa08');tint.addColorStop(.29,'#f7fffc24')
  tint.addColorStop(.36,'#f7fffc22');tint.addColorStop(.365,'#e8f6f60a');tint.addColorStop(.392,'#edf7f70b')
  tint.addColorStop(.40,'#f7fffc1b');tint.addColorStop(.43,'#f7fffc1b');tint.addColorStop(.435,'#d6e5e508')
  tint.addColorStop(.84,'#d6e5e50c');tint.addColorStop(1,'#dde9e922')
  g.fillStyle=tint;g.fillRect(0,0,256,192)
  const sheen=w.texture(new T.CanvasTexture(glass));sheen.colorSpace=T.SRGBColorSpace
  const pane=w.material(new T.MeshBasicMaterial({map:sheen,transparent:true,depthWrite:false}))
  pane.userData.receiveShadow=false
  const plane=w.geometry(new T.PlaneGeometry(1,1))
  const plaques=shopNames.map((_,i)=>shopSign(w,i))
  const bread=w.geometry(new T.SphereGeometry(.5,9,6))
  const bottle=lathe(w,[[0,0],[.34,0],[.34,.50],[.27,.63],[.14,.70],[.14,.83],[.18,.85],[.18,.92],[0,.92]],10)
  const pot=lathe(w,[[0,0],[.28,0],[.35,.38],[.39,.42],[.39,.48],[.35,.50],[0,.50]],11)
  const leaf=w.geometry(new T.SphereGeometry(.50,6,4))
  const cup=lathe(w,[[0,0],[.28,0],[.42,.13],[.50,.65],[.44,.69],[.38,.20],[.23,.10],[0,.10]],12)
  const saucer=lathe(w,[[0,0],[.46,.014],[.52,.072],[.44,.082],[.28,.042],[0,.038]],12)
  const shelfColours=['#849891','#bc7054','#9d9b6f','#b08f58','#94666b','#67868a','#ded0a3']
  return (row:T.Group,x:number,h:number,kind:number,mirror:number,feature:boolean,parts:PlazaParts) => {
    const at=(dx:number,y:number,z:number):Point=>[x+dx*mirror,y,z]
    const slab=(dx:number,y:number,z:number,size:Point,shade:string,mat:T.Material=w.rough) =>
      w.put(row,w.box,mat,shade,at(dx,y,z),size,undefined,false)
    const mark=(geo:T.BufferGeometry,dx:number,y:number,z:number,size:Point,shade:string,mat:T.Material=w.rough,rot:Point=[0,0,0])=>
      w.put(row,geo,mat,shade,at(dx,y,z),size,rot,false)
    // The shop volume ends behind the storefront; visitors can see into these
    // open cases from oblique angles instead of looking at painted glass.
    slab(-.46,1.17,.39,[1.89,1.78,.10],['#f2d2a4','#d5c4a1','#d9cc98','#ecd1a6'][kind],wall)
    for(const dx of [-1.43,.53,1.42])slab(dx,1.17,.74,[.095,1.96,.73],sill)
    slab(-.46,.35,.75,[2,.28,.77],sill)
    slab(-.46,.48,.75,[2.02,.075,.79],'#e2bd83')
    slab(-.46,1.93,.74,[1.96,.105,.71],sill)
    for(const height of [.81,1.28,1.70]) {
      slab(-.46,height,.53,[1.72,.043,.285],panel)
      slab(-.46,height-.028,.675,[1.74,.025,.032],'#ead1a0')
    }
    for(const dx of [-1.14,.18]) {
      slab(dx,1.81,.48,[.019,.20,.019],shadow)
      mark(w.orb,dx,1.72,.56,[.19,.105,.18],'#f7c375',lit)
    }
    slab(-.46,1.88,.87,[1.75,.021,.04],'#f6c276',lit)
    for(let level=0;level<2;level++)for(let i=0;i<5;i++){
      const dx=-1.13+i*.315,base=[.84,1.315][level],z=.60+(i%2)*.037
      if(kind===0) {
        slab(dx,base+.014,z,[.27,.028,.22],'#c79c65')
        mark(bread,dx,base+.088,z,[.24,.14,.17],i%2?'#d99b59':'#b9753d')
        if(feature)mark(bread,dx+.012,base+.148,z+.012,[.115,.018,.034],'#f5c17f',w.rough,[0,.42,0])
      } else if(kind===1) {
        for(let j=0;j<3;j++) {
          const height=.205+((i*3+j+level)%4)*.035,xx=dx-.09+j*.081
          const shade=shelfColours[(i*2+j+level*3)%7]
          slab(xx,base+height*.5,z,[.072,height,.14],shade)
          if(feature)slab(xx,base+.052,z+.072,[.051,.016,.008],'#f4d998')
        }
      } else if(kind===2) {
        mark(pot,dx,base,z,[.20,.28,.20],i%2?'#a96d51':'#d1b18a')
        for(let j=0;j<3;j++){
          const a=j*2.39+i
          mark(leaf,dx+Math.sin(a)*.048,base+.20+j*.024,z+Math.cos(a)*.035,[.078,.16,.078],j%2?'#708253':'#4e6e4f',w.rough,[Math.cos(a)*.48,0,Math.sin(a)*.48])
        }
        mark(bread,dx,base+.31,z,[.092,.081,.09],i%2?'#e7b18e':'#c48191')
      } else if(level) {
        mark(bottle,dx,base,z,[.22,.31+(i%3)*.034,.22],i%2?'#7e9d91':'#b97d55')
        slab(dx,base+.12,z+.073,[.105,.075,.015],'#e9d7b1')
      } else {
        mark(saucer,dx,base,z,[.26,.21,.26],'#dac994')
        mark(cup,dx,base+.022,z,[.19,.18,.19],i%2?'#7f9a8f':'#e5c9a9')
      }
    }
    // The forward counter reads through the glass from the avenue's approach.
    const displayHeight=.63
    slab(-.46,displayHeight-.055,.88,[1.62,.095,.32],'#c9a177')
    for(let i=0;i<4;i++){
      const dx=-1.03+i*.37
      if(kind===0) {
        mark(bread,dx,displayHeight+.105,.88,[.32,.196,.20],i%2?'#d99752':'#b77c46')
      } else if(kind===1) {
        for(let j=0;j<3;j++)slab(dx,displayHeight+.024+j*.046,.87,[.24,.044,.21],shelfColours[(i+j*2)%7])
      } else if(kind===2) {
        mark(pot,dx,displayHeight,.87,[.29,.35,.29],'#b77a5d')
        for(let j=0;j<4;j++)mark(leaf,dx+Math.sin(j*2)*.06,displayHeight+.20+j*.024,.87,[.12,.21,.09],j%2?'#869960':'#708356',w.rough,[.2,j*.78,.14*j-.21])
      } else {
        mark(bottle,dx,displayHeight,.87,[.31,.39,.31],i%2?'#82a69c':'#d1ae7b')
      }
    }
    mark(plane,-.46,1.17,1.105,[1.86,1.41,1],'#fbf7e7',pane)
    for(const dx of [-1.40,-.47,.48])slab(dx,1.17,1.12,[.050,1.5,.055],sill)
    slab(-.46,1.57,1.123,[1.91,.045,.055],sill)
    // Recessed entrance with a glazed transom, raised panels and a brass pull.
    slab(.974,1.11,.72,[.82,1.75,.074],shadow)
    slab(.974,1.30,.77,[.65,1.10,.048],'#a7aa92',wall)
    mark(plane,.974,1.30,.797,[.65,1.10,1],'#f9f6ed',pane)
    slab(.974,1.41,.806,[.66,.042,.052],sill)
    slab(.974,.56,.788,[.64,.39,.055],panel)
    slab(.974,.56,.825,[.51,.267,.021],sill)
    slab(.974,.237,.91,[.86,.11,.49],'#d6b38e')
    slab(1.19,1.02,.839,[.053,.23,.054],'#cb9c52',parts.alloy)
    mark(w.orb,1.19,1.03,.881,[.078,.071,.075],'#e1b267',parts.alloy)
    slab(.974,1.97,.78,[.83,.081,.25],sill)
    mark(plane,.974,1.71,.798,[.55,.17,1],'#ecd199',lit)
    slab(-.42,h+.27,1.16,[1.60,.48,.15],sill)
    mark(plane,-.42,h+.27,1.242,[1.50,.438,1],'#fffaf1',plaques[kind])
    if(feature){
      // A blade sign faces both directions along the road.
      const px=x+1.34*mirror,py=h-.16,pz=1.67
      w.beam(row,[px,py+.085,1.09],[px,py+.085,2.04],.042,parts.alloy,shades.dusk)
      for(const dz of [-.20,.20])w.beam(row,[px,py+.08,pz+dz],[px,py-.10,pz+dz],.025,parts.alloy,shades.dusk)
      slab(1.34,py-.29,pz,[.065,.40,.76],sill)
      for(const face of [-1,1])w.put(row,plane,plaques[kind],'#fff9e7',[px+face*.035,py-.29,pz],[.72,.35,1],[0,face*Math.PI*.5,0],false)
    }
  }
}

function storefronts(w:Workshop,g:T.Group,parts:PlazaParts) {
  const roofShape=outline([[-1.66,0],[0,.98],[1.66,0],[1.61,-.10],[0,.81],[-1.61,-.10]])
  const roof=w.geometry(new T.ExtrudeGeometry(roofShape,{depth:2.43,bevelEnabled:false}))
  const facadeShape=outline([[-1.51,0],[1.51,0],[0,.90]])
  const pediment=w.geometry(new T.ExtrudeGeometry(facadeShape,{depth:.16,bevelEnabled:false}))
  // One real fabric strip with a curved fall and a scalloped hem.
  const strip=new T.Shape();strip.moveTo(-.17,0);strip.lineTo(.17,0);strip.lineTo(.17,-.19)
  strip.quadraticCurveTo(.02,-.37,-.17,-.19);strip.closePath()
  const hem=w.geometry(new T.ExtrudeGeometry(strip,{depth:.031,bevelEnabled:false}))
  const awning=buffered([-.169,0,0,.169,0,0,-.169,-.115,.32,.169,-.115,.32,
    -.169,-.308,.63,.169,-.308,.63],[0,2,1,1,2,3,2,4,3,3,4,5])
  const awningGeo=w.geometry(awning), fabric=w.material(new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.9}))
  const interior=shopInterior(w),cream='#f6dfb4'
  for(const side of [-1,1]) {
    const row=w.group(side<0?'西商街 · 彩篷橱窗':'东商街 · 彩篷橱窗',g)
    row.position.x=side*6.85;row.rotation.y=-side*Math.PI/2
    const block=(col:string,x:number,y:number,z:number,dx:number,dy:number,dz:number,mat:T.Material=w.stone)=>{
      w.put(row,w.box,mat,col,[x,y,z],[dx,dy,dz])
    }
    for(let i=0;i<5;i++) {
      const x=(i-2)*3.63+side*.4, h=[2.41,2.58,2.39,2.76,2.52][i]
      const accents=['#719d99','#c97671','#a98b9f','#bc7964','#749398']
      const color=accents[(i+Number(side<0))%5]
      block('#c5ac8f',x,.12,0,3.38,.24,2.34)
      const plaster=['#e6c8a5','#efd4af','#dfbf9f'][i%3]
      block(plaster,x,h/2+.12,-.38,3.15,h,1.38)
      for(const sign of [-1,1])block(plaster,x+sign*1.51,h/2+.12,.69,.13,h,.77)
      block(plaster,x,(h+2.04)*.5+.06,.69,3.14,h-2.04+.12,.77)
      w.put(row,pediment,w.stone,cream,[x,h+.11,.983],[1,1,1])
      w.put(row,roof,w.rough,color,[x,h+.15,-1.21],[1,1,1])
      block('#c19a74',x,h+.10,1.13,3.25,.127,.16)
      interior(row,x,h,([0,1,2,3,1][side<0?i:4-i]+(side>0?2:0))%4,-side,side*x>-.1,parts)
      for(let s=0;s<9;s++) {
        const xx=x+(s-4)*.337, col=s%2?'#fff0cf':color
        w.put(row,awningGeo,fabric,col,[xx,h-.21,1.16],[1,1,1])
        w.put(row,hem,fabric,col,[xx,h-.516,1.78],[1,1,1])
      }
      for(const sign of [-1,1])w.beam(row,[x+sign*1.41,h-.70,1.10],[x+sign*1.41,h-.51,1.77],.043,parts.alloy,shades.dusk)
      for(let t=0;t<6;t++){
        const dx=-1.34+t*.53
        w.beam(row,[x+dx,h+.20+(1-Math.abs(dx)/1.66)*.98,-1.21],[x+dx,h+.20+(1-Math.abs(dx)/1.66)*.98,1.23],.024,w.rough,'#b09b85')
      }
      parts.flowers(row,x+1.28,.16,1.31,.65,700+i)
    }
  }
}

function tower(w:Workshop,g:T.Group,parts:PlazaParts,windows:T.Material,x:number,z:number,radius:number,h:number,theme:string,spin:number) {
  const floor=2.95,levels=19,sides=28,verts:number[]=[],uv:number[]=[],idx:number[]=[]
  function point(t:number,a:number,out=0):Point {
    const profile=Math.max(.018,Math.pow(1-t,.64))*(.78+.31*Math.sin(t*Math.PI))
    const twist=a+spin*t
    const r=radius*profile*(1+.067*Math.cos(5*a))+out
    return [Math.cos(twist)*r+Math.sin(t*Math.PI*.87)*radius*.19,t*h,Math.sin(twist)*r]
  }
  for(let j=0;j<=levels;j++)for(let i=0;i<=sides;i++){
    verts.push(...point(j/levels,i*Math.PI*2/sides));uv.push(i/sides*4,j/levels*1.8)
    if(i&&j){const b=j*(sides+1)+i,p=b-sides-1;idx.push(p-1,b-1,b,p-1,b,p)}
  }
  const origin:Point=[x,floor,z],one:Point=[1,1,1]
  w.put(g,w.geometry(buffered(verts,idx,undefined,uv)),windows,theme,origin,one)
  for(const [offset,width,shade] of [[.12,.37,'#d6a87b'],[2.65,.23,'#e9c68f']] as const){
    const v:number[]=[],ii:number[]=[]
    for(let j=0;j<=42;j++){
      const t=j/42,a=offset+5.18*t
      v.push(...point(t,a,.036),...point(t,a+width,.036))
      if(j){const b=j*2;ii.push(b-2,b,b+1,b-2,b+1,b-1)}
    }
    const sash=w.material(new T.MeshStandardMaterial({side:T.DoubleSide,metalness:.44,roughness:.32}))
    w.put(g,w.geometry(buffered(v,ii)),sash,shade,origin,one)
  }
  // Thin diagonal mullions form the diamond lattice visible on the pointed glass towers.
  const mullions:T.BufferGeometry[]=[]
  for(let k=0;k<7;k++)for(const dir of [-1,1]){
    const pts:Point[]=Array.from({length:24},(_,j)=>point(j/23,k*Math.PI*2/7+dir*j/23*2.55,.043))
    mullions.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),32,.025,4,false))
  }
  w.put(g,w.geometry(mergeGeometries(mullions)),parts.alloy,shades.paleGold,origin,one)
  mullions.forEach(geo=>geo.dispose())
  w.put(g,w.tube,parts.alloy,shades.gold,[x,floor+h+.18,z],[.051,.49,.051])
  for(const [d,y,th] of [[2.48,1.53,2.81],[2.66,2.43,.15],[2.56,2.79,.12],[2.72,2.96,.18]])
    w.put(g,w.disc,w.stone,y>2.8?'#eacb9f':'#ddc9a7',[x,y,z],[d*radius,th,d*radius])
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6
    w.put(g,w.box,windows,'#a5c4c7',[x+Math.sin(a)*radius*1.24,1.71,z+Math.cos(a)*radius*1.24],
      [.39*radius,1.09,.034],[0,a,0])
  }
}

function observatory(w:Workshop,g:T.Group,parts:PlazaParts,windows:T.Material,x:number,z:number) {
  const radial=2.63
  for(const [r,y,h] of [[2.72,.14,.28],[2.50,1.35,2.31],[2.67,2.50,.24],[2.79,3.59,.27]]) {
    w.put(g,w.disc,w.stone,y===1.35?'#dfc7a7':'#efd6b0',[x,y,z],[r*2,h,r*2])
  }
  const arch=outline([[-.32,0],[.32,0],[.32,.54],[.28,.69],[.15,.79],[0,.83],[-.15,.79],[-.28,.69],[-.32,.54]])
  const archWindow=w.geometry(new T.ExtrudeGeometry(arch,{depth:.042,bevelEnabled:false}))
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,s=Math.sin(a),c=Math.cos(a)
    w.put(g,w.tube,w.stone,shades.stone,[x+s*2.4,3.11,z+c*2.4],[.22,1.12,.22])
    w.put(g,archWindow,windows,'#f1cca1',[x+s*2.49,1.01,z+c*2.49],[1,1,1],[0,a,0])
  }
  const dome=w.geometry(new T.SphereGeometry(1,48,18,0,Math.PI*2,0,Math.PI/2))
  w.put(g,dome,windows,'#78aacb',[x,3.74,z],[radial,1.85,radial])
  const rib=curve(w,Array.from({length:15},(_,i)=>[0,Math.sin(i*Math.PI/28)*1.87,Math.cos(i*Math.PI/28)*radial]),.032,24)
  for(let i=0;i<16;i++)w.put(g,rib,parts.alloy,shades.gold,[x,3.74,z],[1,1,1],[0,i*Math.PI/8,0])
  for(const a of [.25,.53,.82,1.10]){
    const scale=Math.cos(a)*radial
    w.put(g,w.torus,parts.alloy,shades.gold,[x,3.74+Math.sin(a)*1.85,z],[scale,scale,.54],[-Math.PI/2,0,0])
  }
  w.put(g,parts.finial,parts.alloy,shades.gold,[x,5.56,z],[.48,.91,.48])
}

function tieredTower(w:Workshop,g:T.Group,parts:PlazaParts,windows:T.Material,x:number,z:number,radius:number,height:number) {
  const levels=4,story=height*.72/levels
  for(let j=0;j<levels;j++) {
    const base=.18+j*story,r=radius*(1.23-.148*j)
    w.put(g,w.disc,w.stone,j%2?'#e4caa1':'#e5d0ac',[x,base+story*.5,z],[r*2,story,r*2])
    w.put(g,w.disc,w.stone,'#c9b78e',[x,base+story-.07,z],[r*2.20,.24,r*2.20])
    w.put(g,w.disc,w.grass,'#94a474',[x,base+story+.065,z],[r*2.17,.083,r*2.17])
    for(let i=0;i<14;i++) {
      const a=i*Math.PI/7
      w.put(g,w.box,windows,'#adb9b5',[x+Math.sin(a)*r,base+story*.53,z+Math.cos(a)*r],
        [r*.22,story*.47,.058],[0,a,0])
      w.put(g,w.box,w.stone,'#f0d9b4',[x+Math.sin(a)*r,base+story*.775,z+Math.cos(a)*r],[r*.30,.095,.10],[0,a,0])
      if(i%2===0&&j<3)w.put(g,w.orb,w.rough,'#8b9f69',[x+Math.sin(a)*r*.99,base+story+.166,z+Math.cos(a)*r*.99],[.37,.38,.39])
    }
  }
  const top=levels*story+.26,r=radius*.79,h=height*.31
  const roof=lathe(w,[[r,0],[r*1.03,.10],[r*.92,.25],[r*.83,h*.33],[r*.65,h*.62],
    [r*.31,h*.81],[r*.09,h*.97],[0,h]],28)
  w.put(g,roof,windows,'#91b1c2',[x,top,z],[1,1,1])
  const rib=curve(w,[[0,.02,r*1.01],[0,h*.31,r*.86],[0,h*.61,r*.67],[0,h*.83,r*.30],[0,h,.015]],.031,18)
  for(let j=0;j<8;j++){
    w.put(g,rib,parts.alloy,shades.gold,[x,top,z],[1,1,1],[0,j*Math.PI/4,0])
  }
  w.put(g,parts.finial,parts.alloy,shades.gold,[x,top+h,z],[.46,.81,.46])
}

export function buildCityArchitecture(w:Workshop,g:T.Group,parts:PlazaParts) {
  storefronts(w,g,parts)
  const glazing=glass(w)
  const towers:[number,number,number,number,string,number][]=[
    [-16.4,-12.2,2.1,8.2,'#e3b486',.49],[-11.4,-17.9,1.78,9.7,'#92c2d3',-.74],
    [-7.6,-14.3,1.55,8.2,'#dfbd82',.96],[-4.9,-19.1,2.17,10.8,'#acc9be',.65],
    [2.4,-21.6,2.57,12.05,'#dba5ac',1.53],[7.1,-21.7,2.16,10.44,'#80bdcd',-.89],
    [11.1,-16.8,1.68,8.35,'#e2b5b0',.96],[16,-15.6,1.68,8.1,'#c4bae1',.39],
  ]
  towers.forEach((data,index)=>{
    if([0,2,3,7].includes(index))tieredTower(w,g,parts,glazing,data[0],data[1],data[2],data[3])
    else tower(w,g,parts,glazing,...data)
  })
  for(const height of [7.3,8.9]){
    w.put(g,w.box,glazing,'#d3d9cf',[4.68,height,-21.65],[4.01,.31,.61],[0,.025,0])
    w.put(g,w.box,parts.alloy,shades.paleGold,[4.68,height-.19,-21.65],[4.03,.064,.69],[0,.025,0])
  }
  observatory(w,g,parts,glazing,8.1,-12.76)
  observatory(w,g,parts,glazing,-18.2,5.0)
}
