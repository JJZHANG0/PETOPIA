import { icon, type IconName } from './icons'
import { preparePortrait, safePhotoUrl } from './photo'
import { api, isStaticDemo } from './api'
import type { MemoryView, Memorial } from './types'
import './memory-panel.css'

type Tab = 'basic' | 'album' | 'diary'
const tabs: { id: Tab; name: string; glyph: IconName }[] = [
  { id:'basic', name:'基本信息', glyph:'paw' }, { id:'album', name:'纪念相册', glyph:'grid' }, { id:'diary', name:'纪念日记', glyph:'book' },
]
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}
function button(label: string, action: () => void, cls = 'memory-action') {
  const b = el('button',cls,label); b.type = 'button'; b.addEventListener('click',action); return b
}
const lock = '<svg width="32" height="36" viewBox="0 0 32 36" fill="none" aria-hidden="true"><path d="M8 16v-5a8 8 0 0 1 16 0v5" stroke="currentColor" stroke-width="3.3"/><rect x="2" y="15" width="28" height="19" rx="5" fill="currentColor"/><circle cx="16" cy="23" r="2.1" fill="#fff0c6"/><path d="M16 24v3.5" stroke="#fff0c6" stroke-width="2"/></svg>'
function dateLabel(value: string) {
  const d=new Date(value)
  return Number.isNaN(d.getTime())?'':d.toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'})
}

