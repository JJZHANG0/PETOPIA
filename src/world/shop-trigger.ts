import { plazaLayout } from './plaza-map'

// Local X follows the model's door (or the visitor counter). Local +Z faces
// the street. Stop just outside the corresponding plazaFloor collision box.
const shops = [
  {asset:'tailor-shop', name:'绒线裁缝铺', u:2.07, v:2.9, radius:2},
  {asset:'accessory-shop', name:'爪印配饰店', u:2.07, v:2.9, radius:2},
  {asset:'grooming-salon', name:'宠物美容沙龙', u:2.06, v:2.9, radius:2},
  {asset:'carrier-boutique', name:'薄荷提箱服装店', u:0, v:2.9, radius:2},
  {asset:'paw-cafe', name:'爪印咖啡馆', u:1.52, v:2.85, radius:2},
  {asset:'visitor-kiosk', name:'游客服务亭', u:-.64, v:2.7, radius:2},
]

export const entrances = shops.flatMap(shop => {
  const p = plazaLayout.find(entry => entry.asset === shop.asset)
  if (!p) return []
  return [{...shop, x:p.x + shop.u*p.cos + shop.v*p.sin,
    z:p.z - shop.u*p.sin + shop.v*p.cos, nx:p.sin, nz:p.cos}]
})

export function nearestShop({x,z}:{x:number,z:number}) {
  let nearest: typeof entrances[number] | undefined
  let best = Infinity
  for (const door of entrances) {
    const dx=x-door.x, dz=z-door.z
    const distance=dx*dx+dz*dz
    if (distance>door.radius**2 || distance>=best) continue
    if (dx*door.nx+dz*door.nz < -.12) continue
    nearest=door
    best=distance
  }
  return nearest
}

export function mountShopHint(canvas:HTMLCanvasElement) {
  const hint=document.createElement('div')
  hint.className='shop-hint'
  hint.hidden=true
  hint.setAttribute('role','status')
  hint.innerHTML='<strong></strong><span><kbd>E</kbd> - 进入商店</span>'
  canvas.after(hint)
  let current:ReturnType<typeof nearestShop>
  return {
    update(position?:{x:number,z:number}) {
      const next=position && nearestShop(position)
      if (current===next) return
      current=next
      hint.hidden=!next
      if (next) hint.querySelector('strong')!.textContent=next.name
    },
    dispose() { hint.remove() }
  }
}
