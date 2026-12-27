// Run from the project root. Repeat the input/output/category triples to batch.
// node scripts/art/optimize-botanical.mjs path/to/tree.glb public/assets/oak.glb tree
// Sources are static, single-material GLBs with embedded images. Colour-map
// conversion runs offline via macOS sips or ImageMagick. No WebGL is needed.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { MeshoptSimplifier as simplify } from 'meshoptimizer'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const presets = {
  tree:     { triangles: 15500, texture: 1024 },
  'blossom-tree': { triangles: 68000, texture: 1024, bakeCanopy: true },
  shrub:    { triangles:  7600, texture:  768 },
  'large-flower': { triangles: 9200, texture: 768 },
  flower:   { triangles:  5000, texture:  512 },
  grass:    { triangles:  4000, texture:  512 },
  floating: { triangles:  4800, texture:  768 },
  'white-lily': { triangles: 4800, texture: 768 },
}

// Keep embedded images compressed until the albedo is resized. GLTFLoader
// handles component normalization, accessor byte strides and node transforms.
globalThis.self = globalThis
globalThis.createImageBitmap = async blob => ({blob})

async function sourceMesh(bytes) {
  if (bytes.toString('ascii',0,4)!=='glTF' || bytes.readUInt32LE(4)!==2) throw Error('Expected a GLB 2.0 file')
  const json = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
  if ([...json.buffers,...(json.images??[])].some(item=>item.uri)) throw Error('Embed all buffers and images before conversion')
  const {scene} = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  scene.updateMatrixWorld(true)
  const meshes=[]
  scene.traverse(node=>{ if (node.isMesh) meshes.push(node) })
  if (meshes.length!==1 || meshes[0].isSkinnedMesh || meshes[0].isInstancedMesh)
    throw Error('Expected one static plant with one material per GLB')
  const {geometry:g,material,matrixWorld}=meshes[0]
  if (json.materials?.some(m=>m.pbrMetallicRoughness?.baseColorTexture) && !material.map) throw Error('Failed to load embedded albedo')
  if (!g.index || g.index.count%3) throw Error('Expected indexed triangles')
  g.applyMatrix4(matrixWorld)
  if (matrixWorld.determinant()<0) {
    const ids=g.index.array
    for(let i=0;i<ids.length;i+=3) [ids[i],ids[i+1]]=[ids[i+1],ids[i]]
  }
  if (!g.attributes.normal) g.computeVertexNormals()
  g.normalizeNormals()
  if (material.map) {
    if (!g.attributes.uv || material.map.channel!==0 || !material.map.image?.blob) throw Error('Missing embedded albedo or TEXCOORD_0')
    material.map.updateMatrix()
    if (!material.map.matrix.equals(new T.Matrix3())) throw Error('Bake texture transforms before conversion')
  }
  g.computeBoundingBox()
  return {g,material}
}

// A thin submerged stem can extend far below a lily pad. Find where the
// bottom 3% of the projected horizontal area ends, ignoring vertical stems.
function waterline(g, min, height) {
  const area = new Float64Array(256)
  const p = g.attributes.position, ids=g.index.array
  let total=0
  for (let i=0;i<ids.length;i+=3) {
    const a=ids[i], b=ids[i+1], c=ids[i+2]
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
    const s=Math.abs((p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a)))
    area[T.MathUtils.clamp(Math.floor((y-min)*256/height),0,255)]+=s
    total+=s
  }
  let sum=0
  for (let i=0;i<area.length;i++) {
    sum+=area[i]
    if (sum>=.03*total) return min+height*Math.max(0,i/256-.02)
  }
  return min
}

