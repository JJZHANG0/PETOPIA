import * as T from 'three'
import { Workshop, buffered, randomSequence, type Point } from './workshop'

export const shades = {
  stone: '#efdbb9', cut: '#d4b994', sand: '#dfc4a0', edge: '#faf0d6',
  brass: '#c88e40', gold: '#edb851', paleGold: '#ffdfa0', dusk: '#70502e',
  iron: '#403c39', bark: '#885526',
}

export function lathe(w: Workshop, profile: [number,number][], segments = 32) {
  return w.geometry(new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), segments))
}

export function relief(w: Workshop, outline: T.Shape, depth: number, bevel = .012) {
  return w.geometry(new T.ExtrudeGeometry(outline, {
    depth, curveSegments: 14, bevelEnabled: true, bevelThickness: bevel,
    bevelSize: bevel, bevelSegments: 2,
  }))
}

export function outline(points: [number, number][]) {
  const shape = new T.Shape()
  shape.moveTo(...points[0])
  for (const point of points.slice(1)) shape.lineTo(...point)
  shape.closePath()
  return shape
}

export function strap(w: Workshop, inner: number, outer: number, depth: number, from = 0, to = Math.PI) {
  const shape = new T.Shape()
  shape.absarc(0,0,outer,from,to,false)
  shape.absarc(0,0,inner,to,from,true)
  shape.closePath()
  const geo = relief(w,shape,depth,.014)
  geo.translate(0,0,-depth/2)
  return geo
}

export function curve(w: Workshop, points: Point[], radius: number, segments = 20) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  return w.geometry(new T.TubeGeometry(path,segments,radius,6,false))
}

function pawPad(w:Workshop) {
  const s = new T.Shape()
  s.moveTo(0,.17)
  s.bezierCurveTo(-.13,.18,-.17,.07,-.235,-.035)
  s.bezierCurveTo(-.33,-.19,-.29,-.32,-.15,-.30)
  s.bezierCurveTo(-.06,-.29,-.035,-.254,0,-.259)
  s.bezierCurveTo(.071,-.253,.135,-.32,.218,-.297)
  s.bezierCurveTo(.355,-.267,.298,-.13,.24,-.035)
  s.bezierCurveTo(.176,.081,.13,.171,0,.17)
  return relief(w,s,.038,.027)
}

function turnedLamp(w:Workshop,extension:number) {
  return lathe(w,[[0,0],[.22,0],[.23,.08],[.19,.13],[.17,.19],[.15,.20],
    [.14,.3],[.11,.33],[.083,.39],
    ...[[.062,1.75],[.083,1.78],[.079,1.85],[.079,1.91],[.09,1.94],[.10,1.98],
      [.12,2],[.09,2.04],[.068,2.07],[.063,2.14],[0,2.14]]
      .map(([r,y]):[number,number]=>[r,y+extension])],24)
}

function flowerHead(w:Workshop) {
  const verts:number[]=[],colors:number[]=[],idx:number[]=[]
  const rand=randomSequence(413)
  for(let i=0;i<19;i++) {
    const y=(i+.4)/19, a=i*2.39996, r=Math.sqrt(1-y*y)*.43
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    for(let j=0;j<4;j++) {
      const b=a+j*Math.PI/2,dx=Math.cos(b),dz=Math.sin(b),p=verts.length/3
      const size=.126+.027*rand(),h=.32*y,lit=.75+.22*rand()
      verts.push(x,h,z,x+size*(dx*.8-dz*.42),h+.034,z+size*(dz*.8+dx*.42),
        x+size*dx,h+.044,z+size*dz,x+size*(dx*.8+dz*.42),h+.032,z+size*(dz*.8-dx*.42))
      for(const k of [.74,1,1.07,1])colors.push(lit*k,lit*k,lit*k)
      idx.push(p,p+1,p+2,p,p+2,p+3)
    }
  }
  return w.geometry(buffered(verts,idx,colors))
}

function flowerLeaves(w:Workshop) {
  const v:number[]=[],c:number[]=[],idx:number[]=[]
  const rand=randomSequence(427)
  for(let i=0;i<18;i++) {
    const a=i*2.39996,co=Math.cos(a),si=Math.sin(a),r=.21+rand()*.37,h=.20+rand()*.31,width=.064+rand()*.047
    const n=v.length/3
    v.push(0,0,0,co*r*.5-si*width,h*.85,si*r*.5+co*width,
      co*r*.55,h,si*r*.55,co*r*.5+si*width,h*.85,si*r*.5-co*width,co*r,h*.73,si*r)
    c.push(.47,.55,.39,.79,.87,.69,.99,1,.91,.64,.76,.51,.82,.94,.74)
    idx.push(n,n+1,n+2,n,n+2,n+3,n+1,n+4,n+2,n+2,n+4,n+3)
  }
  return w.geometry(buffered(v,idx,c))
}

