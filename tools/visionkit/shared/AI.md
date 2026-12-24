# VisionKit 给 AI 协作者的操作说明

## 从任务选择入口

- 从项目根目录调用 Node.js 24。先核对 git status 和当前分支。无需安装 MCP。无法访问用户电脑时，读取用户附上的原始文件，说明测试环境，不宣称已操作远程电脑。
- 单点定位用 node tools/visionkit/shared/check.mjs "point.json"。首命中为 hits[0]，最多六个候选。按距离核对遮挡，必要时通过同编号截图向用户确认。point 是世界交点，xyz 是网格原点，instance 是批次内序号。不能将网格序号或实例号直接视作源码数组下标。
- 场景普查用 node tools/visionkit/shared/check.mjs --save "scene.json"。文件需有写权限，可先复制到临时目录。先读 counts，再按 groups 和 records 检索。批量对比用 python tools/visionkit/shared/vk.py compare old.json new.json。核对版本、场景、动画和加载进度。移动通常表现为移除和新增，差异不能证明全部视觉变化。
- 资产检查用 python tools/visionkit/shared/vk.py assets public。需要交互验证时阅读 README.md 并用专用 dev.mjs。只做数据检查时不要自动截图或发送外部请求。

## 登记与证据

registry.ndjson 保存云端花园 15 个定稿节点，catalog.json 覆盖季节性节点、广场布局类型、分组和生成模块。检查时读取当前 src/world/plaza-layout.json，旧快照需注意版本偏差。新增植物先按节点名、文件、顶点数和来源复核。不要自动把新发现的资产设为定稿。

- approved 代表定稿来源、名称及顶点数匹配。顶点数相等不能证明几何完全一致。
- registered 表示已归类。模块与分组只说明大致来源，不能当成精确行号。
- review 表示待审，changed 表示顶点数不匹配，unknown 表示证据不足。缺少某个调用栈不代表旧模型已清除。
- 程序花卉按构件计数，广场树可能有多个子网格。按布局下标或可靠实例关系去重，分别报告网格数和物件数。核对场景路径和矩阵，避免修改同类全部实例。
- 单点反馈优先给出目标、坐标、代码入口、定位粒度与不确定项。保留未确认对象，主观审美由使用者决定。

## 回归

运行 node tools/visionkit/shared/test.mjs，图片工具变化时另跑 test.py。测试包含加载入口检查和合成的 F9、点选记录，无法替代实际浏览器测试。修改登记后用可用的真实快照重跑，检查未知项、误判与分类总和。不得把用户原始导出、临时报告或带绝对路径的样本提交到仓库。