function normalizePlant(g, floating) {
  const box=g.boundingBox, size=box.getSize(new T.Vector3())
  const scale=floating ? Math.max(size.x,size.z) : size.y
  if (!(scale>0) || !Number.isFinite(scale)) throw Error('Invalid plant bounds')
  const center=box.getCenter(new T.Vector3())
  if (floating) {
    center.y = size.y ? Math.max(waterline(g,box.min.y,size.y),box.min.y+Math.min(.003*scale,.2*size.y)) : box.min.y
  } else {
    // An asymmetric crown should not move the trunk away from the origin.
    const roots=new T.Box3(), collar=new T.Box3(), p=g.attributes.position, pt=new T.Vector3()
    for (let i=0;i<p.count;i++) if (p.getY(i)<=box.min.y+.035*size.y) {
      roots.expandByPoint(pt.fromBufferAttribute(p,i))
      if (p.getY(i)<=box.min.y+.01*size.y) collar.expandByPoint(pt)
    }
    // A low, drooping leaf can extend far beyond the actual root ball.
    const spread=b=>Math.max(b.max.x-b.min.x,b.max.z-b.min.z)
    const base=spread(collar)>.01*size.y && spread(roots)>4*spread(collar) ? collar : roots
    base.getCenter(center)
    center.y=box.min.y
  }
  g.translate(-center.x,-center.y,-center.z)
  g.scale(1/scale,1/scale,1/scale)
}

// Ivory Lotus Serenity has one leaf joined to a bud. Copy just the low
// blade, clipping the bud's petiole out through a radial notch. Interpolate
// normals and UVs at every cut so each triangle stays on its original chart.
function whiteLily(g) {
  const {position:p,normal,uv}=g.attributes
  if (!(uv?.array instanceof Uint16Array) || g.attributes.color)
    throw Error('Ivory Lotus Serenity requires a textured mesh with normalized UVs')
  const pts=[]
  const v=i=>pts[i]??=[p.getX(i),p.getY(i),p.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i),uv.getX(i),uv.getY(i)]
  const cut=(poly,side)=>{
    const out=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i], b=poly[(i+1)%poly.length], da=side(a), db=side(b)
      if (da>=0) out.push(a)
      if (da*db<0) out.push(a.map((x,k)=>x+(b[k]-x)*da/(da-db)))
    }
    return out
  }
  const ids=Array.from(g.index.array), blade=[]
  for(let i=0;i<ids.length;i+=3) {
    const tri=ids.slice(i,i+3)
    if (tri.some(j=>p.getY(j)>.020) || tri.every(j=>p.getX(j)<.123)) continue
    const leaf=cut(tri.map(v),a=>a[0]-.123)
    for (const sign of [-1,1]) {
      const half=a=>sign*(a[2]+.005)
      const poly=cut(cut(leaf,half),a=>half(a)-.29*(a[0]-.250))
      for(let j=2;j<poly.length;j++) blade.push([poly[0],poly[j-1],poly[j]])
    }
  }
  if(!blade.length) throw Error('Expected the Ivory Lotus Serenity blade and bud')
  // Place the measured centre of the stamens at the origin.
  g.translate(.074,0,.004)
  const pos=Array.from(p.array), norms=Array.from(normal.array), coords=Array.from(uv.array)
  for(const [x,z,yaw,sx,sz] of [[-.292,.312,115,1.10,1.09],[-.362,-.302,-153,1.15,1.12]]){
    const a=yaw*Math.PI/180, c=Math.cos(a), s=Math.sin(a), remap=new Map()
    for (const tri of blade) for (const pt of tri) {
      if (!remap.has(pt)) {
        remap.set(pt,pos.length/3)
        const [px,py,pz,nx,ny,nz,u,w]=pt
        // Round the tips of the sinus and curve the cut edge under the flower.
        const notch=Math.max(0,px-.25), t=notch/.25, side=Math.sign(pz+.005)
        const alongLip=Math.exp(-Math.max(0,Math.abs(pz+.005)-.29*notch)*18)
        const corner=Math.max(0,(t-.62)/.38)
        const rim=alongLip*(.031*(1-t)**3*T.MathUtils.smoothstep(px,.135,.25)-.037*corner**2)
        const taper=side*alongLip*notch*(.162-.068*corner**3)
        const back=Math.max(0,(.19-px)/.067)**2*(.032-2.1*(pz-.005)**2)
        const dx=(px-.297+rim-back)*sx,dz=(pz-.005-taper)*sz
        pos.push(x+c*dx-s*dz,py,z+s*dx+c*dz)
        const n=new T.Vector3(c*nx/sx-s*nz/sz,ny,s*nx/sx+c*nz/sz).normalize()
        norms.push(n.x,n.y,n.z)
        coords.push(Math.round(u*65535),Math.round(w*65535))
      }
      ids.push(remap.get(pt))
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norms,3))
  g.setAttribute('uv',new T.Uint16BufferAttribute(coords,2,true))
  g.setIndex(ids)
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new T.Vector3()), scale=1/Math.max(size.x,size.z)
  g.scale(scale,scale,scale)
  // Keep the original draft after normalizing the new overall footprint.
  g.translate(0,-.003-g.boundingBox.min.y,0)
}

