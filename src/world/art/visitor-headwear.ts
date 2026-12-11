import * as T from 'three'
import { Workshop, buffered, type Point } from './workshop'

type Line = (group:T.Group, points:Point[], radius:number, color:string, material?:T.Material)=>void
type Oval = (group:T.Group, position:Point, size:Point, color:string, material?:T.Material, rotation?:Point)=>void

export function headwear(w:Workshop, head:T.Group, male:boolean, woven:T.Material, leather:T.Material,
  metal:T.Material, line:Line, oval:Oval) {
  // A millinery block with an inset welt, a full crown and bias-cut gores.
  // Use the same spline for every seam so the thread stays on the fabric.
  const block=male?[
    [1.310,.247,.220],[1.317,.261,.232],[1.328,.271,.239],
    [1.345,.274,.244],[1.379,.271,.241],[1.429,.256,.231],
    [1.472,.223,.202],[1.510,.158,.147],[1.535,.087,.081],[1.544,.001,.001],
  ]:[
    [1.309,.245,.220],[1.316,.257,.228],[1.329,.262,.231],
    [1.340,.282,.241],[1.366,.299,.254],[1.397,.303,.259],
    [1.441,.288,.251],[1.483,.248,.217],[1.519,.191,.169],
    [1.548,.116,.105],[1.563,.052,.046],[1.567,.001,.001],
  ]
  const curve=new T.CatmullRomCurve3(block.map(([y,rx,rz])=>new T.Vector3(rx,y,rz)))
  const panels=male?6:8
  function surface(t:number,a:number,standOff=0):Point{
    const p=curve.getPoint(t)
    const wave=panels*a+.18*Math.sin(Math.PI*t)
    const press=.5+.5*Math.cos(wave)
    const fullness=Math.sin(Math.PI*t)**.8
    const seam=(male?.0035:.009)*press**6*fullness
    const rx=Math.max(.0005,p.x-seam+standOff),rz=Math.max(.0005,p.z-seam+standOff)
    const x=rx*Math.cos(a)+(male?0:-.014)*t
    const z=.004+rz*Math.sin(a)+.016*t
    const y=p.y+(male?.030:.017)*(-Math.sin(a))*(1-t)+x*(male?.028:-.045)
    return [x,y,z]
  }
  const v:number[]=[],ix:number[]=[],colors:number[]=[],n=112,m=34
  const base=new T.Color(male?'#ddc6a2':'#edd7b3'),welting=new T.Color(male?'#b89973':'#cba780')
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const t=j/m,a=i/n*Math.PI*2
    v.push(...surface(t,a))
    const press=(.5+.5*Math.cos(panels*a+.18*Math.sin(Math.PI*t)))**6
    const c=base.clone().lerp(welting,.34*press*Math.sin(Math.PI*t)+.62*(1-T.MathUtils.smoothstep(t,.06,.2)))
    colors.push(c.r,c.g,c.b)
    if(i&&j){const b=j*(n+1)+i,p=b-n-1;ix.push(p-1,b-1,b,p-1,b,p)}
  }
  w.put(head,w.geometry(buffered(v,ix,colors)),woven,'white',[0,0,0],[1,1,1])
  const underside=new T.CylinderGeometry(.251,.244,.013,72)
  w.put(head,w.geometry(underside),woven,'#bf9e72',[0,1.313,.004],[1,1,.89],[(male?.130:.072),0,male?.028:-.045])
  for(const t of [.09,.14]){
    const pts=Array.from({length:65},(_,i)=>surface(t,i/64*Math.PI*2,.0008))
    line(head,pts,.0019,'#bda07e',woven)
  }
  for(let i=0;i<panels;i++){
    const a=i*Math.PI*2/panels
    const pts=Array.from({length:22},(_,j)=>surface(.15+.82*j/21,a,.001))
    line(head,pts,male?.00155:.0013,male?'#b29c80':'#cfb591',woven)
  }
  const crown=surface(1,0)
  oval(head,[crown[0],crown[1]+.005,crown[2]],[.015,.014,.015],male?'#b7976b':'#b98d61',woven)
  if(!male)return
  // Curved visor, closed along its lower rim. The centre arches at the brow.
  const verts:number[]=[],faces:number[]=[],rows=9,cols=48
  function visor(u:number,t:number):Point{
    const a=-Math.PI*.5+(u-.5)*Math.PI*.77
    const [x,y,z]=surface(.18,a)
    const fan=Math.sin(Math.PI*u)**.65
    // The first row sits inside the crown. Other rows grow directly out of
    // the same pattern line around the lower front panels.
    return [x*(.958+.062*t),y+.004-.010*t-.015*fan*t*t,
      z+.014-(.025+.123*fan)*t]

  }
  for(const layer of [0,1])for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z]=visor(i/cols,j/rows)
    verts.push(x,y-.007*layer,z)
    if(i&&j){
      const b=layer*(rows+1)*(cols+1)+j*(cols+1)+i,p=b-cols-1
      if(layer===0)faces.push(p-1,p,b,p-1,b,b-1)
      else faces.push(p-1,b,p,p-1,b-1,b)
    }
  }
  const offset=(rows+1)*(cols+1)
  for(let i=1;i<=cols;i++){
    const b=rows*(cols+1)+i
    faces.push(b-1,b,b+offset,b-1,b+offset,b-1+offset)
  }
  w.put(head,w.geometry(buffered(verts,faces)),woven,'#d1b791',[0,0,0],[1,1,1])
  line(head,Array.from({length:33},(_,i)=>visor(i/32,.98)),.0035,'#ae916e',leather)
  for(const t of [.76,.88])line(head,Array.from({length:33},(_,i)=>visor(i/32,t)),.0011,'#ecd5ac',woven)
  // A narrow back adjustment tab is visible below the panel seams.
  line(head,[[-.071,1.311,.226],[-.026,1.309,.236],[.030,1.309,.236],[.071,1.315,.226]],.006,'#b59875',leather)
  oval(head,[.026,1.310,.239],[.012,.008,.003],'#bb925c',metal)
}
