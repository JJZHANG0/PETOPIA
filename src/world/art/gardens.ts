import * as THREE from 'three'

import { Workshop, buffered, randomSequence } from './workshop'

// Each opaque-cutout spray has its own branching silhouette. A crown consists of
// several tilted layers of these sprays, so it holds its shape from every orbit.
function sprayMaterial(w: Workshop) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const rng = randomSequence(122)
  function twig(x: number, y: number, length: number, angle: number, depth: number) {
    const ex = x + Math.cos(angle)*length, ey = y + Math.sin(angle)*length
    ctx.strokeStyle = depth > 1 ? '#837d65' : '#8f997c'
    ctx.lineWidth = depth > 1 ? 3.4 : 1.4
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(ex,ey); ctx.stroke()
    if (depth) {
      twig(ex,ey,length*(.64+rng()*.13),angle+(rng()-.5)*.34,depth-1)
      for (const side of [-1,1]) {
        twig(x+(ex-x)*.65,y+(ey-y)*.65,length*(.57+rng()*.15),angle+side*(.51+rng()*.32),depth-1)
      }
    }
    if (depth < 2) for(let i=0;i<9;i++) {
      const t=rng(), a=angle+(i%2?1:-1)*(.5+rng()*.81),r=7+rng()*5
      const px=x+(ex-x)*t+Math.cos(a)*r*.56, py=y+(ey-y)*t+Math.sin(a)*r*.56
      const tone=Math.floor(178+rng()*76)
      ctx.fillStyle='rgb('+tone+','+Math.min(255,tone+4)+','+Math.floor(tone*.89)+')'
      ctx.beginPath();ctx.ellipse(px,py,r,r*(.42+rng()*.18),a,0,Math.PI*2);ctx.fill()
    }
  }
  for(const [angle,len] of [[-1.60,66],[-2.12,63],[-1.09,64]])twig(126,221,len,angle,3)
  const map=w.texture(new THREE.CanvasTexture(canvas)); map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const mat = w.material(new THREE.MeshStandardMaterial({map, alphaTest:.40,
    side:THREE.FrontSide, roughness:.94, vertexColors:true}))
  mat.userData.receiveShadow = false
  return mat
}

function foliage(w: Workshop, columnar: boolean) {
  const rng = randomSequence(columnar?905:452), v:number[]=[], c:number[]=[], uv:number[]=[], indices:number[]=[]
  const count=columnar?127:76
  for(let i=0;i<count;i++) {
    const t=(i+.5)/count, a=i*2.39996+(rng()-.5)*.64
    const co=Math.cos(a),si=Math.sin(a)
    const h = t-.53
    const profile=columnar?Math.pow(1-t,.61)*Math.min(1,.65+t*6):Math.pow(Math.sin(t*Math.PI),.62)
    const radius=profile*(columnar?.37:.36)*(.62+.45*rng())
    const spread=columnar?(.22+.25*(1-t)):(.30+.18*rng())
    const vertical=columnar?(.115+rng()*.10):(.21+rng()*.12)
    const cx=radius*co,cz=radius*si
    const outward=columnar?.04+rng()*.09:.09+rng()*.11
    const tilt=(rng()-.5)*.12,k=v.length/3
    v.push(cx-si*spread/2 + co*outward,h+vertical/2+tilt,cz+co*spread/2+si*outward,
      cx+si*spread/2+co*outward,h+vertical/2-tilt,cz-co*spread/2+si*outward,
      cx+si*spread*.24-co*outward,h-vertical*.63-tilt,cz-co*spread*.24-si*outward,
      cx-si*spread*.24-co*outward,h-vertical*.63+tilt,cz+co*spread*.24-si*outward)
    uv.push(0,1,1,1,1,0,0,0)
    const lum=.85+.09*t+.20*rng()
    for(const factor of [1,1,.85,.86]) c.push(lum*factor,lum*factor,lum*factor)
    indices.push(k,k+2,k+1,k,k+3,k+2)
  }
  const geo=buffered(v,indices,c,uv)
  const normal=geo.getAttribute('normal')
  const point=new THREE.Vector3()
  for(let i=0;i<v.length/3;i++){
    point.set(v[i*3],.18+v[i*3+1]*.55,v[i*3+2]).normalize()
    normal.setXYZ(i,point.x,point.y,point.z)
  }
  return w.geometry(geo)
}