// Protect tips in multiple directions at successive heights, plus top and
// bottom. This keeps thin overhanging branches and the original aspect ratio.
function silhouette(g, target) {
  const p=g.attributes.position, {min,max}=g.boundingBox
  const bands=Math.max(6,Math.round(Math.sqrt(target/70)))
  const directions=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)])
  const scores=new Float64Array(bands*12).fill(-Infinity)
  const best=new Int32Array(scores.length).fill(-1)
  const lock=new Uint8Array(p.count)
  let top=0, bottom=0
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if (y>p.getY(top)) top=i
    if (y<p.getY(bottom)) bottom=i
    const band=Math.min(bands-1, Math.floor((y-min.y)*bands/(max.y-min.y || 1)))
    for (let j=0;j<12;j++) {
      const score=x*directions[j][0]+z*directions[j][1], k=12*band+j
      if (score>scores[k]) { scores[k]=score; best[k]=i }
    }
  }
  for (const i of best) if (i>=0) lock[i]=1
  lock[top]=lock[bottom]=1
  // Lock a supporting triangle at extrema. Otherwise an isolated petal or
  // narrow root can collapse completely around the last protected vertex.
  const ids=g.index.array
  for (let i=0;i<ids.length;i+=3) {
    const a=ids[i], b=ids[i+1], c=ids[i+2]
    if (a===top || b===top || c===top || a===bottom || b===bottom || c===bottom) {
      lock[a]=lock[b]=lock[c]=1
    }
  }
  return lock
}

// The procedural flowers taper leaf strips to a point. Remove the pinched
// zero-area triangles first so they don't become the only surviving faces.
function triangles(g) {
  const p=g.attributes.position, ids=g.index.array
  const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3()
  const out=new Uint32Array(ids.length)
  let count=0
  for (let i=0;i<ids.length;i+=3) {
    a.fromBufferAttribute(p,ids[i])
    b.fromBufferAttribute(p,ids[i+1]).sub(a)
    c.fromBufferAttribute(p,ids[i+2]).sub(a)
    const edge=Math.max(b.lengthSq(),c.lengthSq())
    if (b.cross(c).lengthSq()<=1e-12*edge*edge) continue
    out[count++]=ids[i]
    out[count++]=ids[i+1]
    out[count++]=ids[i+2]
  }
  return out.subarray(0,count)
}

