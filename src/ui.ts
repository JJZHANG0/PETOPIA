import { sitePath } from './site-path'
import { isStaticDemo } from './api'
import { mountBag } from './bag'
import { islandAtlas, islandIntroduction } from './island-guide'
import { mountMemoryPanel } from './memory-panel'
import type { PresenceStatus } from './world/plaza-presence'
import type { MemorialAction } from './world/art/visitor-care'
import { islandStages } from './world/places'
import { landmarksFor } from './world/landmarks'
import { gardenSeal, icon, type IconName } from './icons'
import type { CemeterySummary, IslandId, Pet, Plot, Stage, WorldData, PortraitInput } from './types'
import { preparePortrait, safePhotoUrl, type PortraitPreview } from './photo'
import './styles.css'

export interface UIState {
  stage: Stage
  island:IslandId
  cemeteries:CemeterySummary[]
  visitor:'male'|'female'
  presence:PresenceStatus
  world: WorldData | null
  selectedId: string | null
  landmarkId?: string | null
  pets: Pet[]
  webgl: boolean
  busy: boolean
  error: string | null
  notice: string | null
}
export interface UIActions {
  landmark(id:string):void
  togglePresence():void
  visitor(style:'male'|'female'):void
  navigate(stage: Stage): void
  selectPlot(id: string | null): void
  camera(command: 'zoomIn' | 'zoomOut' | 'reset' | 'rotateLeft' | 'rotateRight'): void
  visit(name:MemorialAction,done:(ok:boolean)=>void):void
  endVisit():void
  retry(): void
  claim(plotId: string, petId: string): Promise<void>
  createPet(name: string, species: string, tribute?: string, birthDate?: string, memorialDate?: string, photo?: PortraitInput): Promise<Pet>
}

type Panel = 'explore' | 'introduction' | 'directory' | 'guide' | 'plot' | null
type ClaimStep = 'info' | 'choose' | 'create'
type Draft = { name: string; species: string; tribute: string; birthDate: string; memorialDate: string }
const localStorageHint = isStaticDemo
  ? '伙伴资料和墓位认领只保存在当前浏览器，清除网站数据会移除这些记录。'
  : ''
const blankDraft = (): Draft => ({ name: '', species: '猫', tribute: '', birthDate: '', memorialDate: '' })
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const plotCode = (plot: Plot) => String.fromCharCode(65 + plot.row) + String(plot.column + 1).padStart(2, '0')
const button = (cmd: string, label: string, glyph: IconName, classes = 'icon-btn') =>
  `<button type="button" class="${classes}" data-cmd="${cmd}" aria-label="${label}" title="${label}">${icon(glyph)}</button>`
function guide(webgl: boolean) {
  return `<p class="panel-intro">从广场穿过花园拱门，沿步道前往草坪。点选墓位，可以探望伙伴或建立纪念。</p>
    <dl class="guide-list">
      <div><dt>${icon('bag')} 背包</dt><dd>按 B 打开或关闭背包，也可以点击顶部的「背包」。</dd></div>
      <div><dt>${icon('map')} 园区导航</dt><dd>点选入口进入广场，点金环喷泉前往云端花园。「园区漫游」可选择三座主题岛。</dd></div>
      ${webgl ? `<div><dt>${icon('compass')} 角色移动</dt><dd>W 向前、S 向后，A 和 D 分别向左、向右。按空格跳跃，行走中也可以跳。触屏用左下摇杆控制方向和步速，右下按钮跳跃。拖动画面可转向。关闭面板或离开景点后可继续漫游。</dd></div>` : ''}
      <div><dt>${icon('mouse')} 视角控制</dt><dd>拖动旋转，滚轮缩放，右键拖动平移。触屏上可用双指缩放和平移。</dd></div>
      <div><dt>${icon('grid')} 墓位名录</dt><dd>名录列出每个墓位的位置和状态。使用 Tab 切换、Enter 选择，Esc 关闭面板。</dd></div>
    </dl>${webgl ? `<div class="guide-camera">${button('rotateLeft', '向左旋转', 'left', 'outline-icon')}${button('rotateRight', '向右旋转', 'right', 'outline-icon')}<button data-cmd="reset" class="secondary-btn">${icon('compass')} 复位视角</button></div>` : ''}`
}
function directory(world: WorldData | null) {
  if (!world) return '<p class="panel-intro">正在读取草坪资料…</p>'
  const memorials = world.plots.filter(p => p.memorial).length
  return `<p class="panel-intro">${escapeHtml(world.lawn.name)} · ${world.plots.length} 个墓位</p>
    <div class="plot-key"><span><i class="vacant"></i>空闲 ${world.plots.length - memorials}</span><span><i class="taken"></i>已安放 ${memorials}</span></div>
    <div class="directory-grid" style="--cols:${Math.min(8, Math.max(1, Number(world.lawn.columns) || 5))}">
      ${world.plots.map(plot => `<button type="button" data-cmd="select" data-id="${escapeHtml(plot.id)}" class="plot-cell ${plot.memorial ? 'occupied' : ''}" aria-label="${plotCode(plot)} · ${plot.memorial ? escapeHtml(plot.memorial.name) + '的纪念墓位' : '空闲墓位'}">${icon(plot.memorial ? 'paw' : 'leaf')}<span>${plotCode(plot)}</span></button>`).join('')}
    </div>`
}

