import * as T from 'three'
import { Workshop, buffered, randomSequence, type Point } from './workshop'
import { curve, lathe, outline, relief, shades, type PlazaParts } from './plazaDetails'

type Section = [y:number, radiusX:number, radiusZ:number, x?:number, z?:number]

function loft(w:Workshop, sections:Section[]) {
  const v:number[]=[],uv:number[]=[],idx:number[]=[]
  const steps=32
  for(let j=0;j<sections.length;j++){
    const [y,rx,rz,dx=0,dz=0]=sections[j]
    for(let i=0;i<=steps;i++){
      const a=i*Math.PI*2/steps
      v.push(dx+rx*Math.cos(a),y,dz+rz*Math.sin(a));uv.push(i/steps,j/(sections.length-1))
      if(i&&j){const b=j*(steps+1)+i,p=b-steps-1;idx.push(p-1,b-1,b,p-1,b,p)}
    }
  }
  return w.geometry(buffered(v,idx,undefined,uv))
}

function petMeshes(w:Workshop) {
  const round=w.geometry(new T.SphereGeometry(.5,32,20))
  const small=w.geometry(new T.SphereGeometry(.5,14,10))
  const c=document.createElement('canvas');c.width=c.height=256
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#f6f4ee';ctx.fillRect(0,0,256,256)
  for(let i=0;i<4100;i++){
    const x=w.rng()*260-2,y=w.rng()*260-2
    ctx.strokeStyle=w.rng()<.5?'rgba(153,131,105,.12)':'rgba(255,255,255,.32)'
    ctx.lineWidth=.48+w.rng()*.73;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+.5,y+2,x+(w.rng()-.5)*2,y+2+w.rng()*4);ctx.stroke()
  }
  const map=w.texture(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace
  const coat=w.material(new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.008,roughness:.87}))
  const glossy=w.material(new T.MeshPhysicalMaterial({roughness:.17,clearcoat:.68,clearcoatRoughness:.21}))
  function oval(g:T.Group,col:string,pos:Point,size:Point,rotation:Point=[0,0,0],mat:T.Material=coat) {
    w.put(g,Math.max(...size)<.26?small:round,mat,col,pos,size,rotation)
  }
  function eye(g:T.Group,x:number,y:number,z:number,size:number) {
    oval(g,'#68462d',[x,y,z],[size*1.04,size*1.13,size*.59],[0,0,0],glossy)
    oval(g,'#221e1e',[x,y+.006,z+size*.16],[size*.74,size*.89,size*.49],[0,0,0],glossy)
    oval(g,'#fffcde',[x-size*.19,y+size*.24,z+size*.36],[size*.24,size*.24,size*.13],[0,0,0],glossy)
  }
  const noseShape=new T.Shape()
  noseShape.moveTo(-.46,.17);noseShape.bezierCurveTo(-.53,.46,.52,.46,.47,.14)
  noseShape.bezierCurveTo(.43,-.06,.14,-.32,0,-.33);noseShape.bezierCurveTo(-.15,-.29,-.41,-.07,-.46,.17)
  const nose=relief(w,noseShape,.15,.048)
  return {coat,glossy,round,oval,eye,nose}
}
type Pets=ReturnType<typeof petMeshes>

