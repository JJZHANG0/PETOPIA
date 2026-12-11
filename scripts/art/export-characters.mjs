import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo=fileURLToPath(new URL('../../',import.meta.url))
const output=join(repo,'public/assets/characters')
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
  await page.goto(server.resolvedUrls.local[0]+'__authoring')
  await mkdir(output,{recursive:true})
  for(const kind of kinds){
    const base64=await page.evaluate(async kind=>(await import('/src/world/art/character-authoring.ts')).exportFigure(kind),kind)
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