export function mountMemoryPanel(container: HTMLElement, petId: string, basic: Memorial) {
  const controller=new AbortController()
  const prefix='memory-'+crypto.randomUUID(), book=el('section','memory-book')
  const nav=el('div','memory-tabs'), page=el('section','memory-page'), status=el('p','memory-feedback')
  nav.setAttribute('role','tablist');nav.setAttribute('aria-label','纪念详情')
  status.setAttribute('role','status');status.setAttribute('aria-live','polite')
  const tools=el('div','memory-owner-tools')
  book.append(nav,page,tools,status);container.replaceChildren(book)
  let tab:Tab='basic', view:MemoryView | undefined, busy=false, reading=false, readVersion=0, managing=false
  let openImage:string | null=null, composing=false
  const draft={caption:'',text:'',message:''}
  let file:File | undefined
  let pendingSave:{signature:string;key:string} | undefined
  const tabButtons=tabs.map(item=>{
    const b=button(item.name,()=>select(item.id),'memory-tab')
    b.insertAdjacentHTML('afterbegin',icon(item.glyph))
    b.id=prefix+'-'+item.id;b.setAttribute('role','tab');b.setAttribute('aria-controls',prefix+'-page')
    nav.append(b);return b
  })
  page.id=prefix+'-page';page.setAttribute('role','tabpanel');page.tabIndex=0
  nav.addEventListener('keydown',event=>{
    const index=tabs.findIndex(t=>t.id===tab)
    const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:-1
    if(next<0||busy)return
    event.preventDefault();select(tabs[next].id);tabButtons[next].focus()
  })
  function message(text:string, error=false) {
    status.textContent=text;status.classList.toggle('error',error)
  }
  function select(next:Tab) {
    if(busy||next===tab)return
    tab=next;openImage=null;composing=false;message('');render()
    if(!reading) void load()
  }
  function request(action?:string,body?:unknown,key?:string) {
    return api.memories(petId,action,body,key,controller.signal)
  }
  async function load() {
    const version=++readVersion;reading=true
    try {
      const updated=await request()
      if(controller.signal.aborted||version!==readVersion)return
      const changed=JSON.stringify(view)!==JSON.stringify(updated)
      view=updated;message('')
      if(changed||page.querySelector('[data-retry]'))render()
    }catch(error) {
      if(controller.signal.aborted||version!==readVersion)return
      // Clear content which may have become private since the previous request.
      view=undefined;render();message(error instanceof Error?error.message:'加载失败。',true)
      const retry=button('重新读取',()=>void load(),'memory-link')
      retry.dataset.retry='';page.append(retry)
    }finally{if(version===readVersion)reading=false}
  }
  function disable(value:boolean) {
    book.querySelectorAll<HTMLInputElement|HTMLButtonElement|HTMLSelectElement|HTMLTextAreaElement>('button, input, select, textarea').forEach(n=>{n.disabled=value})
    book.setAttribute('aria-busy',String(value))
  }
  async function mutate(action:string, payload:()=>unknown|Promise<unknown>, confirmation:string) {
    if(busy)return
    busy=true;readVersion++;reading=false;disable(true);message('正在保存…')
    try {
      const body=await payload()
      if(controller.signal.aborted)return
      if(action==='album'||action==='diary') {
        const signature=JSON.stringify([action,body])
        if(signature!==pendingSave?.signature)pendingSave={signature,key:crypto.randomUUID()}
      }
      view=await request(action,body,action==='album'||action==='diary'?pendingSave?.key:undefined)
      pendingSave=undefined
      if(controller.signal.aborted)return
      if(action==='album'){file=undefined;draft.caption=''}
      if(action==='diary')draft.text=''
      if(action==='request')draft.message=''
      composing=false;render();message(confirmation)
    }catch(error){if(!controller.signal.aborted)message(error instanceof Error?error.message:'保存失败，请重试。',true)}
    finally{busy=false;if(!controller.signal.aborted)disable(false)}
  }
  function basicPage() {
    const identity=el('div','memory-identity'), photoURL=safePhotoUrl(basic.photoUrl)
    if(photoURL){
      const frame=el('figure','memory-polaroid'), portrait=el('img');portrait.src=photoURL;portrait.alt=basic.name+'的照片'
      const paw=el('span','memory-paw-stamp');paw.innerHTML=icon('paw');frame.append(portrait,paw);identity.append(frame)
    }
    const details=el('div','memory-profile')
    const title=el('h3','',basic.name);title.prepend(Object.assign(el('span','memory-paw'),{innerHTML:icon('paw')}))
    details.append(title,el('p','memory-species',basic.species))
    for(const [label,date] of [['出生',basic.birthDate],['纪念',basic.memorialDate]] as const){
      if(date){const line=el('div','memory-date');line.append(el('span','',label),el('time','',date.replaceAll('-','.')));details.append(line)}
    }
    if(basic.isExample)details.append(el('span','memory-example','示例纪念'))
    identity.append(details);page.append(identity)
    if(basic.tribute)page.append(el('blockquote','memory-quote full',basic.tribute))
  }
  function entryForm(action:'request'|'album'|'diary') {
    const form=el('form','memory-form'), label=el('label')
    if(action==='album'){
      const pick=el('label','','选择照片');const input=el('input')
      input.type='file';input.accept='image/png,image/jpeg,image/webp';input.required=!file
      input.addEventListener('change',()=>{file=input.files?.[0]})
      pick.append(input);form.append(pick,el('small','','JPG、PNG 或 WebP，最大 12 MB。'))
      if(file)form.append(el('span','memory-current-file','已选 '+file.name))
    }
    const key=action==='request'?'message':action==='album'?'caption':'text'
    const max=action==='request'?320:action==='album'?200:3000
    label.textContent=action==='request'?'申请留言（选填）':action==='album'?'照片说明（选填）':'日记内容'
    const text=el('textarea');text.rows=action==='diary'?5:2;text.maxLength=max;text.required=action==='diary'
    text.value=draft[key];text.addEventListener('input',()=>{draft[key]=text.value})
    label.append(text);form.append(label)
    const send=el('button','memory-action',action==='request'?'提交访问申请':action==='album'?'保存照片':'保存日记')
    send.type='submit';form.append(send)
    form.addEventListener('submit',event=>{
      event.preventDefault();event.stopPropagation()
      void mutate(action,async()=>{
        if(action==='album'){
          if(!file)throw new Error('请选择一张照片。')
          const photo=await preparePortrait(file)
          URL.revokeObjectURL(photo.previewUrl)
          return {photo:photo.input,caption:draft.caption.trim()}
        }
        return {[key]:draft[key].trim()}
      },action==='request'?'申请已送达。':action==='album'?'照片已保存。':'日记已保存。')
    })
    return form
  }
  function lockPage() {
    const limited=el('div','memory-locked'), mark=el('span','memory-lock-icon');mark.innerHTML=lock
    const waiting=view!.access==='pending',refused=view!.access==='denied'
    limited.append(mark,el('h3','',waiting?'访问申请已提交':refused?'申请未获通过':'这份纪念暂未公开'))
    limited.append(el('p','',waiting?'通过后即可查看纪念相册和日记。':refused?'主人选择保留这份回忆。':'向主人申请查看伙伴的相册和日记。'))
    if(waiting||refused)limited.append(button('刷新申请状态',()=>void load(),'memory-link'))
    else if(composing)limited.append(entryForm('request'))
    else limited.append(button('申请访问',()=>{composing=true;render();page.querySelector('textarea')?.focus()}))
    page.append(limited)
  }
  function contentPage() {
    if(!view){page.append(el('p','memory-muted','正在读取纪念资料…'));return}
    if(view.access!=='granted'){lockPage();return}
    const album=tab==='album'
    const heading=el('div','memory-section-title')
    heading.append(el('h3','',basic.name+(album?'的纪念相册':'的纪念日记')))
    if(view.owner)heading.append(button(composing?'收起':album?'添加照片':'写日记',()=>{composing=!composing;render();if(composing)page.querySelector<HTMLInputElement>('input,textarea')?.focus()},'memory-link'))
    page.append(heading)
    if(composing&&view.owner)page.append(entryForm(album?'album':'diary'))
    if(album){
      if(!view.album.length){page.append(el('p','memory-muted','相册里还没有照片。'));return}
      const chosen=view.album.find(p=>p.id===openImage)
      if(chosen) {
        const img=el('img','memory-expanded-photo');img.src=safePhotoUrl(chosen.url) || '';img.alt=chosen.caption || basic.name+'的纪念照片'
        page.append(button('返回相册',()=>{openImage=null;render()},'memory-link'),img)
        if(chosen.caption)page.append(el('p','memory-caption',chosen.caption))
      }else{
        const grid=el('div','memory-album')
        grid.classList.toggle('with-cover',view.album.length>=3)
        for(const [i,p] of view.album.entries()){
          const src=safePhotoUrl(p.url);if(!src)continue
          const tile=button('',()=>{openImage=p.id;render();page.focus()},'memory-snapshot'), image=el('img')
          image.src=src;image.alt=p.caption || basic.name+'的第 '+(i+1)+' 张照片';image.loading='lazy'
          tile.setAttribute('aria-label','查看照片 · '+image.alt);tile.append(image)
          if(p.caption)tile.append(el('span','',p.caption))
          grid.append(tile)
        }
        page.append(grid)
      }
    }else{
      if(!view.diary.length)page.append(el('p','memory-muted','还没有写下日记。'))
      for(const note of view.diary){
        const story=el('article','memory-note'), time=el('time','',dateLabel(note.createdAt))
        time.dateTime=note.createdAt;story.append(time,el('p','',note.text));page.append(story)
      }
    }
  }
  function ownerTools() {
    tools.replaceChildren()
    if(!view?.owner)return
    if(isStaticDemo){
      tools.append(el('p','memory-muted','这份纪念仅保存在当前浏览器。清除网站数据后，照片与日记也将移除。'))
      return
    }
    const pending=view.requests.filter(r=>r.status==='pending')
    const manage=button('访问设置'+(pending.length?' · '+pending.length+' 条待处理':''),()=>{managing=!managing;ownerTools();if(managing)void load()},'memory-manage')
    manage.setAttribute('aria-expanded',String(managing));tools.append(manage)
    if(!managing)return
    const box=el('div','memory-controls'),label=el('label','','相册和日记的公开范围'), setting=el('select')
    for(const [id,name] of [['private','需主人批准'],['public','公开可见']]){
      const option=el('option','',name);option.value=id;setting.append(option)
    }
    setting.value=view.visibility
    setting.addEventListener('change',()=>void mutate('visibility',()=>({visibility:setting.value}),'公开范围已更新。'))
    label.append(setting);box.append(label)
    const header=el('div','memory-section-title')
    header.append(el('h4','','访问申请'),button('刷新申请',()=>void load(),'memory-link'));box.append(header)
    if(!view.requests.length)box.append(el('p','memory-muted','暂无访问申请。'))
    for(const r of view.requests){
      const request=el('section','memory-request')
      request.append(el('time','',dateLabel(r.createdAt)),el('p','',r.message || '访客申请查看相册与日记。'))
      if(r.status==='pending'){
        for(const [approve,name] of [[true,'通过'],[false,'拒绝']] as const){
          request.append(button(name,()=>void mutate('decision',()=>({requestId:r.id,approve}),approve?'已通过访问申请。':'已拒绝访问申请。'),'memory-decision'))
        }
      }else request.append(el('small','',r.status==='granted'?'已通过':'已拒绝'))
      box.append(request)
    }
    tools.append(box)
  }
  function render() {
    const hadFocus=book.contains(document.activeElement) && document.activeElement!==page
    tabButtons.forEach((b,i)=>{const active=tabs[i].id===tab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1})
    page.setAttribute('aria-labelledby',prefix+'-'+tab);page.replaceChildren()
    if(tab==='basic')basicPage();else contentPage()
    ownerTools()
    if(hadFocus&&!book.contains(document.activeElement))page.focus({preventScroll:true})
  }
  // A returning visitor may have been approved while the page was in the background.
  const refresh = () => { if(!document.hidden&&!busy&&!composing)void load() }
  window.addEventListener('focus',refresh,{signal:controller.signal})
  render();void load()
  return {dispose(){controller.abort();book.remove()}}
}
