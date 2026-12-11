import seed from './static-seed.json'
import { RequestError } from './request-error'
import type { CemeterySummary, IslandId, MemoryView, Pet, PetDraft, PortraitInput, WorldData } from './types'

const worlds: Record<IslandId, WorldData> = seed.worlds
const samplePhotos = import.meta.glob<string>('../server/assets/memories/*.png', { eager:true, query:'?url', import:'default' })
type LocalPet = Pet & { creationKey:string }
type LocalEntry = { petId:string; kind:'album'|'diary'; id:string; createdAt:string; text:string; url?:string }
let opening: Promise<IDBDatabase | null> | undefined

function database() {
  if (!opening) opening = new Promise<IDBDatabase | null>(resolve => {
    try {
      const scope = new URL(import.meta.env.BASE_URL, document.baseURI).pathname
      const open = indexedDB.open('PETOPIA/local-garden' + scope, 1)
      open.onupgradeneeded = () => {
        const pets = open.result.createObjectStore('pets', { keyPath:'id' })
        pets.createIndex('creationKey', 'creationKey', { unique:true })
        const entries = open.result.createObjectStore('entries', { keyPath:['petId','kind','id'] })
        entries.createIndex('petId', 'petId')
      }
      open.onsuccess = () => {
        const db = open.result
        db.onversionchange = () => { db.close(); opening = undefined }
        resolve(db)
      }
      open.onerror = () => resolve(null)
    } catch { resolve(null) }
  })
  return opening
}