// Feathering on the golden retriever is carved in clumps. The grooves follow the
// coat from the throat to the sternum, down each ear, and along the plume of the tail.
function retrieverFeathering(w:Workshop,g:T.Group,p:Pets) {
  const rng=randomSequence(271)
  const v:number[]=[],n:number[]=[],c:number[]=[],uv:number[]=[]
  function lock(base:Point,tip:Point,width:number,tint:string,bend:number){
    const start=v.length/3
    const shade=new T.Color(tint)
    for(let j=0;j<=7;j++){
      const t=j/7,u=Math.sin(Math.PI*t),r=width*(.38+.67*Math.sin(Math.PI*(.12+.88*t)))*(1-.95*t*t)
      const x=base[0]*(1-t)+tip[0]*t+bend*u,y=base[1]*(1-t)+tip[1]*t,z=base[2]*(1-t)+tip[2]*t+.019*u
      for(let k=0;k<7;k++){
        const a=k*2*Math.PI/6
        v.push(x+r*Math.cos(a),y,z+r*.66*Math.sin(a))
        const light=.88+.08*t+.055*Math.cos(a)
        c.push(shade.r*light,shade.g*light,shade.b*light);uv.push(k/6,t)
        if(j&&k){const i=start+j*7+k;n.push(i-8,i-7,i,i-8,i,i-1)}
      }
    }
  }
  for(let i=0;i<7;i++)for(let j=0;j<10-i;j++){
    const count=10-i,x=(j-(count-1)/2)*.067+(rng()-.5)*.032,y=1.52-i*.086
    const forward=.498-.078*(x/.35)**2+.018*Math.sin(j*1.8)
    lock([x,y,forward],[x+x*.16+(rng()-.5)*.055,y-.14-rng()*.14,forward-.036],.041+rng()*.027,
      ['#e4b476','#dbab6c','#efc68a','#e7b77d'][Math.floor(rng()*4)],(rng()-.5)*.048)
  }
  for(const side of [-1,1])for(let j=0;j<15;j++){
    const x=side*(.385+.13*rng()),y=1.08+rng()*.39
    lock([x,y,.16+rng()*.14],[x+side*(.03+rng()*.04),y-.15-rng()*.13,.17+rng()*.12],.033+rng()*.035,
      j%3?'#dbaa6e':'#e6b77d',side*.015)
  }
  for(const side of [-1,1])for(let j=0;j<19;j++){
    const t=j/18,y=2.21-.47*t,x=side*(.403+.115*t+(rng()-.5)*.12),z=.202+(rng()-.5)*.10
    lock([x,y,z],[x+side*(.016+rng()*.045),y-.10-rng()*.125,z+.037],.035+rng()*.017,
      j%4===0?'#d8a261':j%3===0?'#d49a57':'#c99653',side*(.006+rng()*.018))
  }
  for(let i=0;i<23;i++){
    const t=i/22,x=.53+.40*t,y=.36+.48*t,z=-.29+.14*rng()
    lock([x,y,z],[x+.035+.06*t,y-.13,z+.04],.045+rng()*.027,i%3?'#e0ad6f':'#edc181',.035)
  }
  const mat=w.material(p.coat.clone());mat.vertexColors=true
  w.put(g,w.geometry(buffered(v,n,c,uv)),mat,'#ffffff',[0,0,0],[1,1,1])
}

function dog(w:Workshop,g:T.Group,p:Pets,parts:PlazaParts) {
  const fur='#dca358',amber='#c58a49',cream='#efc78a'
  const body=loft(w,[[.18,.05,.06],[.25,.37,.47,0,-.09],[.43,.53,.60,0,-.12],[.69,.57,.59,0,-.10],
    [.93,.50,.52,0,-.07],[1.22,.43,.43,0,.022],[1.48,.41,.35,0,.09],[1.63,.30,.29,0,.10],[1.69,.10,.12]])
  w.put(g,body,p.coat,fur,[0,0,0],[1,1,1])
  const chest=loft(w,[[.61,.07,.06],[.78,.26,.16],[1.12,.37,.21],[1.43,.33,.18],[1.60,.24,.12],[1.62,.06,.04]])
  w.put(g,chest,p.coat,'#e4b374',[0,0,.263],[1,1,1])
  const fore=loft(w,[[.07,.06,.08],[.15,.16,.16],[.31,.13,.145],[.66,.142,.16],[.94,.17,.18],[1.12,.16,.14],[1.18,.065,.07]])
  for(const side of [-1,1]){
    p.oval(g,fur,[side*.416,.51,-.195],[.52,.89,.79],[.16,0,side*-.12])
    p.oval(g,amber,[side*.48,.161,.042],[.34,.265,.53])
    w.put(g,fore,p.coat,fur,[side*.244,0,.258],[1,1,1],[.04,0,side*-.036])
    p.oval(g,cream,[side*.253,.125,.431],[.318,.232,.45])
    for(const d of [-1,0,1]) {
      p.oval(g,'#e8bb7f',[side*.254+d*.083,.113,.596],[.106,.144,.154])
      p.oval(g,'#d9ac75',[side*.48+d*.070,.128,.241],[.1,.124,.131])
    }
  }
  // The retriever's tail sweeps up around the hind leg and tapers to a feathered tip.
  const tail=loft(w,[[0,.035,.04],[.09,.155,.15,.06],[.22,.148,.139,.19],[.36,.131,.114,.26],
    [.48,.1,.08,.29],[.61,.057,.064,.286],[.69,.002,.004,.245]])
  w.put(g,tail,p.coat,fur,[.44,.27,-.32],[1,1,1],[.2,.15,-.41])
  const head=loft(w,[[1.53,.12,.15],[1.62,.315,.31],[1.77,.416,.37],[1.97,.47,.423],
    [2.16,.469,.400],[2.32,.405,.35],[2.43,.289,.248],[2.49,.114,.11],[2.51,.012,.018]])
  w.put(g,head,p.coat,fur,[0,0,.118],[1,1,1])
  const ear=loft(w,[[0,.013,.018],[.045,.093,.081],[.15,.143,.112],[.33,.166,.124],
    [.485,.149,.13],[.61,.116,.098],[.68,.041,.04],[.70,.002,.005]])
  for(const side of [-1,1]) {
    w.put(g,ear,p.coat,amber,[side*.542,1.595,.116],[1,1,1],[.08,0,side*.31])
    p.eye(g,side*.189,2.127,.508,.124)
    p.oval(g,'#eac188',[side*.204,2.197,.457],[.197,.063,.080],[0,0,-side*.22])
  }
  // Open, inset mouth sits below two muzzle cushions and a rounded triangular nose.
  const mouth=new T.Shape()
  mouth.moveTo(-.213,.073);mouth.bezierCurveTo(-.134,.046,-.065,.015,0,.012)
  mouth.bezierCurveTo(.084,.015,.156,.052,.211,.087)
  mouth.bezierCurveTo(.165,-.014,.128,-.145,.015,-.163)
  mouth.bezierCurveTo(-.114,-.163,-.159,-.045,-.213,.073)
  w.put(g,relief(w,mouth,.032,.022),p.glossy,'#503631',[0,1.905,.525],[.92,.84,1])
  p.oval(g,'#dca970',[0,1.791,.47],[.349,.149,.239])
  p.oval(g,'#f6e4bf',[.137,1.912,.535],[.041,.065,.027])
  p.oval(g,'#c87e76',[.009,1.798,.571],[.127,.119,.059],[.28,0,0],p.glossy)
  p.oval(g,'#e8bc82',[0,1.740,.401],[.33,.130,.192])
  for(const side of [-1,1]){
    p.oval(g,cream,[side*.107,1.972,.483],[.32,.244,.324],[.04,side*.09,0])
    for(const [dx,dy] of [[.01,.018],[.049,-.005],[.072,.019]])
      p.oval(g,'#b18254',[side*(.1+dx),1.948+dy,.586-2*dx*dx],[.014,.014,.014])
  }
  // The long nasal bridge and separated chin keep the profile recognisably retriever-like.
  p.oval(g,'#deb377',[0,2.034,.493],[.31,.212,.316],[-.19,0,0])
  w.put(g,p.nose,p.glossy,'#3b342e',[0,2.033,.647],[.224,.181,.18],[.13,0,0])
  for(const side of [-1,1])p.oval(g,'#2f2b26',[side*.052,2.039,.688],[.038,.018,.008],[-.04,0,side*.27])
  retrieverFeathering(w,g,p)
  w.put(g,w.torus,parts.alloy,'#a46e39',[0,1.555,.125],[.360,.340,1.98],[-Math.PI/2,0,0])
  w.put(g,w.torus,parts.alloy,shades.gold,[0,1.470,.480],[.046,.054,.35])
  p.oval(g,'#e8b658',[0,1.381,.491],[.128,.151,.044],[0,0,0],parts.alloy)
}