export function plazaParts(w:Workshop,shaftExtension=0) {
  const warm = w.material(new T.MeshStandardMaterial({color:0xfff0c2,emissive:0xffc765,emissiveIntensity:.72,roughness:.26}))
  const ivoryLight = w.material(new T.MeshStandardMaterial({color:0xfff3c5,emissive:0xffbb48,emissiveIntensity:.68,roughness:.3}))
  const alloy = w.material(new T.MeshPhysicalMaterial({roughness:.26,metalness:.61,clearcoat:.2,clearcoatRoughness:.38}))
  const pad = pawPad(w)
  const lampGlass=w.geometry(new T.CylinderGeometry(.21,.133,.40,4,1,false,Math.PI*.25))
  const lampRoof=lathe(w,[[.02,0],[.2,.045],[.254,.09],[.263,.123],[.22,.14],[.11,.21],[.045,.27],
    [.047,.308],[.068,.335],[.052,.363],[.025,.383],[0,.424]],4)
  lampRoof.rotateY(Math.PI*.25)
  const post=turnedLamp(w,shaftExtension)
  const foot=lathe(w,[[0,0],[.13,0],[.14,.05],[.109,.085],[.098,.19],[.081,.32],
    [.077,.39],[.104,.40],[.099,.46],[0,.47]],12)
  const bollardShade=lathe(w,[[.105,0],[.127,.04],[.122,.135],[.084,.185],[.029,.235],[0,.26]],12)
  const finial=lathe(w,[[0,0],[.21,0],[.23,.05],[.18,.11],[.15,.13],[.20,.18],
    [.235,.25],[.22,.32],[.162,.40],[.09,.46],[.047,.52],[.03,.56],[0,.57]],24)
  const banner = relief(w,outline([[-.42,0],[.42,0],[.42,-1.53],[.23,-1.31],[0,-1.62],[-.23,-1.31],[-.42,-1.53]]),.012,.006)
  const bloom=flowerHead(w), leaves=flowerLeaves(w)

  // Small pieces share their geometry and material across the entrance and the plaza.
  function paw(g:T.Group,x:number,y:number,z:number,size:number,toes:number,light:boolean,reverse=false) {
    const dir=reverse?-1:1,material=light?ivoryLight:alloy,center=light?'#fff4c6':shades.paleGold
    const rotation:Point=[0,reverse?Math.PI:0,0]
    w.put(g,pad,alloy,shades.brass,[x,y-.03*size,z],[size*1.13,size*1.13,size],rotation)
    w.put(g,pad,material,center,[x,y-.03*size,z+dir*.038*size],[size,size,size],rotation)
    for(let i=0;i<toes;i++){
      const a=Math.PI*(.10+.80*i/(toes-1)), dx=Math.cos(a)*.42,dy=Math.sin(a)*.37+.055
      for(const [scale,offset,mat,col] of [[1.15,0,alloy,shades.brass],[1,.030,material,center]] as const)
        w.put(g,w.orb,mat,col,[x+dx*size,y+dy*size,z+dir*offset*size],
          [.156*size*scale,.218*size*scale,.091*size],[0,0,(a-Math.PI/2)*.38])
    }
  }

  function lantern(g:T.Group,x:number,y:number,z:number,s:number) {
    w.put(g,lampGlass,warm,'#fff0ba',[x,y+.29*s,z],[s,s,s])
    w.put(g,w.tube,alloy,'#8b683c',[x,y+.07*s,z],[.28*s,.11*s,.28*s])
    w.put(g,lampRoof,alloy,shades.dusk,[x,y+.455*s,z],[s,s,s])
    for(const sx of [-1,1])for(const sz of [-1,1]){
      w.beam(g,[x+sx*.098*s,y+.07*s,z+sz*.098*s],[x+sx*.151*s,y+.49*s,z+sz*.151*s],.025*s,alloy,shades.dusk)
    }
  }

  function pennant(g:T.Group,x:number,top:number,z:number,s:number) {
    w.beam(g,[x-.58*s,top+.04*s,z],[x+.58*s,top+.04*s,z],.049*s,alloy,shades.dusk)
    for(const sign of [-1,1]){
      w.put(g,w.orb,alloy,shades.brass,[x+sign*.59*s,top+.04*s,z],[.11*s,.11*s,.11*s])
      w.put(g,w.torus,alloy,shades.brass,[x+sign*.31*s,top-.015*s,z],[.064*s,.088*s,.48*s],[0,Math.PI/2,0])
    }
    w.put(g,banner,alloy,'#ebac50',[x,top-.018*s,z],[s,s,s])
    w.put(g,banner,w.rough,'#db782a',[x,top-.050*s,z+.019*s],[.907*s,.956*s,.9*s])
    w.put(g,w.box,alloy,'#edb458',[x,top-.725*s,z+.037*s],[.46*s,.46*s,.016*s],[0,0,Math.PI/4])
    paw(g,x,top-.71*s,z+.056*s,.69*s,4,true)
  }

  function lamp(g:T.Group,x:number,z:number,s:number,bannerSide=0) {
    w.put(g,post,alloy,shades.iron,[x,0,z],[s,s,s])
    lantern(g,x,s*(2.12+shaftExtension),z,s)
    if(bannerSide) {
      const offset=bannerSide*.42
      const top=(2+shaftExtension)*s
      w.beam(g,[x,top,z],[x+(offset+bannerSide*.30)*s,top,z],.046*s,alloy,shades.dusk)
      pennant(g,x+offset*s,top-.04*s,z,s*.68)
    }
  }

  function bollard(g:T.Group,x:number,z:number,s:number) {
    w.put(g,foot,alloy,shades.iron,[x,0,z],[s,s,s])
    w.put(g,w.tube,warm,'#fff0bc',[x,.55*s,z],[.17*s,.23*s,.17*s])
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2
      w.put(g,w.tube,alloy,shades.brass,[x+Math.sin(a)*.083*s,.54*s,z+Math.cos(a)*.083*s],[.019*s,.24*s,.019*s])
    }
    w.put(g,bollardShade,alloy,shades.dusk,[x,.65*s,z],[s,s,s])
  }

  function flowers(g:T.Group,x:number,y:number,z:number,size:number,seed:number) {
    const random=randomSequence(seed)
    const hues=['#a69ac7','#e6c9cf','#e4ddbf','#d9c4df','#acb9da']
    for(let i=0;i<7;i++) {
      const a=i*2.39996,r=Math.sqrt(i/7)*size*.45
      const xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,h=y+random()*.09*size
      const s=size*(.47+random()*.25), head=s*(.47+random()*.25)
      w.put(g,leaves,w.leaf,i%2?'#809855':'#63824d',[xx,h,zz],[s,s,s],[0,a,0])
      w.put(g,bloom,w.leaf,hues[(i+seed)%hues.length],[xx,h+.28*s,zz],[head,head,head],[0,a,0],false)
    }
  }
  return {alloy,warm,ivoryLight,paw,lantern,lamp,bollard,pennant,finial,flowers}
}
export type PlazaParts = ReturnType<typeof plazaParts>

