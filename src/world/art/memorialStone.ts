import * as T from 'three'
import { buffered, type Point } from './workshop'
import { Sculpture, polygon, roundedRect, type Finish, type Palette } from './memorialSculpt'
import { garland } from './memorialGarden'

export type Animal = 'puppy' | 'dog' | 'cat' | 'rabbit' | 'bird' | 'fish' | 'flower'
export const tagCenterY = .946
export const tagFaceZ = .059
const buff=['#e5c9a0','#e2c49f','#e6cbab','#dec2a0','#e9cdb0','#e4c9a5']
const capitals='#e9cba7'
const darkBronze='#775132', bronze='#a9773d'
const tau=Math.PI*2

function arch(r:number, height:number) {
  const s=new T.Shape();s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,height)
  s.absarc(0,height,r,0,Math.PI,false);s.closePath()
  return s
}

function wedge(r:number,R:number,start:number,end:number) {
  const s=new T.Shape();s.moveTo(R*Math.cos(start),R*Math.sin(start))
  s.absarc(0,0,R,start,end,false);s.lineTo(r*Math.cos(end),r*Math.sin(end))
  s.absarc(0,0,r,end,start,true);s.closePath()
  return s
}

function cylinder(s:Sculpture,n:number,top:number,base:number,height:number,
    p:Point,color:string,finish:Finish='metal') {
  const g=new T.CylinderGeometry(top,base,height,n)
  s.add(g,finish,color,p,[1,1,1],[0,n===4?Math.PI/4:0,0]);g.dispose()
}

function footpad() {
  const s=new T.Shape()
  s.moveTo(0,.112)
  s.bezierCurveTo(.38,.12,.44,-.36,.74,-.58)
  s.bezierCurveTo(1.01,-.91,.85,-1.19,.56,-1.16)
  s.bezierCurveTo(.30,-1.15,.22,-1.02,0,-1.04)
  s.bezierCurveTo(-.22,-1.02,-.3,-1.15,-.56,-1.16)
  s.bezierCurveTo(-.85,-1.19,-1.01,-.91,-.74,-.58)
  s.bezierCurveTo(-.44,-.36,-.38,.12,0,.112)
  return s
}

function paw(s:Sculpture, pos:Point, radius:number, f:Finish, tint:string, enamel=false, spacing=radius) {
  const g=footpad()
  s.shape(g,f,tint,pos,enamel?.10:.05,.026,[radius,radius,radius])
  for (const side of [-1,1]) {
    for(const [dx,dy,w,h,tilt] of [[.44,.47,.37,.49,.12],[1.03,.03,.32,.42,.32]]){
      s.oval(f,tint,[pos[0]+side*dx*spacing,pos[1]+dy*spacing,pos[2]+radius*.057],
        [w*radius,h*radius,radius*(enamel?.097:.065)],[0,0,-side*tilt])
    }
  }
}

function lantern(s:Sculpture,x:number,z:number) {
  cylinder(s,8,.129,.157,.043,[x,.03,z],darkBronze)
  cylinder(s,8,.102,.113,.165,[x,.132,z],'#675036')
  cylinder(s,8,.151,.104,.052,[x,.236,z],bronze)
  cylinder(s,4,.203,.204,.038,[x,.27,z],darkBronze)
  cylinder(s,4,.207,.166,.28,[x,.425,z],'#ffbd4f','glass')
  for (const dx of [-1,1]) for (const dz of [-1,1]) {
    s.sweep([[x+dx*.12,.28,z+dz*.12],[x+dx*.148,.575,z+dz*.148]],[.012,.013],'metal',darkBronze,3,5)
  }
  // Perspective-rectified glass detail from the design sheet, on four tapered
  // panes bounded by independent bronze bars. The housing and cap have depth.
  const pane=buffered([-.115,.285,.123,.115,.285,.123,.142,.562,.146,-.142,.562,.146],
    [0,1,2,0,2,3],undefined,[0,0,1,0,1,1,0,1])
  for(let i=0;i<4;i++) s.add(pane,'pane','#ffffff',[x,0,z],[1,1,1],[0,i*Math.PI/2,0])
  pane.dispose()
  for(let side=0;side<4;side++){
    const a=(side+.5)*Math.PI/2
    s.sweep([[x+Math.sin(a)*.213,.574,z+Math.cos(a)*.213],
             [x+Math.sin(a+Math.PI/2)*.213,.574,z+Math.cos(a+Math.PI/2)*.213]],[.015,.015],'metal',bronze,2,5)
  }
  cylinder(s,4,.242,.255,.021,[x,.586,z],bronze)
  cylinder(s,4,.079,.235,.086,[x,.638,z],darkBronze)
  cylinder(s,4,.072,.075,.023,[x,.69,z],bronze)
  cylinder(s,8,.026,.052,.032,[x,.715,z],darkBronze)
  s.oval('metal',bronze,[x,.748,z],[.027,.031,.027])
}