function cat(w:Workshop,g:T.Group,p:Pets,parts:PlazaParts) {
  const ivory='#f1dfbf'
  p.oval(g,ivory,[0,.45,-.05],[.702,.89,.75],[.06,0,0])
  p.oval(g,ivory,[0,.82,.03],[.61,.85,.58],[-.08,0,0])
  p.oval(g,'#fcf1d8',[0,.82,.219],[.48,.68,.33])
  for(const side of [-1,1]) {
    p.oval(g,ivory,[side*.283,.32,-.13],[.35,.51,.52])
    p.oval(g,'#f2dfc1',[side*.295,.099,.093],[.23,.151,.302])
    p.oval(g,'#f7e7cd',[side*.144,.34,.21],[.174,.581,.182],[.06,0,side*.038])
    p.oval(g,'#fff0d3',[side*.148,.101,.276],[.181,.156,.226])
    for(const dx of [-.05,0,.05])p.oval(g,'#f5e6ca',[side*.149+dx,.075,.358],[.062,.103,.088])
  }
  p.oval(g,ivory,[0,1.245,.067],[.833,.699,.664])
  const ear=relief(w,outline([[-.168,-.1],[.16,-.1],[.045,.275],[-.002,.301],[-.045,.188]]),.132,.028)
  for(const s of [-1,1]){
    w.put(g,ear,p.coat,ivory,[s*.264,1.453,.05],[1,1,1],[.15,0,-s*.24])
    w.put(g,ear,p.coat,'#dbad9b',[s*.266,1.467,.172],[.63,.7,.30],[.15,0,-s*.24])
  }
  const smileEye=curve(w,[[-.079,-.017,0],[-.042,.015,.012],[.02,.026,.017],[.077,-.008,0]],.017,15)
  for(const s of [-1,1]){
    w.put(g,smileEye,p.glossy,'#534137',[s*.17,1.272,.352],[1,1,1],[0,s*.27,-s*.05])
    p.oval(g,'#f8e9d2',[s*.085,1.156,.349],[.22,.153,.17])
    for(let j=0;j<3;j++){
      const y=1.16+j*.028
      w.beam(g,[s*.14,y,.367],[s*(.43+j*.028),y+(j-1)*.06,.31],.006,p.coat,'#cabda5')
    }
  }
  w.put(g,p.nose,p.glossy,'#ce9683',[0,1.198,.433],[.122,.105,.093])
  const tail=curve(w,[[.18,.22,-.25],[.39,.19,-.24],[.50,.30,-.14],[.51,.45,-.06],[.46,.52,-.02]],.077)
  w.put(g,tail,p.coat,ivory,[0,0,0],[1,1,1])
  w.put(g,w.torus,parts.alloy,'#aa8451',[0,.998,.045],[.255,.215,1.25],[-Math.PI/2,0,0])
  p.oval(g,'#e2b565',[0,.926,.279],[.07,.103,.037],[0,0,.13],parts.alloy)
}