function field(name: keyof Draft, type: string, label: string, value: string, attrs = '') {
  return `<label>${label}<input name="${name}" type="${type}" value="${escapeHtml(value)}" ${attrs}></label>`
}
interface PhotoField {
  portrait: PortraitPreview | null
  busy: boolean
  error: string
}

function photoField(photo: PhotoField, saving: boolean) {
  return `<fieldset class="photo-field"><legend>伙伴照片 <small>选填</small></legend>
    <div class="photo-row">
      ${photo.portrait ? `<img class="photo-preview" src="${escapeHtml(photo.portrait.previewUrl)}" alt="当前选择的伙伴照片">` : `<span class="photo-placeholder">${icon('paw')}</span>`}
      <label class="photo-pick">${photo.portrait ? '更换照片' : '选择照片'}
        <input type="file" name="portrait" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-describedby="photo-hint" ${saving ? 'disabled' : ''}>
      </label>
      ${photo.portrait ? `<button class="text-btn" type="button" data-cmd="remove-photo" ${saving ? 'disabled' : ''}>移除</button>` : ''}
    </div>
    <p id="photo-hint" class="photo-hint" role="status">${photo.busy ? '正在处理照片…' : 'JPG、PNG 或 WebP，最大 12 MB。'}</p>
    ${photo.error ? `<p class="form-error" role="alert">${escapeHtml(photo.error)}</p>` : ''}
  </fieldset>`
}

function petForm(draft: Draft, saving: boolean, error: string, photo: PhotoField) {
  return `<form class="pet-form" data-form="pet">
    <p class="form-hint">${localStorageHint || '伙伴资料归当前浏览器的访客身份所有。'}</p>
    <div class="identity-fields">${field('name', 'text', '伙伴名字', draft.name, 'required maxlength="60" autocomplete="off"')}
      <label>种类<select name="species">${['猫','狗','兔','鸟','鱼','其他'].map(s => `<option${s === draft.species ? ' selected' : ''}>${s}</option>`).join('')}</select></label></div>
    ${photoField(photo, saving)}
    <label>纪念寄语 <small>选填</small><textarea rows="3" name="tribute" maxlength="1200" placeholder="写下一件想记住的小事">${escapeHtml(draft.tribute)}</textarea></label>
    <details${draft.birthDate || draft.memorialDate ? ' open' : ''}><summary>纪念日期 <small>选填</small></summary><div class="date-fields">${field('birthDate', 'date', '出生日期', draft.birthDate)}${field('memorialDate', 'date', '纪念日期', draft.memorialDate)}</div></details>
    ${error ? `<p class="form-error" role="alert">${escapeHtml(error)}</p>` : ''}
    <button type="submit" class="primary-btn" ${saving || photo.busy ? 'disabled' : ''}>${saving ? '正在保存…' : '保存伙伴资料'}${icon('arrow')}</button>
  </form>`
}

