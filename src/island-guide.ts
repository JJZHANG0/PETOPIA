import { sitePath } from './site-path'
import { icon } from './icons'
import { landmarksFor } from './world/landmarks'
import { islandStages } from './world/places'
import type { CemeterySummary, IslandId, WorldData } from './types'
import './island-guide.css'

const islands: Record<IslandId, { name: string; english: string; landmarks: string[] }> = {
  'cloud-garden': { name: '云端花园岛', english: 'Cloud Garden', landmarks: [
    '中央古典花园亭','层叠式空中花园','欧式石砌拱廊','层叠瀑布与水池','古典观景凉亭','宠物纪念碑区',
  ] },
  moonlake: { name: '月光湖畔岛', english: 'Moonlake Island', landmarks: [
    '月光湖泊','湖心亭','欧式湖畔步道','孔明灯','湖上游船','亭廊与花园',
  ] },
  'petopia-city': { name: '奇趣城市岛', english: 'Petopia City', landmarks: [
    '中央宠物雕塑广场','城市建筑群','环岛轻轨','动物街区','滨水休闲区','宠物纪念碑花园',
  ] },
}
const ids: IslandId[] = ['cloud-garden','moonlake','petopia-city']
const esc = (s:string) => s.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!))

function capacity(id:IslandId, all:CemeterySummary[], world:WorldData|null) {
  if (world?.cemetery.id===id) {
    const occupied=world.plots.filter(p=>p.memorial).length
    return { total:world.plots.length, occupied, free:world.plots.length-occupied }
  }
  const known=all.find(c=>c.id===id)
  return known ? { total:known.plotCount, occupied:known.occupiedCount, free:known.plotCount-known.occupiedCount } : null
}

export function islandAtlas(cemeteries:CemeterySummary[],world:WorldData|null,visitor:'male'|'female') {
  const mapButton=(id:IslandId|'public',label:string)=>{
    const cmd=id==='public'?'public':islandStages[id]
    return `<button type="button" class="atlas-pin atlas-${id}" data-cmd="${cmd}" aria-label="前往${label}"><span>${label}${icon('chevron')}</span></button>`
  }
  return `<div class="atlas-map" role="group" aria-label="PETOPIA 群岛导航地图">
    <img src="${sitePath('assets/island-guide/archipelago.webp')}" alt="" width="1040" height="562">
    ${ids.map(id=>mapButton(id,islands[id].name)).join('')}${mapButton('public','中央广场')}
  </div>
  <div class="atlas-section"><h3>主题纪念岛</h3><span>可用 / 总墓位</span></div>
  <div class="island-directory atlas-directory">${ids.map(id=>{
    const c=capacity(id,cemeteries,world),title=cemeteries.find(v=>v.id===id)?.name||islands[id].name
    return `<button type="button" data-cmd="${islandStages[id]}" class="island-choice atlas-row" aria-label="进入${esc(title)}${c?'，可用墓位 '+c.free+' 个，共 '+c.total+' 个':''}">
      <img src="${sitePath(`assets/${id}-view.webp`)}" alt="" width="55" height="43"><span><strong>${esc(title)}</strong><small lang="en">${islands[id].english}</small></span>
      <span class="atlas-count">${c?`<b>${c.free}</b><span> / ${c.total}</span>`:'待同步'}</span>${icon('chevron')}</button>`
  }).join('')}</div>
  <div class="atlas-foot"><button data-cmd="gate" type="button" class="atlas-gate">${icon('arch')} 广场入口 ${icon('arrow')}</button>
    <div class="visitor-switch"><a class="studio-link" href="${sitePath(`characters.html?figure=${visitor}`)}">访客造型室 ↗</a>${(['female','male'] as const).map(style=>`<button type="button" data-cmd="visitor-${style}" aria-pressed="${visitor===style}">${style==='female'?'女':'男'}</button>`).join('')}</div>
  </div>`
}

export function islandIntroduction(id:IslandId,all:CemeterySummary[],world:WorldData|null,webgl:boolean) {
  const island=islands[id],info=all.find(c=>c.id===id),current=world?.cemetery.id===id?world:null
  const stats=capacity(id,all,current),description=current?.cemetery.description||info?.description
  const scenes=webgl?landmarksFor(id):[]
  const illustrations=island.landmarks.map((name,i)=>{
    const target=scenes.find(scene=>scene.name===name)
    const image=`<img src="${sitePath(`assets/island-guide/${id}-${i+1}.webp`)}" alt="" loading="lazy">`
    if (!target) return `<figure>${image}<figcaption>${name}</figcaption></figure>`
    return `<button type="button" class="landmark-tile" data-cmd="landmark" data-id="${esc(target.id)}" aria-label="查看${name}近景">${image}<span>${name}${icon('upRight')}</span></button>`
  }).join('')
  const otherScenes=scenes.filter(scene=>!island.landmarks.includes(scene.name))
  return `<figure class="island-panorama"><img src="${sitePath(`assets/island-guide/${id}-banner.webp`)}" alt="${island.name}全景设计插画"></figure>
    ${description?`<p class="island-description">${esc(description)}</p>`:''}
    <section class="island-capacity" aria-label="墓园开放情况">
      <div class="capacity-title"><h3>墓园状态</h3><span>${stats?'开放参观':'资料同步中'}</span></div>
      <dl><div><dt>总墓位</dt><dd>${stats?.total??'—'}</dd></div><div><dt>已安放</dt><dd>${stats?.occupied??'—'}</dd></div><div><dt>可认领</dt><dd>${stats?.free??'—'}</dd></div></dl>
    </section>
    <div class="atlas-section"><h3>岛上风景</h3><span>设计图鉴</span></div>
    <div class="landmark-grid">${illustrations}</div>
    ${otherScenes.map(scene=>`<button type="button" class="landmark-extra" data-cmd="landmark" data-id="${esc(scene.id)}" aria-label="查看${esc(scene.name)}近景">${icon('pin')}${esc(scene.name)}${icon('upRight')}</button>`).join('')}
    <button type="button" class="primary-btn intro-enter" data-cmd="lawn">前往${current?esc(current.lawn.name):'园内草坪'} ${icon('arrow')}</button>
    <button type="button" class="panel-back" data-cmd="explore">${icon('back')} 群岛地图</button>`
}