function grassTuft(w:Workshop) {
  const v:number[]=[],c:number[]=[],idx:number[]=[]
  for(let i=0;i<8;i++){
    const a=w.rng()*Math.PI*2,co=Math.cos(a),si=Math.sin(a),r=w.rng()*.18
    const x=r*co,z=r*si,h=.14+w.rng()*.25,b=.022+w.rng()*.023,n=v.length/3
    v.push(x-b*si,0,z+b*co,x+b*si,0,z-b*co,x+co*h*.55,h,z+si*h*.55)
    c.push(.57,.64,.43,.58,.66,.48,.99,1,.84);idx.push(n,n+1,n+2)
  }
  return w.geometry(buffered(v,idx,c))
}

function blossom(w:Workshop) {
  const v:number[]=[],c:number[]=[],idx:number[]=[]
  const rng=randomSequence(890)
  for(let i=0;i<34;i++) {
    const a=i*2.39996, t=.07+i/34*.91, r=Math.sqrt(1-t*t)
    const dx=Math.cos(a)*r*.45, dz=Math.sin(a)*r*.45, y=t*.39
    const bright=.77+.23*t+.08*rng()
    for(let j=0;j<4;j++){
      const p=j*Math.PI/2+a,ox=Math.cos(p),oz=Math.sin(p),s=v.length/3
      const h=.075+rng()*.027
      v.push(dx,y,dz,dx+ox*h*.65-oz*h*.45,y+.034,dz+oz*h*.65+ox*h*.45,
        dx+ox*h,y+.05,dz+oz*h,dx+ox*h*.65+oz*h*.45,y+.038,dz+oz*h*.65-ox*h*.45)
      for(let k=0;k<4;k++) c.push(bright*(k?.99:.80),bright*(k?1:.85),bright*(k?1:.76))
      idx.push(s,s+1,s+2,s,s+2,s+3)
    }
  }
  return w.geometry(buffered(v,idx,c))
}

// Fan-shaped leaves layer under the flowers. Folded midribs catch the light
// as the camera moves and keep the herbaceous planting distinct from trees.
function borderPlant(w:Workshop) {
  const v:number[]=[],c:number[]=[],idx:number[]=[]
  for(let i=0;i<16;i++){
    const a=i*2.39996+.1*w.rng(),co=Math.cos(a),si=Math.sin(a)
    const length=.21+.25*w.rng(), height=.18+.30*w.rng(), width=.044+.044*w.rng(), k=v.length/3
    v.push(0,0,0,co*length*.46-si*width,height*.81,si*length*.46+co*width,
      co*length*.51,height,si*length*.51,co*length*.46+si*width,height*.81,si*length*.46-co*width,
      co*length,height*.69,si*length)
    c.push(.43,.53,.36,.71,.83,.62,.96,1,.77,.63,.75,.57,.86,.93,.71)
    idx.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3)
  }
  return w.geometry(buffered(v,idx,c))
}

function daisyClump(w:Workshop) {
  const v:number[]=[],c:number[]=[],idx:number[]=[]
  for(let i=0;i<14;i++){
    const a=w.rng()*Math.PI*2,r=.31*Math.sqrt(w.rng()),x=Math.cos(a)*r,z=Math.sin(a)*r,h=.22+w.rng()*.29
    let k=v.length/3
    v.push(x-.009,0,z,x+.008,0,z,x+.028,h,z);c.push(.26,.40,.18,.26,.40,.18,.44,.53,.30);idx.push(k,k+1,k+2)
    const tilt=(w.rng()-.5)*.7, size=.037+.029*w.rng()
    for(let j=0;j<8;j++){
      const b=j*Math.PI/4,co=Math.cos(b),si=Math.sin(b); k=v.length/3
      const px=x+.025
      v.push(px,h,z,px+size*(co*.72-si*.20),h+.012,z+size*(si*.72+co*.20),
        px+size*co,h+size*si*tilt,z+size*si,px+size*(co*.72+si*.20),h+.012,z+size*(si*.72-co*.20))
      c.push(.91,.64,.18,1,.94,.80,1,.98,.91,1,.97,.86);idx.push(k,k+1,k+2,k,k+2,k+3)
    }
  }
  return w.geometry(buffered(v,idx,c))
}

