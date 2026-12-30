import type { IconName } from './icons'

// 图集每行对应一家店，行内从左至右排列。
export const groups = [
  ['角色服装','绒线裁缝铺',[
    ['sweater','奶油毛衣','奶油色的麻花针织衫，袖口卷起一圈，刚好露出手腕。'],
    ['hoodie','云朵卫衣','蓝天色的连帽衫，蓬松的白云一路飘过胸前。'],
    ['overalls','格纹背带裤','细格纹配上宽肩带，口袋里藏得下一小把松果。'],
    ['coat','旅行外套','暖沙色短外套，适合在起风的傍晚沿着海岸散步。']]],
  ['宠物服装','薄荷提箱服装店',[
    ['mint-suit','薄荷宠衣','清凉的薄荷绿小背心，给四只小爪留足了活动空间。'],
    ['bear-pajamas','小熊睡衣','帽顶长着两只圆耳朵，蜷起来就像一头打盹的小熊。'],
    ['raincoat','柠檬雨衣','明亮的柠檬黄，在细雨里一眼就能认出小伙伴。'],
    ['cape','星空斗篷','深蓝披风缀满小星星，像把夜空轻轻搭在肩上。']]],
  ['时尚配饰','爪印配饰店',[
    ['hat','晴日草帽','细细的草编纹路透着光，宽帽檐遮住午后的太阳。'],
    ['glasses','圆框眼镜','两片圆圆的镜片，映着广场上来来往往的身影。'],
    ['bow','蝴蝶结','柔软的粉色缎带，打成一只轻盈的小蝴蝶。'],
    ['backpack','旅行背包','结实的小背包，装得下地图、点心和一路收集的纪念品。']]],
  ['美容用品','宠物美容沙龙',[
    ['comb','樱花梳','一把花瓣粉的小梳子，梳齿整齐，握柄圆润。'],
    ['bath','泡泡浴液','按一下泵头，绵密的泡泡就像一团团小云。'],
    ['towel','柔软毛巾','叠得整整齐齐的蓬松浴巾，带着晒过太阳的气息。'],
    ['care-kit','造型礼盒','用丝带系好的护理礼盒，留给值得打扮一番的日子。']]],
  ['餐饮点心','爪印咖啡馆',[
    ['cookie','爪印曲奇','烤得金黄的圆曲奇，中间印着一枚小爪印。'],
    ['cake','草莓蛋糕','松软的蛋糕夹着鲜奶油，顶上点缀一颗红草莓。'],
    ['cocoa','热可可','一杯冒着热气的可可，适合坐在露台慢慢喝。'],
    ['biscuit','宠物饼干','烤成小骨头形状的酥脆点心，专为毛孩子准备。']]],
  ['空间装饰','游客服务亭',[
    ['lamp','星光庭院灯','一颗星星落在灯架上，给归来的脚步留一盏暖光。'],
    ['roses','玫瑰花坛','层层绿叶托着盛开的玫瑰，围出一角小花园。'],
    ['bench','花园长椅','木质长椅上留着两个位置，可以一起坐着等日落。'],
    ['monument','云朵纪念碑','柔和的云朵轮廓，像记忆里那团熟悉的毛茸茸的身影。']]]
] as const


export const items = groups.flatMap(([category,shop,entries],row)=>entries.map(([id,name,description],col)=>({
  id,category,shop,name,description,row,col
})))
export type ItemId = typeof items[number]['id']

export const categories = {
  上衣:'shirt',套装:'overalls',外套:'coat',
  日常:'paw',睡衣:'moon',外出:'coat',
  头饰:'bow',眼镜:'glasses',背包:'bag',
  梳理:'comb',清洁:'drops',礼盒:'gift',
  甜点:'cake',饮品:'cup',宠食:'paw',
  灯具:'lamp',园艺:'leaf',摆设:'arch'
} as const satisfies Record<string,IconName>