function rabbit(w:Workshop,g:T.Group,p:Pets) {
  const cream='#dcb68e'
  p.oval(g,cream,[0,.35,-.03],[.48,.66,.53])
  p.oval(g,'#e7c7a4',[0,.645,.032],[.46,.43,.436])
  for(const s of [-1,1]){
    p.oval(g,cream,[s*.182,.207,-.091],[.26,.33,.31])
    p.oval(g,'#ebcaa5',[s*.15,.089,.081],[.20,.13,.302])
    p.oval(g,cream,[s*.096,.248,.150],[.129,.30,.116],[.17,0,0])
    p.oval(g,'#eed2b5',[s*.099,.102,.194],[.117,.124,.18])
    const rot=-s*(s<0?.69:.14)
    p.oval(g,cream,[s*(s<0?.17:.12),.931,-.015],[.16,.50,.119],[-.11,0,rot])
    p.oval(g,'#d99e92',[s*(s<0?.175:.126),.945,.038],[.095,.371,.035],[-.11,0,rot])
    p.eye(g,s*.107,.67,.216,.047)
    p.oval(g,'#eed0ae',[s*.045,.603,.222],[.114,.089,.081])
  }
  w.put(g,p.nose,p.glossy,'#b58a7c',[0,.629,.264],[.058,.052,.050])
  p.oval(g,'#f0d9bd',[.138,.294,-.26],[.20,.20,.18])
}

export function animalStatues(w:Workshop,parent:T.Group,y:number,parts:PlazaParts) {
  const p=petMeshes(w)
  const golden=w.group('金毛 · 垂耳、项圈与铭牌',parent)
  golden.position.set(.52,y,0);golden.rotation.y=-.13;golden.scale.setScalar(1.17);dog(w,golden,p,parts)
  const feline=w.group('白猫 · 立耳与微笑',parent)
  feline.position.set(-.62,y,.17);feline.rotation.y=.10;feline.scale.setScalar(1.03);cat(w,feline,p,parts)
  const bun=w.group('垂耳兔 · 喷泉雕像',parent)
  bun.position.set(-1.29,y,.22);bun.rotation.y=.19;rabbit(w,bun,p)
  const hedgehog=w.group('花坛边的两只刺猬',parent)
  hedgehog.position.y=.192
  for(const sign of [-1,1]){
    const x=sign*1.31
    p.oval(hedgehog,'#cfa276',[x,y-.09,1.02],[.45,.37,.50])
    p.oval(hedgehog,'#e3bd91',[x+.092*sign,y-.13,1.22],[.226,.194,.206])
    p.oval(hedgehog,'#5a4437',[x+.103*sign,y-.095,1.307],[.058,.045,.041],[0,0,0],p.glossy)
    for(let j=0;j<14;j++){
      const a=j*2.4,r=.14*Math.sqrt(j/14)
      p.oval(hedgehog,'#9e774d',[x+Math.sin(a)*r,y+.079-Math.abs(r)*.27,1+Math.cos(a)*r],
        [.035,.040,.050],[0,a,0])
    }
  }
  const bird=w.group('金环上的小鸟',parent)
  bird.position.set(0,4.79,0)
  p.oval(bird,'#f3c675',[0,.145,0],[.34,.30,.49],[-.12,0,0])
  p.oval(bird,'#f5d294',[0,.302,.16],[.274,.273,.255])
  for(const s of [-1,1]){
    p.oval(bird,'#e6b461',[s*.148,.147,-.044],[.080,.183,.33],[.2,0,-s*.18])
    p.eye(bird,s*.068,.327,.27,.028)
  }
  p.oval(bird,'#d49344',[0,.28,.308],[.085,.051,.101])
  p.oval(bird,'#e2ae60',[0,.158,-.246],[.144,.097,.291],[-.25,0,0])
}