function result<T>(request:IDBRequest<T>) {
  return new Promise<T>((resolve,reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function write<T>(db:IDBDatabase, table:string, operation:(store:IDBObjectStore)=>Promise<T>) {
  const tx = db.transaction(table,'readwrite')
  const committed = new Promise<void>((resolve,reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error || new Error('保存已中断。'))
  })
  try {
    const [value] = await Promise.all([operation(tx.objectStore(table)), committed])
    return value
  } catch (error) {
    try { tx.abort() } catch { /* Already aborted by IndexedDB. */ }
    if (error instanceof RequestError) throw error
    throw new RequestError('未能保存到当前浏览器，请检查可用存储空间再重试。', 507)
  }
}

async function writable() {
  const db = await database()
  if (!db) throw new RequestError('当前浏览器未允许保存网站数据。请开启网站存储后重试。',503)
  return db
}

async function pets():Promise<LocalPet[]> {
  const db = await database()
  return db ? result(db.transaction('pets').objectStore('pets').getAll()) : []
}

function profile({creationKey:_key, ...pet}:LocalPet):Pet { return pet }

function textField(value:unknown, max:number, label:string, required=false) {
  const text = value ?? ''
  if (typeof text !== 'string' || text.trim().length>max || (required && !text.trim())) {
    throw new RequestError(label+'格式不正确，请检查后重试。',422)
  }
  return text.trim()
}

function date(value:unknown) {
  const text = textField(value,10,'日期')
  if (!text) return ''
  const time = new Date(text+'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(time.getTime()) || time.toISOString().slice(0,10)!==text) {
    throw new RequestError('请填写有效日期。',422)
  }
  return text
}

// Store a PNG rebuilt from the bounded RGBA pixels prepared by the upload form.
// No original filename, external URL or original photo metadata is retained.
function photoUrl(photo:PortraitInput) {
  const {width,height,rgba} = photo ?? {}
  if (![width,height].every(n => Number.isInteger(n) && n>0 && n<=256) ||
      typeof rgba!=='string' || rgba.length!==4*Math.ceil(width*height*4/3)) throw new RequestError('无效的照片尺寸。',422)
  let raw:string
  try { raw=atob(rgba) } catch { throw new RequestError('无法读取照片像素。',422) }
  if (raw.length!==width*height*4) throw new RequestError('照片像素不完整。',422)
  const canvas=document.createElement('canvas')
  canvas.width=width; canvas.height=height
  const context=canvas.getContext('2d')
  if (!context) throw new RequestError('当前浏览器无法处理照片。',422)
  const pixels=context.createImageData(width,height)
  for(let i=0;i<raw.length;i++) pixels.data[i]=raw.charCodeAt(i)
  context.putImageData(pixels,0,0)
  return canvas.toDataURL('image/png')
}

function keyConflict() { return new RequestError('本次保存标识已用于其他资料，请重新提交。',409) }
function missingPet() { return new RequestError('未找到这份本地伙伴资料。',404) }

async function createPet(input:PetDraft, key:string) {
  const draft = { name:textField(input.name,60,'伙伴名字',true), species:textField(input.species,40,'宠物种类',true),
    birthDate:date(input.birthDate), memorialDate:date(input.memorialDate), tribute:textField(input.tribute,1200,'寄语'),
    photoUrl:input.photo ? photoUrl(input.photo) : null }
  if (draft.birthDate && draft.memorialDate && draft.birthDate>draft.memorialDate) throw new RequestError('纪念日期须在出生日期当天或之后。',422)
  return write(await writable(),'pets',async store=>{
    const prior:LocalPet|undefined = await result(store.index('creationKey').get(key))
    if (prior) {
      if (Object.entries(draft).some(([k,v])=>prior[k as keyof typeof draft]!==v)) throw keyConflict()
      return profile(prior)
    }
    const pet:LocalPet={...draft,id:crypto.randomUUID(),creationKey:key,plotId:null}
    await result(store.add(pet))
    return profile(pet)
  })
}

function worldFor(island:IslandId, local:LocalPet[]) {
  const base=worlds[island]
  if(!base) throw new RequestError('未找到这座岛屿。',404)
  const placed=new Map(local.filter(p=>p.plotId).map(p=>[p.plotId,p]))
  return {...base,plots:base.plots.map(plot=>{
    const pet=placed.get(plot.id)
    if(!pet || plot.memorial)return plot
    return {...plot,status:'OCCUPIED',memorial:{...profile(pet),id:'memorial-'+pet.id,petId:pet.id}}
  })}
}

async function claim(plotId:string, petId:string) {
  const plot=Object.values(worlds).flatMap(w=>w.plots).find(p=>p.id===plotId)
  if(!plot)throw new RequestError('未找到这块墓位。',404)
  return write(await writable(),'pets',async store=>{
    // One read/write transaction serializes competing claims across open tabs.
    const records:LocalPet[]=await result(store.getAll())
    const owner=records.find(p=>p.id===petId)
    if(!owner)throw missingPet()
    if(owner.plotId===plotId)return {ok:true}
    if(plot.memorial || records.some(p=>p.plotId===plotId))throw new RequestError('这块墓位已被认领，请另选一块。',409)
    if(owner.plotId)throw new RequestError('这位伙伴已经拥有纪念墓位。',409)
    await result(store.put({...owner,plotId}))
    return {ok:true}
  })
}

async function memories(petId:string,action?:string,body?:unknown,key?:string,signal?:AbortSignal):Promise<MemoryView> {
  signal?.throwIfAborted()
  if(petId==='example-pet') {
    if(action)throw new RequestError('示例纪念只能浏览。',403)
    return {owner:false,visibility:'public',access:'granted',requests:[],diary:seed.diary,
      album:seed.album.map(p=>({id:p.id,caption:p.caption,createdAt:p.createdAt,url:samplePhotos['../server/assets/memories/'+p.asset+'.png']}))}
  }
  const db=await database()
  if(!db || !(await result(db.transaction('pets').objectStore('pets').getKey(petId))))throw missingPet()
  if(action) {
    if(action!=='album' && action!=='diary')throw new RequestError('本地纪念仅在当前浏览器保存。',403)
    const input=body as {text?:string;caption?:string;photo?:PortraitInput}|undefined
    const text=action==='diary' ? textField(input?.text,3000,'日记',true) : textField(input?.caption,200,'照片说明')
    if(action==='album' && !input?.photo)throw new RequestError('请选择一张照片。',422)
    const url=action==='album'?photoUrl(input!.photo!):undefined
    const id=key||crypto.randomUUID()
    signal?.throwIfAborted()
    await write(db,'entries',async store=>{
      const prior:LocalEntry|undefined=await result(store.get([petId,action,id]))
      if(prior) {
        if(prior.text!==text || prior.url!==url)throw keyConflict()
        return
      }
      await result(store.add({id,petId,kind:action,createdAt:new Date().toISOString(),text,url} satisfies LocalEntry))
    })
  }
  const entries:LocalEntry[]=await result(db.transaction('entries').objectStore('entries').index('petId').getAll(petId))
  entries.sort((a,b)=>b.createdAt.localeCompare(a.createdAt))
  const view:MemoryView={owner:true,visibility:'private',access:'granted',requests:[],diary:[],album:[]}
  for(const {kind,id,text,url,createdAt} of entries) {
    if(kind==='diary')view.diary.push({id,text,createdAt})
    if(kind==='album'&&url)view.album.push({id,url,caption:text,createdAt})
  }
  return view
}

export const staticGarden = {
  async world(island:IslandId='cloud-garden') { return worldFor(island,await pets()) },
  async cemeteries() {
    const local=await pets()
    const cemeteries:CemeterySummary[]=Object.values(worlds).map(({cemetery})=>{
      const id=cemetery.id as IslandId
      const {plots}=worldFor(id,local)
      return {...cemetery,id,plotCount:plots.length,occupiedCount:plots.filter(p=>p.memorial).length}
    })
    return {cemeteries}
  },
  async session(){return {pets:(await pets()).map(profile)}},
  createPet,claim,memories
}
