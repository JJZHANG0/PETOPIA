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
  moonlake:{models:['canna',...floating],packed:['willow','barberry'],water:0},
  city:{models:['evergreen','boxwood','pieris','spirea','abelia'],packed:[]},
  cemetery:{models:[],packed:['blue','lilac','fern','lavender','magnolia','vine','juniper','broadleaf',
    'pinkLily','whiteLily','pads','boxwood','azalea','tuft']}
}
// The older packs also contain cherry, lilies and pads. The three
// hydrangea colours are separate meshes but share catalogue number 09.
// The original broadleaf vertices match study 12, not the separate 08 zelkova.
const aliases={broadleaf:'evergreen',fern:'maidenhair',tuft:'grass',pinkLily:'pink-lily',whiteLily:'white-lily',
  blue:'hydrangea',pink:'hydrangea',lilac:'hydrangea'}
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
        if(!node.isInstancedMesh||(!model&&!packed.includes(name)))return
        // The cloud garden can leave empty batches after its tree clearance checks.
        if(!model&&node.count===0)return
        if(!(node.count>0&&geometry.attributes.position.count>0&&material.visible&&material.opacity>0))
          issues.add(name+' empty or hidden')
        if((!model||model.color)&&!(material.vertexColors&&geometry.attributes.color))
          issues.add(name+' lost vertex colours')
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
    for(const [name,count] of Object.entries(counts))if(count>0)species.add(aliases[name]??name.replace(prefix,''))
    errors.push(...issues.map(issue=>route+': '+issue))
    console.log(route,Object.entries(counts).map(([k,v])=>k.replace(prefix,'GLB/')+'='+v).sort().join(' '))
    if(output)await page.screenshot({path:join(output,route+'.jpg'),quality:94})
  }
  if(output)console.log(output)
  assert.deepEqual(errors,[])
  assert.equal(species.size,26)
  console.log('26 plants including all three hydrangea colours passed across four gardens.')
}finally{
  await browser?.close()
  await server.close()
  await rm(cacheDir,{recursive:true,force:true})
}
