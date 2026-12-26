# PETOPIA 访客模型

![男孩与女孩的正面和背面](../../../docs/art/visitor-models.jpg)

[查看十段动作](../../../docs/art/visitor-motion.mp4) · [下载男孩 GLB](../../../public/assets/characters/male.glb) · [下载女孩 GLB](../../../public/assets/characters/female.glb)

## 建模参考与成品六视图

公共空间原画只展示了两人的背影。正脸根据帽型、发型、服装和原画的角色比例补画。内置 ImageGen 为每人生成一张四视图，拆分后分别上传到 Meshy 的正、左、背、右四个视角。使用 Meshy 7.5 和 2K 纹理。每份 GLB 只包含角色及其穿戴物。

| 角色 | Meshy 输入图 | 成品正交视图 |
| --- | --- | --- |
| 男孩 | [正](male/input/front.png) · [左](male/input/left.png) · [背](male/input/back.png) · [右](male/input/right.png) | [正](male/front.png) · [左](male/left.png) · [背](male/back.png) · [右](male/right.png) · [俯](male/top.png) · [仰](male/bottom.png) |
| 女孩 | [正](female/input/front.png) · [左](female/input/left.png) · [背](female/input/back.png) · [右](female/input/right.png) | [正](female/front.png) · [左](female/left.png) · [背](female/back.png) · [右](female/right.png) · [俯](female/top.png) · [仰](female/bottom.png) |

左、右按画面中的朝向命名。六视图由各自完成绑定的 GLB 在初始姿势下渲染，包含建模完成后补出的俯视和仰视。造型室的参考图使用各自的输入正面图。

## 动作与场景

模型高度为 1.56 个场景单位，每人 21 根骨骼，约 12.1 万个三角形。造型室和园区使用同一份 GLB。本机服务启动后可直接查看[男孩说话近景](http://127.0.0.1:4174/characters.html?figure=male&clip=Talk)和[女孩擦拭墓碑](http://127.0.0.1:4174/characters.html?figure=female&clip=Wipe)。

| 动画 | 用途 |
| --- | --- |
| `Idle`、`Walk`、`Run` | 待机、原地行走和小跑。场景负责水平移动。 |
| `Jump` | 起跳、腾空与落地。园区控制腾空高度。 |
| `Wave`、`Crouch` | 挥手和蹲下招呼。 |
| `Talk` | 嘴部关节控制开合、宽窄和停顿，使用固定节奏，未接入语音同步。 |
| `Kneel`、`Wipe`、`Bow` | 单膝跪地、擦拭墓碑和鞠躬默哀。碑体与擦拭布由场景提供，单独打开 GLB 时仅显示人物动作。 |

## 重新导出

在仓库根目录安装锁定依赖后运行下面的命令。需要本机 Chrome，可用 `PETOPIA_BROWSER` 选择 Chromium 可执行文件。

```sh
pnpm install --frozen-lockfile
PETOPIA_CHARACTER_OUTPUT=./dist-visitors node scripts/art/export-characters.mjs male female
```

默认读取已经入库的角色网格，重建骨骼、权重和动画。可将 `PETOPIA_MESHY_DIR` 指向包含 `PETOPIA-Meshy-male.glb` 和 `PETOPIA-Meshy-female.glb` 两份高模的目录，从原始网格重新减面及绑定。两份原始高模在仓库外保存。省略 `PETOPIA_CHARACTER_OUTPUT` 时，检查通过的模型会替换 `public/assets/characters/` 下的同名文件。

导出器检查绑定姿势、关节权重、眨眼、口型和每段动画的实际形变。更新后运行 `pnpm build`、`pnpm test:browser`、`pnpm build:pages` 和 `pnpm test:pages`，在造型室逐帧复核手掌与碑面、膝盖与地面的接触。

## ImageGen 提示词

每个角色分别使用对应的公共空间原画。将通用段落和对应的角色段落用一个空格连接即可得到所用的完整提示词。

### 通用段落

Use case: stylized-concept. Input is the reference for the single small human character walking in the top scene, viewed from behind. Isolate and faithfully reconstruct just this human as a gorgeous detailed stylized 3D game character turnaround sheet for rigging. Invent a beautiful front face in the same cozy world. NO scene, scenery, dog, props, labels, lines, logos, letters or shadows. Pure white background. PORTRAIT 3:4 canvas split invisibly into exactly 2 equal columns and 2 equal rows, one full body per quadrant. Top left straight FRONT facing viewer, top right true profile looking to image LEFT, bottom left straight REAR with paw-print backpack, bottom right true profile looking to image RIGHT. Camera strictly orthographic just like rotating one statuette 90 degrees each time. Each view full head to sole centered in its quadrant, identical height and scale (45% canvas height each). Leave clear white gutters at exact center vertically and horizontally. Standing upright symmetrical relaxed A-pose with straight arms out about 35 degrees from body, hands open angled down, separated from hips, feet slightly apart and parallel, head level. Adorable young explorer around 3.6 heads tall, generous rounded head and softly tapered cheeks, expressive luminous chestnut brown eyes with deep irises and tiny highlights, subtle natural blush, shaped brows, delicate nose, small warm closed-mouth smile. Refined animated feature quality 3D with sculpted hair locks, soft diffuse balanced studio light, lovely fine fabric texture and leather stitching. Preserve reference small caramel leather rounded backpack with single white paw print on front pocket centered on back, two warm brown leather straps across shoulders, creamy ivory hooded sweatshirt with ribbed cuffs, brown leather lace-up ankle hiking boots.

### 男孩

Boy. Cream short-billed round paneled newsboy cap with little brown top button, short fluffy dark chocolate tousled hair softly swept across forehead, gentle boyish confident expression. Full-length olive green cargo trousers with side pockets tucked at the boots.

### 女孩

Girl. Large soft ivory French beret with little brown top stem, dark chestnut long wavy hair with airy forehead bangs draping in curls to the shoulders framing the face and falling to either side of the backpack, soft upper eyelashes. Dark warm cocoa tailored flared shorts, ivory socks with folded ribbed tops, boots.
