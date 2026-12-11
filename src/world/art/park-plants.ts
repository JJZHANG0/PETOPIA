import * as T from 'three'
import { Workshop, type Point, buffered, randomSequence } from './workshop'

// Leaves are folded blades with a serrated outline. The same meshes are reused
// for hydrangeas on the promenade and for the border of the memorial lawn.
export function parkPlants(w: Workshop, group: T.Group) {
  const rng = randomSequence(32324)
  const foliage = w.material(new T.MeshStandardMaterial({roughness: .84, side: T.DoubleSide, vertexColors:true}))
  const colors = ['#8ba544','#9bac45','#779240','#9ba443','#627b38','#748b48']
  const pos:number[] = [], indices:number[] = [], shades:number[] = []
  const add = (x:number,y:number,z:number,lum:number) => {
    pos.push(x,y,z); shades.push(lum*.95,lum,lum*.90)
    return pos.length/3-1
  }
  for (let row=0;row<6;row++) {
    const t=row/5, width=Math.pow(Math.max(.002,Math.sin(t*Math.PI)),.85)*.31*(row%2?.93:1)
    add(-width,t*.85-.08*t*t,t*t*.34,.68+t*.16)
    add(0,t*.87,t*t*.34+.075*Math.sin(t*Math.PI),.89+t*.10)
    add(width,t*.85-.08*t*t,t*t*.34,.66+t*.16)
    if (row) {const n=row*3; indices.push(n-3,n-2,n,n-2,n+1,n,n-2,n-1,n+1,n-1,n+2,n+1)}
  }
  const leafUV:number[]=[]
  for(let row=0;row<6;row++)leafUV.push(0,row/5,.5,row/5,1,row/5)
  const blade=w.geometry(buffered(pos,indices,shades,leafUV))
  const leafCanvas=document.createElement('canvas');leafCanvas.width=128;leafCanvas.height=256
  const ink=leafCanvas.getContext('2d')!
  const gradient=ink.createLinearGradient(0,0,128,0)
  for(const [offset,color] of [[0,'#889563'],[.36,'#d0d9a4'],[.47,'#a6bb79'],[.5,'#edf1ca'],[.53,'#9eb87a'],[1,'#b1c48b']] as const)
    gradient.addColorStop(offset,color)
  ink.fillStyle=gradient;ink.fillRect(0,0,128,256)
  for(let j=0;j<15;j++)for(const side of [-1,1]){
    const y=20+j*16
    ink.strokeStyle='rgba(101,126,67,.52)';ink.lineWidth=1.7
    ink.beginPath();ink.moveTo(64,y);ink.quadraticCurveTo(64+side*21,y-16,64+side*62,y-25);ink.stroke()
    ink.strokeStyle='rgba(240,239,176,.68)';ink.lineWidth=1.1
    ink.beginPath();ink.moveTo(64,y+1.3);ink.quadraticCurveTo(64+side*21,y-14.6,64+side*62,y-23.5);ink.stroke()
  }
  const veins=w.texture(new T.CanvasTexture(leafCanvas))
  veins.colorSpace=T.SRGBColorSpace;veins.anisotropy=4
  const leafSurface=w.material(foliage.clone());leafSurface.map=veins;leafSurface.roughness=.70
  // A hydrangea head has dozens of outward-facing four-petal florets.
  function flowerHead() {
    const verts:number[]=[], idx:number[]=[], c:number[]=[]
    for(let j=0;j<47;j++) {
      const theta=j*2.399963, h=.04+j/47*.96, a=Math.sqrt(1-h*h)
      const dir=new T.Vector3(Math.cos(theta)*a,h,Math.sin(theta)*a)
      const right=new T.Vector3().crossVectors(dir, new T.Vector3(0,0,1)).normalize()
      const top=new T.Vector3().crossVectors(dir,right)
      const center=dir.clone().multiplyScalar(.36+.02*rng())
      for(let p=0;p<4;p++) {
        const ang=p*Math.PI/2+theta*.7
        const u=right.clone().multiplyScalar(Math.cos(ang)).addScaledVector(top,Math.sin(ang))
        const v=right.clone().multiplyScalar(-Math.sin(ang)).addScaledVector(top,Math.cos(ang))
        const k=verts.length/3
        for(const [sx,sy,sz,shade] of [[0,0,0,.52],[.055,-.045,.012,.83],[.108,-.026,.023,1],[.111,.023,.018,.98],[.055,.048,.012,.83],[.060,0,.029,.94]]) {
          const pt=center.clone().addScaledVector(u,sx).addScaledVector(v,sy).addScaledVector(dir,sz)
          verts.push(pt.x,pt.y,pt.z);c.push(shade,shade,shade)
        }
        idx.push(k,k+1,k+5,k+1,k+2,k+5,k+2,k+3,k+5,k+3,k+4,k+5,k+4,k,k+5)
      }
    }
    return w.geometry(buffered(verts,idx,c))
  }
  const floret=flowerHead()
  const headColors=['#b598df','#afa2ea','#d7a8da','#c7c9f3','#fcf1e4']
  function flowers(x:number,y:number,z:number,s:number,ivory=false) {
    for(let k=0;k<10;k++) {
      const a=k*2.4+rng()*.4, r=.18*s
      w.put(group,blade,leafSurface,colors[k%6],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],
        [s*(.56+rng()*.32),s*(.55+rng()*.27),s*.8],[.33+rng()*.46,a,0],false)
    }
    for(let k=0;k<3;k++) {
      const a=k*2.4+rng(),h=(.40+.19*rng())*s, d=(.43+.22*rng())*s
      w.put(group,floret,foliage,ivory?'#fff0d7':headColors[Math.floor(rng()*5)],
        [x+Math.sin(a)*.29*s,y+h,z+Math.cos(a)*.30*s],[d,d,d],[rng()*.5,a,rng()*.35],false)
    }
  }
  // A branching woody crown, with leaf sprays bent around each branch.
  const verts:number[]=[],faces:number[]=[],tint:number[]=[],treeUV:number[]=[]
  for(let i=0;i<76;i++) {
    const a=i*2.39996, radial=Math.sqrt(rng()), xx=Math.sin(a)*radial*.55, zz=Math.cos(a)*radial*.55
    const yy=(rng()-.4)*(.9-.52*radial), angle=a+rng()*1.4,len=.105+rng()*.115
    const dx=Math.cos(angle)*len,dz=Math.sin(angle)*len,k=verts.length/3
    verts.push(xx-dx,yy,zz-dz,xx+dz*.48,yy+.025,zz-dx*.48,xx+dx,yy+len*.36,zz+dz,xx-dz*.48,yy+.02,zz+dx*.48,xx,yy+.04,zz)
    treeUV.push(.5,0,1,.43,.5,1,0,.43,.5,.51)
    const light=.58+(.4+yy)*.24+rng()*.26
    for(let v=0;v<5;v++)tint.push(light*(v===4?1.1:1),light,light*.88)
    faces.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4)
  }
  const spray=w.geometry(buffered(verts,faces,tint,treeUV))
  const bark=w.material(new T.MeshStandardMaterial({roughness:.96}))
  const barkCanvas=document.createElement('canvas');barkCanvas.width=128;barkCanvas.height=256
  const brush=barkCanvas.getContext('2d')!
  brush.fillStyle='#cabbab';brush.fillRect(0,0,128,256)
  for(let i=0;i<190;i++){
    const x=rng()*128, y=rng()*270-35, height=14+rng()*90
    brush.strokeStyle=i%4?'rgba(87,77,59,.25)':'rgba(244,222,192,.52)'
    brush.lineWidth=.35+rng()*1.9;brush.beginPath();brush.moveTo(x,y)
    brush.bezierCurveTo(x-3,y+height*.38,x+4,y+height*.6,x+.5,y+height);brush.stroke()
  }
  const barkMap=w.texture(new T.CanvasTexture(barkCanvas))
  barkMap.colorSpace=T.SRGBColorSpace;barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping
  bark.map=barkMap;bark.bumpMap=barkMap;bark.bumpScale=.055
  const taper=w.geometry(new T.CylinderGeometry(.58,1,1,14,3))
  const branch=(a:Point,b:Point,r:number)=>{
    const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start)
    const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize()))
    const mid=start.lerp(end,.5)
    w.put(group,taper,bark,'#8c7155',[mid.x,mid.y,mid.z],[r,delta.length()+r*.18,r],[rot.x,rot.y,rot.z])
  }
  function tree(x:number,y:number,z:number,h:number,blossom=false) {
    const color=blossom?['#dfa7c0','#f0b8cd','#e7a1ba','#db8faa']:colors
    const trunk:Point[]=[[x,y-.02,z],[x+.023*h,y+h*.31,z+.013*h],[x-.023*h,y+h*.57,z-.016*h],[x-.06*h,y+h*.81,z+.02*h]]
    branch(trunk[0],trunk[1],h*.036)
    branch(trunk[1],trunk[2],h*.026)
    branch(trunk[2],trunk[3],h*.014)
    for(let j=0;j<12;j++) {
      const a=j*2.4+rng()*.34,r=(.18+rng()*.18)*h,cy=y+h*(.62+rng()*.30),cx=x+r*Math.cos(a),cz=z+r*Math.sin(a)
      const mid:Point=[x+r*.51*Math.cos(a),cy-h*.19,z+r*.52*Math.sin(a)]
      branch([x+h*.009,y+h*(.32+.14*(j%4)/3),z],mid,h*(.016+.008*rng()))
      branch(mid,[cx,cy,cz],h*.011)
      for(let k=0;k<8;k++) {
        const b=k*2.4+rng(),s=h*(.16+rng()*.095)
        w.put(group,spray,leafSurface,color[(j+k)%color.length],[cx+Math.sin(b)*h*.12,cy+(rng()-.4)*h*.17,cz+Math.cos(b)*h*.12],
          [s,s*1.04,s],[rng()*.64,b,rng()*.42],true)
      }
    }
  }
  function hedge(x:number,y:number,z:number,size:number) {
    for(let j=0;j<8;j++){
      const a=j*2.399
      w.put(group,spray,leafSurface,colors[(j+2)%colors.length],
        [x+size*.24*Math.cos(a),y+size*(.18+.25*rng()),z+size*.27*Math.sin(a)],
        [size*.73,size*.93,size*.77],[.17+rng()*.82,a,rng()*.64],true)
    }
  }
  const conifer=w.geometry(new T.SphereGeometry(.5,10,10))
  function cypress(x:number,y:number,z:number,h:number) {
    w.put(group,w.tube,bark,'#755941',[x,y+h*.20,z],[h*.038,h*.42,h*.038])
    for(let j=0;j<9;j++) {
      const t=j/8,r=h*(.175-.148*t),a=j*2.399
      w.put(group,conifer,w.rough,['#435c37','#516f40','#637a40'][j%3],[x+Math.sin(a)*r*.11,y+h*(.24+.72*t),z+Math.cos(a)*r*.16],
        [r,h*(.29-.16*t),r*.9],[0,a,0])
    }
  }
  return {flowers,tree,cypress,hedge}
}
