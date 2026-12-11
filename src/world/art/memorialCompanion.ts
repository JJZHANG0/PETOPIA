import * as T from 'three'
import { buffered, type Point } from './workshop'
import { Sculpture, type Palette } from './memorialSculpt'
import { signs, type Animal } from './memorialStone'

type CrossSection = [number,number,number,number,number]
/** Anatomical cross sections run from the neck through the shoulders, tucked
 * waist and rounded croup. Interpolate the spine and radii independently. */
function recliningBody(stations:CrossSection[],distant=false) {
  const centers = new T.CatmullRomCurve3(stations.map(p=>new T.Vector3(p[0],p[1],p[2])),false,'catmullrom',.38)
  const radii=new T.CatmullRomCurve3(stations.map((p,i)=>new T.Vector3(i,p[3],p[4])),false,'catmullrom',.38)
  const positions:number[]=[],indices:number[]=[],colors:number[]=[]
  const sectors=distant?14:32, length=distant?13:32
  for(let i=0;i<=length;i++){
    const center=centers.getPoint(i/length),r=radii.getPoint(i/length)
    for(let j=0;j<sectors;j++){
      const a=j*2*Math.PI/sectors,v=Math.cos(a),w=Math.sin(a)
      positions.push(center.x,center.y+r.y*v,center.z+r.z*w)
      const shade=.89+.11*Math.max(0,.4+.6*v)
      colors.push(shade,shade,shade)
      if(i){const b=(i-1)*sectors+j,c=(i-1)*sectors+(j+1)%sectors;indices.push(b,c,b+sectors,c,c+sectors,b+sectors)}
    }
  }
  return buffered(positions,indices,colors)
}

const cream='#edcea2', pale='#f2d8b5', shadow='#c1a17e', detail='#765a46'

function pointedEar(s:Sculpture,x:number,y:number,z:number,side:number,cat:boolean) {
  const pos:number[]=[],colors:number[]=[],index:number[]=[]
  const n=s.distant?12:24,rows=s.distant?7:13,outer=new T.Color(pale),inner=new T.Color(cat?'#c6a593':'#d6aa8a'),col=new T.Color()
  for(let i=0;i<=rows;i++){
    const t=i/rows, shape=Math.pow(1-t,.59)*(.70+.41*Math.sin(t*Math.PI))
    for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n, cosine=Math.cos(a), sine=Math.sin(a)
      const bowl=Math.max(0,sine)**2*Math.sin(t*Math.PI)**.85
      pos.push(x+side*(.033*t+.014*t*t)+cosine*.085*shape,y+t*(cat?.171:.200),
        z-.031*t+sine*.057*shape-.038*bowl)
      const mask=Math.min(1,Math.max(0,(sine-.47)*2.8))*Math.min(1,t*8)*Math.min(1,(1-t)*5)
      col.copy(outer).lerp(inner,mask)
      colors.push(col.r,col.g,col.b)
      if(i){const b=(i-1)*n+j,c=(i-1)*n+(j+1)%n;index.push(b,b+n,c,c,b+n,c+n)}
    }
  }
  const geom=buffered(pos,index,colors);s.add(geom,'ceramic','#ffffff');geom.dispose()
}

