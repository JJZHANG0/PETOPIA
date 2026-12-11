# PETOPIA · 宠物纪念世界

穿过 PETOPIA 石门，可以看见广场尽头的金环爪印喷泉。园区地图通向云端花园岛、奇趣城市岛和月光湖畔岛。每座岛有一片可认领的 5 × 5 草坪，可以探望伙伴、保存照片和写日记。

![公共广场实机画面](docs/cloud-garden-preview.jpg)

## 打开园区

本机预览运行时，可直接打开 [公共广场](http://127.0.0.1:4174/#/public)、[入口](http://127.0.0.1:4174/#/gate)、[云端花园](http://127.0.0.1:4174/#/cemetery)、[奇趣城市](http://127.0.0.1:4174/#/city)、[月光湖畔](http://127.0.0.1:4174/#/moonlake) 或 [小豆的纪念碑](http://127.0.0.1:4174/#/lawn/cloud-A-03-03)。

打开园区时，群岛航图会先展示四座微缩地标。高架列车沿奇趣城市环线行驶，金色标记指向本次目的地。进度随数据、模型和贴图的就绪情况更新，场景绘制首帧后自动入园。系统开启「减少动态效果」时会使用静态地图。[启动实录](docs/art/garden-opening.mp4)

1. 拖动旋转，滚轮缩放，右键拖动平移。触屏支持双指平移和缩放。园区漫游里可以切换男女访客。
2. 点拱门进入广场，点金环喷泉前往云端花园。园区地图可以直接选岛。墓园介绍列出园内景点和实时剩余墓位。点选景点实物或图鉴中的近景按钮可走近查看，Esc 或「返回全岛」返回总览。
3. 点指示牌进入草坪，再点地上的加号或碑体。名录也可选中同一位置。小豆位于云端花园 C03。
4. 在空位面板新建或选择已有的宠物，确认安放。在纪念详情中切换基本资料、纪念相册和日记。主人可设定相册及日记的可见范围，访客可发送申请，由主人批准或拒绝。
5. 墓位支持深链接。当前访客身份由浏览器 Cookie 保管，公开纪念资料可由其他浏览器读取。清除 Cookie 或换浏览器会建立新身份。

## 查看访客模型和动作

打开[访客造型室](http://127.0.0.1:4174/characters.html)，也可从「园区漫游」的访客切换区进入。选择访客后可绕看、切到面部近景、播放或逐帧拖动动作进度，勾选「显示骨骼」查看关节随动作的位置。造型室与公共广场读取同一份 GLB。

- [女访客模型](public/assets/characters/female.glb)和[男访客模型](public/assets/characters/male.glb)均带有待机、行走、小跑、挥手和蹲下招呼五段动画。行走和小跑采用原地循环，位移由场景控制。
- [柯基模型](public/assets/characters/corgi.glb)带有待机和步行两段动画。访客在广场与犬伴一起走近喷泉，在造型室选择「蹲下招呼」可查看两者的相对尺度。
- [模型正背面实拍](docs/art/visitor-models.jpg) · [动作实拍短片](docs/art/visitor-motion.mp4)

## 运行与验证

使用 Node.js 24 和 pnpm 11。开发服务同时启动 Vite 与 SQLite API，默认分别占用本机 5173 和 4174 端口。数据保存在 `data/petopia.sqlite`。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

独立运行生产构建时，执行 `pnpm build` 和 `pnpm start`。已有开发服务时，4174 端口会直接提供最新的 `dist/`。可用 `PORT` 为独立服务另选端口。

```sh
pnpm test
pnpm build
pnpm test:browser
```

浏览器验收使用本机 Chrome、独立端口与内存数据库。通过 `PETOPIA_BROWSER` 可指定 Chromium 可执行文件，`PETOPIA_SCREENSHOTS` 可指定截图目录。原画与浏览器实景的取景、比对和制作范围见美术对照。

- [六件核心地标的独立 GLB](art/models/README.md)
- [原画与实机对照](docs/ART_RECONSTRUCTION.md)
- [运行架构](docs/LEVEL_2_ARCHITECTURE.md)
- [数据模型与接口](docs/LEVEL_2_DATA_MODEL.md)
- [原始素材索引](docs/LEVEL_2_ASSET_GUIDELINES.md)
- [验证记录](docs/LEVEL_2_TEST_REPORT.md)
