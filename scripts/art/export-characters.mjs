import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo=fileURLToPath(new URL('../../',import.meta.url))
const output=process.env.PETOPIA_CHARACTER_OUTPUT || join(repo,'public/assets/characters')
const originals=process.env.PETOPIA_MESHY_DIR
const kinds=process.argv.slice(2)
if(!kinds.length)kinds.push('female','male','corgi')
if(kinds.some(k=>!['female','male','corgi'].includes(k)))throw Error('Choose female, male or corgi')
const server=await createServer({root:repo,server:{port:0,host:'127.0.0.1'},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await chromium.launch(process.env.PETOPIA_BROWSER?{executablePath:process.env.PETOPIA_BROWSER}:{channel:'chrome'})
  const page=await browser.newPage()
  await page.route('**/__authoring',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>GLB authoring</title>'}))
  if (originals) await page.route('**/__source/*.glb',route=>{
    const file=new URL(route.request().url()).pathname.split('/').pop()
    if (!['male.glb','female.glb'].includes(file)) return route.abort()
    return route.fulfill({path:join(originals,'PETOPIA-Meshy-'+file),contentType:'model/gltf-binary'})
  })
  await page.goto(server.resolvedUrls.local[0]+'__authoring')
  await mkdir(output,{recursive:true})
  for(const kind of kinds){
    const base64=await page.evaluate(async ([kind,fromOriginal])=>kind==='corgi'
      ? (await import('/src/world/art/character-authoring.ts')).exportFigure(kind)
      : (await import('/scripts/art/visitor-import.mjs')).importVisitor(kind,fromOriginal),[kind,!!originals])
    const path=join(output,kind+'.glb'), temp=path+'.'+process.pid+'.part'
    try{
      await writeFile(temp,Buffer.from(base64,'base64'))
      const file=await readFile(temp)
      const report=await page.evaluate(async args=>(await import('/scripts/art/inspect-character.mjs')).inspectCharacter(...args),[kind,file.toString('base64')])
      await rename(temp,path)
      console.log(JSON.stringify(report))
    }finally{await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e})}
  }
}finally{await browser?.close();await server.close()}
