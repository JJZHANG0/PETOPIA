import * as T from 'three'
import { Workshop, buffered } from './workshop'

// A continuous swept surface, including the roots and the rolled-under hem.
// Each parting starts beneath the beret and follows one broad S to the tip.
export function makeWaves(w:Workshop,head:T.Group){
  const positions:number[]=[],indices:number[]=[],colors:number[]=[]
  const ends=[-.88,.12,1.015,1.92,2.89,4.03]
  const locks=[
    {length:.161,bend:-.12,ripple:.047,phase:.02,warmth:.04},
    {length:.101,bend:.15,ripple:.026,phase:.42,warmth:-.035},
    {length:.142,bend:-.14,ripple:.030,phase:-.35,warmth:.02},
    {length:.118,bend:.15,ripple:.024,phase:.53,warmth:-.03},
    {length:.168,bend:.13,ripple:.047,phase:-.14,warmth:.04},
  ]
  const dark=new T.Color('#513221'),light=new T.Color('#a16c43')
  const ease=T.MathUtils.smoothstep, tau=Math.PI*2
  const n=240,outer=54,hem=8
  for(let j=0;j<=outer+hem;j++){
    const t=Math.min(1,j/outer),roll=Math.max(0,j-outer)/hem*Math.PI
    for(let i=0;i<=n;i++){
      const a=i/n*tau-1.24,cs=Math.cos(a),sn=Math.sin(a)
      const k=locks.findIndex((_,k)=>a>=ends[k]&&a<=ends[k+1])
      const lock=k<0?null:locks[k]
      const u=lock?(a-ends[k])/(ends[k+1]-ends[k]):0
      const lobe=Math.max(0,Math.sin(u*Math.PI))
      const temple=ease(-sn,.11,.82)
      const part=.5+.5*Math.cos(8*a+.38)
      const fringe=1.294+.012*cs+.012*Math.cos(3*a)+.013*part**3
      const shoulder=1.092+.009*Math.sin(3*a)-lobe**1.25*(lock?.length??0)
      const bottom=T.MathUtils.lerp(shoulder,fringe,temple)
      const curl=1-temple,emerge=ease(t,.19,.83)*curl
      const sweep=(lock?.bend??0)*Math.sin(t*7.3+(lock?.phase??0)) * emerge*lobe
      const angle=a+sweep+.042*Math.sin(t*6.6+3*a)*emerge
      const bend=(lock?.ripple??0)*Math.sin(t*7.6+1.29+(lock?.phase??0))*emerge*lobe
      // A shallow channel beside each lock remains visible just below the hat.
      // Mid-length ridges grow continuously from it without a change of topology.
      const groove=.009*(1-lobe)**3
      const crownFacing=.5+.5*Math.cos(13*a+.9*Math.sin(t*4.9))
      const body=(.035*lobe**1.8-groove)*(.18+.82*emerge)*curl
      const turned=ease(t,.77,1)*curl
      const thick=.007+.007*curl*(1-lobe**2)
      const fold=thick*(1-Math.cos(roll))
      let radius=body+bend-fold-.036*turned*lobe
      radius+=.0024*Math.sin(2*t+13*a)*Math.sin(Math.PI*t)
      const y=T.MathUtils.lerp(1.379,bottom,t)-thick*Math.sin(roll)+.012*turned*lobe**3
      const tuck=ease(y,1.31,1.348)
      const cheek=ease(-sn,0,.70)
      const rx=(.248+.006*Math.sin(t*Math.PI)+radius)*(1-.11*tuck)
      const rz=(.222+.010*Math.sin(t*Math.PI)+radius+.022*cheek)*(1-.19*tuck)
      positions.push(rx*Math.cos(angle),y,-.005+rz*Math.sin(angle))
      // Warm highlights follow the crest, with finer strands running along
      // the wave direction. The return beneath the hem stays in shadow.
      const fine=.5+.5*Math.cos(14*u*Math.PI+.36*Math.sin(5*t+u))
      const crest=.5+.5*Math.cos(2*Math.PI*(u-.38)+.60*Math.sin(4*t))
      const shade=.17+.25*lobe**1.4+.10*fine*lobe+.10*crest*lobe
        +.06*crownFacing+(lock?.warmth??0)*lobe-.13*roll/Math.PI
      const color=dark.clone().lerp(light,shade)
      colors.push(color.r,color.g,color.b)
      if(i&&j){const b=j*(n+1)+i,p=b-n-1;indices.push(p-1,p,b,p-1,b,b-1)}
    }
  }
  const material=w.material(new T.MeshStandardMaterial({name:'Chestnut waves',roughness:.54,side:T.DoubleSide}))
  w.put(head,w.geometry(buffered(positions,indices,colors)),material,'white',[0,0,0],[1,1,1])
}
