// Terrain dimensions and heights shared by the scene builder and visitor movement.
export const cloudMainland = {x:-4.9,z:-6,rx:16.0,rz:24.4,y:-.20,depth:14,seed:185}

export function islandProfile(angle: number, seed: number) {
  return 1 + .035 * Math.sin(3 * angle + seed) + .043 * Math.cos(5 * angle + seed)
    + .022 * Math.sin(9 * angle + seed / 2)
}

export function edgeHeight(angle:number,seed:number) {
  return .36*Math.sin(3*angle+seed)+.18*Math.sin(8*angle+seed)+.09*Math.cos(13*angle+seed)
}

export function shoreWave(a:number) {
  return 1+.025*Math.cos(a*5+.3)+.014*Math.sin(a*9)
}

export function shore(a:number,offset:number):[number,number,number] {
  const wave=shoreWave(a)
  return [2+Math.cos(a)*(25*wave+offset), .52, -10+Math.sin(a)*(23*wave+offset)]
}

// The western terrace is an actual lawn site, aligned to the application plot grid.
export const manorSite={x:-17.6,z:-44.5,yaw:.17}
export function insideManorSlope(x:number,z:number,pad=0){
  const dx=x-manorSite.x,dz=z-manorSite.z,c=Math.cos(manorSite.yaw),s=Math.sin(manorSite.yaw)
  return Math.hypot((dx*c-dz*s)/(14.7+pad),(dx*s+dz*c)/(8.1+pad))<=1
}

export function bankHeight(x:number,z:number,offset:number) {
  if(offset<0)return .49+offset*1.05
  const inland=Math.max(0,offset-3)
  const slope=.52+Math.min(1.8,inland*.10)*(1+.28*Math.sin(x*.29+z*.24))
  const rise=Math.max(0,Math.min(1,(offset-5.2)/6))
  const manor=rise*rise*(3-2*rise)*4.18*Math.exp(-Math.pow((x-manorSite.x)/12.2,2)-Math.pow((z-manorSite.z)/8.1,2))
  const lawn=Math.max(Math.abs(x+30)-7.9,Math.abs(z+6)-7.9)
  const t=Math.min(1,Math.max(0,lawn/2.9))
  // Keep the natural hill below the manor's grass platform (4.86).
  return Math.min(4.78,1.75+(slope+manor-1.75)*t*t*(3-2*t))
}