export const storefronts:Record<string,{icon:IconName,intro:string}>={
  'tailor-shop':{icon:'thread',intro:'为每一次相遇，缝一件暖暖的新衣。'},
  'carrier-boutique':{icon:'paw',intro:'从午睡到散步，给小伙伴挑件合身的新衣。'},
  'accessory-shop':{icon:'bow',intro:'一顶草帽，一只小包，今天也一起出发吧。'},
  'grooming-salon':{icon:'comb',intro:'梳顺毛尖，把阳光的味道留在绒毛里。'},
  'paw-cafe':{icon:'cup',intro:'窗边有两个座位，留给你和小伙伴。'},
  'visitor-kiosk':{icon:'lamp',intro:'为花园选一盏灯，照亮回家的小路。'}
}

type Grade='普通'|'精良'|'稀有'|'史诗'
type Listing=[shop:string, section:keyof typeof categories, price:number, rarity:Grade]
const listings:Record<ItemId,Listing>={
  sweater:['tailor-shop','上衣',120,'普通'],
  hoodie:['tailor-shop','上衣',150,'精良'],
  overalls:['tailor-shop','套装',180,'稀有'],
  coat:['tailor-shop','外套',220,'史诗'],

  'mint-suit':['carrier-boutique','日常',100,'普通'],
  'bear-pajamas':['carrier-boutique','睡衣',130,'精良'],
  raincoat:['carrier-boutique','外出',160,'稀有'],
  cape:['carrier-boutique','外出',210,'史诗'],

  hat:['accessory-shop','头饰',80,'精良'],
  glasses:['accessory-shop','眼镜',110,'稀有'],
  bow:['accessory-shop','头饰',50,'普通'],
  backpack:['accessory-shop','背包',160,'史诗'],

  comb:['grooming-salon','梳理',70,'稀有'],
  bath:['grooming-salon','清洁',45,'精良'],
  towel:['grooming-salon','清洁',25,'普通'],
  'care-kit':['grooming-salon','礼盒',140,'史诗'],

  cookie:['paw-cafe','甜点',30,'普通'],
  cake:['paw-cafe','甜点',75,'史诗'],
  cocoa:['paw-cafe','饮品',40,'精良'],
  biscuit:['paw-cafe','宠食',55,'稀有'],

  lamp:['visitor-kiosk','灯具',180,'稀有'],
  roses:['visitor-kiosk','园艺',130,'精良'],
  bench:['visitor-kiosk','摆设',100,'普通'],
  monument:['visitor-kiosk','摆设',260,'史诗']
}

export const offers=items.map(({id})=>{
  const [shop,section,price]=listings[id]
  return {shop,id,price,section}
})
export function grade(id:ItemId) {
  const label=listings[id][3]
  return label ? `data-grade="${label}" title="稀有度 · ${label}"` : ''
}

// 手绘图集的边界按 400 × 600 坐标记录，避免相邻插画露边。
const bounds = [
  [7,14,101,101],[103,13,198,101],[205,12,292,101],[297,14,397,101],
  [6,110,98,199],[105,104,197,210],[202,104,293,207],[294,113,398,196],
  [2,218,104,298],[105,232,197,289],[201,220,294,302],[297,207,396,302],
  [6,305,99,407],[109,305,194,407],[197,321,294,400],[297,308,396,406],
  [8,414,95,493],[103,408,190,493],[202,409,293,495],[297,418,395,488],
  [10,496,93,595],[98,498,191,595],[192,510,295,589],[296,508,397,594]
]
export const art = (item:typeof items[number])=>{
  const [x,y,right,bottom] = bounds[item.row*4+item.col]
  const w=right-x, h=bottom-y
  return `<span class="bag-art" ${grade(item.id)}><i style="width:${w/1.15}%;aspect-ratio:${w}/${h};background-size:${40000/w}% ${60000/h}%;background-position:${100*x/(400-w)}% ${100*y/(600-h)}%"></i></span>`
}