// A 3D collapse can bridge a concave UV boundary, pulling neighbouring
// flowers onto the leaves. Follow the unpaired edges in texture space and
// keep corners of each island with a Douglas–Peucker polyline reduction.
function preserveAtlas(g,lock) {
  const ids=g.index.array, n=g.attributes.position.count, uv=g.attributes.uv
  if (uv.isInterleavedBufferAttribute || !uv.array.every(v=>v>=0 && v<=1)) return
  const edges=new Map()
  for(let i=0;i<ids.length;i+=3) for(let k=0;k<3;k++) {
    const a=ids[i+k],b=ids[i+(k+1)%3],key=Math.min(a,b)*n+Math.max(a,b)
    if(!edges.delete(key)) edges.set(key,[a,b,ids[i+(k+2)%3]])
  }
  const next=new Int32Array(n).fill(-1),prev=new Int32Array(n).fill(-1)
  const du=new Float32Array(n),dv=new Float32Array(n)
  for(const [a,b,c] of edges.values()) {
    const dx=uv.getX(b)-uv.getX(a),dy=uv.getY(b)-uv.getY(a)
    const side=Math.sign(dx*(uv.getY(c)-uv.getY(a))-dy*(uv.getX(c)-uv.getX(a)))/(Math.hypot(dx,dy)||1)
    du[a]-=dy*side;du[b]-=dy*side
    dv[a]+=dx*side;dv[b]+=dx*side
    if(next[a]>=0 || prev[b]>=0) {lock[a]=1; lock[b]=1}
    next[a]=b;prev[b]=a
  }
  const visited=new Uint8Array(n)
  const x=i=>uv.getX(i), y=i=>uv.getY(i)
  for(let i=0;i<n;i++)if(next[i]>=0&&!visited[i]){
    let a=i
    const loop=[]
    while(a>=0&&!visited[a]){
      loop.push(a)
      visited[a]=1
      a=next[a]
    }
    if(a>=0)loop.push(a)
    let loU=1,hiU=0,loV=1,hiV=0
    for(const k of loop) {loU=Math.min(loU,x(k));hiU=Math.max(hiU,x(k));loV=Math.min(loV,y(k));hiV=Math.max(hiV,y(k))}
    const extent=Math.max(hiU-loU,hiV-loV)
    if(extent<.006)continue
    const allowed=extent>.06 ? .0015 : .0048
    const work=[[0,loop.length-1]]
    while(work.length) {
      const [u,v]=work.pop()
      const start=loop[u], end=loop[v]
      lock[start]=lock[end]=1
      if(v-u<=1)continue
      const ax=x(start),ay=y(start),bx=x(end),by=y(end),dx=bx-ax,dy=by-ay
      let largest=allowed*allowed, split=-1
      for(let j=u+1;j<v;j++){
        const px=x(loop[j])-ax,py=y(loop[j])-ay
        const q=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)))
        const err=(px-q*dx)**2+(py-q*dy)**2
        if(err>largest){split=j;largest=err}
      }
      if(split>=0)work.push([u,split],[split,v])
    }
  }
  // Inset only the border samples, by about one pixel on a 768px map.
  // The source UVs used in the simplification cost are copied before this.
  for(let i=0;i<n;i++) if(next[i]>=0){
    const distance=.00145/(Math.hypot(du[i],dv[i])||1)
    uv.setXY(i,Math.max(0,Math.min(1,x(i)+du[i]*distance)),Math.max(0,Math.min(1,y(i)+dv[i]*distance)))
  }
}

