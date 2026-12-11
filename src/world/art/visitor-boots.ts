import * as T from 'three'
import { Workshop, buffered, type Point } from './workshop'

export function buildBoot(w:Workshop, shoe:T.Group, x:number, side:number, leather:T.Material, brass:T.Material) {
  // A rounded last, flared at the ball of the foot and narrower at the heel.
  // The underside rolls up towards the toe and heel during the contact phase.
  const sections=56
  type Row=[height:number,halfWidth:number,halfLength:number,centerZ:number,roll:number]
  function upper(rows:Row[],tint:string,shade:string) {
    const points:number[]=[],colors:number[]=[],index:number[]=[]
    const base=new T.Color(tint),dark=new T.Color(shade)
    rows.forEach(([y,rx,rz,z0,roll],j)=>{
      for(let i=0;i<=sections;i++) {
        const a=i*2*Math.PI/sections, s=Math.sin(a), c=Math.cos(a)
        const width=rx*(1-.12*s)
        const xx=Math.sign(c)*Math.abs(c)**.88*width
        const zz=Math.sign(s)*Math.abs(s)**.94
        points.push(x+xx,y+roll*(1-Math.sqrt(Math.max(0,1-zz*zz))),z0+rz*zz)
        const tone=base.clone().lerp(dark, .22*(1-j/(rows.length-1)) + .08*(1+c)*.5)
        colors.push(tone.r,tone.g,tone.b)
        if(i&&j){const b=j*(sections+1)+i,p=b-sections-1;index.push(p-1,b-1,b,p-1,b,p)}
      }
    })
    for (const row of [0,rows.length-1]) {
      const center=points.length/3
      points.push(x,rows[row][0],rows[row][3])
      colors.push(dark.r,dark.g,dark.b)
      for(let i=0;i<sections;i++){
        const a=row*(sections+1)+i
        if(row===0)index.push(center,a,a+1)
        else index.push(center,a+1,a)
      }
    }
    w.put(shoe,w.geometry(buffered(points,index,colors)),leather,'#ffffff',[0,0,0],[1,1,1])
  }
  upper([[.008,.084,.141,-.039,.025],[.014,.088,.145,-.039,.021],
    [.028,.091,.148,-.039,.016],[.035,.092,.148,-.039,.014],[.039,.089,.145,-.039,.012]],'#513c2e','#382e27')
  upper([[.036,.090,.146,-.039,.014],[.041,.092,.147,-.039,.014],[.048,.089,.144,-.039,.011]],'#ac7c50','#795437')
  upper([[.043,.087,.141,-.039,.012],[.055,.088,.140,-.039,.010],[.069,.086,.136,-.039,.009],
    [.083,.082,.126,-.035,.005],[.095,.077,.109,-.027,.003],[.108,.071,.090,-.015,.002],
    [.124,.067,.073,-.002,0],[.147,.067,.066,.005,0],[.169,.069,.065,.007,.001],
    [.180,.066,.062,.007,.001]],'#956442','#513b32')
  upper([[.163,.068,.065,.007,.001],[.169,.071,.067,.007,.001],[.179,.071,.067,.007,.001],
    [.185,.066,.062,.007,.001],[.185,.060,.057,.007,.001]],'#79523b','#48352c')
  function seam(coords:Point[],radius:number,color:string,mat=leather) {
    const path=new T.CatmullRomCurve3(coords.map(([u,v,z])=>new T.Vector3(x+u,v,z)))
    w.put(shoe,w.geometry(new T.TubeGeometry(path,Math.max(8,coords.length*3),radius,6,false)),mat,color,[0,0,0],[1,1,1])
  }
  // Double stitching follows the toe cap, then rises along each quarter.
  for(const y of [.074,.078]){
    seam([[-.078,y-.001,-.067],[-.067,y+.007,-.091],[-.038,y+.015,-.122],
      [0,y+.017,-.132],[.038,y+.015,-.122],[.067,y+.007,-.091],[.078,y-.001,-.067]],.0014,'#c39b70')
  }
  for(const sign of [-1,1]) {
    seam([[sign*.066,.158,-.012],[sign*.071,.129,-.023],[sign*.079,.099,-.036],
      [sign*.081,.084,-.066]],.0022,'#6c4934')
  }
  const g=w.geometry(new T.TorusGeometry(.0062,.0021,6,14))
  for(let i=0;i<3;i++) {
    const y=.107+i*.018, z=[-.097,-.073,-.058][i]
    for(const sign of [-1,1])w.put(shoe,g,brass,'#ab8250',[x+sign*.034,y,z],[1,1,1],[.58,0,0])
    if(i<2){
      const nextZ=i===0?-.073:-.058
      for(const sign of [-1,1]){
        seam([[sign*.034,y,z],[0,y+.011,(z+nextZ)*.5-.014],[-sign*.034,y+.018,nextZ]],.0033,'#ddbb8c')
      }
    }
  }
  seam([[side*.018,.174,.066],[side*.018,.190,.090],[side*.018,.202,.080],[side*.019,.178,.065]],.0052,'#855c3b')
}
