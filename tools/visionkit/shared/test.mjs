import {preflight,root} from './plugin.mjs'
import {existsSync,mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
if(!existsSync(join(root,'src/world/visionkit.ts')))preflight()
const dir=mkdtempSync(join(tmpdir(),'vk-'))
try{
 const input=join(dir,'sample.json')
 const rows=[
  {asset:'plaza-court',source:'src/world/plaza-layout.json[0]',xyz:[0,0,0]},
  {path:'Group/Seasonal planting/camellia',vertices:5368},
  {path:'Group/Illuminated lakeside manor/Mesh#2'},
  {path:'Group/Mesh#3'},
  {asset:'fern',source:'cloud-flora.ts#populate/fern',vertices:3611},
  {asset:'fern',source:'cloud-flora.ts#populate/fern',vertices:4}
 ]
 for(const key of ['rows','hits']){
  writeFileSync(input,JSON.stringify({area:'public',[key]:rows}))
  execFileSync(process.execPath,[fileURLToPath(new URL('check.mjs',import.meta.url)),'--save',input])
  const report=join(dir,readdirSync(dir).find(x=>x.includes('visionkit')))
  const r=JSON.parse(readFileSync(report)).records
  assert.equal(r[0].position,'MATCH')
  assert.deepEqual(r.map(x=>x.status),['registered','review','registered','unknown','approved','changed'])
  rmSync(report)
 }
 console.log('VisionKit OK')
}finally{rmSync(dir,{recursive:true,force:true})}