export function monument(materials:Palette, distant=false) {
  const s=new Sculpture(materials,distant)
  const depth=.365, back=-.475, spring=1.50, inner=.573, outer=.679
  // Single carved plinth seen from above, with a rounded front and a stepped lip.
  s.shape(roundedRect(1.69,.95,.23),'stone','#c5a885',[0,.030,.02],.078,.012,[1,1,1],[-Math.PI/2,0,0])
  s.shape(roundedRect(1.72,.97,.23),'stone','#ddc09b',[0,.11,.02],.101,.012,[1,1,1],[-Math.PI/2,0,0])
  s.shape(roundedRect(1.69,.959,.23),'stone','#e6cead',[0,.217,.02],.037,.012,[1,1,1],[-Math.PI/2,0,0])
  for(const x of [-.53,-.17,.30,.54]){
    const y=x<0?.12:.06
    s.sweep([[x,y,.502],[x+.005,y+.034,.504],[x-.002,y+.071,.504]],[.0028,.002,.0015],'stone','#aa8b70',5,4)
  }
  s.shape(arch(outer-.01,spring-.21),'stone','#c3ab90',[0,.21,back],depth-.012,.004)
  // The recessed face and individual arch stones extend through the actual arch depth.
  s.shape(arch(inner+.002,spring-.23),'stone','#dfbe97',[0,.23,back+.01],depth-.003,.008)
  for(let i=0;i<11;i++){
    const a=i*Math.PI/11+.0065,b=(i+1)*Math.PI/11-.0065
    s.shape(wedge(inner+.006,outer,a,b),'stone',buff[(i*7)%buff.length],[0,spring,back-.005],depth+.058,.005)
  }
  const backFaceZ=back-.012
  s.shape(arch(inner-.014,spring-.24),'stone','#e5c9a4',[0,.24,backFaceZ],.013,.006)
  s.sweep([[0,.27,backFaceZ-.008],[.003,.91,backFaceZ-.008],[0,spring+inner-.028,backFaceZ-.008]],[.0024,.002,.0015],'stone','#cbb08c',8,4)
  for(const side of [-1,1]) {
    const x=side*.632
    s.box('stone','#d8bb99',[x,.354,-.251],.179,.198,.47,.014)
    for(let i=0;i<3;i++) s.box('stone',buff[(i+(side+1)*2)%6],[x,.595+i*.326,-.26],.157,.320,.434,.007)
    s.box('stone','#d5b28d',[x,1.422,-.26],.18,.074,.449,.007)
    s.box('stone',capitals,[x,1.526,-.258],.232,.141,.493,.011)
    // Narrow fillet follows the reveal to the springing.
    s.sweep([[side*.56,.29,-.095],[side*.56,spring,-.095]],[.008,.008],'stone','#c6a784',3,5)
  }
  // Carved panel corners follow the stepped scallops in the concept drawing.
  const panel=new T.Shape()
  panel.moveTo(-.39,-.184);panel.quadraticCurveTo(-.333,-.184,-.332,-.228);panel.lineTo(.332,-.228)
  panel.quadraticCurveTo(.336,-.184,.39,-.182);panel.lineTo(.39,.171)
  panel.quadraticCurveTo(.336,.172,.332,.222);panel.lineTo(-.333,.222)
  panel.quadraticCurveTo(-.335,.17,-.39,.17);panel.closePath()
  s.shape(panel,'stone','#c6a081',[0,1.396,-.10],.018,.006)
  s.shape(panel,'stone','#e7c9a1',[0,1.397,-.083],.018,.005,[.977,.971,1])
  // Clou, eyelet and oblique hanging link remain visible behind both ends of the sign.
  for(const side of [-1,1]){
    const x=side*.291
    s.oval('metal',bronze,[x,1.19,-.052],[.042,.043,.014])
    s.oval('metal',darkBronze,[x,1.19,-.035],[.029,.030,.008])
    for (const [px,py,pz,rx,rz,h] of [
      [x,1.17,-.018,.44,-side*.40,.033],[side*.27,1.123,.002,-.29,-side*.43,.041],
      [side*.249,1.073,.018,.35,-side*.35,.034]]) {
      const g=new T.TorusGeometry(1,.22,6,16)
      s.add(g,'metal',bronze,[px,py,pz],[.017,h,.019],[rx,0,rz]);g.dispose()
    }
  }
  paw(s,[0,1.883,-.100],.153,'metal','#ba853d',true)
  paw(s,[0,1.880,-.076],.125,'glass','#ffe59a',true,.153)
  lantern(s,-1.092,.288);lantern(s,1.092,.288)
  garland(s)
  return s.finish()
}

