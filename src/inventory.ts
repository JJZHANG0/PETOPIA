import {items,offers,type ItemId} from './item-catalog'

export const stackLimit=8
export const capacity=48
const key='petopia-demo-inventory-v1'
type Data={coins:number,counts:Record<ItemId,number>}

export function stacks(total:number) {
  return Array.from({length:Math.ceil(total/stackLimit)}, (_,i)=>Math.min(stackLimit,total-i*stackLimit))
}

function initial():Data {
  return {coins:3000,counts:Object.fromEntries(items.map(i=>[i.id,3])) as Data['counts']}
}
function used(data:Data) {
  return items.reduce((sum,i)=>sum+Math.ceil(data.counts[i.id]/stackLimit),0)
}
export function spaceFor(data:Data,id:ItemId) {
  const count=data.counts[id]
  return (capacity-used(data)+Math.ceil(count/stackLimit))*stackLimit-count
}

function read():Data|null {
  try {
    const raw=localStorage.getItem(key)
    if(raw===null) return initial()
    const data:Data=JSON.parse(raw)
    if(!Number.isSafeInteger(data.coins) || data.coins<0) return null
    for(const {id} of items) {
      if(!Number.isSafeInteger(data.counts[id]) || data.counts[id]<0) return null
    }
    return used(data)<=capacity ? data : null
  } catch { return null }
}
export function inventory() { return read() ?? initial() }

// Keep balance and items in one record so a failed write changes neither.
function save(data:Data) {
  try { localStorage.setItem(key,JSON.stringify(data)); return true }
  catch { return false }
}
export function resetDemo() { return save(initial()) }

export function purchase(shop:string,id:ItemId,qty:number) {
  const offer=offers.find(o=>o.shop===shop && o.id===id)
  if(!offer) return '该商品不可购买'
  if(!Number.isSafeInteger(qty) || qty<1) return '请输入正整数'
  const data=read()
  if(!data) return '无法读取演示存档，请检查浏览器存储或重置演示数据'
  const cost=offer.price*qty
  if(!Number.isSafeInteger(cost) || cost>data.coins) return '金币不足'
  if(qty>spaceFor(data,id)) return '背包空间不足'
  data.counts[id]+=qty
  data.coins-=cost
  return save(data) ? null : '保存失败，未扣款'
}