// Large flowering trees can have tens of thousands of tiny UV islands.
// Keep the trunk and long branch charts intact. On small canopy charts,
// convert their original texels to linear vertex colours and weld only
// exactly coincident seam vertices. Nearby flowers remain separate.
// The white margin of the same atlas lets both use one draw call.
async function bakeCrown(g,map) {
  if (!map || g.attributes.color || !g.attributes.uv?.normalized)
    throw Error('Expected an opaque blossom tree with a single 0–1 albedo atlas')
  const dir=mkdtempSync(join(tmpdir(),'petopia-crown-'))
  let bmp
  try {
    const src=join(dir,'source'), dest=join(dir,'map.bmp')
    writeFileSync(src,Buffer.from(await map.image.blob.arrayBuffer()))
    if (process.platform==='darwin') execFileSync('sips',['-s','format','bmp',src,'--out',dest])
    else execFileSync('magick',[src,'-alpha','off','-depth','8','BMP3:'+dest])
    bmp=readFileSync(dest)
  } finally { rmSync(dir,{recursive:true,force:true}) }
  const start=bmp.readUInt32LE(10), w=bmp.readInt32LE(18), h=bmp.readInt32LE(22)
  const channels=bmp.readUInt16LE(28)/8, stride=(w*channels+3)&~3
  if (![3,4].includes(channels) || bmp.readUInt32LE(30)!==0) throw Error('Expected raw RGB bitmap')
  const {position:p,uv}=g.attributes
  const colors=new Float32Array(p.count*3), seen=new Map(), sums=new Uint32Array(p.count)
  const indices=g.index.array, remap=new Uint32Array(p.count)
  const linear=Array.from({length:256},(_,k)=>new T.Color().setRGB(k/255,0,0,T.SRGBColorSpace).r)
  // Whole connected charts must share the same UV transform.
  const sets=Uint32Array.from({length:p.count},(_,i)=>i)
  function root(i) {
    while (sets[i]!==i) i=sets[i]=sets[sets[i]]
    return i
  }
  for (let i=0;i<indices.length;i+=3) {
    const a=root(indices[i])
    sets[root(indices[i+1])]=sets[root(indices[i+2])]=a
  }
  const lo=new Float32Array(p.count).fill(Infinity), hi=new Float32Array(p.count).fill(-Infinity)
  for(let i=0;i<p.count;i++) {
    const a=root(i)
    lo[a]=Math.min(lo[a],p.getY(i))
    hi[a]=Math.max(hi[a],p.getY(i))
  }
  const {min,max}=g.boundingBox, height=max.y-min.y
  for(let i=0;i<p.count;i++) {
    const a=root(i)
    if(lo[a]-min.y<.32*height || hi[a]-lo[a]>.038*height) {
      remap[i]=i
      colors.fill(1,3*i,3*i+3)
      uv.setY(i,uv.getY(i)*.875+.0625)
      continue
    }
    const x=Math.min(Math.floor(uv.getX(i)*w),w-1),y=Math.min(Math.floor(uv.getY(i)*Math.abs(h)),Math.abs(h)-1)
    const at=start+(h<0?y:h-1-y)*stride+x*channels
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
    if (!seen.has(key)) seen.set(key,i)
    const j=remap[i]=seen.get(key)
    for(let k=0;k<3;k++) colors[3*j+k]+=linear[bmp[at+2-k]]
    sums[j]++
    uv.setXY(i,.5,.03125)
  }
  for(let i=0;i<p.count;i++) if (sums[i]) for(let k=0;k<3;k++) colors[3*i+k]/=sums[i]
  for(let i=0;i<indices.length;i++) indices[i]=remap[indices[i]]
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  // Compact the unused seam copies before a second pass through meshopt.
  return reduce(g,Infinity)
}