export function mountUI(host: HTMLElement, actions: UIActions) {
  let state: UIState
  let panel: Panel = null
  let step: ClaimStep = 'info'
  let choice = ''
  let draft = blankDraft()
  let formError = ''
  let saving = false
  let operation = 0
  let photoVersion = 0
  const photo: PhotoField = { portrait: null, busy: false, error: '' }
  let opener: string | undefined
  let focusPanel = false
  let expandedMemorial = false
  let memoryWidget:ReturnType<typeof mountMemoryPanel>|undefined
  let memoryHost:HTMLElement|null=null
  const rendered = new WeakMap<HTMLElement, string>()
  const setMarkup = (element: HTMLElement, html: string) => {
    if (rendered.get(element) === html) return
    element.innerHTML = html
    rendered.set(element, html)
  }
  host.innerHTML = `<div class="garden-ui">
    <header class="masthead">
      <button class="brand" data-cmd="public" type="button" aria-label="PETOPIA 公共广场">${gardenSeal}<span>PETOPIA</span></button>
      <nav class="top-nav" aria-label="园区导航">
        <button class="nav-item" type="button" data-cmd="explore">${icon('compass')} 园区漫游</button>
        <button class="nav-item" type="button" data-cmd="directory">${icon('grid')} 墓位名录</button>
        <button class="nav-item bag-open" aria-keyshortcuts="B" title="背包 (B)" type="button" aria-haspopup="dialog">${icon('bag')}背包</button>
      </nav>
      <button class="guide-toggle" type="button" data-cmd="guide" aria-label="漫游指南" title="漫游指南">${icon('book')}<span>漫游指南</span></button>
    </header>
    <section class="location-title" aria-labelledby="place-title"></section>
    <section class="destination" aria-label="园区目的地"></section>
    <aside class="side-panel" aria-labelledby="panel-title" hidden></aside>
    <div class="camera-tools" role="group" aria-label="相机控制">${button('reset','复位视角','compass','compass-btn') }
      <div class="zoom-pair">${button('zoomIn','放大','plus')}${button('zoomOut','缩小','minus')}</div>
    </div>
    <div class="visit-controls" hidden>
      <span role="status"></span><button data-cmd="end-visit">结束动作</button>
    </div>
    <div class="messages" aria-live="polite"></div>
    <footer class="world-footer"><nav class="breadcrumbs" aria-label="当前位置"></nav><div class="world-mode"></div><div class="flight-hint" role="status">自由镜头 · WASD 移动 · Q 下降 · E 上升 · Shift 加速 · 拖动转向 · 滚轮缩放 · Shift+F 返回</div></footer>
  </div>`
  const get = (selector: string) => host.querySelector<HTMLElement>(selector)!
  const root = get('.garden-ui')
  mountBag(get('.bag-open'))
  const title = get('.location-title')
  const destination = get('.destination')
  const sheet = get('.side-panel')
  const messages = get('.messages')
  const visitControls=get('.visit-controls')
  const visitLabels={Kneel:'单膝跪地',Wipe:'擦拭墓碑',Bow:'鞠躬默哀'} as const
  function visitOptions(){
    if(!state.webgl)return ''
    const buttons=Object.entries(visitLabels).map(([id,label])=>
      `<button type="button" class="secondary-btn" data-cmd="visit" data-action="${id}">${label}</button>`)
    return `<div class="visit-actions" role="group" aria-label="纪念动作">${buttons.join('')}</div>`
  }

  function clearPhoto() {
    photoVersion++
    if (photo.portrait) URL.revokeObjectURL(photo.portrait.previewUrl)
    photo.portrait = null
    photo.busy = false
    photo.error = ''
  }
  // Updating an asynchronously decoded photo must not interrupt typing or an
  // active IME composition in another field.
  function refreshPhotoControls() {
    const field = sheet.querySelector<HTMLElement>('.photo-field')
    if (!field) return
    const hadFocus = field.contains(document.activeElement)
    field.outerHTML = photoField(photo, saving)
    const submit = sheet.querySelector<HTMLButtonElement>('[data-form=pet] [type=submit]')
    if (submit) submit.disabled = saving || photo.busy
    rendered.delete(sheet)
    if (hadFocus) sheet.querySelector<HTMLInputElement>('input[name=portrait]')?.focus({ preventScroll: true })
  }
  function resetForm() {
    clearPhoto()
    step = 'info'
    formError = ''
    choice = ''
    draft = blankDraft()
    saving = false
    expandedMemorial = false
    operation++
  }
  function availablePets() {
    const claimed = new Set(state.world?.plots.map(p => p.memorial?.petId))
    return state.pets.filter(p => !p.plotId && !claimed.has(p.id))
  }

  function plotInfo(plot: Plot) {
    const memorial = plot.memorial
    if (memorial) {
      if(expandedMemorial)return visitOptions()+'<div data-memory-panel></div>'
      const photo = escapeHtml(safePhotoUrl(memorial.photoUrl) || '')
      const dateText = [memorial.birthDate, memorial.memorialDate].filter(Boolean).join(' — ')
      return `<header class="memorial-head">${photo ? `<img src="${photo}" alt="${escapeHtml(memorial.name)}的照片" class="pet-portrait">` : `<span class="memorial-mark">${icon('paw')}</span>`}
        <div><span class="small-label">${escapeHtml(memorial.species)} · ${memorial.isExample ? '示例纪念' : '宠物纪念'}</span><h3>${escapeHtml(memorial.name)}</h3></div></header>
        ${dateText ? `<p class="pet-dates">${escapeHtml(dateText)}</p>` : ''}
        ${memorial.tribute ? `<blockquote class="${expandedMemorial ? 'full' : ''}">${escapeHtml(memorial.tribute)}</blockquote>` : ''}
        ${visitOptions()}
        <button class="secondary-btn wide" data-cmd="memorial">查看纪念详情 ${icon('upRight')}</button>`
    }
    if (step === 'create') return petForm(draft, saving, formError, photo)
    if (step === 'choose') {
      const choices = availablePets()
      if (!choices.some(p => p.id === choice)) choice = choices[0]?.id || ''
      return `<form class="pet-form" data-form="claim"><label>选择已有伙伴<select name="choice" required>${choices.map(p => `<option value="${escapeHtml(p.id)}" ${p.id === choice ? 'selected' : ''}>${escapeHtml(p.name)} · ${escapeHtml(p.species)}</option>`).join('')}</select></label>
        <p class="form-hint">${localStorageHint || `安放后，访客可在 ${plotCode(plot)} 看到这位伙伴的名字、照片、日期和纪念寄语。`}</p>
        ${formError ? `<p class="form-error" role="alert">${escapeHtml(formError)}</p>` : ''}
        <button type="submit" class="primary-btn" ${saving || !choice ? 'disabled' : ''}>${saving ? '正在安放…' : '确认认领并安放'} ${icon('arrow')}</button></form>
        <button type="button" class="text-btn" data-cmd="create" ${saving ? 'disabled' : ''}>${icon('plus')} 新建伙伴资料</button>`
    }
    return `<div class="availability"><i></i> 可认领</div><p class="panel-intro">为一位伙伴留下一处纪念。你可以选择已有的宠物资料，也可以在这里记录一位伙伴。</p>
      <button class="primary-btn" data-cmd="begin">认领这个墓位 ${icon('arrow')}</button>`
  }
  function paint() {
    const data = state.world
    const plot = data?.plots.find(p => p.id === state.selectedId)
    const stage = state.stage
    const cemetery = escapeHtml(data?.cemetery.name || '云端花园岛')
    const lawn = escapeHtml(data?.lawn.name || '晨光草坪')
    const labels:Record<Stage,string>={public:'公共广场',gate:'PETOPIA 入口',cemetery:'云端花园岛',moonlake:'月光湖畔岛',city:'奇趣城市岛',lawn}
    const titles:Record<Stage,string>={public:'The Memorial Plaza',gate:'The Garden Gate',cemetery:'Cloud Garden',moonlake:'Moonlit Lake',city:'Petopia City',lawn:'Memorial Meadow'}
    const place=stage==='lawn'?lawn:labels[stage]
    root.dataset.panel = panel || ''
    root.dataset.webgl = String(state.webgl)
    root.dataset.stage = stage
    const onIsland=['cemetery','city','moonlake'].includes(stage)
    const scene=onIsland && state.webgl && state.landmarkId ? landmarksFor(state.island).find(s=>s.id===state.landmarkId) : undefined
    setMarkup(title,`<div class="place-overline"><span></span>${scene?place:titles[stage]}</div><h1 id="place-title">${scene?escapeHtml(scene.name):place}</h1>`)
    const action=stage==='public'?'cemetery':stage==='gate'?'public':onIsland?'lawn':'directory'
    const target=stage==='gate'?'公共广场':stage==='public'?'云端花园岛':onIsland?lawn:'墓位名录'
    const hint=stage==='gate'?'穿过石门':stage==='public'?'前往纪念园':onIsland?'进入草坪':'查看 '+(data?.plots.length||25)+' 个墓位'
    setMarkup(destination,scene?`<div class="landmark-controls"><button type="button" data-cmd="leave-landmark">${icon('back')}返回漫游</button><button type="button" data-cmd="introduction">${icon('book')}景点图鉴</button></div>`:`<button type="button" class="destination-card" data-cmd="${action}" aria-label="${hint} · ${target}">
      <img class="destination-thumb" src="${sitePath(`assets/${state.island}-view.webp`)}" alt=""><span class="destination-copy"><span class="destination-kicker">${icon('pin')}${onIsland?'园内草坪':'目的地'}</span><strong>${target}</strong><span class="destination-link">${hint}${icon('arrow')}</span></span></button>
      ${onIsland?`<button class="island-intro" data-cmd="introduction">${icon('book')} 墓园介绍</button>`:''}`)
    const crumbs:Stage[]=stage==='public'?['public']:stage==='gate'?['gate']:stage==='lawn'?['public',islandStages[state.island],'lawn']:['public',stage]
    setMarkup(get('.breadcrumbs'), `${icon('pin')}${crumbs.map((s,i) => (i ? icon('chevron') : '') + (s === stage ? `<span aria-current="location">${labels[s]}</span>` : `<button data-cmd="${s}">${labels[s]}</button>`)).join('')}`)
    const walkHint = canWalk() ? '<kbd>WASD</kbd> 移动 <kbd>空格</kbd> 跳跃 <i></i> <kbd>Shift+F</kbd> 自由镜头 <i></i>' : ''
    const sharing=state.presence!=='off' && stage==='public'
    const mode=typeof state.presence==='number'
      ? state.presence ? '附近 '+state.presence+' 人' : '同屏中 · 附近暂无其他访客'
      : state.presence==='retrying'?'同屏重连中':'正在连接广场'
    setMarkup(get('.world-mode'), state.webgl ? `<span class="controls-hint">${walkHint}<kbd>B</kbd> 背包 <i></i> ${icon('mouse')} 拖动旋转 <i></i> 滚轮缩放</span><span class="render-status" role="status" data-sharing="${sharing}"><i></i>${sharing?mode:'实时 3D'}</span>` : '<span>当前使用名录浏览</span>')
    get('.camera-tools').hidden = !state.webgl
    for (const nav of host.querySelectorAll('.nav-item[data-cmd]')) {
      const selected = nav.getAttribute('data-cmd') === (panel === 'directory' ? 'directory' : 'explore')
      nav.classList.toggle('active', selected)
      nav.setAttribute('aria-pressed', String(selected))
    }
    get('.guide-toggle').setAttribute('aria-expanded', String(panel === 'guide'))
    let panelTitle = ''
    let eyebrow = ''
    let body = ''
    if (panel === 'directory') {
      eyebrow = 'Plot directory'
      panelTitle = '墓位名录'
      body = state.error && !data
        ? '<p class="panel-intro">草坪资料暂时无法读取。</p><button class="secondary-btn" data-cmd="retry">重新读取</button>'
        : directory(data)
    } else if(panel==='explore'){
      eyebrow='Garden atlas';panelTitle='园区漫游'
      body=islandAtlas(state.cemeteries,data,state.visitor)
      if (!isStaticDemo && state.webgl && stage==='public') body+=`<div class="plaza-sharing">
        <div><strong>广场同屏</strong><p id="sharing-info">附近访客可看到你的角色和动作。离开广场后自动退出。</p></div>
        <button type="button" class="secondary-btn" data-cmd="presence" aria-describedby="sharing-info">${sharing?'退出同屏':'加入同屏'}</button>
      </div>`
    } else if(panel==='introduction'){
      const info=state.cemeteries.find(c=>c.id===state.island)
      eyebrow=titles[stage];panelTitle=escapeHtml(info?.name || data?.cemetery.name || labels[stage])
      body=islandIntroduction(state.island,state.cemeteries,data,state.webgl)
    } else if (panel === 'guide') {
      eyebrow = 'Visitor guide'
      panelTitle = '漫游指南'
      body = guide(state.webgl)
    } else if (panel === 'plot' && plot) {
      eyebrow = `${lawn} <span aria-hidden="true">/</span> ${plotCode(plot)}`
      panelTitle = plot.memorial ? '伙伴纪念' : step === 'choose' ? '安放伙伴' : step === 'create' ? '新建伙伴资料' : plotCode(plot) + ' 号墓位'
      body = plotInfo(plot)
    }
    sheet.hidden = !panelTitle
    const panelMarkup = panelTitle ? `<div class="panel-bar"><div class="panel-overline">${eyebrow}</div>${button('close','关闭面板','close')}</div><h2 tabindex="-1" id="panel-title">${panelTitle}</h2>${body}
      ${panel === 'plot' ? `<button data-cmd="${step === 'info' ? 'directory' : 'cancel-form'}" class="panel-back" ${saving ? 'disabled' : ''}>${icon('back')} ${step === 'info' ? '墓位名录' : '返回墓位'}</button>` : ''}` : ''
    setMarkup(sheet, panelMarkup)
    const memories=sheet.querySelector<HTMLElement>('[data-memory-panel]')
    if(memories!==memoryHost) {
      memoryWidget?.dispose()
      memoryWidget=undefined
      memoryHost=memories
      if(memories && plot?.memorial)memoryWidget=mountMemoryPanel(memories,plot.memorial.petId,plot.memorial)
    }
    if (focusPanel && panelTitle) {
      sheet.scrollTop = 0
      sheet.querySelector<HTMLElement>('h2')?.focus({preventScroll:true})
      focusPanel = false
    }
    const errorMessage = state.error ? `<div class="toast error"><span>${escapeHtml(state.error)}</span><button data-cmd="retry">重试</button></div>` : ''
    const status = state.notice || (state.busy ? '正在读取园区资料…' : '')
    setMarkup(messages, errorMessage + (status ? `<div class="toast">${escapeHtml(status)}</div>` : ''))
  }

  function show(next: Panel) {
    panel = next
    focusPanel = !!next
    paint()
  }
  function close() {
    if (panel === 'plot') actions.selectPlot(null)
    resetForm()
    show(null)
    const match = opener && Array.from(host.querySelectorAll<HTMLElement>('[data-cmd]')).find(el => el.dataset.cmd === opener && el.offsetWidth)
    const target = match || get('.nav-item')
    target.focus({preventScroll:true})
  }
  host.addEventListener('click', event => {
    const el = (event.target as Element).closest<HTMLButtonElement>('[data-cmd]')
    if (!el || el.disabled) return
    const cmd = el.dataset.cmd!
    if(el.closest('[data-memory-panel]'))return
    if (!panel) opener = cmd
    switch (cmd) {
      case 'public': case 'gate': case 'cemetery': case 'moonlake': case 'city': case 'lawn':
        resetForm()
        panel = null
        actions.navigate(cmd)
        paint()
        break
      case 'select':
        if (!el.dataset.id) break
        if (state.stage !== 'lawn') actions.navigate('lawn')
        actions.selectPlot(el.dataset.id)
        show('plot')
        break
      case 'landmark':
        if (!el.dataset.id || !state.webgl) break
        panel = null
        actions.landmark(el.dataset.id)
        paint()
        destination.querySelector<HTMLElement>('[data-cmd=leave-landmark]')?.focus({preventScroll:true})
        break
      case 'leave-landmark':
        actions.landmark('')
        paint()
        destination.querySelector<HTMLElement>('[data-cmd=introduction]')?.focus({preventScroll:true})
        break
      case 'directory': case 'explore': case 'introduction': case 'guide':
        if (panel === cmd) { close(); break }
        if (state.selectedId) actions.selectPlot(null)
        resetForm()
        show(cmd)
        break
      case 'presence': show(null);actions.togglePresence();break
      case 'visitor-male': case 'visitor-female': actions.visitor(cmd==='visitor-male'?'male':'female');show(null);break
      case 'close': close(); break
      case 'retry': actions.retry(); break
      case 'reset': case 'rotateLeft': case 'rotateRight': case 'zoomIn': case 'zoomOut': actions.camera(cmd); break
      case 'visit': {
        const name=el.dataset.action as MemorialAction
        if(!state.webgl || !state.selectedId || !(name in visitLabels))break
        root.classList.add('visiting')
        visitControls.hidden=false
        visitControls.querySelector('span')!.textContent=visitLabels[name]
        const stop=get('[data-cmd=end-visit]')
        stop.focus({preventScroll:true})
        actions.visit(name,ok=>{
          const restore=document.activeElement===stop
          root.classList.remove('visiting')
          visitControls.hidden=true
          if(restore)el.focus({preventScroll:true})
          if(!ok)setMarkup(messages,'<div class="toast error">未能载入访客动作，请重试。</div>')
        })
        break
      }
      case 'end-visit':actions.endVisit();break
      case 'memorial': expandedMemorial = true; paint(); break
      case 'begin': step = availablePets().length ? 'choose' : 'create'; show('plot'); break
      case 'create': step = 'create'; formError = ''; show('plot'); break
      case 'remove-photo':
        clearPhoto()
        refreshPhotoControls()
        break
      case 'cancel-form': resetForm(); show('plot'); break
    }
  })
  host.addEventListener('input', event => {
    const field = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    if (field.name === 'choice') choice = field.value
    else if (Object.hasOwn(draft, field.name)) draft[field.name as keyof Draft] = field.value
  })
  host.addEventListener('change', async event => {
    const input = event.target
    if (!(input instanceof HTMLInputElement) || input.name !== 'portrait' || saving) return
    const file = input.files?.[0]
    if (!file) return
    const version = ++photoVersion
    photo.busy = true
    photo.error = ''
    refreshPhotoControls()
    try {
      const selected = await preparePortrait(file)
      if (version !== photoVersion) {
        URL.revokeObjectURL(selected.previewUrl)
        return
      }
      if (photo.portrait) URL.revokeObjectURL(photo.portrait.previewUrl)
      photo.portrait = selected
    } catch (error) {
      if (version === photoVersion) {
        photo.error = error instanceof Error ? error.message : '无法读取这张照片，请重试。'
      }
    } finally {
      if (version === photoVersion) {
        photo.busy = false
        refreshPhotoControls()
      }
    }
  })
  host.addEventListener('submit', async event => {
    event.preventDefault()
    if (saving || photo.busy || !state.selectedId) return
    const form = event.target as HTMLFormElement
    const creating = form.dataset.form === 'pet'
    if (creating && (!draft.name.trim() || (draft.birthDate && draft.memorialDate && draft.birthDate > draft.memorialDate))) {
      formError = !draft.name.trim() ? '请输入伙伴名字。' : '纪念日期应在出生日期当天或之后。'
      paint()
      return
    }
    const plotId = state.selectedId
    const token = ++operation
    saving = true
    formError = ''
    paint()
    try {
      if (creating) {
        const pet = await actions.createPet(draft.name.trim(), draft.species, draft.tribute.trim(), draft.birthDate, draft.memorialDate, photo.portrait?.input)
        if (token === operation) {
          clearPhoto()
          choice = pet.id
          step = 'choose'
          draft = blankDraft()
        }
      } else {
        await actions.claim(plotId, choice)
        if (token === operation) step = 'info'
      }
    } catch (err) {
      if (token === operation) formError = err instanceof Error ? err.message : '保存遇到问题，请重试。'
    } finally {
      if (token === operation) {
        saving = false
        show('plot')
      }
    }
  })
  document.addEventListener('keydown', event => {
    if (host.closest('[inert]')) return
    if(event.key==='Escape' && !visitControls.hidden){event.preventDefault();actions.endVisit();return}
    if (event.key === 'Escape' && panel) { event.preventDefault(); close() }
    else if (event.key === 'Escape' && state?.landmarkId) {
      event.preventDefault()
      destination.querySelector<HTMLButtonElement>('[data-cmd=leave-landmark]')?.click()
    }
  })
  function canWalk() {
    return state?.webgl && !panel && !state.selectedId && !state.landmarkId
  }
  return {
    canWalk,
    render(next: UIState) {
      const previous = state
      state = next
      if (next.selectedId && next.selectedId !== previous?.selectedId) {
        resetForm()
        panel = 'plot'
        focusPanel = true
      } else if (previous?.selectedId && !next.selectedId && panel === 'plot') {
        resetForm()
        panel = null
      } else if (!next.webgl && !next.selectedId && !panel) {
        const switchedToDirectory = !previous || previous.webgl || (next.stage === 'lawn' && previous.stage !== 'lawn')
        if (switchedToDirectory) panel = 'directory'
      }
      paint()
    }
  }
}
