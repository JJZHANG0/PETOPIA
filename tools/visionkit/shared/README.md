# VisionKit 协作者指南

所有命令均从 PETOPIA 仓库根目录执行。Windows、macOS、Linux 使用相同的 Node 命令。仅分析已有 JSON 时只需 Node.js 24 和仓库源码，无需运行游戏或配置 AI 密钥。工具没有外部识图调用。

## 首次启动

在干净的项目副本上使用 Node.js 24 和 pnpm 11。关闭同一仓库正在运行的开发服务，再执行以下命令。

```sh
pnpm install --frozen-lockfile
node tools/visionkit/shared/test.mjs
node tools/visionkit/shared/dev.mjs
```

打开终端实际打印的本地网址。Ctrl+C 停止。新设备通过 Vite 在内存中接入调试模块，普通 pnpm dev 和正式构建不加载本工具。入口变动会在启动前报出不匹配的文件。运行时采集调用栈会影响加载速度，性能测试时请退出调试服务。

如果已有公司版，先用 git status 检查改动，保留旧版备份和未提交的工作。检测到 src/world/visionkit.ts 时沿用原启动脚本，避免重复注入。只有文件却未完整安装时，请用干净的独立项目副本测试。无需再次运行旧安装器。公司版原来写入的源码不会自动还原，提交时注意排除。

## 导出与定位

1. 等待目标场景加载完毕。按 F9 下载当前场景 JSON，含视野外可见层级网格。一次只记录当前已加载状态。
2. 按 F8 保存带编号的画布 PNG 并暂停，关闭提示后按住 Alt 点击目标。每次生成同编号的 point-N.json。保持窗口大小不变，Esc 恢复。若快捷键被系统截获可尝试 Fn 组合键，浏览器可能需要允许本地站点多次下载。
3. 同一棵树点两次，再点邻树。核对 asset、instance、source、xyz。表面 point 可以变化。透明面或遮挡会影响首命中，请核对后方候选。暂停时可在控制台用 window.vkPick(0.5,0.5) 测试中心点。
4. 反馈时给出 point JSON 和修改要求。一般无需发送图片。历史普通截图不能单独恢复三维坐标。

## 离线检查

把下面示例文件名换成自己的路径，含空格的路径加双引号。支持一次传多个原始 JSON。

```sh
node tools/visionkit/shared/check.mjs --save "scene.json"
node tools/visionkit/shared/check.mjs "point-1.json"
```

--save 在输入旁生成带时间戳的报告。--details 打印逐条记录。counts 是网格实例数，groups 为分组，records 保留原始零基下标、位置和来源。报告不能作为原始输入再次解析。广场 MATCH 表示布局下标、名称和水平原点差小于 0.05 的核对通过。CHECK 需检查父变换和模型原点。更多字段见 [AI 操作说明](AI.md)。

## 可选 Python 工具

Python 3.10 以上。资产统计和快照对比仅用标准库。图片命令和测试需在自己的虚拟环境安装依赖。

```sh
python tools/visionkit/shared/vk.py assets public
python tools/visionkit/shared/vk.py compare before.json after.json
python -m pip install -r tools/visionkit/shared/requirements.txt
python tools/visionkit/shared/test.py
python tools/visionkit/shared/vk.py images photos previews
python tools/visionkit/shared/vk.py diff before.png after.png mask.png
```

图片预览按文件内容去重。差异图要求同尺寸、同机位，任一通道变化超过 24 的像素标白。使用独立的输出文件名。模型统计读取 glTF 2.0 元数据，不验证全部二进制。Python audit 的 rules.json 仅为通用示例，项目登记用 check.mjs。

截图和 JSON 可能含本地路径、相机位置和私人场景信息。建议保存在仓库外或本目录 output/ 内。向团队共享前先检查内容。
