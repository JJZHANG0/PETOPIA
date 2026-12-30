import * as T from 'three'
import { Workshop, buffered, type Point } from './workshop'

const cream = '#f2dfb9', pale = '#f8ebcd', sand = '#cfb48b', warm = '#e1c9a2', brass = '#c79c51'
const circle = Math.PI * 2

function turning(w: Workshop, profile: number[][], segments = 32) {
  return w.geometry(new T.LatheGeometry(profile.map(([y, r]) => new T.Vector2(r, y)), segments))
}

function flutedShaft(w: Workshop) {
  const positions:number[]=[], indices:number[]=[], uv:number[]=[]
  const sections = [[0,.50],[.04,.51],[.20,.50],[.63,.466],[.97,.44],[1,.45]]
  const sides = 96
  for (let j=0;j<sections.length;j++) for(let i=0;i<=sides;i++) {
    const a=i/sides*circle, [h,r]=sections[j]
    const radius=r-(.5-.5*Math.cos(a*16))*.042
    positions.push(Math.cos(a)*radius,h,Math.sin(a)*radius); uv.push(i/sides,h*2)
    if(j && i) {const b=j*(sides+1)+i, a=b-(sides+1); indices.push(a-1,b-1,a,a,b-1,b)}
  }
  return w.geometry(buffered(positions,indices,undefined,uv))
}

export class CloudArchitecture {
  private readonly shaft:T.BufferGeometry
  private readonly molding:T.BufferGeometry
  private readonly spindle:T.BufferGeometry
  private readonly spandrel:T.BufferGeometry
  private readonly voussoir:T.BufferGeometry
  private readonly basin:T.BufferGeometry
  readonly group:T.Group

