/** Shared placement data for Cloud Garden rendering and visitor clearance.
 * Local +Z faces the visitor. The last bench value selects the pet side. */
export const cloudSeats = [
  // Match the road tangent at the closest point on each curved walk.
  [4.49,4.80,1.01285,1],
  [-8.24,13.38,1.70132,-1],
  [-8.38,8.04,1.37573,1],
  [-10.36,-.94,Math.PI/2,-1],
  [-10.36,-8.63,Math.PI/2,1],
] as const
export const cloudTaps = [
  [.48,11.05,.61],
  [-6.85,3.55,.91],
] as const

type Circle=readonly [number,number,number]
function row(x:number,z:number,yaw:number,offsets:number[],radius:number):Circle[]{
  return offsets.map(d=>[x+Math.cos(yaw)*d,z-Math.sin(yaw)*d,radius])
}
export const cloudFixtures:Circle[]=[
  ...cloudSeats.flatMap(([x,z,yaw])=>row(x,z,yaw,[-.88,0,.88],.54)),
  ...cloudTaps.flatMap(([x,z,yaw])=>row(x,z,yaw,[-.29,.29],.35)),
]