export function castCapitals(w:Workshop) {
  // Small bevelled cast capitals follow the curvature of the bronze nameplate.
  const shapes = new Map<string,T.Shape>()
  shapes.set('E',outline([[0,0],[.75,0],[.75,.18],[.20,.18],[.20,.425],[.65,.425],
    [.65,.60],[.20,.60],[.20,.82],[.75,.82],[.75,1],[0,1]]))
  shapes.set('T',outline([[.30,0],[.50,0],[.50,.82],[.80,.82],[.80,1],[0,1],[0,.82],[.30,.82]]))
  shapes.set('I',outline([[0,0],[.205,0],[.205,1],[0,1]]))
  const a=outline([[0,0],[.22,0],[.30,.25],[.64,.25],[.73,0],[.95,0],[.58,1],[.38,1]])
  const triangle=new T.Path();triangle.moveTo(.357,.42);triangle.lineTo(.473,.765);triangle.lineTo(.59,.42);triangle.closePath()
  a.holes.push(triangle);shapes.set('A',a)
  const p=new T.Shape()
  p.moveTo(0,0);p.lineTo(.20,0);p.lineTo(.20,.354);p.lineTo(.46,.354)
  p.bezierCurveTo(.91,.354,.91,1,.45,1);p.lineTo(0,1);p.closePath()
  const bowl=new T.Path();bowl.moveTo(.20,.533);bowl.lineTo(.20,.825);bowl.lineTo(.44,.825)
  bowl.bezierCurveTo(.65,.825,.65,.533,.44,.533);bowl.closePath();p.holes.push(bowl);shapes.set('P',p)
  const o=new T.Shape();o.absellipse(.45,.50,.45,.52,0,Math.PI*2,false,0)
  const counter=new T.Path();counter.absellipse(.45,.50,.245,.334,0,Math.PI*2,true,0);o.holes.push(counter);shapes.set('O',o)
  const glyphs=new Map<string,T.BufferGeometry>()
  for(const [char,s] of shapes)glyphs.set(char,relief(w,s,.091,.012))
  return glyphs
}
