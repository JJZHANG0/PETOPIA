import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdir,writeFile,mkdtemp,rm,copyFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Offline art render. The game consumes four transparent images, so its
// initial frame does not need a second renderer or an extra 3D model download.
const root=fileURLToPath(new URL('../../',import.meta.url))
const out=resolve(root,'public/assets/boot')
const server=await createServer({root,server:{port:0,host:'127.0.0.1'},logLevel:'error'})
const framesDir=await mkdtemp(join(tmpdir(),'petopia-boot-train-'))
let browser
try {
  await server.listen()
  browser=await chromium.launch(process.env.PETOPIA_BROWSER?{executablePath:process.env.PETOPIA_BROWSER}:{channel:'chrome'})
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  await page.route('**/__boot_atlas',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>PETOPIA model atlas</title><canvas></canvas>'}))
  await page.goto(server.resolvedUrls.local[0]+'__boot_atlas')
  const layers=await page.evaluate(async()=>{
    const {buildBootAtlas}=await import('/scripts/art/boot-archipelago.mjs')
    const canvas=document.querySelector('canvas')
    const atlas=await buildBootAtlas(canvas)
    const frames={}
    for(const name of Object.keys(atlas.layers)){
      atlas.render(name)
      frames[name]=canvas.toDataURL('image/webp',.90).split(',')[1]
    }
    window.bootAtlas=atlas
    return frames
  })
  await mkdir(out,{recursive:true})
  for(const [name,data] of Object.entries(layers)){
    const bytes=Buffer.from(data,'base64')
    if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('Expected a WebP image')
    await writeFile(resolve(out,name+'.webp'),bytes)
    console.log(name,bytes.length)
  }
  const frames=60
  for(let frame=0;frame<frames;frame++) {
    const png=await page.evaluate(phase=>{
      window.bootAtlas.moveTrain(phase)
      window.bootAtlas.render('city')
      return document.querySelector('canvas').toDataURL('image/png').split(',')[1]
    },frame/frames)
    await writeFile(join(framesDir,String(frame).padStart(3,'0')+'.png'),Buffer.from(png,'base64'))
  }
  const encoded=join(framesDir,'city-live.webp')
  execFileSync(process.env.PETOPIA_PYTHON || 'python3',
    [join(root,'scripts/art/encode-atlas-motion.py'),framesDir,encoded],{stdio:'inherit'})
  await copyFile(encoded,resolve(out,'city-live.webp'))
}finally{await browser?.close();await server.close();await rm(framesDir,{recursive:true,force:true})}
