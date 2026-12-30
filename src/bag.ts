import { icon } from './icons'
import './bag.css'

import {groups,items,art} from './item-catalog'
import {inventory,stackLimit,stacks,capacity,resetDemo} from './inventory'

export function mountBag(trigger:HTMLElement) {
  const dialog = (label:string) => {
    const el = document.createElement('dialog')
    el.className = 'bag '+label
    el.setAttribute('aria-labelledby',label+'-title')
    el.addEventListener('keydown',e=>e.stopPropagation())
    el.onclick = e=>{
      if(e.target===el || (e.target as Element).closest('.bag-close')) el.close()
    }
    document.body.append(el)
    return el
  }
  const bag = dialog('bag-main')
  const detail = dialog('bag-detail')
  const close = '<button class="bag-close" aria-label="关闭">'+icon('close')+'</button>'
  bag.innerHTML = `<div class="bag-paper">
    <div class="bag-head">${icon('bag')}<h2 id="bag-main-title">我的背包</h2>
    <small></small>${close}</div>
    <div class="bag-wallet"><strong></strong><button>重置演示数据</button></div>
    <div class="bag-tabs">${['全部',...groups.map(g=>g[0])].map(t=>`<button>${t}</button>`).join('')}</div>
    <div class="bag-grid"></div></div>`
  const grid = bag.querySelector<HTMLElement>('.bag-grid')!
  const tabs = bag.querySelectorAll<HTMLButtonElement>('.bag-tabs button')
  function filter(index:number) {
    const {coins,counts}=inventory()
    const slots=items.flatMap(item=>stacks(counts[item.id]).map(count=>({item,count})))
    bag.querySelector('small')!.textContent=items.filter(i=>counts[i.id]).length+' 种 · '+slots.reduce((sum,s)=>sum+s.count,0)+' 件'
    bag.querySelector('.bag-wallet strong')!.textContent=coins+' 金币 · '+slots.length+' / '+capacity+' 格'
    tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(i===index)))
    grid.replaceChildren()
    slots.forEach(({item,count})=>{
      if(index && item.row!==index-1) return
      const card = document.createElement('button')
      card.innerHTML = `<span class="bag-thumb">${art(item)}<span class="bag-quantity">×${count}</span></span>${item.name}`
      card.onclick = ()=>{
        detail.innerHTML = `<div class="bag-paper">${close}${art(item)}
          <div><small>${item.category} · ${item.shop}</small>
          <h2 id="bag-detail-title">${item.name}</h2><p>${item.description}</p>
          <div class="bag-count">持有 ${counts[item.id]} 件<span>本格 ${count} / ${stackLimit}</span></div></div></div>`
        detail.showModal()
      }
      grid.append(card)
    })
    grid.scrollTop = 0
  }
  bag.querySelector<HTMLButtonElement>('.bag-wallet button')!.onclick=()=>{
    if(!confirm('重置本浏览器的演示金币和背包？购买记录将清空，恢复 3000 金币、每种物品 3 件。')) return
    if(resetDemo()) filter(0)
    else alert('无法保存，请检查浏览器存储设置。')
  }
  tabs.forEach((t,i)=>t.onclick=()=>filter(i))
  function toggleBag(event:KeyboardEvent) {
    if(event.key.toLowerCase()!=='b' || event.repeat || event.defaultPrevented ||
       event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
       trigger.closest('[inert]') || !trigger.isConnected) return
    const target=event.target
    if(target instanceof HTMLElement && (target.isContentEditable ||
       target.closest('input,textarea,select,[role="textbox"]'))) return
    if(!bag.open && document.querySelector('dialog[open]')) return
    event.preventDefault()
    if(bag.open) bag.close()
    else trigger.click()
  }
  document.addEventListener('keydown',toggleBag)
  // Dialog keyboard events stay inside the modal.
  bag.addEventListener('keydown',toggleBag)
  trigger.onclick=()=>{filter(0);bag.showModal()}
}