function bone() {
  const p=new T.Shape()
  p.moveTo(-.191,.102);p.bezierCurveTo(-.235,.163,-.316,.151,-.327,.081)
  p.bezierCurveTo(-.410,.068,-.410,-.051,-.329,-.065)
  p.bezierCurveTo(-.321,-.15,-.238,-.156,-.187,-.101)
  p.lineTo(.187,-.101);p.bezierCurveTo(.238,-.156,.321,-.15,.329,-.065)
  p.bezierCurveTo(.410,-.051,.410,.068,.327,.081)
  p.bezierCurveTo(.316,.151,.235,.163,.191,.102)
  p.closePath();return p
}

function nameplate(kind:Animal) {
  if(kind!=='cat' && kind!=='fish')return bone()
  const p=new T.Shape()
  if(kind==='cat'){
    p.moveTo(-.325,.062)
    p.bezierCurveTo(-.33,.20,-.28,.189,-.204,.123)
    p.bezierCurveTo(-.092,.159,.102,.158,.20,.123)
    p.bezierCurveTo(.29,.195,.332,.183,.325,.062)
    p.bezierCurveTo(.407,-.047,.254,-.167,0,-.172)
    p.bezierCurveTo(-.253,-.167,-.407,-.047,-.325,.062)
  }else{
    p.moveTo(-.376,0)
    p.bezierCurveTo(-.292,.171,.002,.194,.211,.069)
    p.bezierCurveTo(.375,.232,.426,.129,.346,.019)
    p.bezierCurveTo(.449,-.113,.381,-.217,.204,-.062)
    p.bezierCurveTo(.019,-.190,-.278,-.161,-.376,0)
  }
  p.closePath();return p
}

