// node scripts/botanical-browser-test.mjs [--screenshots]
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const floating=['pink-lily','white-lily','pads']
const routes={
  public:{models:['cherry','zelkova','boxwood','maidenhair','grass','heuchera','astilbe','spirea','abelia',...floating],
    packed:['cherry','maple','ginkgo','pink','camellia'],water:.483},
  moonlake:{models:['boxwood','zelkova','astilbe','heuchera','maidenhair','spirea','grass',...floating],packed:[
    'moon-cherry','moon-sward',
    'pink','lavender','maple',
    'moon-willow','moon-wisteria','moon-camellia','moon-azalea','moon-abelia',
    'moon-juniper','moon-evergreen','moon-ginkgo'
  ],water:0},
  city:{models:['evergreen','boxwood','pieris','spirea','abelia'],packed:[]},
  cemetery:{models:[],packed:['blue','lilac','fern','lavender','magnolia','vine','juniper','broadleaf',
    'pinkLily','whiteLily','pads','boxwood','azalea','tuft']}
}
// The older packs also contain cherry, lilies and pads. The three
// hydrangea colours are separate meshes but share catalogue number 09.
// The original broadleaf vertices match study 12, not the separate 08 zelkova.
const aliases={'moon-sward':'grass',broadleaf:'evergreen',fern:'maidenhair',tuft:'grass',pinkLily:'pink-lily',whiteLily:'white-lily',
  blue:'hydrangea',pink:'hydrangea',lilac:'hydrangea','moon-wisteria':'vine'}
const species=new Set(),errors=[]
const prefix='Botanical / '
const packed=Object.values(routes).flatMap(route=>route.packed)
const models={}
for(const kind of new Set(Object.values(routes).flatMap(route=>route.models))){
  // Compare the live material with the authored GLB, including vertex-only plants.
  const file=await readFile('public/assets/gardens/botanical/'+kind+'.glb').catch(e=>{
    if(e.code!=='ENOENT')throw e
    errors.push('Missing GLB: '+kind)
  })
  if(!file)continue
  const glb=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))
  assert.equal(glb.meshes.length,1,kind)
  assert.equal(glb.meshes[0].primitives.length,1,kind)
  assert.equal(glb.materials.length,1,kind)
  assert(glb.nodes.some(n=>n.mesh===0&&n.name===kind),kind+' node mismatch')
  assert(glb.images?.length===1&&glb.images[0].bufferView!==undefined,kind+' must embed its texture')
  const primitive=glb.meshes[0].primitives[0],material=glb.materials[primitive.material]
  const {min,max,count}=glb.accessors[primitive.attributes.POSITION]
  const size=max.map((v,i)=>v-min[i])
  const afloat=floating.includes(kind)
  assert(Math.abs((afloat?Math.max(size[0],size[2]):size[1])-1)<.001,kind+' expected unit size')
  assert(afloat?min[1]<=0&&max[1]>0:Math.abs(min[1])<.001,kind+' anchor')
  const texture=!!material.pbrMetallicRoughness?.baseColorTexture
  if(!texture)errors.push(kind+' missing embedded albedo')
  models[prefix+kind]={count,color:primitive.attributes.COLOR_0!==undefined,mask:material.alphaMode==='MASK'}
}

