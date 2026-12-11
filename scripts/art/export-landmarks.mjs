/** Run from the repository with Node 24+ and a local Chrome installation:
 *  node scripts/art/export-landmarks.mjs [asset-id ...]
 *  Set PETOPIA_BROWSER to choose another Chromium executable.
 *  The exported models are independent of the frontend asset tree.
 */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const repo=fileURLToPath(new URL('../../',import.meta.url))
const output=join(repo,'art/models')
const server=await createServer({root:repo,server:{host:'127.0.0.1',port:0},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await chromium.launch(process.env.PETOPIA_BROWSER?{executablePath:process.env.PETOPIA_BROWSER}:{channel:'chrome'})
  const page=await browser.newPage()
  await page.route('**/__landmark_authoring',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Petopia landmark export</title>'}))
  await page.goto(server.resolvedUrls.local[0]+'__landmark_authoring')
  await page.evaluate(async()=>{window.landmarks=await import('/scripts/art/landmark-scenes.mjs')})
  const available=await page.evaluate(()=>window.landmarks.assetIds)
  const selected=process.argv.slice(2),ids=selected.length?selected:available
  for(const id of ids)if(!available.includes(id))throw Error('Unknown asset '+id+'; choose '+available.join(', '))
  await mkdir(output,{recursive:true})
  for(const id of ids){
    const target=join(output,id+'.glb'),temp=target+'.'+process.pid+'.part'
    const {base64,expectedBounds,expectedAppearance}=await page.evaluate(id=>window.landmarks.buildAsset(id),id)
    try{
      await writeFile(temp,Buffer.from(base64,'base64'))
      const fromDisk=await readFile(temp)
      const report=await page.evaluate(args=>window.landmarks.inspectAsset(...args),[id,fromDisk.toString('base64'),expectedBounds,expectedAppearance])
      await rename(temp,target)
      console.log(JSON.stringify(report))
    }finally{
      await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e})
    }
  }
}finally{await browser?.close();await server.close()}
