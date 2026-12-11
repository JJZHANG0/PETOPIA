# Level 2 · 开发记录

2026-12-05。本机应用现包含公共广场、三个主题岛与三片 5×5 草坪。下表保留早期基础里程碑并记录新增场景。

| 任务 | 实现与主要文件 | 验证 |
| --- | --- | --- |
| L2-01 素材审计 | 检查 31 张设计原图，识别 7 对重复。索引及派生资源的来源见 `LEVEL_2_ASSET_GUIDELINES.md`。 | 文件签名、尺寸、内容哈希与画面核对。 |
| L2-02 公共世界 | `src/world/environment.ts`、`src/world/art/`、`sky.ts` 生成浮岛、喷泉、入口、拱廊、花境与水景。 | 实际浏览器取景；树木、铺路与装饰按材质和几何合批。 |
| L2-03 墓位与镜头 | `src/world/plots.ts`、`camera.ts`、`viewer.ts` 以稳定 ID 实例化 5×5 草坪、碑体与动物雕塑。射线选择、聚焦与返回共用导航状态。 | 25 个独立目标实际点击命中，空位与占用位两种面板均可进入。 |
| L2-04 数据与照片 | `server/`、`src/api.ts`、`src/photo.ts` 支持访客档案、肖像、事务认领与迁移。 | 服务端 15 项测试，浏览器分别验证带照片和无照片的认领。 |
| L2-05 界面与交付 | `src/ui.ts`、`styles.css`、`main.ts`、`public/assets/`、`scripts/`、`README.md`。支持键盘漫游、草坪名录和 WebGL 降级。 | 类型检查、生产构建和独立数据库浏览器验收。 |
| L2-06 三岛与目录 | `world/places.ts`、`world/environment.ts`、`art/cloud-isle.ts`、`art/moonlake.ts`、`art/city.ts`、`server/store.mjs`。三座岛分别构建园景，每座岛有独立的 25 个业务墓位。 | 校对岛、草坪、墓位 ID 与空间偏移，按岛取景。 |
| L2-07 广场地标与角色 | `art/plaza*.ts`、`art/public-park.ts`、`art/cast.ts`、`public/assets/characters/`。三跨入口与中央金环喷泉分别建模，访客及柯基载入本地 GLB。 | 浏览器核对从门外看向喷泉的轴线与广场内视角。 |
| L2-08 纪念馆 | `src/memory-panel.ts`、`server/memories.mjs`。相册、日记和访问申请通过宠物 ID 关联，服务端执行可见性判断。 | 完整回归结果以测试报告为准。 |

运行时新增 Three.js。Node 后端使用内置 HTTP、SQLite、crypto 与 zlib。TypeScript、Vite、Three.js 类型声明和 playwright-core 仅为开发与验收依赖；版本记录在 `package.json` 与 `pnpm-lock.yaml`。

后续包括跨设备账号与可操作角色的第三人称移动、碰撞及跟随镜头。当前美术基于参考图程序化建模，尚待最终美术评审、新设备实测和微信需求表逐项对照。
