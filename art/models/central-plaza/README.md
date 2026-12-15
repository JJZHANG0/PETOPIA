# PETOPIA 中央广场

![中央广场实机全景](plaza-overview.jpg)

广场直径约 76 米，六栋店铺朝向内环。中央金爪浑仪喷泉由两层水池、四趾爪印、交叉金环和弧形花阶组成。广场沿北、西、东三个方向设置廊桥，分别通向云端花园岛、月光湖畔岛和奇趣城市岛。南面保留原有三跨拱门。

## 打开与编辑

用 Blender 打开 [中央广场总装](central-plaza.blend)。总装使用相对路径，复制或下载时请保留本目录中全部 `.blend` 文件。场景里的 59 个摆放实例引用 19 个独立模型。编辑单体文件后，在总装中重新加载链接库即可同步。网页读取同一份[摆放坐标](../../../src/world/plaza-layout.json)。

独立文件以米为单位。Blender 源文件使用 Z 轴向上，店铺正面朝 −Y。GLB 使用 Y 轴向上，店铺正面朝 +Z。广场地面与廊桥的原点取步行面高度，桥墩和岛体延伸至原点以下。木纹、织物和石材细纹随资产内嵌。新增 GLB 使用 Draco 几何压缩。

![从导出模型渲染的建筑图鉴](catalogue.jpg)

## 独立文件

| 资产 | Blender 源文件 | GLB | 宽 × 深 × 高（米） |
| --- | --- | --- | --- |
| 绒线裁缝铺 | [tailor-shop.blend](tailor-shop.blend) | [下载](../../../public/assets/central-plaza/tailor-shop.glb) | 6.50 × 5.29 × 6.21 |
| 薄荷提箱服装店 | [carrier-boutique.blend](carrier-boutique.blend) | [下载](../../../public/assets/central-plaza/carrier-boutique.glb) | 6.60 × 5.21 × 5.39 |
| 爪印配饰店 | [accessory-shop.blend](accessory-shop.blend) | [下载](../../../public/assets/central-plaza/accessory-shop.glb) | 6.58 × 5.29 × 5.72 |
| 宠物美容沙龙 | [grooming-salon.blend](grooming-salon.blend) | [下载](../../../public/assets/central-plaza/grooming-salon.glb) | 6.77 × 4.96 × 5.02 |
| 爪印咖啡馆及露台 | [paw-cafe.blend](paw-cafe.blend) | [下载](../../../public/assets/central-plaza/paw-cafe.glb) | 6.98 × 5.19 × 4.68 |
| 游客服务亭及坡道 | [visitor-kiosk.blend](visitor-kiosk.blend) | [下载](../../../public/assets/central-plaza/visitor-kiosk.glb) | 7.44 × 5.21 × 4.98 |
| 金爪浑仪喷泉、花境与台阶 | [paw-armillary.blend](paw-armillary.blend) | [下载](../../../public/assets/central-plaza/paw-armillary.glb) | 10.92 × 10.96 × 7.82 |
| 连岛廊桥 | [island-gallery.blend](island-gallery.blend) | [下载](../../../public/assets/central-plaza/island-gallery.glb) | 5.52 × 13.74 × 6.13 |
| 八角休憩亭 | [promenade-pavilion.blend](promenade-pavilion.blend) | [下载](../../../public/assets/central-plaza/promenade-pavilion.glb) | 6.97 × 6.97 × 5.79 |
| 睡莲池 | [water-garden.blend](water-garden.blend) | [下载](../../../public/assets/central-plaza/water-garden.glb) | 8.64 × 4.54 × 1.62 |
| 原有 PETOPIA 三跨拱门 | [petopia-triple-arch.blend](petopia-triple-arch.blend) | [下载](../petopia-triple-arch.glb) | 14.10 × 3.50 × 8.09 |
| 环形广场地面与围栏 | [plaza-court.blend](plaza-court.blend) | [下载](../../../public/assets/central-plaza/plaza-court.glb) | 76.36 × 76.36 × 4.57 |
| 花树与树池 | [flowering-tree.blend](flowering-tree.blend) | [下载](../../../public/assets/central-plaza/flowering-tree.glb) | 4.49 × 4.33 × 5.47 |
| 玫瑰花坛 | [rose-parterre.blend](rose-parterre.blend) | [下载](../../../public/assets/central-plaza/rose-parterre.glb) | 9.74 × 2.53 × 0.86 |
| 步道灯 | [promenade-lantern.blend](promenade-lantern.blend) | [下载](../../../public/assets/central-plaza/promenade-lantern.glb) | 0.56 × 0.56 × 3.09 |
| 园椅 | [garden-seat.blend](garden-seat.blend) | [下载](../../../public/assets/central-plaza/garden-seat.glb) | 2.22 × 0.85 × 1.13 |
| 云端花园岛路牌 | [cloud-waypost.blend](cloud-waypost.blend) | [下载](../../../public/assets/central-plaza/cloud-waypost.glb) | 2.37 × 0.96 × 2.54 |
| 月光湖畔岛路牌 | [moon-waypost.blend](moon-waypost.blend) | [下载](../../../public/assets/central-plaza/moon-waypost.glb) | 2.37 × 0.96 × 2.54 |
| 奇趣城市岛路牌 | [city-waypost.blend](city-waypost.blend) | [下载](../../../public/assets/central-plaza/city-waypost.glb) | 2.37 × 0.96 × 2.54 |

## 从建模脚本重建

使用 Blender 4.5 LTS 和 gltfpack 1.3。在仓库根目录运行以下命令。若 gltfpack 未加入 PATH，可用环境变量 `GLTFPACK` 指定其可执行文件。

```sh
blender -b --python-exit-code 1 -P scripts/art/plaza/export.py
```

更新某一家店时，可传入其文件名。例如，以下命令会重新创建咖啡馆的 Blender 文件和 GLB。手动在 Blender 中修改过的部件，请在运行生成脚本前另存。

```sh
blender -b --python-exit-code 1 -P scripts/art/plaza/export.py -- paw-cafe
```

[建模与导出脚本](../../../scripts/art/plaza/) · [网页模型目录](../../../public/assets/central-plaza/)