function petOutline(kind:Animal) {
  const p=new T.Shape()
  if(kind==='dog'||kind==='puppy'){
    p.moveTo(-.168,-.058);p.quadraticCurveTo(-.136,-.089,-.118,-.037)
    p.quadraticCurveTo(-.105,.051,-.066,.079);p.quadraticCurveTo(-.066,.197,-.012,.111)
    p.lineTo(.019,.109);p.quadraticCurveTo(.051,.197,.064,.092)
    p.quadraticCurveTo(.092,.049,.13,.047);p.quadraticCurveTo(.183,.055,.153,-.017)
    p.quadraticCurveTo(.137,-.049,.07,-.067);p.lineTo(.088,-.12)
    p.quadraticCurveTo(-.126,-.146,-.168,-.058)
  }else if(kind==='cat'){
    p.moveTo(-.13,.015);p.lineTo(-.136,.14);p.quadraticCurveTo(-.128,.16,-.058,.078)
    p.quadraticCurveTo(0,.099,.06,.079);p.lineTo(.126,.142);p.quadraticCurveTo(.147,.15,.13,.017)
    p.bezierCurveTo(.197,-.143,-.166,-.167,-.13,.015)
  }else if(kind==='rabbit'){
    p.moveTo(-.093,.035);p.bezierCurveTo(-.196,.260,-.094,.267,-.037,.079)
    p.bezierCurveTo(-.081,.299,.046,.278,.031,.078)
    p.bezierCurveTo(.109,.085,.165,.021,.134,-.038);p.bezierCurveTo(.104,-.122,-.159,-.15,-.093,.035)
  }else if(kind==='fish'){
    p.moveTo(-.158,0);p.bezierCurveTo(-.083,.105,.021,.101,.087,.038)
    p.lineTo(.149,.082);p.quadraticCurveTo(.174,.015,.149,-.067);p.lineTo(.08,-.034)
    p.bezierCurveTo(-.013,-.109,-.129,-.087,-.158,0)
  }else if(kind==='bird'){
    p.moveTo(-.16,.023);p.quadraticCurveTo(-.107,.029,-.085,.005)
    p.quadraticCurveTo(-.017,-.015,.003,.067);p.quadraticCurveTo(.08,.182,.128,.078)
    p.lineTo(.178,.056);p.lineTo(.124,.037);p.bezierCurveTo(.121,-.133,-.088,-.14,-.16,.023)
  }else{
    for(let i=0;i<5;i++){const a=i*tau/5,r=.125,mid=a+tau/10,end=a+tau/5
      if(!i)p.moveTo(.063*Math.cos(a),.063*Math.sin(a))
      p.quadraticCurveTo(r*1.7*Math.cos(mid),r*1.7*Math.sin(mid),.063*Math.cos(end),.063*Math.sin(end))}
  }
  p.closePath();return p
}

export function signs(s:Sculpture,kind:Animal) {
  const shape=nameplate(kind), base:Point=[0,tagCenterY,-.010]
  s.shape(shape,'stone','#b48352',base,.041,.012)
  s.shape(shape,'stone','#eac69c',[0,tagCenterY,.033],.018,.008,[.986,.977,1])
  if(kind==='cat'){
    for(const side of [-1,1]) {
      s.shape(polygon([[0,0],[side*.055,.064],[side*.061,-.021]]),'stone','#c69675',[side*.229,tagCenterY+.084,tagFaceZ],.003,.002)
      for(const lift of [-.026,.015]){
        s.sweep([[side*.242,tagCenterY+lift,tagFaceZ+.002],
          [side*.298,tagCenterY+lift*1.12,tagFaceZ+.002],[side*.346,tagCenterY+lift*1.55,tagFaceZ+.002]],
          [.004,.003,.001],'stone','#ac7e57',6,4)
      }
    }
  }else if(kind==='fish'){
    s.oval('stone','#936b41',[-.28,tagCenterY+.021,tagFaceZ+.002],[.015,.016,.006])
    for(const side of [-1,1])s.sweep([[.238,tagCenterY,tagFaceZ],[.291,tagCenterY+side*.049,tagFaceZ],[.349,tagCenterY+side*.087,tagFaceZ]],
      [.006,.004,.002],'stone','#b1845a',7,4)
  }else for(const side of [-1,1]) paw(s,[side*.256,tagCenterY,tagFaceZ],.038,'stone','#9e682f')
  const silhouette=petOutline(kind), z=-.056
  s.shape(silhouette,'stone','#b58a60',[0,1.396,z],.008,.003)
  s.shape(silhouette,'stone','#ebcda5',[.003,1.400,z+.007],.008,.003,[.968,.962,1])
  if(kind==='dog'||kind==='puppy'){
    for(const [x,y] of [[.067,1.434],[.143,1.426]])s.oval('stone','#9a714f',[x,y,z+.019],[.007,.008,.003])
    s.sweep([[.071,1.36,z+.021],[.052,1.367,z+.021],[.035,1.377,z+.021]],[.003,.002,.001],'stone','#bf9875',5,4)
  }else if(kind==='cat'||kind==='rabbit'||kind==='bird'){
    s.oval('stone','#ab815b',[kind==='cat'?.052:.075,1.42,z+.019],[.008,.006,.003])
  }
  // The small heart is an incised line beside the relief, above the nose.
  const hz=z+.003
  s.sweep([[.164,1.492,hz],[.146,1.519,hz],[.161,1.533,hz],[.178,1.521,hz],[.196,1.541,hz],[.211,1.521,hz],[.177,1.488,hz]],[.004,.005,.003],'stone','#b38a60',17,5)
}
