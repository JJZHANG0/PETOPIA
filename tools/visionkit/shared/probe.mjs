// @ts-nocheck
import * as T from 'three'
const put=(name,data)=>{
 const a=document.createElement('a')
 a.download=name
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function row(o,i){
 const path=[]
 let source=o.userData.vkSites?.[i], asset=''
 for(let p=o;p;p=p.parent){
   path.unshift(p.name||p.type+'#'+(p.parent?.children.indexOf(p)??0))
   source ||= p.userData.vkSource
   asset ||= p.userData.assetId
 }
 const m=new T.Matrix4()
 if(i!=null)o.getMatrixAt(i,m)
 m.premultiply(o.matrixWorld)
 return {path:path.join('/'),asset,source:source||'',instance:i,xyz:m.elements.slice(12,15),matrix:m.toArray(),geometry:o.geometry.name||o.geometry.type,vertices:o.geometry.attributes.position?.count,materials:[].concat(o.material).map(x=>x.name)}
}
let pending='',ready=false
export function frame(scene,camera,canvas,area){
 if(!ready){
  ready=true
  window.addEventListener('keydown',e=>{
   if(!e.repeat && ['F8','F9'].includes(e.key)){e.preventDefault();pending=e.key}
  })
 }
 if(!pending)return
 const key=pending
 pending=''
 const id=area+'-'+Date.now()
 scene.updateMatrixWorld(true)
 const meshes=[]
 scene.traverseVisible(o=>{if(o.isMesh&&camera.layers.test(o.layers)&&[].concat(o.material).some(x=>x.visible))meshes.push(o)})
 if(key==='F9'){
  const rows=[]
  for(const o of meshes){
   if(o.isInstancedMesh){for(let i=0;i<o.count;i++)rows.push(row(o,i))}
   else rows.push(row(o,null))
  }
  put(id+'.json',{id,area,rows})
  return
 }
 const world=camera.matrixWorld.clone();camera=camera.clone();camera.matrixWorld.copy(world)
 const meta={id,area,camera:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),size:[canvas.width,canvas.height]}
 const ray=new T.Raycaster()
 const link=document.createElement('a')
 link.download=id+'.png'
 link.href=canvas.toDataURL()
 link.click()
 const pick=(x,y)=>{
  if(x<0||x>1||y<0||y>1)throw Error('Use 0..1')
  ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera)
  const seen=new Set()
  const hits=ray.intersectObjects(meshes,false).filter(h=>{
   const k=h.object.uuid+':'+h.instanceId
   if(seen.has(k))return false
   seen.add(k)
   return true
  }).slice(0,6).map(h=>({...row(h.object,h.instanceId),point:h.point.toArray(),face:h.faceIndex}))
  const result={...meta,x,y,hits}
  console.log(result)
  return result
 }
 window.vkPick=pick
 let serial=0
 const click=e=>{
  if(!e.altKey)return
  e.stopImmediatePropagation()
  const b=canvas.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)return
  put(id+'-point-'+(++serial)+'.json',pick((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height))
 }
 window.addEventListener('pointerdown',click,true)
 alert('已保存 '+id+'。按确定后画面暂停。Alt+左键导出定位，可多次点选。Esc 恢复。')
 const resume=e=>{
  if(e.key!=='Escape')return
  window.removeEventListener('pointerdown',click,true)
  window.removeEventListener('keydown',resume,true)
  delete window.vkPick
  window.vkPaused=false
 }
 window.vkPaused=true
 window.addEventListener('keydown',resume,true)
}