function reduce(g, target, {baked=false, error}={}) {
  const {position,normal,uv,color}=g.attributes
  const ids=triangles(g)
  let indices=ids
  if (ids.length>target*3) {
    const weights=Array(3).fill(baked ? .004 : .015)
    if (uv) weights.push(.14,.14)
    if (color) weights.push(...Array(3).fill(baked ? .009 : .04))
    const pos=new Float32Array(position.count*3), attrs=new Float32Array(position.count*weights.length)
    for(let i=0;i<position.count;i++) {
      let j=i*weights.length
      for(let k=0;k<3;k++) {
        pos[3*i+k]=position.getComponent(i,k)
        attrs[j++]=normal.getComponent(i,k)
      }
      if (uv) { attrs[j++]=uv.getX(i); attrs[j++]=uv.getY(i) }
      if (color) for(let k=0;k<3;k++) attrs[j++]=color.getComponent(i,k)
    }
    const lock=silhouette(g,target)
    if (uv && !baked) preserveAtlas(g,lock)
    const run=(error,flags)=>simplify.simplifyWithAttributes(ids,pos,3,attrs,weights.length,weights,lock,target*3,error,flags)[0]
    // Prioritize thin textured sheets and seams over a hard triangle cap.
    indices=run(error ?? (uv ? .0027 : .035),[])
    // Separate leaf cards can reach the topology limit long before a trunk
    // does. Find the least destructive pruning threshold near the budget.
    let lo=0, hi=.08
    const delta=ids=>Math.abs(ids.length/(3*target)-1)
    for (let pass=0;!uv && pass<10 && delta(indices)>.055;pass++) {
      const threshold=(lo+hi)/2, candidate=run(threshold,['Prune'])
      if (candidate.length>3*target) lo=threshold
      else hi=threshold
      if (candidate.length && delta(candidate)<delta(indices)) indices=candidate
    }
  }
  const [remap,count]=simplify.compactMesh(indices)
  if (!count) throw Error('No triangles left after simplification')
  const result=new T.BufferGeometry()
  for(const [name,attr] of Object.entries({position,normal,uv,color})) {
    if (!attr) continue
    const isColor=name==='color', n=isColor?4:attr.itemSize
    const packUV=name==='uv' && !attr.isInterleavedBufferAttribute && attr.array.every(v=>v>=0 && v<=1)
    const values=isColor?new Uint8Array(count*n).fill(255):packUV?new Uint16Array(count*n):new Float32Array(count*n)
    for (let i=0;i<remap.length;i++) if (remap[i]<count) {
      for(let k=0;k<attr.itemSize;k++) {
        const v=attr.getComponent(i,k)
        values[n*remap[i]+k]=isColor?Math.round(T.MathUtils.clamp(v,0,1)*255):packUV?Math.round(v*65535):v
      }
    }
    result.setAttribute(name,new T.BufferAttribute(values,n,isColor||packUV))
  }
  result.setIndex(new T.BufferAttribute(count<65535?new Uint16Array(indices):indices,1))
  result.computeBoundingBox()
  return result
}

async function resizeMap(map,size,alpha,pad=false) {
  const dir=mkdtempSync(join(tmpdir(),'petopia-albedo-'))
  const format=alpha?'png':'jpeg', source=join(dir,'source'), dest=join(dir,'map.'+format)
  try {
    writeFileSync(source,Buffer.from(await map.image.blob.arrayBuffer()))
    if (process.platform==='darwin') {
      const scale=pad ? ['-z',String(size*.875),String(size),'-p',String(size),String(size),'--padColor','FFFFFF'] : ['-Z',String(size)]
      execFileSync('sips',[...scale,'-s','format',format,...(alpha?[]:['-s','formatOptions','87']),source,'--out',dest])
    } else {
      const scale=pad ? [size+'x'+size*.875+'!','-gravity','center','-background','white','-extent',size+'x'+size] : [size+'x'+size+'>']
      execFileSync('magick',[source,'-resize',...scale,'-strip','-quality','87',dest])
    }
    return {bytes:readFileSync(dest),mimeType:'image/'+format}
  } finally { rmSync(dir,{recursive:true,force:true}) }
}