  constructor(private readonly w:Workshop, parent:T.Group) {
    this.group=w.group('Ivory cloisters and rotunda',parent)
    this.shaft=flutedShaft(w)
    this.molding=turning(w,[[0,.56],[.08,.56],[.18,.46],[.30,.49],[.40,.49],[.48,.40],[.65,.38],[.83,.48],[1,.49]])
    this.spindle=turning(w,[[0,.43],[.09,.43],[.14,.26],[.20,.24],[.31,.38],[.45,.40],[.59,.27],[.74,.19],[.88,.25],[.92,.41],[1,.41]],14)
    this.basin=turning(w,[[0,.19],[.09,.22],[.14,.13],[.26,.11],[.35,.19],[.42,.20],[.47,.32],[.72,.49],[.80,.49],[.84,.52],[.92,.53],[.97,.48],[.88,.43],[.78,.38]],30)
    const shape=new T.Shape()
    shape.moveTo(-1.15,0);shape.lineTo(-1,0);shape.absarc(0,0,1,Math.PI,0,true)
    shape.lineTo(1.15,0);shape.lineTo(1.15,1.23);shape.lineTo(-1.15,1.23);shape.closePath()
    const shell=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:18})
    shell.translate(0,0,-.5);this.spandrel=w.geometry(shell)
    const wedge=new T.Shape(), step=Math.PI/13
    wedge.moveTo(1.04,0);wedge.absarc(0,0,1.162,0,step-.012,false)
    wedge.lineTo(Math.cos(step-.012)*.988,Math.sin(step-.012)*.988)
    wedge.absarc(0,0,.988,step-.012,0,true);wedge.closePath()
    const ring=new T.ExtrudeGeometry(wedge,{depth:1,bevelEnabled:false,curveSegments:5})
    ring.translate(0,0,-.5);this.voussoir=w.geometry(ring)
  }

  column(x:number,y:number,z:number,height:number,d:number,g=this.group) {
    const w=this.w, foot=height*.12,cap=height*.12
    w.put(g,w.box,w.stone,warm,[x,y+.08,z],[d*1.28,.16,d*1.28])
    w.put(g,this.molding,w.stone,cream,[x,y+.15,z],[d*1.13,foot-.03,d*1.13])
    w.put(g,this.shaft,w.stone,cream,[x,y+foot+.11,z],[d,height-foot-cap-.13,d])
    w.put(g,this.molding,w.stone,pale,[x,y+height-cap,z],[d*1.22,cap*.72,d*1.22])
    w.put(g,w.box,w.stone,warm,[x,y+height-cap*.19,z],[d*1.4,cap*.38,d*1.4])
  }

  // An arc starts at the springing line on the two capitals.
  bay(a:Point,b:Point,depth:number,g=this.group) {
    const w=this.w, dx=b[0]-a[0],dz=b[2]-a[2], span=Math.hypot(dx,dz)
    const yaw=-Math.atan2(dz,dx),r=span/2.3, x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5,y=a[1]
    w.put(g,this.spandrel,w.stone,warm,[x,y,z],[r,r,depth],[0,yaw,0])
    for(const side of [-1,1]) for(let i=0;i<13;i++) {
      const off=side*(depth+.042)*.5
      const tint=i===6?pale:[cream,warm,'#ecd8b2', '#e5ceaa'][i%4]
      w.put(g,this.voussoir,w.stone,tint,[x+Math.sin(yaw)*off,y,z+Math.cos(yaw)*off],[r,r,.09],[0,yaw,i*Math.PI/13])
    }
    const top=y+r*1.23
    w.put(g,w.box,w.stone,cream,[x,top+.038,z],[span+.05,.10,depth+.13],[0,yaw,0])
    w.put(g,w.box,w.stone,pale,[x,top+.13,z],[span+.10,.095,depth+.24],[0,yaw,0])
    return top+.18
  }

  arcade(points:Point[],height:number,width:number,name?:string) {
    const g=name?this.w.group(name,this.group):this.group
    points.forEach(([x,y,z])=>this.column(x,y,z,height,width,g))
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i]
      this.bay([a[0],a[1]+height,a[2]],[b[0],b[1]+height,b[2]],width*.97,g)
    }
  }

  railing(a:Point,b:Point,continuation=false) {
    const w=this.w,g=this.group, dx=b[0]-a[0],dz=b[2]-a[2], L=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx)
    const rise=b[1]-a[1],mid:Point=[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5]
    for(const [offset,h,th,col] of [[.10,.20,.39,sand],[.79,.12,.32,warm],[.90,.10,.41,pale]] as const)
      w.put(g,w.box,w.stone,col,[mid[0],mid[1]+offset,mid[2]],[Math.hypot(L,rise),h,th],[0,yaw,Math.atan2(rise,L)])
    const n=Math.ceil(L/.43)
    for(let i=continuation?1:0;i<=n;i++) {
      const t=i/n,y=a[1]+rise*t
      if(i%8===0 || i===n) {
        w.put(g,w.box,w.stone,cream,[a[0]+t*dx,y+.49,a[2]+t*dz],[.36,1,.36],[0,yaw,0])
        w.put(g,w.box,w.stone,pale,[a[0]+t*dx,y+1.02,a[2]+t*dz],[.46,.13,.46],[0,yaw,0])
      } else w.put(g,this.spindle,w.stone,cream,[a[0]+t*dx,y+.17,a[2]+t*dz],[.28,.64,.28])
    }
  }

  bridge(a:Point,b:Point,bays:number,width:number) {
    const w=this.w,g=this.group, dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz)
    const ux=dx/L,uz=dz/L, span=L/bays,r=span/2.3,y=a[1],spring=y-r*1.23-.22
    const yaw=-Math.atan2(dz,dx)
    for(let i=0;i<=bays;i++) {
      const x=a[0]+i*span*ux,z=a[2]+i*span*uz
      w.put(g,w.box,w.stone,sand,[x,spring-1.75,z],[.74,3.5,width],[0,yaw,0])
      w.put(g,w.box,w.stone,cream,[x,spring-.12,z],[.93,.24,width+.18],[0,yaw,0])
      if(i<bays)this.bay([x,spring,z],[x+span*ux,spring,z+span*uz],width)
    }
    for(const side of [-1,1]){
      const ox=-uz*side*(width*.5-.13),oz=ux*side*(width*.5-.13)
      this.railing([a[0]+ox,y,a[2]+oz],[b[0]+ox,y,b[2]+oz])
    }
  }

  urn(x:number,y:number,z:number,size:number) {
    this.w.put(this.group,this.basin,this.w.stone,cream,[x,y,z],[size,size,size])
  }

  bench(x:number,y:number,z:number,yaw:number) {
    const w=this.w,g=this.group,co=Math.cos(yaw),si=Math.sin(yaw)
    const at=(dx:number,h:number,dz:number):Point=>[x+co*dx+si*dz,y+h,z-si*dx+co*dz]
    for(const dx of [-.83,.83]) {
      w.put(g,this.spindle,w.stone,warm,at(dx,.045,0),[.86,.6,.67],[0,yaw,0])
      w.put(g,w.box,w.stone,cream,at(dx,.115,0),[.49,.2,.74],[0,yaw,0])
      w.put(g,w.orb,w.stone,cream,at(dx*1.35,.83,-.02),[.24,.46,.75],[0,yaw,0])
    }
    w.put(g,w.box,w.stone,pale,at(0,.63,0),[2.5,.18,.83],[0,yaw,0])
    w.put(g,w.box,w.stone,warm,at(0,.91,-.37),[2.42,.62,.19],[-.13,yaw,0])
    w.put(g,w.box,w.stone,pale,at(0,1.24,-.40),[2.48,.10,.26],[0,yaw,0])
  }

  rotunda(x:number,y:number,z:number) {
    const w=this.w,g=w.group('Domed rotunda',this.group)
    const disk=(h:number,r:number,th:number,col:string)=>w.put(g,w.disc,w.stone,col,[x,y+h,z],[r*2,th,r*2])
    for(let i=0;i<5;i++)disk(i*.16+.08,4.47-i*.19,.16,i%2?pale:warm)
    const count=8, radius=3.05, colH=3.84, baseY=y+.8
    const columns:Point[]=[]
    for(let i=0;i<count;i++){
      const angle=(i+.5)*circle/count
      const px=x+Math.sin(angle)*radius,pz=z+Math.cos(angle)*radius
      this.column(px,baseY,pz,colH,.50,g);columns.push([px,baseY+colH,pz])
    }
    for(let i=0;i<count;i++)this.bay(columns[i],columns[(i+1)%count],.45,g)
    const drum=5.98
    for(const [h,r,th,col] of [[drum,3.48,.19,cream],[drum+.16,3.55,.18,warm],[drum+.30,3.46,.20,cream],
      [drum+.46,3.67,.15,pale],[drum+.61,3.51,.17,warm]] as const)disk(h,r,th,col)
    for(let i=0;i<64;i++){
      const a=i*circle/64
      w.put(g,w.box,w.stone,pale,[x+Math.sin(a)*3.51,y+drum+.30,z+Math.cos(a)*3.51],[.12,.14,.13],[0,a,0])
    }
    const roofY=y+drum+.69
    const geo=w.geometry(new T.SphereGeometry(1,64,24,0,circle,0,Math.PI/2))
    w.put(g,geo,w.stone,'#dccdb0',[x,roofY,z],[3.40,2.88,3.40])
    const points=Array.from({length:18},(_,j)=>{
      const ang=j/17*Math.PI/2
      return new T.Vector3(0,Math.sin(ang)*2.90,Math.cos(ang)*3.42)
    })
    const rib=w.geometry(new T.TubeGeometry(new T.CatmullRomCurve3(points),26,.043,6,false))
    for(let i=0;i<16;i++) {
      const a=i*circle/16
      w.put(g,rib,w.stone,i%2?cream:pale,[x,roofY,z],[1,1,1],[0,a,0])
      w.put(g,w.orb,w.brass,brass,[x+Math.sin(a)*3.39,roofY+.16,z+Math.cos(a)*3.39],[.14,.26,.14])
    }
    const lantern=roofY+2.85
    for(const [dy,rad,h] of [[.03,.59,.16],[.17,.49,.12],[.71,.51,.14]])disk(lantern-y+dy,rad,h,cream)
    for(let i=0;i<6;i++){
      const a=i*circle/6
      w.put(g,w.tube,w.stone,pale,[x+Math.cos(a)*.35,lantern+.43,z+Math.sin(a)*.35],[.105,.54,.105])
    }
    w.put(g,geo,w.stone,cream,[x,lantern+.80,z],[.51,.43,.51])
    const finial=turning(w,[[0,.16],[.13,.20],[.25,.12],[.41,.075],[.48,.12],[.53,.075],[.91,.012]],18)
    w.put(g,finial,w.brass,brass,[x,lantern+1.16,z],[1,1,1])
    return columns.map(([px,,pz]):Point=>[px,baseY,pz])
  }
}
