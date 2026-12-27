# PETOPIA · 宠物纪念世界

穿过 PETOPIA 石门，可以看见广场尽头的金环爪印喷泉。园区地图通向云端花园岛、奇趣城市岛和月光湖畔岛。每座岛有一片可认领的 5 × 5 草坪，可以探望伙伴、保存照片和写日记。

![中央广场实机全景](art/models/central-plaza/plaza-overview.jpg)

## 在线体验

[进入公共广场](https://jjzhang0.github.io/PETOPIA/) · [打开访客造型室](https://jjzhang0.github.io/PETOPIA/characters.html) · [探望小豆](https://jjzhang0.github.io/PETOPIA/#/lawn/cloud-A-03-03)

GitHub Pages 静态版提供三座园区、角色动画和可操作的示例草坪。新建的宠物、墓位、相册和日记保存在当前浏览器的 IndexedDB 中。换设备、换浏览器或清除网站数据会影响这些本地记录。多人共享和访客授权使用下面的 Node.js + SQLite 版本。

## 打开园区

本机预览运行时，可直接打开 [公共广场](http://127.0.0.1:4174/#/public)、[入口](http://127.0.0.1:4174/#/gate)、[云端花园](http://127.0.0.1:4174/#/cemetery)、[奇趣城市](http://127.0.0.1:4174/#/city)、[月光湖畔](http://127.0.0.1:4174/#/moonlake) 或 [小豆的纪念碑](http://127.0.0.1:4174/#/lawn/cloud-A-03-03)。

打开园区时，群岛航图会先展示四座微缩地标。高架列车沿奇趣城市环线行驶，金色标记指向本次目的地。进度随数据、模型和贴图的就绪情况更新，场景绘制首帧后自动入园。系统开启「减少动态效果」时会使用静态地图。[启动实录](docs/art/garden-opening.mp4)

1. 在广场、岛上或草坪总览，按 WASD 可沿当前视角前后左右移动，按空格跳跃。行走时相机会跟随访客，拖动可环顾，滚轮可缩放。「复位视角」返回当前入口机位后可右键平移。手机用左下摇杆慢走或小跑，右下按钮跳跃，另一根手指可以同时拖动画面转向。双指可平移和缩放。「园区漫游」可切换男女访客。
2. 点拱门进入广场，点金环喷泉前往云端花园。从中央广场走到廊桥尽头，或点击桥身，即可抵达对应岛屿。园区地图也可以直接选岛。墓园介绍列出园内景点和实时剩余墓位。点选景点实物或图鉴中的近景按钮可走近查看，按 Esc 或点「返回漫游」离开近景。
3. 点指示牌进入草坪，再点地上的加号或碑体。名录也可选中同一位置。小豆位于云端花园 C03。
4. 在空位面板新建或选择已有的宠物，确认安放。在纪念详情中切换基本资料、纪念相册和日记。主人可设定相册及日记的可见范围，访客可发送申请，由主人批准或拒绝。
5. 墓位支持深链接。当前访客身份由浏览器 Cookie 保管，公开纪念资料可由其他浏览器读取。清除 Cookie 或换浏览器会建立新身份。

## 广场同屏试玩

在 Node.js 版本进入公共广场，点「园区漫游」下方的「加入同屏」。用两个浏览器或一个普通窗口和一个无痕窗口，分别加入即可相互看到。共用浏览器会话的标签页只算一名访客。静态 Pages 版保留单人漫游。

- 默认独自入园。加入后会同步游戏内的位置、朝向、造型和待机、走、跑、跳四种动作，最多显示距离最近的 8 名其他访客。走出广场、切换到后台或点「退出同屏」时停止发送。回到前台会尝试重连，换岛后回到广场需重新加入。
- 同屏服务只在进程内保留最新姿态，使用临时编号。其他访客收不到会话凭据、姓名、相册、日记和纪念动作。失联 6 秒后服务会清除姿态，断网期间仍可操控本地角色。
- 上线前应先做账号找回与访客资料迁移、备份恢复演练、HTTPS 部署与同源写入验证。正式扩容还需实测公网弱网和低端真机，落实分房与跨进程同步、移动合法性校验、屏蔽举报及并发限流。当前版本用于单服务进程试玩。

## 查看访客模型和动作

打开[访客造型室](http://127.0.0.1:4174/characters.html)，也可从「园区漫游」的访客切换区进入。选择访客后可绕看、切到面部近景、播放或逐帧拖动动作进度，勾选「显示骨骼」查看关节随动作的位置。造型室与公共广场读取同一份 GLB。

- [女访客模型](public/assets/characters/female.glb)和[男访客模型](public/assets/characters/male.glb)各有十段动画，包含待机、行走、小跑、跳跃、挥手、蹲下招呼、说话口型、单膝跪地、擦拭墓碑和鞠躬默哀。行走和小跑采用原地循环，位移由场景控制。说话使用预设口型节奏。
- 在 3D 草坪选中已有纪念碑，可直接体验单膝跪地、擦拭墓碑或鞠躬默哀。动作播放完毕会回到纪念面板，也可以按 Esc 或点「结束动作」提前返回。
- [柯基模型](public/assets/characters/corgi.glb)带有待机和步行两段动画。园区入场只加载所选访客。造型室主动选择「蹲下招呼」时可预览柯基。
- [模型正背面](docs/art/visitor-models.jpg) · [双人动作短片](docs/art/visitor-motion.mp4) · [建模参考、六视图与重新导出](art/models/visitors/README.md)

## 发布静态站

源码位于 `main`，GitHub Pages 从 `gh-pages` 分支的根目录发布。以 Node.js 24、pnpm 11 安装锁定依赖后，可重新构建并验收。构建产物位于 `dist-pages/`，使用 `/PETOPIA/` 作为资源基址。

```sh
pnpm build:pages
pnpm test:pages
```

将源码改动提交并推送到 `main` 后，运行 `pnpm publish:pages` 即可更新线上版本。发布命令重新构建前端，仅把静态产物和 `.nojekyll` 推送到 `origin` 的 `gh-pages` 分支。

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
node scripts/multiplayer-browser-test.mjs
node scripts/touch-browser-test.mjs
```

浏览器验收使用本机 Chrome、独立端口与内存数据库。通过 `PETOPIA_BROWSER` 可指定 Chromium 可执行文件，`PETOPIA_SCREENSHOTS` 可指定截图目录。原画与浏览器实景的取景、比对和制作范围见美术对照。

- [中央广场总装与 19 件独立模型（Blender / GLB）](art/models/central-plaza/README.md)
- [六件核心地标的独立 GLB](art/models/README.md)
- [原画与实机对照](docs/ART_RECONSTRUCTION.md)
- [运行架构](docs/LEVEL_2_ARCHITECTURE.md)
- [数据模型与接口](docs/LEVEL_2_DATA_MODEL.md)
- [原始素材索引](docs/LEVEL_2_ASSET_GUIDELINES.md)
- [验证记录](docs/LEVEL_2_TEST_REPORT.md)


## VisionKit 本地场景检查

[协作者指南](tools/visionkit/shared/README.md) · [AI 操作说明](tools/visionkit/shared/AI.md)

安装项目依赖后执行 `node tools/visionkit/shared/dev.mjs`。F9 导出场景数据，F8 暂停后用 Alt 加左键点选。已有 JSON 可以直接离线分析。
