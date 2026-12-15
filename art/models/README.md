# PETOPIA 单体模型

六份 GLB 均采用 glTF 2.0，贴图内嵌，按米建模，Y 轴向上。可将任一文件单独导入 Blender。新版中央广场直接载入三跨拱门 GLB。广场总装、店铺、设施和园林单体见[中央广场模型目录](central-plaza/README.md)。

| 文件 | 内容 | 宽 × 高 × 深（米） | 原点及朝向 | 内嵌贴图数 |
| --- | --- | --- | --- | ---: |
| [golden-paw-fountain.glb](golden-paw-fountain.glb) | 金爪浑仪、交叉轨道、爪印、PETOPIA 基座、喷泉和台阶花境 | 12.508 × 7.895 × 12.508 | 地面上的中心轴，字标朝 +Z | 4 |
| [petopia-triple-arch.glb](petopia-triple-arch.glb) | 三跨拱门、嵌石、爪印与字牌 | 14.105 × 8.086 × 3.332 | 主门洞下方地面中心，入园立面朝 +Z | 1 |
| [cloud-garden-rotunda.glb](cloud-garden-rotunda.glb) | 云端岛主圆亭、五层台阶、柱廊、穹顶与顶饰 | 8.940 × 11.590 × 8.940 | 最底台阶的地面中心 | 1 |
| [city-animal-fountain.glb](city-animal-fountain.glb) | 金毛、白猫、垂耳兔、刺猬、金环与小鸟、水池和花境 | 6.886 × 5.228 × 6.860 | 水池底部中心，组雕朝 +Z | 8 |
| [moonlake-rowboat.glb](moonlake-rowboat.glb) | 月光湖叠板木船、肋骨、座板、双桨与有光源的船灯 | 6.484 × 1.650 × 1.962 | 船体中部水线处，船首朝 +X | 2 |
| [xiaodou-memorial.glb](xiaodou-memorial.glb) | 小豆示例纪念碑的近景精度几何、犬伴、花叶、灯饰和中文铭牌 | 2.545 × 2.220 × 1.410 | 纪念地块地面中心，铭牌朝 +Z | 4 |

GLB 保留原始 PBR 材质和 UV，实例颜色转为标准材质颜色。重复物件作为普通 glTF 节点引用共享网格。石料、水面和木料的高度细节转换为切线空间法线贴图。小豆的铭牌字迹与琥珀色爪印玻璃均已烘入文件。

水流采用静态帧，金爪喷泉的水滴保留一次模拟采样。爪印周围面向镜头的加色光晕由实时渲染器绘制。木船包含船灯的点光源，岸侧系绳属于湖岸场景。

## 重新导出

安装项目依赖后，在仓库根目录用 Node.js 24 或更高版本运行以下命令。工具在本机启动 Vite，并使用已安装的 Chrome。

```sh
node scripts/art/export-landmarks.mjs
```

可以指定一个或多个文件的基础名，例如单独更新组雕和小豆的纪念碑。

```sh
node scripts/art/export-landmarks.mjs city-animal-fountain xiaodou-memorial
```

通过环境变量 `PETOPIA_BROWSER` 可指定其他 Chromium 可执行文件。脚本先写出候选 GLB，再从磁盘用 GLTFLoader 读回，检验模型尺寸、材质色、顶点色样本、贴图绑定及贴图解码成功后替换交付文件。原始建模入口位于 [landmark-scenes.mjs](../../scripts/art/landmark-scenes.mjs)。
