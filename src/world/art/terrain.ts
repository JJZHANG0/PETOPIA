import * as THREE from 'three'
import { Workshop, buffered, randomSequence } from './workshop'

export interface Island {
  x: number; z: number; rx: number; rz: number; y: number; depth: number; seed: number
}

export function islandProfile(angle: number, seed: number) {
  return 1 + .035 * Math.sin(3 * angle + seed) + .043 * Math.cos(5 * angle + seed)
    + .022 * Math.sin(9 * angle + seed / 2)
}

export function edgeHeight(angle:number,seed:number) {
  return .36*Math.sin(3*angle+seed)+.18*Math.sin(8*angle+seed)+.09*Math.cos(13*angle+seed)
}

export function island(w: Workshop, group: THREE.Group, land: Island) {
  const { x, y, z, rx, rz, depth, seed } = land
  const rng = randomSequence(seed), n = 80
  const outline = Array.from({length: n + 1}, (_, i) => {
    const angle = i / n * Math.PI * 2
    const r = islandProfile(angle, seed)
    return [Math.cos(angle) * r * rx, Math.sin(angle) * r * rz]
  })
  const top: number[] = [], uv:number[]=[], topColors:number[]=[], faces:number[]=[]
  const radials=13
  for(let j=0;j<=radials;j++) {
    const t=j/radials
    for(let i=0;i<=n;i++) {
      const angle=(i%n)*Math.PI*2/n,[dx,dz]=outline[i]
      const px=t*dx,pz=t*dz,outward=Math.max(0,(t-.75)*4)
      top.push(x+px,y+outward*outward*edgeHeight(angle,seed),z+pz)
      uv.push(px/2.4,pz/2.4)
      const grain=.98+.05*Math.sin(px*.83+pz*.18)+.08*Math.cos(pz*.67-px*.47)
      topColors.push(grain*(.985+.022*Math.sin(px*.9)),grain,grain*(.975+.034*Math.sin(pz*.71)))
      if(i&&j){
        const a=(j-1)*(n+1)+i-1,b=a+n+1
        faces.push(a,a+1,b,a+1,b+1,b)
      }
    }
  }
  const turf = w.material(w.grass.clone())
  turf.vertexColors=true
  turf.color.set(land.depth > 9 ? '#8fa66b' : '#91a97a')
  const skin = new THREE.Mesh(w.geometry(buffered(top, faces, topColors, uv)), turf)
  skin.receiveShadow = true; group.add(skin)
  // Angular outcrops interrupt the horizontal lip and blend the cut into the slope.
  const crag=w.geometry(new THREE.IcosahedronGeometry(1,1))
  const stratum=['#b9ac97','#b4a994','#c7bea9','#a5a58e','#929885']
  for(let i=0;i<62;i++) {
    const a=(i+rng()*.4)*Math.PI*2/62,f=islandProfile(a,seed),fall=rng()*.62
    const shell=(1-.22*fall),h=(.44+rng()*1.0)*(land.rx>15?1.27:.84)
    w.put(group,crag,w.stone,stratum[i%5],[x+Math.cos(a)*rx*f*shell,
      y-depth*fall+edgeHeight(a,seed),z+Math.sin(a)*rz*f*shell],
      [h*(.66+rng()*.88),h*(.78+rng()*.88),h*(.7+rng()*.69)],[rng()*.25,a+rng(),rng()*.28])
  }

  const layers = [[1, 0], [1.012,.03], [.996,.08], [.965,.14], [.989,.19],
    [.945,.29], [.949,.36], [.90,.44], [.85,.51], [.86,.57], [.74,.70], [.59,.80], [.43,.90], [.15,.97],[.04,1]]
  const stoneColors = ['#899164','#979778','#b5b69a','#bcb6a0','#a39d87','#cac0a8',
    '#929589','#b3aa9b','#a79e8b','#b9ad98','#9b988d','#a09c95','#8c908b','#828986','#7c817d']
  const positions: number[] = [], uvSide: number[] = [], colors: number[] = [], indices: number[] = []
  layers.forEach(([width, fall], j) => {
    for (let i = 0; i <= n; i++) {
      const index = i % n, angle = index / n * Math.PI * 2
      const [dx, dz] = outline[index]
      const bend = fall * (.6 * Math.sin(angle*4+seed) + .4 * Math.cos(angle*7))
      const widthNoise = width * (1 + .065 * bend)
      const heightNoise = fall > 0 ? (.055 + fall * .08) * depth * Math.sin(angle*3 + j * .18) : 0
      positions.push(x + dx * widthNoise + fall*1.7, y - fall*depth + heightNoise+edgeHeight(angle,seed)*(1-fall), z + dz*widthNoise)
      uvSide.push(i/n * (rx+rz)*.9, fall*depth*.5)
      const col = new THREE.Color(stoneColors[j]).multiplyScalar(.91 + .15*rng())
      colors.push(col.r,col.g,col.b)
      if (j && i) {
        const a = (j-1)*(n+1)+i-1, b = a+n+1
        indices.push(a,a+1,b, a+1,b+1,b)
      }
    }
  })
  const rock = new THREE.Mesh(w.geometry(buffered(positions,indices,colors,uvSide)), w.cliff)
  rock.castShadow = rock.receiveShadow = true; group.add(rock)
}