// One embedded image and one primitive. Write plain glTF attributes so the
// game can instance this model with its normal GLTFLoader and no extra decoder.
function pack(g,material,image,name) {
  const chunks=[],bufferViews=[],accessors=[]
  let length=0
  function add(data,target) {
    const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
    const pad=Buffer.alloc((-bytes.length)&3)
    const id=bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length,target})-1
    chunks.push(bytes,pad)
    length+=bytes.length+pad.length
    return id
  }
  function accessor(attr,type) {
    const data=attr.array, index=type==='SCALAR'
    const entry={bufferView:add(data,index?34963:34962),type,count:attr.count,
      componentType:data instanceof Float32Array?5126:data instanceof Uint32Array?5125:data instanceof Uint16Array?5123:5121}
    if (attr.normalized) entry.normalized=true
    if (attr===g.attributes.position) {
      entry.min=g.boundingBox.min.toArray()
      entry.max=g.boundingBox.max.toArray()
    }
    return accessors.push(entry)-1
  }
  const a=g.attributes, attributes={POSITION:accessor(a.position,'VEC3'),NORMAL:accessor(a.normal,'VEC3')}
  if (a.uv) attributes.TEXCOORD_0=accessor(a.uv,'VEC2')
  if (a.color) attributes.COLOR_0=accessor(a.color,'VEC4')
  const pbr={baseColorFactor:[...material.color.toArray(),material.opacity],metallicFactor:0,roughnessFactor:.88}
  const surface={name:'Plant',doubleSided:true,pbrMetallicRoughness:pbr}
  if (material.alphaTest>0) { surface.alphaMode='MASK'; surface.alphaCutoff=material.alphaTest }
  else if (material.transparent) surface.alphaMode='BLEND'
  const primitive={attributes,indices:accessor(g.index,'SCALAR'),material:0}
  const json={asset:{version:'2.0',generator:'PETOPIA botanical importer'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{mesh:0,name}],meshes:[{primitives:[primitive]}],materials:[surface],bufferViews,accessors}
  if (image) {
    json.images=[{mimeType:image.mimeType,bufferView:add(image.bytes)}]
    const wraps = new Map([[T.RepeatWrapping,10497],[T.ClampToEdgeWrapping,33071],[T.MirroredRepeatWrapping,33648]])
    json.samplers=[{wrapS:wraps.get(material.map.wrapS),wrapT:wraps.get(material.map.wrapT)}]
    json.textures=[{source:0,sampler:0}]
    pbr.baseColorTexture={index:0}
  }
  json.buffers=[{byteLength:length}]
  const text=Buffer.from(JSON.stringify(json)), size=(text.length+3)&~3
  const head=Buffer.alloc(28+size,32)
  ;[0x46546c67,2,head.length+length,size,0x4e4f534a].forEach((v,i)=>head.writeUInt32LE(v,i*4))
  text.copy(head,20)
  head.writeUInt32LE(length,20+size)
  head.writeUInt32LE(0x004e4942,24+size)
  return Buffer.concat([head,...chunks])
}

async function optimize(input,output,kind) {
  if (!Object.hasOwn(presets,kind)) throw Error('Unknown plant category '+kind)
  if (resolve(input)===resolve(output)) throw Error('Output must differ from the original')
  const preset=presets[kind]
  const bytes=readFileSync(input), {g,material}=await sourceMesh(bytes)
  const alpha=material.transparent || material.alphaTest>0
  let result
  if (preset.bakeCanopy) {
    if (alpha) throw Error('Canopy baking needs opaque petals')
    // Keep fine petal outlines in the first pass before welding UV seams.
    const fine=reduce(g,175000,{error:.00075})
    const crown=await bakeCrown(fine,material.map)
    result=reduce(crown,preset.triangles,{baked:true,error:.006})
  } else result=reduce(g,preset.triangles)
  normalizePlant(result,kind==='floating' || kind==='white-lily')
  if (kind==='white-lily') whiteLily(result)
  const image=material.map && await resizeMap(material.map,preset.texture,alpha,preset.bakeCanopy)
  const data=pack(result,material,image,basename(output,'.glb'))
  mkdirSync(dirname(output),{recursive:true})
  writeFileSync(output,data)
  console.log(JSON.stringify({output,kind,inputTriangles:g.index.count/3,triangles:result.index.count/3,
    vertices:result.attributes.position.count,bytes:data.length,texture:image?.mimeType??null,
    bounds:[result.boundingBox.min.toArray(),result.boundingBox.max.toArray()]}))
}

const args=process.argv.slice(2)
if (!args.length || args.length%3) throw Error('Expected one or more triples: input.glb output.glb '+Object.keys(presets).join('|'))
await simplify.ready
simplify.useExperimentalFeatures=true
for (let i=0;i<args.length;i+=3) await optimize(...args.slice(i,i+3))