const cacheDir=await mkdtemp(join(tmpdir(),'petopia-botanical-vite-'))
const output=process.argv.includes('--screenshots')?await mkdtemp(join(tmpdir(),'petopia-botanical-previews-')):null
const server=await createServer({mode:'pages',cacheDir,server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1180,height:740},timezoneId:'Asia/Shanghai',reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.clock.setFixedTime(new Date('2026-03-21T12:00:00+08:00'))
  await page.addInitScript(()=>{
    const devtools=window.__THREE_DEVTOOLS__=new EventTarget()
    devtools.addEventListener('observe',({detail:renderer})=>{
      if(!renderer.isWebGLRenderer)return
      const draw=renderer.render
      renderer.render=function(scene){
        const result=draw.apply(this,arguments)
        if(scene.name==='PETOPIA')window.garden=scene
        return result
      }
    })
  })
  for(const [route,plan] of Object.entries(routes)){
    // A full navigation makes the boot screen wait for this island's GLBs.
    await page.goto(server.resolvedUrls.local[0]+'?botanical='+route+'#/'+route)
    await page.locator('#boot-screen').waitFor({state:'detached'})
    await page.locator('.garden-ui[data-stage='+route+'][data-webgl=true]').waitFor()
    await page.waitForFunction(()=>!!window.garden)
    const {counts,issues}=await page.evaluate(({models,packed,floating,water})=>{
      const counts={},issues=new Set()
      window.garden.traverseVisible(node=>{
        const {name,geometry,material}=node,model=models[name]
        if(water===0&&['Cypress groves and hydrangea borders','Mature trees along the lake',
          'willow','barberry','boxwood','blue','lilac'].includes(name))
          issues.add('legacy planting remains: '+name)
        if(!node.isInstancedMesh||(!model&&!packed.includes(name)))return
        // The cloud garden can leave empty batches after its tree clearance checks.
        if(!model&&node.count===0)return
        if(!(node.count>0&&geometry.attributes.position.count>0&&material.visible&&material.opacity>0))
          issues.add(name+' empty or hidden')
        if((!model||model.color)&&!(material.vertexColors&&geometry.attributes.color))
          issues.add(name+' lost vertex colours')
        if((name==='moon-juniper'||name==='juniper')&&(geometry.index.count!==(19376-16+14*40*2)*3||!geometry.attributes.normal||
          material.metalness!==0||Math.abs(material.roughness-.88)>.001))
          issues.add(name+' lost authored foliage or material')
        if(model&&geometry.attributes.position.count!==model.count)issues.add(name+' unexpected vertex count')
        if(model&&!(material.map?.image?.width>0&&material.map.image.height>0&&geometry.attributes.uv))
          issues.add(name+' missing albedo or UVs')
        if(model?.mask&&!(material.alphaTest>0))issues.add(name+' missing alpha cutoff')
        const matrix=node.matrixWorld.clone()
        for(let i=0;i<node.count;i++){
          node.getMatrixAt(i,matrix)
          matrix.premultiply(node.matrixWorld)
          if(!matrix.elements.every(Number.isFinite)||!(matrix.determinant()>0))issues.add(name+' invalid transform')
          const y=matrix.elements[13]
          if(water!==undefined&&floating.includes(name)&&Math.abs(y-water)>.01)issues.add(name+' at y='+y)
        }
        counts[name]=(counts[name]??0)+node.count
      })
      return {counts,issues:[...issues]}
    },{models,packed,floating:floating.map(k=>prefix+k),water:plan.water})
    for(const name of [...plan.packed,...plan.models.map(k=>prefix+k)])if(!counts[name])issues.push('missing '+name)
    for(const [name,count] of Object.entries(counts))if(count>0)
      species.add(aliases[name]??name.replace(prefix,'').replace(/^moon-/,''))
    if(route==='moonlake'){
      const roadCheck=await page.evaluate(async()=>{
        const {Box3,Group,Raycaster,Vector3,Matrix4}=await import(
          new URL('node_modules/three/build/three.module.js',document.baseURI).href
        )
        const {shore}=await import(new URL('src/world/ground-shapes.ts',document.baseURI).href)
        const {groundAt}=await import(new URL('src/world/walk-surface.ts',document.baseURI).href)
        const {loadCast}=await import(new URL('src/world/art/cast.ts',document.baseURI).href)
        const {moonWalkRows,moonGateLanding,moonGateTop,moonPavilion,moonPavilionApproach,moonRail,besideMoonRail,arcadePath,arcadeRim}=await import(
          new URL('src/world/moonlake-walk.ts',document.baseURI).href
        )
        const turf=window.garden.getObjectByName('Moonlake bank turf')
        const deck=window.garden.getObjectByName('Moonlake continuous paving')
        const ramp=window.garden.getObjectByName('Pavilion ramp paving')
        const island=window.garden.getObjectByName('Moonlake · the lantern garden')
        const treeNames=new Set(['moon-evergreen','moon-juniper','moon-ginkgo','moon-willow','Botanical / zelkova','moon-cherry','maple'])
        const road=Array.from({length:152},(_,i)=>shore(i/152*Math.PI*2,4.8))
        const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
        const matrix=new Matrix4(),trees=[],issues=[],laps=[]
        const post=island.getObjectByName('Shore mooring post')
        const foot=new Box3().setFromObject(post).min.y
        for(let i=0;i<16;i++){
          const a=i*Math.PI/8
          ray.ray.origin.set(post.position.x+.11*Math.cos(a),20,post.position.z+.11*Math.sin(a))
          const bank=ray.intersectObject(turf,false)[0]?.point.y
          if(bank===undefined||bank<=Math.max(0,foot)||ray.intersectObject(deck,false).length)
            issues.push('mooring post outside dry bank '+[bank,foot])
        }
        for(const post of moonRail){
          for(const dx of [-.18,.18])for(const dz of [-.18,.18]){
            ray.ray.origin.set(post.x+dx,20,post.z+dz)
            if(!ray.intersectObject(deck,false).length)issues.push('unsupported railing corner')
          }
          if(groundAt('moonlake','moonlake',post.x,post.z)!==null)issues.push('walkable railing')
        }
        const vines=[]
        island.traverseVisible(node=>{
          if(!node.isInstancedMesh||node.name!=='moon-wisteria')return
          for(let i=0;i<node.count;i++){
            node.getMatrixAt(i,matrix)
            matrix.premultiply(node.matrixWorld)
            vines.push({anchor:new Vector3().setFromMatrixPosition(matrix),size:matrix.getMaxScaleOnAxis()})
          }
        })
        vines.sort((a,b)=>b.anchor.z-a.anchor.z)
        if(vines.length!==4)issues.push('missing wisteria')
        const arch=island.getObjectByName('Wisteria arcade')
        const shafts=arch?.children.find(node=>node.isInstancedMesh&&node.count===5)
        if(!shafts)issues.push('expected five shared arcade columns')
        for(const vine of vines){
          if(!arch||Math.abs(vine.size-.90)>.001)issues.push('wisteria scale mismatch')
          else{
            ray.ray.origin.copy(vine.anchor).y+=6
            if(!ray.intersectObject(arch,true).length)issues.push('wisteria detached from arch')
          }
        }
        const directory=window.garden.getObjectByName('Lawn directory')
        const sign=directory.getWorldPosition(new Vector3())
        const face=directory.getWorldDirection(new Vector3())
        if(face.x<.999||Math.abs(sign.z+6)>.01||Math.abs(sign.y-moonGateTop)>.001||
          groundAt('moonlake','moonlake',sign.x,sign.z)!==null||
          groundAt('moonlake','moonlake',-30,3.42)===null)issues.push('lake directory pose or collision')
        const gaps=[]
        for(const [edge] of moonWalkRows){
          if(edge.x> -17||!((edge.z>2.2&&edge.z<7)||(edge.z< -14.2&&edge.z> -21)))continue
          ray.ray.origin.set(edge.x-.04,20,edge.z)
          const bank=ray.intersectObject(turf,false)[0]
          const gap=edge.y-(bank?.point.y??-100)
          gaps.push(gap)
          if(gap<.012||gap>.105)issues.push('terrace shoulder gap '+[edge.x,edge.z,gap])
        }
        if(gaps.length<25)issues.push('missing terrace samples')
        const lamps=island.getObjectByName('Lakeside lantern posts').children.map(group=>{
          const bounds=new Box3().setFromObject(group)
          const height=bounds.max.y-bounds.min.y
          if(Math.abs(height-3.3696)>.002)issues.push('unexpected lamp height '+height)
          const glass=group.children.find(n=>n.geometry?.parameters?.radiusTop===.21)
          if(!glass||Math.abs(new Box3().setFromObject(glass).getSize(new Vector3()).y-.296)>.001)
            issues.push('lamp glass proportions changed')
          return group.position
        })
        if(lamps.length!==26)issues.push('unexpected landward lamp count '+lamps.length)
        for(const [i,lamp] of lamps.entries()){
          const {x,y,z}=lamp
          if(Math.hypot(x+12.6435,z-13.5376)<3)issues.push('lamp in cleared area')
          if(Math.abs(x+30)<10&&Math.abs(z+6)<10)issues.push('lamp near cemetery')
          if(i>0&&i!==12){
            const prev=lamps[i-1],gap=Math.hypot(x-prev.x,z-prev.z)
            if(gap<4.5||gap>5.6)issues.push('irregular lamp spacing '+gap)
          }
          let contact=Infinity
          for(let k=0;k<24;k++){
            const angle=k*Math.PI/12
            ray.ray.origin.set(x+.22*.74*Math.cos(angle),20,z+.22*.74*Math.sin(angle))
            const hit=ray.intersectObject(turf,false)[0]
            const slope=ray.intersectObject(island.getObjectByName('Manor grass slope'),true)[0]
            if(slope)issues.push('manor slope under lamp '+[x,z])
            if(hit)contact=Math.min(contact,hit.point.y-y)
          }
          if(Math.abs(contact)>.005)issues.push('lamp foot gap at '+[x,z,contact])
        }
        // Project the actual plant vertices onto the ground, including off-centre crowns.
        const roadside=new Set([...treeNames,'moon-camellia','moon-abelia','pink','Botanical / maidenhair',
          'Botanical / boxwood','Botanical / grass','moon-sward','Botanical / heuchera'])
        const swards=[],tufts=[],bushes=[]
        const shader={uniforms:{},fragmentShader:'#include <color_fragment>'}
        turf.material.onBeforeCompile(shader)
        const {data,width}=shader.uniforms.bankRoots.value.image
        let shaded=0,maxStep=0
        for(let i=0;i<data.length;i++){
          if(!data[i])continue
          shaded++
          const x=(i%width+.5)*96/width-46,z=(Math.floor(i/width)+.5)*96/width-58
          if((Math.abs(x+30)<8.4&&Math.abs(z+6)<8.4)||Math.hypot((x+15.25)/6.645,(z-3.5)/8.38)<1.03)
            throw Error('ground tint in protected area '+[x,z])
          maxStep=Math.max(maxStep,Math.abs(data[i]-data[i-1]),Math.abs(data[i]-data[i-width]))
        }
        if(!shaded||maxStep>85)issues.push('missing or abrupt ground gradient '+[shaded,maxStep])
        island.traverseVisible(node=>{
          if(!node.isInstancedMesh||!roadside.has(node.name))return
          const pos=node.geometry.attributes.position
          let radius=0
          for(let j=0;j<pos.count;j++)radius=Math.max(radius,Math.hypot(pos.getX(j),pos.getZ(j)))
          for(let j=0;j<node.count;j++){
            node.getMatrixAt(j,matrix)
            matrix.premultiply(node.matrixWorld)
            const [x,,z]=matrix.elements.slice(12)
            const r=radius*matrix.getMaxScaleOnAxis()
            if(node.name==='moon-sward'){
              swards.push([x,z])
              const index=Math.floor((z+58)*width/96)*width+Math.floor((x+46)*width/96)
              if(!data[index])issues.push('missing root tint '+[x,z])
              // Check the centre and four sloping edges against actual bank triangles.
              for(const [u,v] of [[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45]]){
                const p=new Vector3(u,0,v).applyMatrix4(matrix)
                ray.ray.origin.set(p.x,20,p.z)
                const bank=ray.intersectObject(turf,false)[0]
                if(!bank||p.y-bank.point.y>.015||bank.point.y-p.y>.065)
                  issues.push('sward off bank '+[p.x,p.z])
              }
            }else if(node.name==='Botanical / grass')tufts.push([x,z])
            else if(['moon-camellia','moon-abelia','pink','Botanical / boxwood'].includes(node.name))bushes.push([x,z])
            if(lamps.some(p=>Math.hypot(x-p.x,z-p.z)<r+.25))
              issues.push(node.name+' foliage near lamp '+[x,z,r])
            if(moonWalkRows.some(([outer])=>Math.hypot(x-outer.x,z-outer.z)<r))
              issues.push(node.name+' foliage near road '+[x,z,r])
          }
        })
        for(const [x,z] of swards){
          if(!bushes.some(([u,v])=>Math.hypot(x-u,z-v)<.7))issues.push('detached sward '+[x,z])
        }
        for(const [x,z] of tufts){
          if(!swards.some(([u,v])=>Math.hypot(x-u,z-v)<.51))issues.push('grass missing base '+[x,z])
        }
        const obstacles=[]
        island.traverseVisible(node=>{
          if(node.isMesh&&node!==deck&&node!==turf)
            obstacles.push({node,bounds:new Box3().setFromObject(node)})
        })
        const clearanceRay=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.94)
        for(let i=1;i<moonWalkRows.length;i++){
          const [a,b]=moonWalkRows[i-1],[c,d]=moonWalkRows[i]
          const hasRail=besideMoonRail(b.x,b.z)||besideMoonRail(d.x,d.z)
          const inner=hasRail ? .66 : .84
          for(const t of [.16,.5,inner]){
            const sample=t<=.5?a.clone().multiplyScalar(.5-t).addScaledVector(b,t).addScaledVector(c,.5):
              b.clone().multiplyScalar(.5).addScaledVector(c,1-t).addScaledVector(d,t-.5)
            const {x,y,z}=sample
            ray.ray.origin.set(x,20,z)
            const visible=ray.intersectObject(deck,false)[0]?.point.y
            const ground=ray.intersectObject(turf,false)[0]?.point.y
            const walking=groundAt('moonlake','moonlake',x,z)
            if(visible===undefined||Math.abs(visible-y)>.015||walking===null||Math.abs(walking-visible)>.015)
              issues.push('ring walk mismatch at '+[x,y,z,visible,walking])
            if(ground!==undefined&&ground>y-.015)issues.push('bank covers ring walk at '+[x,y,z])
            const candidates=obstacles.filter(({bounds:{min,max}})=>
              x>=min.x&&x<=max.x&&z>=min.z&&z<=max.z&&y+2>=min.y&&y+.06<=max.y
            ).map(({node})=>node)
            clearanceRay.ray.origin.set(x,y+2,z)
            const obstruction=clearanceRay.intersectObjects(candidates,false)[0]
            if(obstruction)issues.push('ring walk obstruction '+(obstruction.object.name||
              obstruction.object.parent?.name)+' at '+obstruction.point.toArray())
          }
        }
        for(const gate of moonGateLanding.gates)for(const z of [gate-.35,gate,gate+.35]){
          // Follow a route inside the clear opening across the terrace and into the lawn.
          for(let x=-19.5;x>=-22.85;x-=.05){
            const y=groundAt('moonlake','moonlake',x,z)
            if(y===null||Math.abs(y-moonGateTop)>.012)issues.push('west gate discontinuity at '+[x,z,y])
          }
        }
        const actor=loadCast(new Group(),'female',()=>{},()=>[])
        try{
          actor.stage('moonlake','moonlake')
          const centers=moonWalkRows.slice(0,-1).map(([a,b])=>a.clone().lerp(b,.5))
          const entry=centers.findIndex(p=>p.distanceTo(actor.position)<.001)
          if(entry<0)throw Error('Moonlake entry off road centre '+actor.position.toArray())
          const strip=[...centers.slice(entry),...centers.slice(0,entry+1)]
          const gates=moonGateLanding.gates.map(z=>[
            new Vector3(-19.48,moonGateTop,z),new Vector3(-22.9,moonGateTop,z),
          ])
          const [near,,north,south]=moonPavilionApproach
          const join=north.clone().lerp(south,.5)
          const pavilionPath=[join.clone().add(new Vector3(.8,0,0)),new Vector3(moonPavilion.x,0,moonPavilion.z)]
          for(let x=near.x+.5;x<join.x-.3;x+=.1){
            for(const z of [join.z-.5,join.z,join.z+.5]){
              ray.ray.origin.set(x,20,z)
              const visible=ray.intersectObject(ramp,false)[0]?.point.y
              const walking=groundAt('moonlake','moonlake',x,z)
              if(visible===undefined||walking===null||Math.abs(walking-visible)>.01)
                issues.push('pavilion approach mismatch at '+[x,z,visible,walking])
              const candidates=obstacles.filter(({node,bounds:{min,max}})=>
                node!==ramp&&x>=min.x&&x<=max.x&&z>=min.z&&z<=max.z&&visible+2>=min.y&&visible+.04<=max.y
              ).map(({node})=>node)
              clearanceRay.ray.origin.set(x,visible+2,z)
              if(clearanceRay.intersectObjects(candidates,false).length)issues.push('pavilion approach obstruction at '+[x,z])
            }
          }
          const gardenRoute=arcadePath.map(([a,b])=>a.clone().lerp(b,.5))
          gardenRoute.unshift(gardenRoute[0].clone().add(new Vector3(-.55,0,.82)))
          const paving=island.getObjectByName('Wisteria garden path')
          const rimRoute=arcadeRim.map(([a,b])=>a.clone().lerp(b,.74))
          const lawn=island.getObjectByName('Arcade lawn')
          for(const [a,b] of arcadeRim){
            const inward=b.clone().sub(a).normalize()
            for(const delta of [-.0001,.0001]){
              ray.ray.origin.copy(a).addScaledVector(inward,delta).y=20
              if(Boolean(ray.intersectObject(lawn,true).length)!==(delta>0))
                issues.push('shore edge mismatch at '+[a.x,a.z])
            }
          }
          for(const rows of [arcadePath,arcadeRim])for(const [i,[a,b]] of rows.entries())for(const t of
            rows===arcadeRim?[.56,.62,.68,.74,.8,.86,.92]:[.1,.2,.35,.5,.65,.8,.9]){
            // Sample just inside the two open ends to avoid float32 edge rounding.
            const [c,d]=rows[i===0?1:i-1]
            const {x,y,z}=a.clone().lerp(b,t).lerp(c.clone().lerp(d,t),.001)
            ray.ray.origin.set(x,20,z)
            const surface=ray.intersectObject(paving,false)[0]?.point.y
            if(surface===undefined||Math.abs(surface-y)>.01)issues.push('garden paving at '+[x,y,z,surface])
            const walking=groundAt('moonlake','moonlake',x,z)
            if(walking===null||Math.abs(walking-y)>.035)issues.push('garden height at '+[x,y,z,walking])
            const candidates=obstacles.filter(({node,bounds:{min,max}})=>
              node.name!=='Wisteria garden path'&&x>=min.x&&x<=max.x&&z>=min.z&&z<=max.z&&y+2>=min.y&&y+.06<=max.y
            ).map(({node})=>node)
            clearanceRay.ray.origin.set(x,y+2,z)
            const hit=clearanceRay.intersectObjects(candidates,false)[0]
            if(hit)issues.push('garden obstruction '+(hit.object.name||hit.object.parent?.name)+' at '+hit.point.toArray())
          }
          for(const [label,routePoints] of [['ring walk',strip],['pavilion',pavilionPath],['arcade',gardenRoute],
            ['arcade rim',rimRoute],...gates.map((path,i)=>['gate '+(i+1),path])]){
            for(const [directionIndex,path] of [routePoints,[...routePoints].reverse()].entries()){
              const previousIssues=issues.length
              const start=path[0]
              let distance=0,maxRise=0
              actor.update(.02,new Vector3(),false)
              actor.position.set(start.x,groundAt('moonlake','moonlake',start.x,start.z),start.z)
              for(const target of path.slice(1)){
                const limit=40+Math.ceil(Math.hypot(target.x-actor.position.x,target.z-actor.position.z)/.025)
                for(let step=0;step<limit;step++){
                  const direction=target.clone().sub(actor.position)
                  direction.y=0
                  if(direction.length()<.04)break
                  const before=actor.position.clone()
                  actor.update(.02,direction.normalize(),false)
                  distance+=actor.position.distanceTo(before)
                  maxRise=Math.max(maxRise,Math.abs(actor.position.y-before.y))
                  if(maxRise>.06){
                    issues.push(label+' abrupt step from '+before.y+' at '+actor.position.toArray())
                    break
                  }
                }
                if(Math.hypot(target.x-actor.position.x,target.z-actor.position.z)>=.04){
                  issues.push(label+' blocks walking at '+actor.position.toArray())
                  break
                }
              }
              if(label==='ring walk'&&issues.length===previousIssues){
                laps.push({direction:directionIndex===0?'A':'B',distance,maxRise,
                  closure:Math.hypot(start.x-actor.position.x,start.z-actor.position.z)})
              }
            }
          }
        }finally{actor.dispose()}
        const juniperHeights=[]
        window.garden.traverseVisible(node=>{
          if(!node.isInstancedMesh||!treeNames.has(node.name))return
          if(node.name==='moon-juniper'){
            const {position,color}=node.geometry.attributes
            const radii=Array.from({length:40},(_,i)=>Math.hypot(position.getX(200+i),position.getZ(200+i)))
            if(Math.max(...radii)>.105||Math.min(...radii)<.07||
              new Set(Array.from({length:40},(_,i)=>color.getX(200+i))).size<20)
              issues.push('juniper trunk width or bark variation')
          }
          node.geometry.computeBoundingBox()
          const size=node.geometry.boundingBox.getSize(new Vector3())
          for(let i=0;i<node.count;i++){
            node.getMatrixAt(i,matrix)
            const [x,y,z]=matrix.premultiply(node.matrixWorld).elements.slice(12,15)
            if(node.name==='moon-cherry'){
              const h=size.y*matrix.getMaxScaleOnAxis()
              if(h<5||h>7||Math.abs(size.x/size.z-1)>.05||node.geometry.attributes.position.count!==49050)
                issues.push('unexpected V3 cherry dimensions '+[h,size.x/size.z])
            }
            if(node.name==='moon-juniper'){
              const h=size.y*matrix.getMaxScaleOnAxis()
              juniperHeights.push(h)
              if(h<6.99||h>11.01||size.x/size.y<.35)issues.push('juniper dimensions '+[h,size.x/size.y])
            }
            if(lamps.some(p=>Math.hypot(x-p.x,z-p.z)<1.849))issues.push('tree overlaps lamp '+[x,z])
            ray.ray.origin.set(x,20,z)
            const ground=ray.intersectObject(turf,false)[0]?.point.y
            if(ray.intersectObject(island.getObjectByName('Manor grass slope'),true).length)issues.push('tree inside manor slope '+[x,z])
            if(ground===undefined||y>ground-.025||y<ground-.45)issues.push(node.name+' not rooted at '+[x,y,z])
            const inside=road.reduce((hit,[ax,,az],j)=>{
              const [bx,,bz]=road[(j+1)%road.length]
              return (az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az)?!hit:hit
            },false)
            if(inside)issues.push(node.name+' too close to the walk at '+[x,z])
            if(trees.some(([px,pz])=>Math.hypot(x-px,z-pz)<2.49))
              issues.push(node.name+' crowded at '+[x,z])
            trees.push([x,z])
          }
        })
        return {issues,laps,juniperRange:[Math.min(...juniperHeights),Math.max(...juniperHeights)],shoulders:[gaps.length,Math.min(...gaps),Math.max(...gaps)],samples:(moonWalkRows.length-1)*3,lamps:lamps.length,
          nearestTree:Math.min(...lamps.flatMap(p=>trees.map(([x,z])=>Math.hypot(x-p.x,z-p.z))))}
      })
      issues.push(...roadCheck.issues)
      console.log('Terrace edge samples, min and max gap',roadCheck.shoulders)
      console.log('Landward lamps',roadCheck.lamps,'nearest tree',roadCheck.nearestTree)
      console.log('Juniper heights',roadCheck.juniperRange)
      assert.equal(roadCheck.laps.length,2,'Expected both directions of the ring walk to complete')
      console.log('Moonlake ring samples '+roadCheck.samples,JSON.stringify(roadCheck.laps))
    }
    errors.push(...issues.map(issue=>route+': '+issue))
    console.log(route,Object.entries(counts).map(([k,v])=>k.replace(prefix,'GLB/')+'='+v).sort().join(' '))
    if(output)await page.screenshot({path:join(output,route+'.jpg'),quality:94})
  }
  if(output)console.log(output)
  assert.deepEqual(errors,[])
  assert.equal(species.size,24)
  console.log('24 plants including all three hydrangea colours passed across four gardens.')
}finally{
  await browser?.close()
  await server.close()
  await rm(cacheDir,{recursive:true,force:true})
}