export function paving(w: Workshop, g: THREE.Group) {
  const palette = ['#d2c8b4','#ded0b5','#c9c4ad','#d9d2be','#c8bfa9','#e0d6bc']
  function path(cx: number, cz: number, width: number, length: number, flip = false) {
    const rows = Math.ceil(length / 1.06), h = length / rows
    for (let row = 0; row < rows; row++) {
      let x = 0
      while (x < width - .015) {
        const size = Math.min(width - x, (row % 2 && x === 0) ? .53 : 1.04 + .64*w.rng())
        const a = x + size/2 - width/2, b = row*h + h/2 - length/2
        w.put(g,w.box,w.stone,palette[Math.floor(w.rng()*palette.length)],
          [cx+(flip?b:a),-.093,cz+(flip?a:b)],[flip?h-.028:size-.023,.11,flip?size-.023:h-.028],[0,0,0],false)
        x += size
      }
    }
  }
  path(0,14.8,5.4,28.8)
  path(-7.45,17.2,4.1,10.2,true)
  path(-8.55,-7.9,1.5,17.7); path(8.55,-7.9,1.5,17.7)
  path(0,-16.1,1.4,15.6,true); path(0,.34,1.3,15.6,true)
  for (const side of [-1,1]) for (let i=0; i<24; i++) {
    w.put(g,w.box,w.stone,'#e5d7bc',[side*2.82,-.01,1+i*1.17],[.23,.18,1.15])
  }
}

export function waterfall(w: Workshop, g: THREE.Group, x: number, y: number, z: number, width: number, drop: number, angle: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 128; canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgba(149,209,207,.42)'; ctx.fillRect(0,0,128,256)
  for (let i=0;i<280;i++) {
    const a=w.rng()*128,b=w.rng()*256,h=5+w.rng()*80
    ctx.fillStyle = 'rgba(245,255,248,' + (.06+.32*w.rng()) + ')'
    ctx.fillRect(a,b, .4+w.rng()*1.8,h); ctx.fillRect(a,b-256,1,h)
  }
  const map = w.texture(new THREE.CanvasTexture(canvas))
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(width*.8,drop*.20)
  map.colorSpace = THREE.SRGBColorSpace
  const material = w.material(new THREE.MeshStandardMaterial({map,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,roughness:.27,metalness:.07}))
  const verts: number[]=[],uv: number[]=[],idx: number[]=[]
  const rows=12, cols=9
  for(let r=0;r<=rows;r++) for(let c=0;c<=cols;c++) {
    const t=r/rows,s=c/cols
    verts.push((s-.5)*width*(.94+t*.12), -.02-t*t*drop, Math.sin(t*Math.PI*.5)*1.32+.12*Math.cos(s*10)+.08*Math.sin(s*27+t*9))
    uv.push(s,1-t)
    if(r && c){const b=r*(cols+1)+c,a=b-cols-1; idx.push(a-1,b-1,a,a,b-1,b)}
  }
  const water = new THREE.Mesh(w.geometry(buffered(verts,idx,undefined,uv)),material)
  water.position.set(x,y,z); water.rotation.y=angle; g.add(water)
  // Irregular, separated filaments roll over the lip in front of the main sheet.
  const filament=w.material(new THREE.MeshStandardMaterial({color:'#d7f2eb',map,transparent:true,
    opacity:.79,depthWrite:false,side:THREE.DoubleSide,roughness:.27}))
  const lines:number[]=[],tc:number[]=[],ii:number[]=[]
  for(let k=0;k<17;k++){
    const s=k/16-.5+w.rng()*.018,spread=.015+w.rng()*.075
    const dist=.74+w.rng()*.25, nose=1.42+w.rng()*.34
    const base=lines.length/3
    for(let j=0;j<=14;j++){
      const t=j/14
      const cx=s*width*(.97+.18*t)+.038*Math.sin(t*13+k)
      const cy=.10-drop*dist*t*t,cz=.08+nose*Math.sin(t*Math.PI*.5)
      lines.push(cx-spread,cy,cz,cx+spread,cy,cz+.015)
      tc.push(.12+k*.06,1-t,.14+k*.06,1-t)
      if(j){const b=base+j*2;ii.push(b-2,b,b-1,b,b+1,b-1)}
    }
  }
  const fringes=new THREE.Mesh(w.geometry(buffered(lines,ii,undefined,tc)),filament)
  fringes.position.copy(water.position);fringes.rotation.copy(water.rotation);g.add(fringes)
  return map
}