function dogOrCat(s:Sculpture,kind:Animal) {
  const cat=kind==='cat',rabbit=kind==='rabbit',floppy=kind==='dog'
  const mainColor=cat?'#ecd6b8':rabbit?'#efe0c9':cream
  const torso=recliningBody([
    [-.34,.435,.102,.009,.016],[-.27,.434,.093,.136,.139],[-.14,.461,.082,.207,.202],
    [.028,.472,.076,.216,.211],[.177,.478,.085,.201,.205],[.334,.462,.109,.204,.214],
    [.437,.432,.137,.165,.166],[.507,.396,.140,.084,.086],[.525,.395,.141,.006,.007],
  ],s.distant)
  s.add(torso,'ceramic',mainColor);torso.dispose()
  // The far foot and the bent hock lie underneath the croup. Both front toes
  // support the muzzle and the tail wraps over the visible hind paw.
  s.oval('ceramic',pale,[-.319,.299,.285],[.108,.050,.072],[0,-.1,.03])
  s.oval('ceramic',mainColor,[.338,.411,.224],[.175,.146,.119],[.03,-.18,-.41])
  s.oval('ceramic',pale,[.289,.296,.272],[.139,.047,.062],[0,.03,.05])
  s.oval('ceramic',mainColor,[-.017,.355,.251],[.178,.090,.087],[.16,-.41,.28])
  s.oval('ceramic',pale,[-.127,.298,.345],[.105,.050,.067],[0,-.24,.02])
  for(const [x,y,z] of [[-.147,.303,.403],[-.19,.305,.392],[.253,.307,.331],[.284,.308,.331]]) {
    s.sweep([[x,y+.016,z-.009],[x+.003,y+.011,z-.003],[x+.003,y,z]],[.0013,.0022,.001],'ceramic',shadow,4,4)
  }
  if(rabbit) s.oval('ceramic',pale,[.488,.358,.136],[.081,.073,.077])
  else {
    s.sweep([[.381,.427,.051],[.511,.371,.102],[.561,.322,.216],[.54,.298,.316],[.447,.296,.349],[.371,.294,.35]],
      cat?[.046,.050,.045,.04,.033,.002]:[.069,.082,.074,.064,.052,.008],'ceramic',pale,22,12)
  }

  // The skull tapers into the snout and widens below the closed eyelids.
  const x0=-.264,y0=.455,z0=.248,rx=cat?.192:.209,ry=cat?.157:.166,rz=.149
  const skin=(xn:number,yn:number)=>{
    const bulge=1+.10*Math.exp(-(((yn+.29)/.39)**2))
    return z0+rz*Math.sqrt(Math.max(.001,1-(xn/bulge)**2-yn**2))-.030*xn
  }
  const skull=new T.SphereGeometry(1,s.distant?16:40,s.distant?12:28),verts=skull.getAttribute('position')
  for(let i=0;i<verts.count;i++) {
    const X=verts.getX(i),Y=verts.getY(i),Z=verts.getZ(i)
    const x=X*(1+.10*Math.exp(-(((Y+.29)/.39)**2)))
    verts.setXYZ(i,x0+rx*x,y0+ry*Y,z0+rz*Z-.030*x)
  }
  skull.computeVertexNormals();s.add(skull,'ceramic',pale);skull.dispose()
  for(const side of [-1,1]) {
    if(rabbit){
      s.oval('ceramic',pale,[x0+side*.063,.619,.214],[.055,.142,.042],[.45,0,-side*.32])
      s.oval('ceramic','#d9b8a3',[x0+side*.061,.631,.246],[.033,.105,.016],[.47,0,-side*.32])
    }else if(floppy){
      s.oval('ceramic',cream,[x0+side*.168,.478,.263],[.079,.115,.063],[.20,side*.2,-side*.38])
    }else pointedEar(s,x0+side*.115,.557,.225,side,cat)
    const points:Point[]=[]
    for(let i=0;i<=5;i++){
      const k=i/5, x=side*(.252+k*.408), y=.102+.126*(k-.4)**2-.082*Math.sin(Math.PI*k)
      points.push([x0+x*rx,y0+y*ry,skin(x,y)+.0028])
    }
    s.sweep(points,[.0012,.0043,.006,.0056,.002,.0008],'ceramic',detail,12,6)
  }
  // Small, tapered face mask flows out from the cheeks into a softly divided muzzle.
  const mx=x0-.025,my=.395
  for(const side of [-1,1]){
    s.oval('ceramic',pale,[mx+side*.034,my,.369],[cat?.041:.061,.043,cat?.031:.049],[0,0,side*.17])
  }
  const nose=new T.Shape();nose.moveTo(-.021,.005);nose.bezierCurveTo(-.027,.020,.024,.021,.024,.006)
  nose.quadraticCurveTo(.019,-.009,.003,-.015);nose.quadraticCurveTo(-.011,-.014,-.021,.005)
  const noseZ=cat?.403:.418
  s.shape(nose,'ceramic',cat?'#b59280':detail,[mx,my+.017,noseZ],.011,.003)
  s.oval('ceramic','#b09a7b',[mx-.003,my+.028,noseZ+.013],[.008,.002,.002])
  for(const side of [-1,1]) s.sweep([[mx,my+.007,noseZ+.008],[mx,my-.008,noseZ+.003],[mx+side*.012,my-.015,noseZ],[mx+side*.024,my-.011,noseZ-.002]],
    [.0013,.002,.001],'ceramic','#ad8b69',8,4)
  for(const [x,y,z,h] of [[.032,.591,.255,.056],[.067,.56,.276,.048],[.364,.507,.329,.030]]){
    s.sweep([[x,y,z],[x+.009,y-.013,z+.003],[x+.008,y-.027,z+.006],[x+.021,y-h,z+.015]],[.001,.003,.001],'ceramic','#d7b995',7,4)
  }
}

