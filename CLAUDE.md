# NoEffortWasted（寸功不废）

AI 编程智能体实践记录与作品集生成工具。

## 核心理念

你的每一分钟投入，都会被记录，不会被浪费。每一份努力都沉淀为新成果。

## 技术栈

- Node.js + TypeScript
- Express（Web 服务）
- 流式 JSONL 解析
- Jest + ts-jest（测试）

## 项目结构

```
src/
├── index.ts              # 主入口（scan / serve 命令）
├── config/loader.ts      # YAML 配置加载
├── datasource/           # 数据源抽象层
│   ├── interface.ts      # IDataSource 接口
│   └── claude-code/      # Claude Code 数据源实现
│       ├── scanner.ts    # 文件扫描
│       ├── parser.ts     # JSONL 流式解析
│       ├── path-decoder.ts # 路径编码解码
│       └── types.ts      # 类型定义
├── models/               # 统一数据模型
│   ├── category.ts       # 6 类枚举 + 标签
│   ├── session.ts        # 会话（含 wallClockMs）
│   ├── message.ts        # 消息
│   ├── tool-call.ts      # 工具调用
│   ├── daily-summary.ts  # 日汇总（含 wallClockMs）
│   ├── project-summary.ts # 项目汇总 + Portfolio（含 wallClockMs）
│   └── insight.ts        # 洞察数据模型
│   └── aha-moment.ts     # Aha时刻数据模型
├── classifier/           # 6 类分类引擎
│   ├── engine.ts         # 分类主引擎 + 关键信息提取
│   └── rules/tools.ts    # 分类规则（Memory/Prompts 优先于 BUILTIN_TOOLS）
├── insight/              # 洞察引擎（规则驱动）
│   ├── engine.ts         # 协作效率/解决模式/项目成熟度/Aha时刻
│   ├── aha-detector.ts   # Aha时刻检测（滑窗对比+加权评分）
│   └── helpers.ts        # 共享纯函数（指令质量/迭代轮次/修复检测/关键词）
├── aggregator/           # 数据聚合（按日期/项目/总览）
│   ├── daily.ts          # 日聚合
│   └── portfolio.ts      # 项目 + 总览聚合
├── report/markdown/      # Markdown 报告生成
│   ├── helpers.ts        # formatDuration
│   ├── daily-report.ts   # 日报告
│   ├── portfolio.ts      # 作品集报告
│   └── insight-report.ts # 洞察报告
└── web/                  # Web 服务 + 前端
    ├── server.ts         # Express 服务（serve concepts/ HTML）
    └── api/routes.ts     # API 路由
concepts/                 # UI 设计原型（HTML 单文件，浏览器直接打开）
tests/                    # Jest 测试（15 套件 141 测试）
```

## 命令

```bash
npm run build    # 编译 TypeScript
npm run dev      # 扫描 + 启动（无命令参数时默认 serve）
npm run scan     # 扫描数据并生成报告
npm run serve    # 扫描 + 启动 Web 服务
npm run insight  # 只生成洞察分析报告
npm test         # 运行 Jest 测试
```

## API 路由

| 端点 | 说明 |
|------|------|
| `GET /api/portfolio` | 作品集总览 |
| `GET /api/daily` | 每日报告列表 |
| `GET /api/daily/:date` | 单日报告详情 |
| `GET /api/projects` | 项目列表 |
| `GET /api/sessions` | 会话列表（?project=路径 筛选） |
| `GET /api/sessions/:id` | 单个会话详情 |
| `GET /api/categories` | 分类统计 |
| `GET /api/categories/:name` | 分类详情（ClassifiedItem[]） |
| `GET /api/insights` | 洞察分析（效率/模式/成熟度） |

## 前端路由

首页直接 serve `concepts/concept-04-bento-v4.html`，使用 hash 路由（10 个视图）：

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

## 双时长指标

- **totalDurationMs**：AI 处理时间（turn_duration.durationMs 累加）— 前端展示
- **wallClockMs**：挂钟时间（endTime - startTime）— API 返回但前端不展示

API 返回中同时提供 `duration`（中文长格式）和 `durationShort`（短格式如 `1h 15m`），以及 `wallClock`（短格式挂钟时间）。

## 配置

编辑 `new.config.yaml` 配置数据源、输出目录、Web 端口等：

| 配置项 | 说明 | 默认值 |
|--------|------|--------|
| `datasources.claude-code.enabled` | 是否启用 Claude Code 数据源 | `true` |
| `datasources.claude-code.dataDir` | Claude Code 数据目录 | — |
| `datasources.claude-code.includeProjects` | 只扫描指定项目（编码目录名，空=全部） | `[]` |
| `datasources.claude-code.excludeProjects` | 排除指定项目（编码目录名） | `[]` |
| `output.dir` | 报告输出目录 | `./output` |
| `output.language` | 报告语言 | `zh-CN` |
| `server.port` | Web 服务端口 | `3456` |
| `server.openBrowser` | 启动时自动打开浏览器 | `true` |
| `report.includeRawCommands` | 报告中包含原始命令 | `false` |
| `report.summaryMaxLength` | 报告描述截断长度 | `200` |
| `report.generatePortfolio` | 是否生成作品集报告 | `true` |
| `cache.enabled` | 是否启用文件缓存 | `true` |
| `cache.dir` | 缓存目录 | `./output/.cache` |

## solvedProblems

项目汇总中的 `solvedProblems` 由 `Classifier.extractProblems()` 统计：检测错误消息（api_error、Error 关键词），向后扫描 10 条消息，若发现"已修复"/"fixed"/"问题已解决"则标记为已解决。

## 跨日会话归日

daily.ts 中 messageCount/toolCallCount/sessionCount 按消息/工具调用的 timestamp 精确归日（跨日会话的消息分到各自日期），totalDurationMs/wallClockMs 按 session.startTime 归入第一天。

## 前端错误处理

4 个详情页的 fetch 调用均检查 `res.ok`，非 200 时显示错误提示和返回链接。

## 洞察引擎

`InsightEngine` 输入 Session[]，输出 `InsightSummary`，包含四个模块：

| 模块 | 指标 | 规则 |
|------|------|------|
| 协作效率 | avgPromptQuality | 高质量(含路径/代码/≥30字) vs 低质量(指令词≤10字) 占比 |
| 协作效率 | avgIterationRounds | User↔Assistant 往返轮次 / 2 |
| 协作效率 | advancedToolUsage | 检测 Skill/PlanMode/Compact 工具调用 |
| 解决模式 | selfFix/guidedFix | Error→Assistant含fix关键词=selfFix；Error→User指出→Assistant修复=guidedFix |
| 解决模式 | retryLoopCount | 同项目同error pattern 出现≥3次 |
| 解决模式 | fixChains | 从error到resolved的完整修复链条，每步类型：error/agent_retry/user_feedback/agent_fix |
| Aha时刻 | ahaMoments | 按日计算指标快照，7天滑窗前后对比，加权评分找行为跃迁日期（最多3个，score≥0.5） |
| 项目成熟度 | activePhase | 会话日期密度：initial(≤3天)、iterative(密度>0.5)、maintenance(密度≤0.5) |
| 项目成熟度 | editDepth | Edit工具调用 top5 文件平均次数 |
| 项目成熟度 | commitCount/hasPush | git log + git remote 检测 |

## 扩展性

实现 `IDataSource` 接口即可支持新的 AI Agent 工具（Cursor、Cline、Aider 等）。