import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

export const root=fileURLToPath(new URL('../../../',import.meta.url))
const patches=JSON.parse(readFileSync(new URL('patches.json',import.meta.url),'utf8'))
const inputs=new Map(Object.entries(patches).map(([key,pairs])=>[resolve(root,'src/world/'+key+'.ts'),pairs]))
export function transform(code,id){
 const pairs=inputs.get(resolve(id.split('?')[0]))
 if(!pairs)return
 let result=code.replaceAll('\r\n','\n')
 for(const [a,b] of pairs){
  if(result.split(a).length!==2)throw Error('VisionKit 接口不匹配，请检查旧版或源码变化 '+id+' '+a)
  result=result.replace(a,()=>b)
 }
 return {code:result,map:null}
}
export function preflight(){
 for(const p of inputs.keys())transform(readFileSync(p,'utf8'),p)
}
export const plugin={name:'petopia-visionkit',apply:'serve',enforce:'pre',transform}