export function companion(kind:Animal,materials:Palette,distant=false){
  const s=new Sculpture(materials,distant)
  signs(s,kind)
  if(kind==='bird') {
    const body=recliningBody([[-.23,.433,.23,.013,.01],[-.159,.441,.21,.112,.112],[.016,.451,.19,.157,.14],[.168,.423,.155,.104,.101],[.347,.342,.112,.014,.012]],distant)
    s.add(body,'ceramic',cream);body.dispose()
    s.oval('ceramic',pale,[-.149,.507,.253],[.135,.123,.126],[0,-.18,-.25])
    for(const side of [-1,1]) {
      s.oval('ceramic',cream,[.065,.428,.19+side*.099],[.195,.085,.053],[0,-side*.161,-.28])
      for(let i=0;i<4;i++) s.oval('ceramic',pale,[.137+i*.035,.431-i*.016,.19+side*.133],[.120,.021,.013],[0,0,-.33])
    }
    const cone=new T.ConeGeometry(.036,.082,12)
    s.add(cone,'ceramic',shadow,[-.273,.485,.290],[1,1,1],[0,0,1.95]);cone.dispose()
    s.sweep([[-.237,.512,.334],[-.213,.508,.357],[-.194,.523,.367]],[.001,.003,.001],'ceramic',detail,8,6)
  }else if(kind==='fish') {
    const fish=recliningBody([[-.29,.361,.235,.013,.012],[-.218,.381,.228,.077,.093],
      [-.071,.397,.219,.118,.12],[.067,.384,.207,.101,.091],[.194,.372,.187,.041,.041],[.23,.369,.179,.026,.022]],distant)
    s.add(fish,'ceramic',pale);fish.dispose()
    for(const side of [-1,1]){
      s.oval('ceramic',cream,[.257,.375+side*.033,.176],[.094,.044,.022],[0,-.15,side*.50])
      s.oval('ceramic',cream,[.031,.34,.218+side*.086],[.082,.027,.026],[0,side*.28,-.22])
    }
    s.sweep([[-.246,.411,.298],[-.228,.405,.313],[-.210,.414,.327]],[.001,.004,.001],'ceramic',detail,8,5)
    s.sweep([[-.157,.453,.304],[-.132,.408,.331],[-.155,.355,.32]],[.001,.004,.001],'ceramic',shadow,11,5)
  }else if(kind==='flower') {
    for(let i=0;i<9;i++){const a=i*Math.PI*2/9
      s.oval('ceramic',pale,[Math.sin(a)*.108,.309,.223+Math.cos(a)*.108],[.056,.04,.129],[0,a,0])}
    s.oval('ceramic',cream,[0,.346,.223],[.067,.035,.073])
  }else dogOrCat(s,kind)
  return s.finish()
}