export function gardens(w:Workshop,g:THREE.Group) {
  const broad=foliage(w,false), taper=foliage(w,true), petals=blossom(w), tuft=grassTuft(w)
  const sprays=sprayMaterial(w), hosta=borderPlant(w), daisy=daisyClump(w)
  const greens=['#78934f','#849d5d','#8b9f5f','#739152','#8ca15e','#74945b']
  const cypressGreens=['#607d58','#6a865d','#70895a','#5b8058']
  const pick=(arr:string[])=>arr[Math.floor(w.rng()*arr.length)]
  const crown=(x:number,y:number,z:number,d:number,h:number,color:string)=>{
    w.put(g,broad,sprays,color,[x,y,z],[d,h,d*(.89+w.rng()*.19)],[(w.rng()-.5)*.19,w.rng()*6.28,(w.rng()-.5)*.28])
  }
  function tree(x:number,z:number,height:number,type:'cypress'|'round'|'blossom',ground=0) {
    const cyp=type==='cypress',trunk=height*(cyp?.28:.49),wide=height*(cyp?.046:.059)
    w.beam(g,[x,ground-.17,z],[x,ground+trunk,z],wide,w.rough,'#81715a')
    if(cyp) {
      w.put(g,taper,sprays,pick(cypressGreens),[x,ground+height*.58,z],
        [height*.27,height*.86,height*.24],[0,w.rng()*6.28,-.025+w.rng()*.05])
    }else{
      const leaf=type==='blossom'?['#cfb5b6','#dbbebc','#c6a9a7']:greens
      for(let j=0;j<5;j++){
        const a=(j+w.rng()*.37)*Math.PI*2/5, spread=height*(.15+w.rng()*.15)
        const x1=x+Math.cos(a)*spread,z1=z+Math.sin(a)*spread,h=ground+height*(.57+w.rng()*.23)
        const mid: [number,number,number]=[x+(x1-x)*.37,h-height*.19,z+(z1-z)*.37]
        w.beam(g,[x,ground+height*(.27+w.rng()*.12),z],mid,wide*.55,w.rough,'#80715c')
        w.beam(g,mid,[x1,h,z1],wide*.32,w.rough,'#92836b')
        w.beam(g,[x1,h,z1],[x1+Math.sin(a)*height*.07,h+height*.08,z1-Math.cos(a)*height*.07],wide*.16,w.rough,'#80755e')
        crown(x1,h,z1,height*(.38+w.rng()*.12),height*(.29+w.rng()*.12),pick(leaf))
      }
      crown(x,ground+height*.87,z,height*.45,height*.34,pick(leaf))
    }
  }
  // Leave the entry sight line open. Trees frame the main avenue in irregular clumps.
  const trees:[number,number,number,'cypress'|'round'|'blossom'][]=[
    [-15,22,5.5,'round'],[-14,12,5.7,'round'],[-12,7,4.2,'blossom'],[-15,6,6.1,'cypress'],
    [-11,3,5.2,'cypress'],[-15,-3,4.8,'round'],[-12,-7,6,'cypress'],[-13.7,-12,6.5,'cypress'],
    [-11,-16,5.8,'cypress'],[-14,-17,4.6,'blossom'],[-8,-20,5.9,'cypress'],[-4,-22,5.3,'round'],
    [1,-21,4.4,'cypress'],[4.6,-22,5.7,'cypress'],[11,-18,5.3,'round'],[11,-12,5.55,'cypress'],
    [12,-6,5.2,'cypress'],[14,-1,4.8,'blossom'],[12.5,3,4.4,'cypress'],[12,8.2,3.8,'round'],
    [-5.3,25,4.1,'cypress'],[6.5,23,3.5,'blossom'],[-17,-7,4.4,'round'],[17,-8,4.6,'cypress'],
  ]
  for (const [x,z,h,k] of trees) tree(x,z,h,k)
  for(const [cx,cz,rx,rz,ground,count] of [
    [-34,-19,10.6,7.6,1.75,12],[24,-39,11,7.4,3.4,13],[-56,13,9,6,-2.35,10],
    [-19,-57,13,8,-1.25,13],[46,5,7,5,-.85,8],
  ]) {
    for(let i=0;i<count;i++){
      const a=i*2.39996,r=.40+w.rng()*.46
      if (cx===-34 && Math.abs(Math.cos(a)*r)<.27 && Math.abs(Math.sin(a)*r)<.58) continue
      tree(cx+Math.cos(a)*rx*r,cz+Math.sin(a)*rz*r,3.1+w.rng()*3.5,i%3?'cypress':'round',ground)
    }
  }

  function hydrangea(x:number,z:number,s:number,color:string) {
    const y=.24*s
    crown(x,y,z,.87*s,.64*s,pick(greens))
    for(let i=0;i<4;i++){
      const a=i*2.4+w.rng()*.4
      w.put(g,petals,w.leaf,color,[x+Math.cos(a)*s*.24,y+s*(.14+w.rng()*.16),z+Math.sin(a)*s*.23],
        [s*.40,s*.43,s*.40],[0,a,0],false)
    }
  }
  const hues=['#e7ddbb','#c5b4d8','#9aaedc','#b8b2da','#efdfd4','#dfbeba']
  const leaves=['#68815d','#708655','#7b925f','#58785a','#728d68']
  function bed(x:number,z:number,s:number,color:string) {
    for(let j=0;j<6;j++){
      const a=j*2.39996+w.rng()*.5,r=.22+w.rng()*.5,f=s*(.72+w.rng()*.58)
      w.put(g,hosta,w.leaf,pick(leaves),[x+Math.sin(a)*r,-.12,z+Math.cos(a)*r],[f,f,f],[0,a,0])
    }
    if(w.rng()<.61)hydrangea(x,z,s*(.65+w.rng()*.25),color)
    if(w.rng()<.41)w.put(g,daisy,w.leaf,'#ffffff',[x+.29,-.07,z-.18],[s,s,s],[0,w.rng()*6.28,0],false)
  }
  for(const side of [-1,1]){
    for(let j=0;j<34;j++){
      const z=-15.2+j*.89, x=(z<.1?9.70:z<8.7?5.7:4.05)*side
      if(z>15&&z<19&&side<0)continue
      const bx=x+(w.rng()-.46)*.65,bz=z+(w.rng()-.5)*.34
      bed(bx,bz,.84+w.rng()*.61,hues[Math.floor(j/4+Number(side>0))%hues.length])
      if(j%8===2) crown(bx+side*.66,.26,bz,1.28,.89,'#749060')
    }
  }
  for(let i=0;i<125;i++){
    const a=i*2.39996,r=.71+w.rng()*.21,x=Math.cos(a)*21*r,z=Math.sin(a)*28*r+1
    if(Math.abs(x)<3.6 || Math.hypot(x+7.4,z-17)<4.0 || (x>3.5&&z>17&&z<25)) continue
    const s=.48+w.rng()*.93
    crown(x,.15+s*.23,z,s,.28+s*.54,pick(greens))
    if(i%3===0)hydrangea(x+.36,z+.5,.72,pick(hues))
  }
  for (const [cx,cz] of [[6.6,12],[-6.3,22],[11,1],[-13.8,8],[5.5,26],[11.8,-13]]) {
    for(let j=0;j<12;j++){
      const a=j*2.39996,r=Math.sqrt(w.rng())
      bed(cx+Math.cos(a)*1.74*r,cz+Math.sin(a)*2.8*r,.72+w.rng()*.60,pick(hues))
    }
  }
  // Tendrils follow one springing of the gate, leaving the inscription clear.
  for(let i=0;i<16;i++){
    const a=Math.PI*(.54+i*.46/15),radius=2.99
    const x=Math.cos(a)*radius, y=3.42+Math.sin(a)*radius, z=8.63
    w.put(g,broad,sprays,pick(greens),[x,y,z],[.59,.34+w.rng()*.34,.35],[0,w.rng()*6.28,a-.5],false)
    if(i%3===1)w.put(g,petals,w.leaf,'#dfd3cf',[x,y-.2,z+.04],[.21,.24,.21],[0,a,0],false)
  }
  for(let i=0;i<1850;i++){
    const a=w.rng()*Math.PI*2,r=Math.sqrt(w.rng())*.93,x=Math.cos(a)*22*r,z=Math.sin(a)*29*r+1
    if((Math.abs(x)<9.5&&z>-17.1&&z<1.2)||(Math.abs(x)<3.12&&z>.1)||Math.hypot(x+7.45,z-17)<4.3||
      (x>-13&&x<-2.5&&Math.abs(z-17.2)<2.4))continue
    const s=.42+w.rng()*.83
    w.put(g,tuft,w.leaf,pick(greens),[x,-.15,z],[s,s,s],[0,w.rng()*6.28,0],false)
  }
}
