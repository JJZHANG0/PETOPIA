import {root,plugin,preflight} from './plugin.mjs'
import {existsSync} from 'node:fs'
process.chdir(root)
if(existsSync('src/world/visionkit.ts')){
 console.log('检测到旧版接入，沿用项目原启动脚本，请在游戏中验证 F8 / F9。')
 await import('../../../scripts/dev.mjs')
}else{
 preflight()
 const {createServer}=await import('vite')
 const {spawn}=await import('node:child_process')
 const server=await createServer({plugins:[plugin]})
 const api=spawn(process.execPath,['server/index.mjs'],{stdio:'inherit'})
 let closing=false
 async function close(code){
  if(closing)return
  closing=true
  api.kill()
  await server.close()
  process.exit(code)
 }
 api.on('exit',code=>close(code??1))
 api.on('error',e=>{console.error(e);close(1)})
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>close(0))
 try{await server.listen();server.printUrls()}catch(e){console.error(e);await close(1)}
}
