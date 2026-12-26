import * as T from 'three'
import { Workshop, buffered, type Point } from './workshop'

type Oval = (group:T.Group, position:Point, size:Point, color:string, material?:T.Material, rotation?:Point)=>void
type Line = (group:T.Group, points:Point[], radius:number, color:string, material?:T.Material)=>void
type Lock = (group:T.Group, points:Point[], widths:number[], depths:number[], color:string, material:T.Material, angle?:number, highlight?:string, rootTone?:string)=>void

// The storyboard shows the nape, ears and hat. The front is an original portrait
// sharing the soft, carved forms and warm palette of those identifiable features.
export function portrait(w:Workshop, head:T.Group, male:boolean, skin:T.Material, hair:T.Material,
  eye:T.Material, oval:Oval, line:Line, lock:Lock) {
  const vertex:number[]=[], tint:number[]=[], index:number[]=[]
  // Chin, jaw, cheeks, temples and crown. Z offsets bring the chin forward.
  const rows=[
    [1.005,.008,.020,-.042],[1.018,.073,.075,-.046],[1.044,.128,.124,-.040],
    [1.082,.176,.156,-.032],[1.125,.211,.181,-.026],[1.172,.237,.197,-.023],
    [1.215,.244,.207,-.020],[1.254,.243,.213,-.017],[1.304,.244,.215,-.012],
    [1.361,.234,.203,-.005],[1.414,.191,.163,0],[1.450,.115,.101,0],[1.465,.004,.005,0],
  ]
  if(male){
    for(const row of rows)row[1]+=.009*Math.exp(-Math.pow((row[0]-1.095)/.055,2))
  }
  function contour(y:number) {
    const i=rows.findIndex(row=>row[0]>=y)
    if(i<=0)return rows[i===0?0:rows.length-1].slice(1)
    const a=rows[i-1],b=rows[i],t=(y-a[0])/(b[0]-a[0])
    const previous=rows[Math.max(0,i-2)],next=rows[Math.min(rows.length-1,i+1)]
    const dy=b[0]-a[0]
    return [1,2,3].map(k=>{
      const da=dy*(b[k]-previous[k])/(b[0]-previous[0])
      const db=dy*(next[k]-a[k])/(next[0]-a[0])
      return a[k]*(2*t**3-3*t*t+1)+da*(t**3-2*t*t+t)+b[k]*(-2*t**3+3*t*t)+db*(t**3-t*t)
    })
  }
  const bell=(value:number,spread:number)=>Math.exp(-value*value/(2*spread*spread))
  // Relief is continuous from brow and nose bridge down into the philtrum.
  function relief(x:number,y:number) {
    return  .013*bell(x,.017)*bell(y-1.202,.041)+.018*bell(x,.020)*bell(y-1.178,.015)
      +.004*bell(Math.abs(x)-.019,.010)*bell(y-1.175,.010)
      +.008*bell(Math.abs(x)-.140,.049)*bell(y-1.181,.029)
      +.006*bell(x,.057)*bell(y-1.122,.023)
      +.006*bell(Math.abs(x)-.087,.048)*bell(y-1.275,.018)
  }
  function front(x:number,y:number) {
    const [rx,rz,cz]=contour(y)
    return cz-rz*Math.sqrt(Math.max(0,1-(x/rx)**2))-relief(x,y)
  }
  const skinBase=new T.Color(male?'#eebf97':'#f2c6a5'), blush=new T.Color(male?'#d89477':'#ec9d90')
  const chin=new T.Color('#d69e83')
  const rings=78,radial=144
  for(let j=0;j<=rings;j++){
    const y=T.MathUtils.lerp(1.005,1.465,j/rings)
    const [rx,rz,cz]=contour(y)
    for(let i=0;i<=radial;i++){
      const a=2*Math.PI*i/radial, x=rx*Math.cos(a),facing=Math.max(0,-Math.sin(a))
      vertex.push(x,y,cz+rz*Math.sin(a)-relief(x,y)*facing**3)
      const warmth=facing**2*(.79*bell(Math.abs(x)-.145,.042)*bell(y-1.178,.021)
        +.46*bell(x,.031)*bell(y-1.177,.011))
      const c=skinBase.clone().lerp(blush,warmth).lerp(chin,.23*bell(y-1.036,.023)+.30*facing**5*bell(Math.abs(x)-.015,.005)*bell(y-1.170,.003))
      tint.push(c.r,c.g,c.b)
      if(i&&j){const b=j*(radial+1)+i,p=b-radial-1;index.push(p-1,b-1,b,p-1,b,p)}
    }
  }
  w.put(head,w.geometry(buffered(vertex,index,tint)),skin,'white',[0,0,0],[1,1,1])
  for(const s of [-1,1]){
    oval(head,[s*.237,1.190,-.003],[.040,.056,.035],'#e9b496',skin,[0,0,-s*.17])
    oval(head,[s*.252,1.193,-.026],[.020,.032,.011],'#d59379',skin,[0,0,-s*.17])
    line(head,[[s*.254,1.208,-.034],[s*.245,1.215,-.034],[s*.242,1.203,-.035],[s*.248,1.182,-.035]],.0038,'#eab196',skin)

    const eyelid=w.group(s<0?'EyeL':'EyeR',head)
    eyelid.userData.pivot=[s*.097,1.234,-.20]
    const iris=new T.Color(male?'#946339':'#a26c41'),limbal=new T.Color('#50382e')
    const ink=new T.Color('#302923'),white=new T.Color('#fff4df'),shade=new T.Color('#ceb59d')
    const v:number[]=[],c:number[]=[],ix:number[]=[],n=54,m=22
    const at=(u:number,height:number):Point=>{
      const x=s*(.049+.097*u),arch=Math.sin(Math.PI*u)**.71
      const y=1.231+.006*u+arch*height*(height>0?.021:.017)
      const z=front(x,y)-.0015-.009*(1-height*height)*arch
      return [x,y,z]
    }
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,h=j/m*2-1,pt=at(u,h)
      const dx=Math.abs(pt[0])-.097,dy=pt[1]-1.238,dist=Math.hypot(dx,dy)
      const col=white.clone().lerp(shade,.24*h*h)
      if(dist<.024){
        const strand=.19*(.5+.5*Math.sin(Math.atan2(dy,dx)*21+dist*480))
        col.copy(iris).lerp(limbal,.26+strand+.25*(dy/.03))
        col.lerp(limbal,T.MathUtils.smoothstep(dist,.020,.024))
        col.lerp(ink,1-T.MathUtils.smoothstep(dist,.010,.013))
      }
      v.push(...pt);c.push(col.r,col.g,col.b)
      if(i&&j){const b=j*(n+1)+i,p=b-n-1
        if(s>0)ix.push(p-1,b,p,p-1,b-1,b)
        else ix.push(p-1,p,b,p-1,b,b-1)
      }
    }
    w.put(eyelid,w.geometry(buffered(v,ix,c)),eye,'white',[0,0,0],[1,1,1])
    for(const upper of [true,false]){
      const pts:Point[]=Array.from({length:7},(_,k)=>at(.02+.96*k/6,upper?1:-1))
      const widths=upper?[.001,.004,.005,.0055,.0055,.004,.0007]:[.0006,.0018,.002,.002,.0022,.0017,.0006]
      lock(eyelid,pts,widths,widths.map(x=>x*.8),upper?'#604437':'#bf8770',skin,Math.PI/2)
    }
    const pupil=at(.51,.02)
    oval(eyelid,[pupil[0]-.006,1.244,pupil[2]-.002],[.006,.006,.002],'#fff9eb',eye)
    const brow:Point[]=Array.from({length:5},(_,k)=>{
      const t=k/4,x=s*(.047+.105*t),y=1.272+(male?.006:.012)*Math.sin(t*Math.PI)+.004*t
      return [x,y,front(x,y)-.0035]
    })
    lock(head,brow,[.0017,male?.008:.006,male?.009:.007,.005,.0008],[.002,.004,.004,.003,.001],male?'#674535':'#794d37',hair,Math.PI/2)
  }
  const mouth:Point[]=Array.from({length:9},(_,i)=>{
    const t=(i-4)/4,x=.047*t,y=1.117+.009*t*t+.0015*t
    return [x,y,front(x,y)-.0019]
  })
  const lips=w.group('Mouth',head)
  lips.userData.pivot=mouth[4]
  lock(lips,mouth,[.0005,.0016,.0021,.0022,.0023,.0022,.0021,.0016,.0005],
    [.0006,.0015,.002,.002,.002,.002,.002,.0015,.0006],'#ad735e',skin,Math.PI/2)
  const lip:Point[]=mouth.slice(1,-1).map(([x,y])=>[x,y-.004,front(x,y-.004)-.0007])
  lock(lips,lip,[.0004,.002,.003,.0035,.003,.002,.0004],[.001,.0018,.0022,.0024,.0022,.0018,.001],'#e2a290',skin,Math.PI/2)

}
