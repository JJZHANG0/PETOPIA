import {art,categories,items,offers,storefronts} from './item-catalog'
import {inventory,purchase,spaceFor} from './inventory'
import {icon} from './icons'

export function renderCounter(host:HTMLElement,shop:string) {
  const stock=offers.filter(o=>o.shop===shop).map(o=>({...o,item:items.find(i=>i.id===o.id)!}))
  const store=storefronts[shop]
  if(!store || !stock.length) {
    host.innerHTML='<p>商品正在准备中</p>'
    return false
  }
  host.innerHTML=`
    <div class="counter-intro">${icon(store.icon)}${store.intro}</div>
    <div class="counter-balance">${icon('coin')}<strong></strong> 金币</div>
    <div class="counter-body">
      <nav class="counter-tabs" aria-label="商品分类"></nav>
      <section class="counter-stock" aria-label="商品列表"></section>
      <section class="counter-detail" aria-label="商品详情">
        <div class="counter-preview"></div>
        <div class="counter-info"></div>
        <div class="counter-order">购买数量
          <button aria-label="减少数量">${icon('minus')}</button><output></output><button aria-label="增加数量">${icon('plus')}</button>
        </div>
        <button class="counter-buy"></button>
        <div class="counter-note" role="status"></div>
      </section>
    </div>`
  const get=(selector:string)=>host.querySelector<HTMLElement>(selector)!
  const grid=get('.counter-stock')
  const tabs=get('.counter-tabs')
  const [minus,plus,buy]=host.querySelectorAll<HTMLButtonElement>('.counter-detail button')
  let selected=stock[0], qty=1, busy=false
  const cards=stock.map(offer=>{
    const card=document.createElement('button')
    card.innerHTML=art(offer.item)+'<strong>'+offer.item.name+'</strong><small>'+icon('coin')+offer.price+' 金币</small>'
    card.onclick=()=>select(offer)
    grid.append(card)
    return card
  })
  function select(offer:typeof selected) {
    selected=offer
    qty=1
    cards.forEach((card,i)=>card.setAttribute('aria-pressed',String(stock[i]===offer)))
    get('.counter-preview').innerHTML=art(offer.item)
    get('.counter-info').innerHTML=`<h3>${offer.item.name}</h3>
      <p>${offer.item.description}</p>
      <div>${icon('coin')}单价 ${offer.price} 金币 <span class="counter-owned"></span></div>`
    refresh()
  }
  const sections=['全部',...new Set(stock.map(o=>o.section))] as const
  for(const section of sections) {
    const tab=document.createElement('button')
    tab.innerHTML=icon(section==='全部'?'grid':categories[section])+section
    tab.onclick=()=>{
      for(const t of tabs.children) t.setAttribute('aria-pressed',String(t===tab))
      cards.forEach((card,i)=>card.hidden=section!=='全部' && stock[i].section!==section)
      grid.scrollTop=grid.scrollLeft=0
      select(stock[cards.findIndex(c=>!c.hidden)])
    }
    tabs.append(tab)
  }
  function refresh(message='') {
    const data=inventory()
    const room=spaceFor(data,selected.id)
    const affordable=Math.floor(data.coins/selected.price)
    const limit=Math.min(room,affordable)
    get('.counter-balance strong').textContent=data.coins.toLocaleString('zh-CN')
    get('.counter-owned').textContent='已拥有 '+data.counts[selected.id]+' 件'
    get('output').textContent=String(qty)
    minus.disabled=qty<=1
    plus.disabled=qty>=limit
    buy.disabled=busy || qty>limit
    buy.innerHTML='确认购买 <span>'+icon('coin')+qty*selected.price+' 金币</span>'
    get('.counter-note').textContent=message || (qty>limit ? (room<qty?'背包空间不足':'金币不足') :
      qty===limit ? (room<=affordable?'已达背包容量上限':'已达可购买上限') : '')
  }
  minus.onclick=()=>{qty--;refresh()}
  plus.onclick=()=>{qty++;refresh()}
  buy.onclick=()=>{
    if(busy || buy.disabled) return
    busy=true
    const error=purchase(shop,selected.id,qty)
    const message=error ?? '已放入背包 · '+selected.item.name+' × '+qty
    if(!error) qty=1
    refresh(message)
    window.setTimeout(()=>{busy=false;if(host.contains(buy)) refresh(get('.counter-note').textContent || '')},600)
  }
  tabs.querySelector('button')!.click()
  return true
}
