import * as T from 'three'
import { buildBoot } from './visitor-boots'
import { Workshop, buffered, type Point } from './workshop'

import { portrait } from './visitor-portrait'
import { makeSatchel } from './visitor-satchel'
import { headwear } from './visitor-headwear'
import { makeWaves } from './visitor-waves'

type Style = 'male'|'female'
type Ring = [y:number, rx:number, rz:number, z?:number]

/**
 * These offline modelling pieces share coordinates so seams can be inspected
 * together. The exporter converts them to the named joints' local coordinates.
 */
export function visitors(w:Workshop,parent:T.Group,style:Style='female') {
  const male=style==='male'
  const human=w.group(male?'VisitorInCap':'VisitorInBeret',parent)
  const dog=w.group('Corgi',parent)
  const plush=w.material(new T.MeshStandardMaterial({roughness:.92}))
  plush.name='Complexion and wool'
  const woven=w.material(new T.MeshStandardMaterial({roughness:.88}))
  woven.name='Woven cloth'
  const knit=w.material(new T.MeshStandardMaterial({roughness:.95}))
  knit.name='Rib knit'
  const leather=w.material(new T.MeshStandardMaterial({roughness:.56}))
  const metal=w.material(new T.MeshStandardMaterial({roughness:.31,metalness:.43}))
  const hair=w.material(new T.MeshStandardMaterial({roughness:.46}))
  const glossy=w.material(new T.MeshStandardMaterial({roughness:.23}))
  leather.name='Saddle leather';metal.name='Antique brass'
  hair.name='Chestnut hair';glossy.name='Eyes'
  const sphere=w.geometry(new T.SphereGeometry(1,24,16))
  const bead=w.geometry(new T.SphereGeometry(1,12,8))
  const joint=(p:T.Group,name:string,pivot:Point)=>{
    const g=w.group(name,p);g.userData.pivot=pivot;return g
  }
  function oval(g:T.Group,p:Point,s:Point,color:string,mat:T.Material=plush,r:Point=[0,0,0]) {
    w.put(g,Math.max(...s)<.046?bead:sphere,mat,color,p,s,r)
  }
  function stitch(g:T.Group,points:Point[],r:number,color:string,mat:T.Material=leather) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    w.put(g,w.geometry(new T.TubeGeometry(path,Math.max(9,points.length*3),r,6,false)),mat,color,[0,0,0],[1,1,1])
  }
  function profile(g:T.Group,rows:Ring[],color:string,mat:T.Material,loc:Point=[0,0,0],folds=0) {
    const v:number[]=[],idx:number[]=[]
    const count=40
    for(let j=0;j<rows.length;j++) {
      const [y,rx,rz,dz=0]=rows[j]
      for(let i=0;i<=count;i++){
        const a=i/count*Math.PI*2,f=1+folds*Math.cos(12*a+.44*j)*(1-j/rows.length)
        v.push(rx*Math.cos(a)*f,y,dz+rz*Math.sin(a)*f)
        if(i&&j){const b=j*(count+1)+i,p=b-count-1;idx.push(p-1,b-1,b,p-1,b,p)}
      }
    }
    // Duplicate the rim so the cloth keeps its radial normal where the hem turns under.
    for(const j of [0,rows.length-1]){
      const offset=v.length/3,center=offset+count
      for(let i=0;i<count;i++){
        const k=3*(j*(count+1)+i)
        v.push(v[k],v[k+1],v[k+2])
      }
      v.push(0,rows[j][0],rows[j][3]??0)
      for(let i=0;i<count;i++){
        const a=offset+i,b=offset+(i+1)%count
        if(j===0)idx.push(center,a,b)
        else idx.push(center,b,a)
      }
    }
    w.put(g,w.geometry(buffered(v,idx)),mat,color,loc,[1,1,1])
  }
  function ribbon(g:T.Group,points:Point[],widths:number[],depths:number[],tint:string,mat:T.Material,angle=0,highlight?:string,rootTone?:string) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const v:number[]=[],c:number[]=[],ix:number[]=[],steps=24,sides=12
    const base=new T.Color(tint),glint=new T.Color(highlight??tint),rootColor=new T.Color(rootTone??tint)
    for(let j=0;j<=steps;j++){
      const t=j/steps,pt=path.getPoint(t),tan=path.getTangent(t)
      const twist=angle+.19*Math.sin(Math.PI*t*1.7)
      const right=new T.Vector3(Math.cos(twist),0,Math.sin(twist))
      right.addScaledVector(tan,-tan.dot(right)).normalize()
      const normal=new T.Vector3().crossVectors(tan,right).normalize()
      const k=t*(widths.length-1),a=Math.min(Math.floor(k),widths.length-2),u=k-a
      const width=T.MathUtils.lerp(widths[a],widths[a+1],u),depth=T.MathUtils.lerp(depths[a],depths[a+1],u)
      for(let i=0;i<=sides;i++){
        const b=i/sides*Math.PI*2,cs=Math.cos(b),sn=Math.sin(b)
        const p=pt.clone().addScaledVector(right,cs*width).addScaledVector(normal,sn*depth)
        v.push(p.x,p.y,p.z)
        const col=base.clone().lerp(glint,Math.pow(Math.max(0,sn),3)*.68)
        if(rootTone)col.lerp(rootColor,1-T.MathUtils.smoothstep(t,.38,.74))
        c.push(col.r,col.g,col.b)
        if(i&&j){const k=j*(sides+1)+i,p=k-sides-1;ix.push(p-1,p,k,p-1,k,k-1)}
      }
    }
    w.put(g,w.geometry(buffered(v,ix,c)),mat,'#ffffff',[0,0,0],[1,1,1])
  }
  const hips=joint(human,'Pelvis',[0,.512,0])
  const spine=joint(hips,'Spine',[0,.575,0]),torso=joint(spine,'Chest',[0,.64,-.005])
  const neck=joint(torso,'Neck',[0,.975,-.005]),head=joint(neck,'Head',[0,1.004,-.005])
  for(const s of [-1,1]){
    const side=s<0?'L':'R',x=s*.102
    const thigh=joint(hips,'Hip'+side,[x,.505,0]),shin=joint(thigh,'Knee'+side,[x,.305,.006])
    const shoe=joint(shin,'Ankle'+side,[x,.141,.008])
    if(male) {
      profile(thigh,[[.273,.076,.071],[.314,.093,.084],[.391,.095,.091],[.459,.108,.104],[.531,.087,.093]],'#758071',woven,[x,0,0],.027)
      profile(shin,[[.140,.052,.047,.006],[.162,.054,.047,.006],[.179,.056,.049,.006],[.185,.059,.052,.006],
        [.192,.077,.068,.004],[.202,.081,.072],[.215,.071,.071],
        [.263,.083,.081],[.293,.088,.083],[.328,.080,.071]],'#718071',woven,[x,0,0],.045)
      // Cargo pocket tapers round the thigh; the flap sits over its gusset.
      for(const flap of [false,true]){
        const v:number[]=[],ix:number[]=[],rows=10,cols=18
        for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
          const u=i/cols*2-1,t=j/rows,a=u*.80
          const y=(flap?.410:.346)+t*(flap?.037:.092)+.010*u*u
          const lift=Math.sin(Math.PI*t)**.5*Math.cos(a*1.71)
          const r=.099+.005*t+(flap?.013:.008)*lift+(flap?.008:0)
          v.push(x+s*r*Math.cos(a),y,r*Math.sin(a)+.006)
          if(i&&j){const b=j*(cols+1)+i,p=b-cols-1
            if(s<0)ix.push(p-1,p,b,p-1,b,b-1)
            else ix.push(p-1,b,p,p-1,b-1,b)
          }
        }
        w.put(thigh,w.geometry(buffered(v,ix)),woven,flap?'#84907b':'#71816d',[0,0,0],[1,1,1])
      }
      oval(thigh,[x+s*.113,.424,.006],[.004,.007,.007],'#9f8866',metal)
      stitch(shin,[[x+s*.058,.209,-.038],[x+s*.008,.19,-.072],[x-s*.055,.193,-.035]],.006,'#626f61',woven)
    } else {
      const legRows=[
        [.166,.049,.042],[.194,.051,.047],[.225,.054,.051],[.253,.060,.057],
        [.277,.060,.056],[.305,.058,.055],[.328,.060,.059],[.365,.064,.063],
        [.399,.070,.068],[.445,.074,.070],[.486,.065,.063],
      ]
      const contour=new T.CatmullRomCurve3(legRows.map(([y,rx,rz])=>new T.Vector3(rx,y,rz)))
      for(const lower of [true,false]){
        const v:number[]=[],ix:number[]=[],n=40,steps=20
        for(let j=0;j<=steps;j++)for(let i=0;i<=n;i++){
          const t=(lower?0:.5)+j/steps*.5,p=contour.getPoint(t),a=i/n*Math.PI*2
          v.push(x+p.x*Math.cos(a),p.y,.004+p.z*Math.sin(a))
          if(i&&j){const b=j*(n+1)+i,q=b-n-1;ix.push(q-1,b-1,b,q-1,b,q)}
        }
        w.put(lower?shin:thigh,w.geometry(buffered(v,ix)),plush,'#e7b998',[0,0,0],[1,1,1])
      }
      profile(thigh,[[.379,.100,.124],[.385,.105,.129],[.400,.104,.128],[.438,.097,.116],[.482,.103,.113],[.551,.108,.109]],'#665341',woven,[x*.98,0,.006],.025)
      stitch(thigh,[[x+s*.089,.404,-.069],[x+s*.104,.396,.002],[x+s*.092,.407,.066]],.0026,'#9e8466',woven)
      profile(shin,[[.137,.065,.067],[.157,.069,.07],[.200,.063,.061],[.223,.068,.065]],'#f0e0be',knit,[x,0,0],.014)
      profile(shin,[[.194,.066,.065],[.205,.072,.068],[.219,.07,.067]],'#f7eacb',knit,[x,0,0],.014)
    }
    buildBoot(w,shoe,x,s,leather,metal)
  }
  profile(hips,[[.514,.153,.101],[.536,.165,.110],[.566,.153,.108]],male?'#737b6a':'#675846',woven)
  const cloth=male?'#deceac':'#edd7b3',rib=male?'#ccba96':'#d6bd96'
  profile(torso,[[.601,.209,.147],[.618,.211,.150],[.648,.206,.148],
    [.710,.195,.140],[.758,.19,.134],[.813,.194,.132],[.864,.20,.133],[.908,.20,.129],[.937,.195,.119],[.961,.166,.108],[.991,.108,.095]],cloth,woven)
  profile(torso,[[.546,.204,.146],[.555,.211,.150],[.591,.211,.149],[.603,.209,.147]],rib,knit)
  oval(neck,[0,.996,-.01],[.083,.089,.079],'#e1b18b')
  for(const s of [-1,1]){
    const side=s<0?'L':'R',x=s*.198
    const shoulder=joint(torso,'Shoulder'+side,[x,.926,0])
    const elbow=joint(shoulder,'Elbow'+side,[s*.264,.755,.008])
    // One longitudinal pattern per sleeve. The shared ring at the elbow retains
    // the same silhouette across the joint in both sections.
    const sleeveRows=[
      [.633,.283,.020,.049,.052],[.650,.284,.020,.058,.059],[.675,.283,.019,.062,.064],
      [.697,.279,.018,.075,.071],[.716,.277,.017,.077,.074],[.755,.265,.014,.071,.068],
      [.800,.251,.011,.066,.065],[.850,.232,.007,.068,.068],[.899,.211,.005,.074,.076],
      [.930,.194,.004,.071,.071],[.953,.179,.004,.055,.058],[.963,.170,.004,.028,.039],
    ]
    function sleeve(g:T.Group,from:number,to:number,mat:T.Material,color:string){
      const v:number[]=[],ix:number[]=[],n=36
      for(let j=from;j<=to;j++)for(let i=0;i<=n;i++){
        const [y,xc,zc,rx,rz]=sleeveRows[j],a=2*Math.PI*i/n
        const fold=(.002+.0028*Math.sin(Math.PI*(j-from)/(to-from)))*Math.cos(5*a+y*26)
        v.push(s*xc+(rx+fold)*Math.cos(a),y+.002*Math.sin(3*a+y*24),zc+(rz+fold)*Math.sin(a))
        if(i&&j>from){const b=(j-from)*(n+1)+i,p=b-n-1;ix.push(p-1,b-1,b,p-1,b,p)}
      }
      if(from===0||to===11){
        const row=from===0?0:to-from,center=v.length/3
        const [y,x,z]=sleeveRows[from===0?from:to]
        v.push(s*x,y,z)
        for(let i=0;i<n;i++){
          const a=row*(n+1)+i
          if(from===0)ix.push(center,a,a+1)
          else ix.push(center,a+1,a)
        }
      }
      w.put(g,w.geometry(buffered(v,ix)),mat,color,[0,0,0],[1,1,1])
    }
    sleeve(shoulder,5,11,woven,cloth)
    sleeve(elbow,2,5,woven,cloth)
    sleeve(elbow,0,2,knit,rib)
    const hand=joint(elbow,'Wrist'+side,[s*.286,.641,.018])
    oval(hand,[s*.289,.613,.014],[.034,.047,.037],'#e9b593',plush,[.09,0,-s*.06])
    for(let i=0;i<4;i++){
      const z=-.010+i*.016,y=.583+Math.abs(1.2-i)*.004
      oval(hand,[s*(.287+.003*Math.sin(i)),y,z],[.014,.026-i*.001,.0105],'#e9b593',plush,[.18-i*.075,0,-s*.15])
    }
    oval(hand,[s*.265,.605,-.017],[.015,.030,.015],'#edb99b',plush,[-.32,0,-s*.35])
  }
  // A hood is a folded, hollow piece of cloth around the back of the collar.
  if(male) {
    const pocket:number[]=[],quads:number[]=[],cols=36,rows=15
    function pocketPoint(u:number,t:number):Point{
      const width=T.MathUtils.lerp(.135,.085,t)
      const x=width*u,y=.608+.134*t+.004*(1-u*u)
      const base=T.MathUtils.lerp(.150,.135,t)*Math.sqrt(1-(x/.2)**2)
      const lift=.004+.010*Math.sin(Math.PI*t)*Math.cos(u*Math.PI*.43)
      return [x,y,-base-lift]
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      pocket.push(...pocketPoint(2*i/cols-1,j/rows))
      if(i&&j){const b=j*(cols+1)+i,p=b-cols-1;quads.push(p-1,b,p,p-1,b-1,b)}
    }
    w.put(torso,w.geometry(buffered(pocket,quads)),woven,'#d8c7a5',[0,0,0],[1,1,1])
    for(const sign of [-1,1]){
      const lip=Array.from({length:8},(_,i)=>pocketPoint(sign,.14+i*.80/7))
      stitch(torso,lip,.0038,'#cbb796',woven)
    }
    const v:number[]=[],idx:number[]=[],count=72
    const turns=[
      [.087,.083,.965],[.099,.091,.989],[.131,.105,1.001],
      [.153,.130,.987],[.162,.148,.951],[.143,.152,.928],
      [.121,.135,.924],[.099,.102,.941],[.087,.083,.965],
    ]
    for(let j=0;j<turns.length;j++)for(let i=0;i<=count;i++){
      const a=Math.PI*2*i/count,back=Math.max(0,Math.sin(a)),front=Math.max(0,-Math.sin(a))
      const [rx,rz,lift]=turns[j]
      const point=[rx*Math.cos(a),lift-[.045,.050,.044,.054,.085,.094,.085,.054,.045][j]*back**2-.021*front**4,.009+rz*Math.sin(a)]
      v.push(...point)
      if(i&&j){const b=j*(count+1)+i,p=b-count-1;idx.push(p-1,b-1,b,p-1,b,p)}
    }
    const hoodCloth=w.material(new T.MeshStandardMaterial({roughness:.94,side:T.DoubleSide}))
    hoodCloth.name='Woven cloth'
    w.put(torso,w.geometry(buffered(v,idx)),hoodCloth,'#ead9b5',[0,0,0],[1,1,1])
    for(const s of [-1,1]){
      const x=s*.065
      oval(torso,[x,.939,-.124],[.009,.010,.004],'#a88c61',metal)
      stitch(torso,[[x,.94,-.125],[s*.067,.885,-.143],[s*.077,.836,-.150],[s*.071,.821,-.149]],.005,'#e7d9b4',woven)
      w.put(torso,w.tube,metal,'#b69b67',[s*.071,.815,-.150],[.012,.024,.012])
    }
  } else {
    profile(torso,[[.942,.149,.111],[.956,.156,.116],[.965,.146,.110],[.981,.137,.106],
      [.991,.134,.105],[1.005,.115,.096]],'#e8cfa8',knit,[0,0,.002],.045)
    for(let i=0;i<23;i++){const a=i*Math.PI*2/23;stitch(torso,[[Math.cos(a)*.149,.948,Math.sin(a)*.111],
      [Math.cos(a)*.136,.982,Math.sin(a)*.105]],.0027,'#d7bc95',knit)}
  }

  portrait(w,head,male,plush,hair,glossy,oval,stitch,ribbon)
  if(male){
    const tv:number[]=[],tc:number[]=[],ti:number[]=[],lanes=112,bands=36
    const brunette=new T.Color('#503424'),sheen=new T.Color('#795039')
    for(let j=0;j<=bands;j++)for(let i=0;i<=lanes;i++){
      const t=j/bands,a=i/lanes*Math.PI*2,back=Math.sin(a)
      const frontWeight=T.MathUtils.smoothstep(-back,0,.70)
      const backEdge=T.MathUtils.lerp(1.032,1.207,1-Math.max(0,back)**.55)
      const temple=T.MathUtils.smoothstep(-back,.08,.87)
      const fringe=1.291+.010*Math.cos(a)+.011*Math.cos(a*3.0)+.012*(.5+.5*Math.cos(8*a+.4))**3
      const end=T.MathUtils.lerp(backEdge,fringe,temple)
      const y=T.MathUtils.lerp(1.379,end,t)
      const phase=16*a+1.1*Math.sin(4.1*t+2*a)+.6*t
      const lock=(.5+.5*Math.cos(phase))
      const lower=Math.max(0,(1.235-y)/.192)
      const turn=T.MathUtils.smoothstep(t,.91,1),fullness=.0045*lock*Math.sin(Math.PI*t)
      const tucked=T.MathUtils.smoothstep(y,1.311,1.344)
      const rx=(.252+.010*Math.sin(Math.PI*t)+fullness-.079*lower**1.65-.004*turn)*(1-.11*tucked)
      const rz=(.225+.014*Math.sin(Math.PI*t)+fullness-.086*lower**1.65-.003*turn+.023*frontWeight)*(1-.19*tucked)
      tv.push(rx*Math.cos(a)+.002,y,-.005+rz*back)
      const groove=.55*lock*lock+.15*(.5+.5*Math.sin(phase*3.0))+.07*(.5+.5*Math.cos(phase*5.0))
      const col=brunette.clone().lerp(sheen,groove*(.24+.65*Math.sin(Math.PI*t)**.6))
      tc.push(col.r,col.g,col.b)
      if(i&&j){const b=j*(lanes+1)+i,p=b-lanes-1;ti.push(p-1,p,b,p-1,b,b-1)}
    }
    const hairShell=w.material(new T.MeshStandardMaterial({name:'Sculpted hair',roughness:.53,side:T.DoubleSide}))
    w.put(head,w.geometry(buffered(tv,ti,tc)),hairShell,'#ffffff',[0,0,0],[1,1,1])
  }else{
    makeWaves(w,head)
  }

  headwear(w,head,male,woven,leather,metal,stitch,oval)
  makeSatchel(w,torso,leather,metal)

  const rump=joint(dog,'Body',[0,.286,.018]), muzzle=joint(rump,'Head',[0,.405,-.148])
  const tail=joint(rump,'Tail',[.014,.346,.216])
  const coat='#df9d50',sable='#bf7941',cream='#f1ddbb'
  const rowsZ=[
    [-.201,.052,.31,.089],[-.172,.108,.304,.141],[-.121,.149,.285,.170],[-.039,.162,.282,.175],
    [.057,.165,.279,.176],[.129,.159,.269,.169],[.185,.143,.258,.157],[.231,.105,.251,.131],
    [.267,.066,.249,.097],[.280,.033,.250,.053],[.286,.0003,.250,.0003],
  ]
  const skin:number[]=[],tints:number[]=[],faces:number[]=[],cols=52
  const topCol=new T.Color(coat),lowCol=new T.Color(cream),darkCol=new T.Color(sable)
  for(let j=0;j<rowsZ.length;j++)for(let i=0;i<=cols;i++){
    const [z,rx,cy,ry]=rowsZ[j],a=i/cols*Math.PI*2,cs=Math.cos(a),sn=Math.sin(a)
    const x=cs*rx, yy=cy+sn*ry
    skin.push(x,yy,z)
    // Cream follows the underside and a scalloped edge around either rear leg.
    const border=.203+.026*Math.cos(z*17)+.024*Math.sin(z*35+Math.abs(cs)*4)+Math.max(0,z-.12)*.56
    const mix=T.MathUtils.smoothstep(yy,border-.011,border+.021)
    const col=lowCol.clone().lerp(topCol,mix)
    col.lerp(darkCol,.11*T.MathUtils.smoothstep(yy,.32,.47))
    tints.push(col.r,col.g,col.b)
    if(i&&j){const b=j*(cols+1)+i,p=b-cols-1;faces.push(p-1,p,b,p-1,b,b-1)}
  }
  w.put(rump,w.geometry(buffered(skin,faces,tints)),plush,'#ffffff',[0,0,0],[1,1,1])
  for(const back of [false,true])for(const sign of [-1,1]){
    const code=(back?'Hind':'Fore')+(sign<0?'L':'R'),z=back?.137:-.134,x=sign*(back?.107:.112)
    const leg=joint(rump,code,[x,.229,z]),paw=joint(leg,code+'Paw',[x,.086,z+.008])
    oval(leg,[x,.170,z],[back?.061:.051,.088,back?.078:.058],back?sable:coat)
    oval(leg,[x,.102,z+.003],[.045,.061,.046],cream)
    oval(paw,[x,.054,z-.012],[.052,.043,.071],cream)
    for(const dx of [-.023,0,.023])oval(paw,[x+dx,.041,z-.059],[.018,.023,.032],'#ebd3af')
  }
  profile(muzzle,[[.385,.07,.081],[.408,.128,.108],[.45,.16,.130],[.492,.175,.136],
    [.535,.165,.132],[.578,.142,.114],[.604,.083,.071],[.612,.008,.009]],coat,plush,[0,0,-.204])
  for(const s of [-1,1]){
    oval(muzzle,[s*.087,.451,-.271],[.087,.065,.074],cream)
    oval(muzzle,[s*.064,.443,-.324],[.069,.052,.071],cream)
    oval(muzzle,[s*.093,.516,-.315],[.022,.025,.013],'#42352b',glossy)
    oval(muzzle,[s*.089,.525,-.325],[.006,.006,.004],'#fff2db',glossy)
    // Both ears are closed, rounded wedges with a lighter inner pinna.
    const ear=new T.Shape()
    ear.moveTo(-.075,0);ear.quadraticCurveTo(-.087,.084,-.014,.176)
    ear.quadraticCurveTo(.001,.203,.018,.175);ear.quadraticCurveTo(.075,.09,.077,.012);ear.closePath()
    const geo=w.geometry(new T.ExtrudeGeometry(ear,{depth:.037,bevelEnabled:true,bevelSegments:2,bevelThickness:.014,bevelSize:.011,curveSegments:9}))
    w.put(muzzle,geo,plush,coat,[s*.105,.550,-.237],[1,1,1],[.13,0,-s*.33])
    w.put(muzzle,geo,plush,'#d4a179',[s*.108,.568,-.244],[.66,.72,.38],[.13,0,-s*.33])
  }
  oval(muzzle,[0,.454,-.377],[.029,.020,.021],'#49382b',glossy)
  oval(muzzle,[0,.425,-.345],[.061,.025,.033],'#e3caaa')
  profile(rump,[[.154,.011,.018],[.167,.070,.044],[.215,.108,.069],[.295,.119,.073],[.355,.115,.077],
    [.39,.093,.065],[.407,.059,.043]],cream,plush,[0,0,-.148])
  ribbon(tail,[[.014,.328,.205],[.008,.376,.248],[.020,.431,.270],[.046,.486,.262],
    [.102,.528,.238],[.148,.519,.204],[.153,.472,.177]],
    [.029,.056,.064,.062,.052,.029,.001],[.032,.058,.061,.059,.045,.024,.001],
    '#d58b43',plush,.06,'#efbb72','#f2ddb8')
  w.put(rump,w.geometry(new T.TorusGeometry(.115,.012,8,36)),leather,'#70503b',[0,.401,-.151],[1.08,1.05,1],[Math.PI*.42,0,0])
  return {human,dog}
}
