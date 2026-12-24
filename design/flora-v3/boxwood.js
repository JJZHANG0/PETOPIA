import * as T from 'three'

// The pitch is one metre. A small overlap covers curved runs and mitred corners.
// Build the leafy shell directly at game resolution so simplification cannot
// dissolve small leaves or open the edge of an otherwise continuous hedge.
export function boxwoodGeometry(){
  let seed=314
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const pos=[],colors=[],indices=[]
  function vertex(p,color,light){
    pos.push(...p)
    colors.push(...new T.Color(color).multiplyScalar(light).toArray())
    return pos.length/3-1
  }
  const half=.54,top=.984,base=.014
  for(let side=0;side<5;side++){
    const crown=side===4,a=side*Math.PI/2
    // Local U,V are the two in-plane directions, D points outwards.
    function face(u,v,d){
      if(crown)return [u,top+d,-v]
      return [(half+d)*Math.cos(a)+u*Math.sin(a),v,(half+d)*Math.sin(a)-u*Math.cos(a)]
    }
    const height=t=>crown?(2*t-1)*half:base+(top-base)*t
    const tint=v=>crown?1:.68+.32*T.MathUtils.smoothstep(v,.08,.97)
    const steps=10
    for(let i=0;i<=steps;i++)for(let j=0;j<=steps;j++){
      const u=(2*j/steps-1)*half,v=height(i/steps)
      const rim=i===0||i===steps||j===0||j===steps
      const k=vertex(face(u,v,rim?0:(random()-.5)*.012),0x759737,tint(v)*(.89+.2*random()))
      if(i&&j)indices.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
    }

    // Stagger folded leaves across the seam. Side foliage stays below the
    // canopy so adjoining side walls cannot create a raised dark stripe.
    const count=crown?27:19
    for(let i=0;i<count;i++)for(let j=0;j<count;j++){
      const u=((j+random())/count-.5)*1.052
      const v=crown?((i+random())/count-.5)*1.052:.053+(i+random())/count*.887
      const angle=random()*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle)
      const length=.037+random()*.015,width=.020+random()*.011
      const depth=.013+random()*.013,roll=(random()-.5)*.018
      const light=tint(v)*(.82+.34*random())
      const color=crown||v>.8?0x94b93b:0x729a32
      const point=(x,y,d,k)=>vertex(face(u+x*c-y*s,v+x*s+y*c,d),color,k*light)
      const center=point(0,0,depth+.011,1.08)
      point(-length,0,-.005,.56)
      point(0,-width,depth-roll,.83)
      point(length,0,depth+.008,1.18)
      point(0,width,depth+roll,.93)
      for(let k=0;k<4;k++)indices.push(center,center+1+k,center+1+(k+1)%4)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
