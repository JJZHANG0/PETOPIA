# PETOPIA 园区植被与光照

原有 26 款设计保存在 `design/flora-v3/`，其中绣球有蓝、紫、粉三种配色，共 28 个 GLB。保留原档、云端花园的摆放及 VisionKit 定稿登记。下表列出本轮使用的模型和便于观察的位置。新增模型位于 `public/assets/gardens/botanical/`，场景中的批次名称以 `Botanical / ` 开头。

| 编号 | 植物 | 模型节点 | 处理方式 | 观察位置 |
| --- | --- | --- | --- | --- |
| 01 | 樱花 | cherry | Meshy 重建，树干贴图与花瓣顶点色 | 广场入口两侧，外圈沿用原版 |
| 02 | 黄杨 | boxwood | 新增球形单株，保留方形绿篱 | 广场弧形花带、城市树下 |
| 03 | 龙柏 | juniper | 沿用 | 云端花园 |
| 04 | 青枫 | maple | 沿用 | 广场外圈树池 |
| 05 | 薰衣草 | lavender | 沿用 | 广场花坛、云端花园 |
| 06 | 玉兰 | magnolia | 沿用，增加北侧树位 | 广场北侧、云端花园 |
| 07 | 紫藤 | vine | 沿用 | 云端花园廊架 |
| 08 | 榉树 | zelkova | 依据 08 号枝干重做锯齿叶、树皮和分枝 | 广场东西两侧弧形草带 |
| 09 | 绣球 | blue、lilac、pink | 沿用三种颜色 | 广场喷泉、拱门及云端花园 |
| 10 | 垂柳 | willow | 启用原季节包中的模型 | 月光湖畔近岸及东岸 |
| 11 | 紫叶矾根 | heuchera | Meshy 重建，校正根茎中心 | 广场树下与长花坛 |
| 12 | 常绿阔叶树 | evergreen | 依据 12 号重做层叠树冠和橙金嫩叶 | 城市商街 |
| 13 | 落新妇 | astilbe | 重建叶脉和细花穗 | 广场弧形花带和长花坛 |
| 14 | 山茶 | camellia | 沿用 | 广场花坛 |
| 15 | 铁线蕨 | maidenhair | 近景新增弧形叶柄与扇叶 | 广场树下和花坛前排 |
| 16 | 美人蕉 | canna | Meshy 重建，保护薄叶的纹理边界 | 月光湖畔石岸水边 |
| 17 | 银杏 | ginkgo | 沿用 | 广场外圈树池 |
| 18 | 紫叶小檗 | barberry | 启用原季节包中的模型 | 环湖步道外沿 |
| 19 | 杜鹃 | azalea | 沿用 | 广场、云端花园 |
| 20 | 马醉木 | pieris | 保留枝位并优化钟形花串 | 城市阶梯花坛 |
| 21 | 金焰绣线菊 | spirea | 重建叶缘和小花序 | 广场与城市花坛 |
| 22 | 花叶六道木 | abelia | 重建金边叶和下垂花朵 | 广场与城市花坛 |
| 23 | 粉睡莲 | pink-lily | Meshy 重建，按浮叶标定水线 | 广场四座水池、月光湖畔 |
| 24 | 白睡莲 | white-lily | Meshy 重建，按浮叶标定水线 | 广场四座水池、月光湖畔 |
| 25 | 睡莲浮叶组 | pads | 四片带缺口的浮叶，保留水下叶柄 | 广场四座水池、月光湖畔 |
| 26 | 草坪模块 | grass | 新增近景草丛，保留原草皮和远景草簇 | 广场树下、云端花园 |

## 来源和尺寸

- 旧包的 `broadleaf` 与 12 号常绿阔叶树的顶点坐标相符。08 号榉树有独立网格。两个编号分别统计。
- 旧模型沿用 `cloud-isle/{flora,grove,meadow}.glb` 和 `gardens/seasonal.glb` 的原始比例。新增陆生植物高 1 个单位，水生植物的最大水平跨度为 1 个单位。实例统一缩放。水位基准为局部 Y=0，广场水面 Y=0.483，月光湖面 Y=0。
- 树池与草带位置见 `src/world/art/court-garden.ts`。弧形草带树干和行走碰撞共用 `src/world/plaza-map.ts` 的位置。其他种植点见 `src/world/art/moonlake.ts` 和 `src/world/art/city.ts`。模型按场景加载并按区域合批。
- 贴图、法线及顶点色保存在单个 GLB 内。叶缘使用透明度裁切的模型需保留原材质。Meshy 原始高模留在工作区外，游戏只加载优化版。新模型的审美与定稿状态待人工确认。

## 复建与校验

从项目根目录使用 Node.js 24。游戏运行无需重新生成模型。

```sh
node scripts/art/bake-evergreen.mjs
node scripts/art/bake-flowering-shrubs.mjs
node scripts/art/bake-lily-pads.mjs
node scripts/art/bake-round-boxwood.mjs
node scripts/art/bake-undergrowth.mjs
```

Meshy 原模以含内嵌贴图的 GLB 下载。优化脚本接收输入文件、输出文件和处理类别，转换贴图需 macOS sips 或 ImageMagick。樱花示例见下。

```sh
node scripts/art/optimize-botanical.mjs input.glb public/assets/gardens/botanical/cherry.glb blossom-tree
```

| Meshy 工作区名称 | 输出 | 类别 |
| --- | --- | --- |
| Blossom Heart Tree | cherry.glb | blossom-tree |
| Crimson Bells | heuchera.glb | shrub |
| Scarlet Canna Bloom | canna.glb | large-flower |
| Blushing Lotus on Lily Pads | pink-lily.glb | floating |
| Ivory Lotus Serenity | white-lily.glb | white-lily |

## 视角和天空

普通漫游最远 11.5，行走跟随 8，景点 18，纪念碑 6.5，纪念动作 3.4。草坪选位保留独立的高角度视图，上限 20.25。滚轮、双指、按钮和拖动共用相机约束。

各园区按设备本地时间读取时刻，随季节近似改变日出日落时间，无需访问地理位置。月亮与太阳轨迹按园区构图设计。天空、云层、星空、主光、雾、材质反射和广场灯光共享同一时钟。模拟时刻仅用于测试。

```sh
node scripts/botanical-browser-test.mjs --screenshots
node scripts/camera-browser-checks.mjs
node scripts/sky-browser-test.mjs --screenshots
node tools/visionkit/shared/test.mjs
pnpm test
pnpm build && pnpm test:browser
pnpm build:pages && pnpm test:pages
```

浏览器专项测试使用本机 Chrome，截图保存在系统临时目录。植物测试按实际加载的场景实例检查种类、颜色、贴图、变换和水位。天空测试在四个季节逐分钟验证连续性，并在不同场景检查日间、黄昏和夜间画面。
