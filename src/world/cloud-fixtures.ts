/** Shared placement data for Cloud Garden rendering and visitor clearance.
 * Local +Z faces the visitor. The last bench value selects the pet side. */
export const cloudSeats = [
  [4.61,4.87,1.16,1],
  [-8.24,13.38,1.64,-1],
  [-8.38,8.04,1.30,1],
  [-10.23,-.94,1.46,-1],
  [-10.48,-8.63,1.68,1],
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
