import { Color, MathUtils, Vector3 } from 'three'

const {smoothstep,lerp} = MathUtils
const tau = Math.PI * 2

/** The fictional garden uses local civil time and a modest northern seasonal
 * cycle. Use local calendar fields for the season so DST cannot shift the day. */
export function daylight(date:Date) {
  const year = date.getFullYear()
  const first = Date.UTC(year,0,1)
  const yearLength = Date.UTC(year+1,0,1)-first
  const hour = date.getHours()+date.getMinutes()/60+date.getSeconds()/3600
  const fraction = (Date.UTC(year,date.getMonth(),date.getDate())
    - first + hour * 3600000)/yearLength
  const season = Math.cos(tau*(fraction-.47))
  const solarHour = hour + .78*season*Math.sin(tau*hour/24)
  const arc = (solarHour-6)*tau/24
  const height = Math.sin(arc)
  // The two arcs pass over the islands beyond the central courtyard. Moonrise
  // is on the same side as sunrise. Keep the moon low over the lake at night.
  const sun = new Vector3(.50*Math.cos(arc),height*(1.24+.18*season),-1).normalize()
  const moon = new Vector3(-.71*Math.cos(arc),.101-.191*height,-1).normalize()
  const day = smoothstep(height,-.03,.47)
  const night = 1-smoothstep(height,-.405,-.03)
  // The zenith cools before the last orange light leaves the horizon.
  const blueHour = 1-smoothstep(height,-.34,.07)
  const dusk = 1-day-night
  const stars = 1-smoothstep(height,-.34,-.01)
  const morning = smoothstep(Math.cos(arc),-.3,.3)
  const warm = (evening:number,dawn:number)=>new Color(evening).lerp(new Color(dawn),morning)
  const tint = (noon:number,evening:number,dawn:number,midnight:number)=>
    warm(evening,dawn).lerp(new Color(noon),day).lerp(new Color(midnight),night)
  const weight = (noon:number,sunset:number,midnight:number)=>day*noon+dusk*sunset+night*midnight
  const key = moon.clone().lerp(sun,smoothstep(height,-.21,.015))
  // Glancing light still needs to clear the outer walls and nearby tree line.
  key.y = Math.max(key.y,.35)
  key.normalize()
  return {
    sun,moon,key,day,night,stars,
    zenith:tint(0x164cc2,0x3f347d,0x37549b,0x0b1742).lerp(new Color(0x0b1742),blueHour),
    sky:tint(0x347ed7,0x9a5179,0x857cb0,0x1d3065).lerp(new Color(0x1d3065),blueHour),
    horizon:tint(0xb8defc,0xff925c,0xffbe8a,0x6975ab),
    cloud:tint(0xffffff,0xffac71,0xffc599,0x52659c),
    shade:tint(0x6385bd,0x813a66,0x956286,0x172456),
    keyColor:tint(0xffe6bc,0xff9752,0xffb77b,0xa7c6ff),
    keyPower:weight(3.00,2.38,1.18),
    fillColor:tint(0xdfecff,0xdee0ff,0xe2e8ff,0x9ebfff),
    groundColor:tint(0xb19d7c,0xd3997a,0xeab896,0x907378),
    fillPower:weight(.88,1.0,1.08),
    bounceColor:tint(0xffe1bd,0xffc29b,0xffd4ad,0xffc89e),
    bouncePower:weight(.76,.70,.47),
    fog:tint(0xb6d5ed,0xd28f85,0xe5b59c,0x58679a),
    exposure:weight(1.06,1.07,1.09),
    reflection:weight(.59,.51,.60),
    sunVisibility:smoothstep(sun.y,-.05,.035),
    moonVisibility:1-smoothstep(height,-.22,-.02),
    solarGlow:lerp(.22,.93,dusk),
    lanterns:1-smoothstep(height,-.15,.23),
  }
}
