import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright-core'

// Only the test server exposes the live character for repeatable positioning.
const server=await createServer({mode:'pages',server:{port:5319},plugins:[{
  name:'shop-test-position',enforce:'pre',
  transform(code,id){
    if(id.endsWith('/world/viewer.ts')) return code.replace('party.stage(stage, island)','party.stage(stage, island); window.testPlayer=party.position; window.testFly=fly; window.testParty=party; window.testCamera=camera')
  }
}]})
let browser
try {
  await server.listen()
  browser=await chromium.launch(process.env.PETOPIA_BROWSER ? {executablePath:process.env.PETOPIA_BROWSER} : {channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1080,height:680}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(25000)
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'commit'})
  await page.waitForFunction(()=>window.testPlayer && !document.querySelector('#app').inert)
  await page.waitForSelector('#boot-screen',{state:'detached'})
  const doors=await page.evaluate(async()=>{
    const {entrances,nearestShop}=await import('/PETOPIA/src/world/shop-trigger.ts')
    const {plazaFloor}=await import('/PETOPIA/src/world/plaza-map.ts')
    for(const d of entrances){
      for(let i=0;i<=22;i++){
        const x=d.x+i*d.nx/10,z=d.z+i*d.nz/10
        if(plazaFloor(x,z)===null || (nearestShop({x,z})===d)!==(i<=20))throw Error(d.name+' approach '+i)
      }
      if(nearestShop({x:d.x-6*d.nx,z:d.z-6*d.nz}))throw Error(d.name+' rear')
    }
    return entrances
  })
  assert.equal(doors.length,6)
  const hint=page.locator('.shop-hint')
  const move=async(d,t)=>page.evaluate(({d,t})=>window.testPlayer.set(d.x+d.nx*t,.018,d.z+d.nz*t),{d,t})
  const hidden=()=>hint.waitFor({state:'hidden'})
  const shown=()=>hint.waitFor({state:'visible'})
  const inside=page.locator('.shop-visit[open][data-phase=inside]')
  const checkFree=()=>page.evaluate(()=>window.testCamera.controls.enabled && !document.querySelector('dialog[open]'))
  await move(doors[0],.95);await shown()
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.testParty.pose()?.gait==='Walk')
  await page.keyboard.press('Escape');await shown()
  assert(await checkFree())
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.testParty.airborne)
  await page.keyboard.press('e')
  await shown()
  assert(await checkFree())
  let balance=3000
  const colors=new Map()
  const catalog=await page.evaluate(async()=>{
    const {items,offers}=await import('/PETOPIA/src/item-catalog.ts')
    return items.map(item=>({...item,offer:offers.find(o=>o.id===item.id)}))
  })
  assert.equal(new Set(catalog.map(i=>i.id)).size,24)
  for(const d of doors){
    await move(d,2.2);await hidden()
    await move(d,d.radius-1e-6);await shown()
    assert.equal(await hint.locator('strong').textContent(),d.name)
    assert.match(await hint.textContent(),/E - 进入商店/)
    await page.evaluate(d=>{
      const start=performance.now()
      window.arrival=null
      function measure(){
        const p=window.testPlayer
        if(Math.hypot(p.x-d.x,p.z-d.z)<.01) window.arrival=performance.now()-start
        else requestAnimationFrame(measure)
      }
      requestAnimationFrame(measure)
    },d)
    await page.keyboard.press('e')
    await page.keyboard.press('e')
    await page.keyboard.down('w')
    await page.waitForFunction(()=>window.testParty.pose()?.gait==='Run')
    await inside.waitFor()
    assert.equal(await inside.locator('kbd').evaluate(el=>getComputedStyle(el).fontWeight),'700')
    console.log(d.name,'arrival ms',await page.evaluate(()=>window.arrival))
    assert.equal(await inside.locator('h2').textContent(),d.name)
    await page.keyboard.press('b')
    await page.keyboard.press('Space')
    await page.keyboard.press('Shift+f')
    await page.keyboard.press('e')
    await page.keyboard.up('w')
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert.equal(await page.locator('dialog[open]').count(),1)
    assert(await page.evaluate(()=>!window.testCamera.controls.enabled && !window.testFly.lens))
    const pose=await page.evaluate(()=>window.testParty.pose())
    assert(Math.hypot(pose.x-d.x,pose.z-d.z)<.01)
    assert(Math.sin(pose.yaw)*d.nx+Math.cos(pose.yaw)*d.nz>.99)
    assert.equal(pose.gait,'Idle')
    const stock=catalog.filter(i=>i.shop===d.name)
    assert.equal(stock.length,4)
    assert(stock.every(i=>i.offer.shop===d.asset))
    const sections=[...new Set(stock.map(i=>i.offer.section))]
    assert.equal(sections.length,3)
    const tabs=inside.locator('.counter-tabs button')
    assert.deepEqual(await tabs.allTextContents(),['全部',...sections])
    const products=inside.locator('.counter-stock button:visible')
    const grades=new Set()
    for(const item of stock) {
      const card=products.filter({hasText:item.name})
      const style=await card.evaluate(el=>({
        grade:el.querySelector('.bag-art').dataset.grade,
        rim:getComputedStyle(el).borderColor,fill:getComputedStyle(el).backgroundImage
      }))
      assert.notEqual(style.fill,'none')
      grades.add(style.grade)
      if(colors.has(style.grade)) assert.deepEqual(style,colors.get(style.grade))
      colors.set(style.grade,style)
      item.style=style
    }
    assert.equal(grades.size,4)
    if(process.env.SHOP_CAPTURE) await inside.screenshot({path:'.qa-rail/'+d.asset+'.png',animations:'disabled'})
    for(const section of sections){
      await tabs.filter({hasText:section}).click()
      const group=stock.filter(i=>i.offer.section===section)
      assert.deepEqual(await products.locator('strong').allTextContents(),group.map(i=>i.name))
      for(const item of group){
        await products.filter({hasText:item.name}).click()
        assert.equal(await inside.locator('.counter-info p').textContent(),item.description)
        assert.equal(await inside.locator('.counter-preview .bag-art').getAttribute('data-grade'),item.style.grade)
        assert((await inside.locator('.counter-buy').textContent()).includes(item.offer.price+' 金币'))
      }
    }
    await tabs.first().click()
    if(d===doors[0]) {
      assert.equal(await inside.locator('.counter-stock button').count(),4)
      const cards=inside.locator('.counter-stock button:visible')
      const tab=name=>inside.locator('.counter-tabs').getByText(name,{exact:true}).click()
      const checkLayout=async(width,height)=>{
        await page.setViewportSize({width,height})
        assert(await inside.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        if(process.env.SHOP_CAPTURE) await inside.screenshot({path:'.qa-rail/shop-'+width+'.png',animations:'disabled'})
      }
      const rims=await cards.evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).borderColor))
      assert.equal(new Set(rims).size,4)
      assert.equal(await inside.locator('.item-grade').count(),0)
      await checkLayout(1080,680)
      await checkLayout(390,844)
      await tab('上衣')
      assert.equal(await cards.count(),2)
      await cards.nth(1).click()
      assert.match(await inside.locator('.counter-info').textContent(),/云朵卫衣/)
      await inside.locator('[aria-label="增加数量"]').click()
      assert.match(await inside.locator('.counter-buy').textContent(),/300 金币/)
      assert.equal(await inside.locator('.counter-preview').evaluate(n=>getComputedStyle(n).borderColor),rims[1])
      await tab('套装')
      assert.equal(await cards.count(),1)
      assert.match(await inside.locator('.counter-info').textContent(),/格纹背带裤/)
      assert.equal(await inside.locator('output').textContent(),'1')
      await tab('外套')
      assert.match(await inside.locator('.counter-info').textContent(),/旅行外套/)
      await tab('全部')
      await page.setViewportSize({width:1080,height:680})
      await page.mouse.click(2,2)
      assert(await inside.isVisible())
      for(let n=0;n<5;n++) await inside.locator('[aria-label="增加数量"]').click()
      await inside.locator('.counter-buy').dblclick()
      assert.match(await inside.locator('.counter-balance').textContent(),/2,280/)
      assert.match(await inside.locator('.counter-owned').textContent(),/9 件/)
      await inside.getByRole('button',{name:'离开商店'}).click()
      await page.keyboard.press('b')
      await page.waitForSelector('.bag-main[open]')
      assert.match(await page.locator('.bag-wallet').textContent(),/2280.*25 \/ 48/)
      assert.equal(await page.locator('.bag-tabs button').count(),7)
      await page.locator('.bag-tabs button').nth(1).click()
      assert.deepEqual(await page.locator('.bag-quantity').allTextContents(),['×8','×1','×3','×3','×3'])
      const bagRims=await page.locator('.bag-grid button').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).borderColor))
      assert.deepEqual(bagRims,[rims[0],...rims])
      if(process.env.SHOP_CAPTURE) await page.locator('.bag-main').screenshot({path:'.qa-rail/shop-bag.png'})
      await page.locator('.bag-grid button').nth(1).click()
      assert.match(await page.locator('.bag-count').textContent(),/持有 9 件.*本格 1 \/ 8/)
      await page.keyboard.press('Escape')
      await page.keyboard.press('b')
      console.log('PASS purchase, double click, wallet, stacks, detail')
    }
    else {
      balance-=stock[0].offer.price
      await inside.locator('.counter-buy').click()
      assert.equal(await inside.locator('.counter-balance strong').textContent(),balance.toLocaleString('zh-CN'))
      assert.match(await inside.locator('.counter-owned').textContent(),/4 件/)
      await page.keyboard.press('Escape')
      await page.keyboard.press('b')
      await page.locator('.bag-tabs button').getByText(stock[0].category,{exact:true}).click()
      assert.deepEqual(await page.locator('.bag-quantity').allTextContents(),['×4','×3','×3','×3'])
      assert.deepEqual(await page.locator('.bag-grid button').evaluateAll(nodes=>nodes.map(el=>({
        grade:el.querySelector('.bag-art').dataset.grade,
        rim:getComputedStyle(el).borderColor,fill:getComputedStyle(el).backgroundImage
      }))),stock.map(i=>i.style))
      await page.keyboard.press('b')
    }
    if(d===doors[0]) balance-=720
    await shown()
    assert(await checkFree())
    console.log(d.name,'PASS walk, facing, lock, exit')
  }
  await page.keyboard.press('b')
  await page.waitForSelector('dialog.bag[open]');await hidden()
  await page.keyboard.press('e')
  assert.equal(await page.locator('.shop-visit[open]').count(),0)
  await page.keyboard.press('b');await shown()
  await page.keyboard.press('Shift+f')
  await page.waitForSelector('#world[data-free-camera]');await hidden()
  const height=await page.evaluate(()=>window.testFly.lens.position.y)
  await page.keyboard.down('e')
  try {await page.waitForFunction(y=>window.testFly.lens.position.y>y,height)}
  finally {await page.keyboard.up('e')}
  await page.keyboard.press('Shift+f');await shown()
  await page.keyboard.down('a')
  try {await hidden()} finally {await page.keyboard.up('a')}
  await move(doors[0],.5);await shown()
  await page.keyboard.press('e');await inside.waitFor()
  await page.evaluate(()=>location.hash='#/cemetery')
  await inside.waitFor({state:'hidden'})
  assert(await checkFree())
  await hidden()
  await page.evaluate(()=>location.hash='#/public')
  await page.reload({waitUntil:'commit'})
  await page.waitForFunction(()=>window.testPlayer && !document.querySelector('#app').inert)
  await page.keyboard.press('b')
  await page.waitForSelector('.bag-main[open]')
  assert.equal(balance,1820)
  assert.match(await page.locator('.bag-wallet').textContent(),/1820.*25 \/ 48/)
  assert.deepEqual(await page.evaluate(async()=>{
    const {purchase,inventory}=await import('/PETOPIA/src/inventory.ts')
    const key='petopia-demo-inventory-v1'
    const buy=n=>purchase('tailor-shop','sweater',n)
    const rejected=fn=>{
      const before=localStorage.getItem(key)
      const msg=fn()
      if(before!==localStorage.getItem(key)) throw Error('rejected purchase changed state')
      return msg
    }
    const result=[rejected(()=>buy(0)),rejected(()=>buy(1.5)),rejected(()=>buy(20)),
      rejected(()=>purchase('paw-cafe','sweater',1))]
    const data=inventory()
    for(const id in data.counts) data.counts[id]=9
    localStorage.setItem(key,JSON.stringify(data))
    result.push(rejected(()=>buy(8)),buy(7),inventory().counts.sweater)
    const write=Storage.prototype.setItem
    try {
      Storage.prototype.setItem=()=>{throw Error('storage full')}
      result.push(rejected(()=>purchase('tailor-shop','coat',1)))
    } finally {Storage.prototype.setItem=write}
    return result
  }),['请输入正整数','请输入正整数','金币不足','该商品不可购买','背包空间不足',null,16,'保存失败，未扣款'])
  page.once('dialog',dialog=>dialog.accept())
  await page.locator('.bag-wallet button').click()
  assert.match(await page.locator('.bag-wallet').textContent(),/3000.*24 \/ 48/)
  console.log('PASS reload, failure rollback, full bag, demo reset')
  assert.deepEqual(errors,[])
  console.log('PASS bag, free camera, walking, travel')
} finally {
  await browser?.close()
  await server.close()
}
