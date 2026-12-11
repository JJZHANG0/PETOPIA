import * as T from 'three'
import { buffered, randomSequence, type Point } from './workshop'
import { Sculpture } from './memorialSculpt'

/** A folded leaf blade with a central rib. The two edges curl back toward the stem. */
function blade(petal: boolean, distant: boolean) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const columns=distant?3:5
  const profile=distant?[.03,1,.75,.02]:petal?[.04,.52,.91,1,.70,.025]:[.02,.73,1,.70,.41,.01]
  const light=new T.Color(), dark=new T.Color(petal?'#bfa396':'#71845a'), tip=new T.Color(petal?'#fff9f4':'#e5e8af')
  for (let i=0;i<profile.length;i++) {
    const t=i/(profile.length-1)
    for (let j=0;j<columns;j++) {
      const k=2*j/(columns-1)-1
      positions.push(k*profile[i], t, (1-k*k)*Math.sin(t*Math.PI)*.14+(petal?.21:-.17)*t*t)
      light.copy(dark).lerp(tip, Math.min(1,.28+t*.68+(1-Math.abs(k))*.18))
      colors.push(light.r,light.g,light.b)
      if(i&&j){const n=i*columns+j;indices.push(n-columns-1,n-columns,n,n-columns-1,n,n-1)}
    }
  }
  return buffered(positions,indices,colors)
}

export function garland(s: Sculpture) {
  const rng=randomSequence(83), leaf=blade(false,s.distant), petal=blade(true,s.distant), pollen=new T.IcosahedronGeometry(1,0)
  const greens=['#759048','#8c9e4e','#677d36','#9da85b','#79903b']
  function foliage(p: Point, height: number, width: number, rotation: Point, color?: string) {
    s.add(leaf, 'flower', color ?? greens[Math.floor(rng()*greens.length)],p,[width,height,height],rotation)
  }
  function daisy(pos: Point, radius: number, tilt: number, azimuth: number, pink: boolean, tiny=false) {
    const basis = new T.Euler(-tilt,azimuth,0,'YXZ'), orientation = new T.Quaternion().setFromEuler(basis)
    const petals=tiny?5:8, spin=rng()*Math.PI, offset=new T.Vector3()
    const palette=pink?['#ead5e0','#f2cdd6','#f7d7df']:['#fffcdf','#fff1d2','#fff6e5']
    for(let i=0;i<petals;i++) {
      const a=spin+i*Math.PI*2/petals, h=radius*(.91+rng()*.13)
      const q = new T.Quaternion().setFromEuler(new T.Euler(.13+rng()*.19,0,a,'ZXY')).premultiply(orientation)
      const angles = new T.Euler().setFromQuaternion(q)
      s.add(petal,'flower',palette[i%3],pos,[h*(tiny?.38:.32),h,h],[angles.x,angles.y,angles.z])
    }
    offset.set(0,0,radius*.13).applyQuaternion(orientation)
    s.oval('flower',tiny?'#e9ba50':'#d7a02d',[pos[0]+offset.x,pos[1]+offset.y,pos[2]+offset.z],[radius*.245,radius*.245,radius*.145],
      [basis.x,basis.y,basis.z])
    if(!tiny&&!s.distant) {
      for(let i=0;i<7;i++){
        const a=i*2.39996,r=radius*.145*Math.sqrt(i/6)
        offset.set(Math.cos(a)*r,Math.sin(a)*r,radius*.23).applyQuaternion(orientation)
        s.add(pollen,'flower','#f2c052',[pos[0]+offset.x,pos[1]+offset.y,pos[2]+offset.z],[radius*.052,radius*.054,radius*.043])
      }
    }
  }
  for(const side of [-1,1]) {
    // Two shallow olive sprays inside the arch curve up toward the illuminated paw.
    const olive=(t:number):Point=>[side*(.441+.047*Math.sin(t*3.5)-.208*t*t),1.17+.752*t,-.088+.006*Math.sin(5*t)]
    s.sweep(Array.from({length:8},(_,i)=>olive(i/7)),[.010,.008,.004,.001],'flower','#867039')
    for(let i=0;i<19;i++){
      const t=i/20, p=olive(t)
      const dir=(i%2?-.84:.62)*side
      foliage(p,.077+(1-t)*.033,.017+(1-t)*.004,[.12+rng()*.2,.15,dir+side*.37*t],i%2?'#899349':'#aca45c')
    }
    // Three individual ivy runners fall off the front, return and outer edge of each capital.
    for(let strand=0;strand<3;strand++) {
      const phase=rng()*Math.PI, length=[.72,.57,.83][strand], z=[.028,-.184,-.366][strand]
      const runner=(t:number):Point=>[side*(.644+strand*.029+.047*Math.sin(phase+t*7)),1.658-t*length,z+.028*Math.cos(phase+t*6)]
      s.sweep(Array.from({length:8},(_,i)=>runner(i/7)),[.009,.005,.002],'flower','#776a38')
      for(let i=0;i<12;i++){
        const t=(i+.25)/12, p=runner(t), flip=i%2?-1:1
        foliage(p,.069+.036*rng(),.026+.011*rng(),[.40+rng()*.35,strand===1?side*.80:0,Math.PI+flip*(.32+rng()*.54)])
        if(i===0||i===4&&strand===0) daisy([p[0],p[1]+.015,p[2]+.019],.052,.25+rng()*.4,side*.22,false,true)
      }
    }
    // Irregular clumps grow around the stone and the lampposts, retaining gaps between blooms.
    for(let cluster=0;cluster<11;cluster++){
      if(s.distant&&cluster%2===1&&cluster!==3)continue
      const a=cluster/10*Math.PI*1.12-.57, x=side*(.87+.19*Math.cos(a))+(rng()-.5)*.12
      const z=-.07+.49*Math.sin(a)+(rng()-.5)*.16, tall=cluster<3?.35:.27
      for(let i=0;i<(s.distant?6:12);i++) {
        const turn=rng()*Math.PI*2, h=tall*(.49+rng()*.82), reach=.06+rng()*.07
        const px=x+Math.sin(turn)*reach,pz=z+Math.cos(turn)*reach
        foliage([px,.017,pz],h,h*(.17+rng()*.10),[.35+rng()*.95,turn,(rng()-.5)*.48])
      }
      if(cluster%2===0||cluster===3){
        for(let i=0;i<(cluster%4===0?3:2);i++){
          const px=x+(rng()-.5)*.23,pz=z+(rng()-.5)*.18,h=tall*(.73+rng()*.63)
          s.sweep([[x,.02,z],[(x+px)/2,h*.51,(z+pz)/2],[px,h,pz]],[.006,.003],'flower','#83904c',6,5)
          daisy([px,h,pz],.073+rng()*.052,.4+rng()*.87,(rng()-.5)*1.6,cluster%5===0)
        }
      }
    }
  }
  petal.dispose(); leaf.dispose(); pollen.dispose()
}
