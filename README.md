# 寸功不废 NoEffortWasted

AI 编程智能体实践记录与作品集生成工具。

> 你的每一分钟投入，都会被记录，不会被浪费。每一份努力都沉淀为新成果。

## 功能

- 扫描 Claude Code 会话数据，按 6 维分类体系归类
- 按日期 / 项目 / 总览聚合统计（跨日会话精确归日）
- 洞察引擎：协作效率评估、解决模式分析、项目成熟度评估、Aha时刻检测
- 生成 Markdown 报告与作品集 + 洞察分析报告
- 提供 Web 服务可视化查看（Bento 卡片风仪表盘 + 10 页 hash 路由）
- 双时长指标：AI 处理时间（前端展示）+ 挂钟时间（API 返回但前端不展示）
- 文件缓存增量扫描，include/exclude 项目配置过滤

## 安装

```bash
npm install
```

## 使用

```bash
npm run build    # 编译 TypeScript
npm run scan     # 扫描数据并生成报告
npm run serve    # 扫描 + 启动 Web 服务（默认端口 3456）
npm run insight  # 只生成洞察分析报告
npm test         # 运行 Jest 测试（15 套件 141 测试）
```

## 配置

编辑 `new.config.yaml`：

- `datasources.claude-code.dataDir` — Claude Code 数据目录路径
- `datasources.claude-code.includeProjects` — 只扫描指定项目（编码目录名，空=全部）
- `datasources.claude-code.excludeProjects` — 排除指定项目（编码目录名）
- `output.dir` — 报告输出目录
- `server.port` — Web 服务端口（默认 3456）
- `server.openBrowser` — 启动时自动打开浏览器（默认 true）
- `report.includeRawCommands` — 报告中包含原始命令（默认 false）
- `report.summaryMaxLength` — 报告描述截断长度（默认 200）
- `report.generatePortfolio` — 是否生成作品集报告（默认 true）
- `cache.enabled` — 是否启用文件缓存（默认 true）
- `cache.dir` — 缓存目录（默认 ./output/.cache）

## API

| 端点 | 说明 |
|------|------|
| `GET /api/portfolio` | 作品集总览 |
| `GET /api/daily` | 每日报告列表 |
| `GET /api/daily/:date` | 单日报告详情 |
| `GET /api/projects` | 项目列表 |
| `GET /api/sessions` | 会话列表（`?project=路径` 筛选） |
| `GET /api/sessions/:id` | 单个会话详情 |
| `GET /api/categories` | 分类统计 |
| `GET /api/categories/:name` | 分类详情 |
| `GET /api/insights` | 洞察分析（效率/模式/成熟度） |

## 前端路由

首页 serve `concepts/concept-04-bento-v4.html`，使用 hash 路由：

| Hash | 视图 | 数据来源 |
|------|------|----------|
| `#overview` 或空 | 总览 bento grid | 缓存 portfolio + categories |
| `#categories` | 分类 bento grid（全屏） | 缓存 categories |
| `#category/:name` | 分类详情（限宽） | fetch `/api/categories/:name` |
| `#timeline` | 时间线 bento grid（全屏） | 缓存 portfolio.dailyTimeline |
| `#day/:date` | 每日详情（限宽） | fetch `/api/daily/:date` |
| `#projects` | 项目 bento grid（全屏） | 缓存 portfolio.projects |
| `#project/:name` | 项目详情 + 会话列表（限宽） | 缓存 projects + fetch sessions |
| `#session/:id` | 会话详情（限宽） | fetch `/api/sessions/:id` |
| `#insight` | 洞察分析（全屏） | fetch `/api/insights` |
| `#help` | 使用指南（全屏） | 无（静态内容） |

## 6 类分类体系

基于 Claude Code 官方架构（核心 Agentic Loop + 扩展层）：

| 类别 | 对应概念 | 识别规则 |
|------|---------|---------|
| Core | Agentic Loop | 用户指令、AI 回复 |
| Skills | 扩展层-Skills | Skill 工具调用 |
| Hooks | 扩展层-Hooks | stop_hook_summary |
| Memory | 扩展层-Memory | /memory 命令、MEMORY.md 读写 |
| Tools | 内置工具 | Bash/Read/Write/Edit 等 |
| Prompts | 系统提示词 | /model、/config、CLAUDE.md 编辑 |

分类优先级：Skill > Memory > Prompts > BUILTIN_TOOLS > TASK_TOOLS(过滤) > 其他(归入 Tools)

## 洞察引擎

`InsightEngine` 输入 Session[]，输出 `InsightSummary`，规则驱动（首版不调 LLM）：

| 模块 | 指标 | 规则 |
|------|------|------|
| 协作效率 | avgPromptQuality | 高质量(含路径/代码/≥30字) vs 低质量(指令词≤10字) 占比 |
| 协作效率 | avgIterationRounds | User↔Assistant 往返轮次 / 2 |
| 协作效率 | advancedToolUsage | 检测 Skill/PlanMode/Compact 工具调用 |
| 解决模式 | selfFix/guidedFix | Error→Assistant含fix关键词=selfFix；Error→User指出→Assistant修复=guidedFix |
| 解决模式 | retryLoopCount | 同项目同 error pattern 出现≥3次 |
| 解决模式 | fixChains | 从error到resolved的完整修复链条（error/agent_retry/user_feedback/agent_fix） |
| Aha时刻 | ahaMoments | 按日指标快照，7天滑窗对比找行为跃迁点（最多3个，score≥0.5） |
| 项目成熟度 | activePhase | 会话日期密度：initial(≤3天)、iterative(密度>0.5)、maintenance(密度≤0.5) |
| 项目成熟度 | editDepth | Edit 工具调用 top5 文件平均次数 |
| 项目成熟度 | commitCount/hasPush | git log + git remote 检测 |

## 扩展

实现 `IDataSource` 接口即可支持新的 AI Agent 工具（Cursor、Cline、Aider 等）。

## License

MIT