import { icon } from './icons'
import './bag.css'

// 图集每行对应一家店，行内从左至右排列。
const groups = [
  ['角色服装','绒线裁缝铺',[
    ['奶油毛衣','奶油色的麻花针织衫，袖口卷起一圈，刚好露出手腕。'],
    ['云朵卫衣','蓝天色的连帽衫，蓬松的白云一路飘过胸前。'],
    ['格纹背带裤','细格纹配上宽肩带，口袋里藏得下一小把松果。'],
    ['旅行外套','暖沙色短外套，适合在起风的傍晚沿着海岸散步。']]],
  ['宠物服装','薄荷提箱服装店',[
    ['薄荷宠衣','清凉的薄荷绿小背心，给四只小爪留足了活动空间。'],
    ['小熊睡衣','帽顶长着两只圆耳朵，蜷起来就像一头打盹的小熊。'],
    ['柠檬雨衣','明亮的柠檬黄，在细雨里一眼就能认出小伙伴。'],
    ['星空斗篷','深蓝披风缀满小星星，像把夜空轻轻搭在肩上。']]],
  ['时尚配饰','爪印配饰店',[
    ['晴日草帽','细细的草编纹路透着光，宽帽檐遮住午后的太阳。'],
    ['圆框眼镜','两片圆圆的镜片，映着广场上来来往往的身影。'],
    ['蝴蝶结','柔软的粉色缎带，打成一只轻盈的小蝴蝶。'],
    ['旅行背包','结实的小背包，装得下地图、点心和一路收集的纪念品。']]],
  ['美容用品','宠物美容沙龙',[
    ['樱花梳','一把花瓣粉的小梳子，梳齿整齐，握柄圆润。'],
    ['泡泡浴液','按一下泵头，绵密的泡泡就像一团团小云。'],
    ['柔软毛巾','叠得整整齐齐的蓬松浴巾，带着晒过太阳的气息。'],
    ['造型礼盒','用丝带系好的护理礼盒，留给值得打扮一番的日子。']]],
  ['餐饮点心','爪印咖啡馆',[
    ['爪印曲奇','烤得金黄的圆曲奇，中间印着一枚小爪印。'],
    ['草莓蛋糕','松软的蛋糕夹着鲜奶油，顶上点缀一颗红草莓。'],
    ['热可可','一杯冒着热气的可可，适合坐在露台慢慢喝。'],
    ['宠物饼干','烤成小骨头形状的酥脆点心，专为毛孩子准备。']]],
  ['空间装饰','游客服务亭',[
    ['星光庭院灯','一颗星星落在灯架上，给归来的脚步留一盏暖光。'],
    ['玫瑰花坛','层层绿叶托着盛开的玫瑰，围出一角小花园。'],
    ['花园长椅','木质长椅上留着两个位置，可以一起坐着等日落。'],
    ['云朵纪念碑','柔和的云朵轮廓，像记忆里那团熟悉的毛茸茸的身影。']]]
] as const

export const stackLimit = 8
export function stacks(total:number) {
  return Array.from({length:Math.ceil(total/stackLimit)}, (_,i)=>Math.min(stackLimit,total-i*stackLimit))
}

export function mountBag(trigger:HTMLElement) {
  const items = groups.flatMap(([category,shop,entries],row)=>entries.map(([name,description],col)=>({
    category,shop,name,description,total:3,row,col
  })))
  const slots = items.flatMap(item=>stacks(item.total).map(count=>({item,count})))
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
  // 手绘图集的边界按 400 × 600 坐标记录，避免相邻插画露边。
  const bounds = [
    [7,14,101,101],[103,13,198,101],[205,12,292,101],[297,14,397,101],
    [6,110,98,199],[105,104,197,210],[202,104,293,207],[294,113,398,196],
    [2,218,104,298],[105,232,197,289],[201,220,294,302],[297,207,396,302],
    [6,305,99,407],[109,305,194,407],[197,321,294,400],[297,308,396,406],
    [8,414,95,493],[103,408,190,493],[202,409,293,495],[297,418,395,488],
    [10,496,93,595],[98,498,191,595],[192,510,295,589],[296,508,397,594]
  ]
  const art = (item:typeof items[number])=>{
    const [x,y,right,bottom] = bounds[item.row*4+item.col]
    const w=right-x, h=bottom-y
    return `<span class="bag-art"><i style="width:${w/1.15}%;aspect-ratio:${w}/${h};background-size:${40000/w}% ${60000/h}%;background-position:${100*x/(400-w)}% ${100*y/(600-h)}%"></i></span>`
  }
  bag.innerHTML = `<div class="bag-paper">
    <div class="bag-head">${icon('bag')}<h2 id="bag-main-title">我的背包</h2>
    <small>${items.length} 种 · ${items.reduce((n,i)=>n+i.total,0)} 件</small>${close}</div>
    <div class="bag-tabs">${['全部',...groups.map(g=>g[0])].map(t=>`<button>${t}</button>`).join('')}</div>
    <div class="bag-grid"></div></div>`
  const grid = bag.querySelector<HTMLElement>('.bag-grid')!
  const tabs = bag.querySelectorAll<HTMLButtonElement>('.bag-tabs button')
  function filter(index:number) {
    tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(i===index)))
    grid.replaceChildren()
    slots.forEach(({item,count})=>{
      if(index && item.row!==index-1) return
      const card = document.createElement('button')
      card.innerHTML = `<span class="bag-thumb">${art(item)}<span class="bag-quantity">×${item.total}</span></span>${item.name}`
      card.onclick = ()=>{
        detail.innerHTML = `<div class="bag-paper">${close}${art(item)}
          <div><small>${item.category} · ${item.shop}</small>
          <h2 id="bag-detail-title">${item.name}</h2><p>${item.description}</p>
          <div class="bag-count">持有 ${item.total} 件<span>本格 ${count} / ${stackLimit}</span></div></div></div>`
        detail.showModal()
      }
      grid.append(card)
    })
    grid.scrollTop = 0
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
