import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const local=f=>read(path.join(dir,f))
const cat=JSON.parse(local('catalog.json'))
const plants=local('registry.ndjson').trim().split(/\r?\n/).map(s=>JSON.parse(s))
const layout=JSON.parse(local('../../../src/world/plaza-layout.json'))
const get=(o,k)=>Object.hasOwn(o,k)?o[k]:null
function classify(r,area){
 const {path:p='',source:s='',asset:a=''}=r
 const parts=p.split('/')
 const info=(category,name,status,origin,level)=>({category,name,status,origin,level})
 const fn=s.trim().split(' (')[0]
 if(parts.includes('园区访客'))return info('角色','访客与宠物','registered',p,'分组')
 if(parts.includes('Memorial plots'))return info('混合','纪念地块','registered',p,'分组')
 if(parts.includes('Paw stones and wildflowers')){
  if(['at flowers','at Object.flowers'].includes(fn))return info('植物构件','程序花卉','review',s,'函数')
  if(['at pad','at Object.stone'].includes(fn))return info('地形','爪印步石','registered',s,'函数')
 }
 if(s.includes('/architecture.ts')&&/at (column|pavilion)$/.test(fn))return info('建筑','亭阁构件','registered',s,'函数')
 if(['at lantern','at pennant','at Object.lamp','at paw'].includes(fn)&&s.includes('/plazaDetails.ts'))return info('设施',fn.slice(3),'registered',s,'函数')
 const plant=plants.find(x=>x.asset===a)
 if(plant&&s.includes('cloud-flora.ts#'))return info('植物',a,plant.vertices===r.vertices?'approved':'changed',plant.file+' '+s,'节点')
 const seasonal=parts.indexOf('Seasonal planting')
 if(seasonal>=0){
  const key=parts[seasonal+1]||a||'未命名'
  const ref=get(cat.seasonal,key)
  return info('植物',ref?.[0]||key,ref&&ref[1]!==r.vertices?'changed':'review',p,ref?'节点':'分组')
 }
 const item=get(cat.plaza,a)
 if(item&&(area==='public'||s.includes('plaza-layout.json'))){
  const i=s.match(/plaza-layout\.json\[(\d+)\]/)?.[1]
  const rec=layout[i]
  const status=rec?.asset!==a?'review':item[0]==='植物'?'review':'registered'
  const out=info(...item,status,s||a,'资产')
  if(rec?.asset===a&&r.xyz){
   out.deltaXZ=Math.hypot(r.xyz[0]-rec.x,r.xyz[2]-rec.z)
   out.position=out.deltaXZ<.05?'MATCH':'CHECK'
  }
  return out
 }
 for(const [file,item] of Object.entries(cat.sources)){
  if(s.includes('/'+file))return info(...item,item[0]==='植物'?'review':'registered',s,'模块')
 }
 if(/\b(ground|slab)\b[^|]*\/city\.ts/.test(s))return info('地形','城市地表','registered',s,'函数')
 for(const k of parts.reverse()){
  const g=get(cat.groups,k)
  if(g)return info(g[0],g[1],g[0]==='植物'?'review':'registered','src/world/art/'+g[2],'分组')
 }
 return info('未分类',a||parts[0]||'未命名','unknown',s||p,'未匹配')
}
function inspect(file){
 const d=JSON.parse(read(file))
 const rows=d.hits??d.rows
 if(!Array.isArray(rows))throw Error('需要 F9 或 point JSON')
 const counts={},groups=new Map()
 const records=rows.map((r,index)=>{
  const match=classify(r,d.area)
  const k=match.category+' / '+match.status
  counts[k]=(counts[k]||0)+1
  const key=[k,match.name,r.asset,r.path,r.vertices].join('|')
  const group=groups.get(key)??{...match,path:r.path,asset:r.asset,vertices:r.vertices,first:index,count:0}
  group.count++
  groups.set(key,group)
  return {index,...match,asset:r.asset,path:r.path,source:r.source,instance:r.instance,xyz:r.xyz,point:r.point,vertices:r.vertices,face:r.face}
 })
 return {file:path.basename(file),area:d.area,id:d.id,kind:d.hits?'point':'scene',counts,groups:[...groups.values()],records}
}
for(const p of process.argv.slice(2).filter(p=>!p.startsWith('--'))){
 const report=inspect(p)
 console.log(report.file,report.counts)
 if(report.kind==='point'||process.argv.includes('--details'))for(const r of report.records)
  console.log(r.index,r.category,r.name,r.status,r.level,r.instance,r.xyz,r.point,r.origin,r.position??'',r.deltaXZ??'')
 if(process.argv.includes('--save')){
  const out=p+'.visionkit-'+Date.now()+'.json'
  fs.writeFileSync(out,JSON.stringify(report,null,2),{flag:'wx'})
  console.log(out)
 }
}
