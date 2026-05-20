# NoEffortWasted（寸功不废）

AI 编程智能体实践记录与作品集生成工具。

## 核心理念

你的每一分钟投入，都会被记录，不会被浪费。每一份努力都沉淀为新成果。

## 技术栈

- Node.js + TypeScript
- Express（Web 服务）
- 流式 JSONL 解析

## 项目结构

```
src/
├── index.ts              # 主入口（scan / serve 命令）
├── config/loader.ts      # YAML 配置加载
├── datasource/           # 数据源抽象层
│   ├── interface.ts      # IDataSource 接口
│   ├── registry.ts       # 数据源注册表
│   └── claude-code/      # Claude Code 数据源实现
│       ├── scanner.ts    # 文件扫描
│       ├── parser.ts     # JSONL 流式解析
│       ├── path-decoder.ts # 路径编码解码
│       └── types.ts      # 类型定义
├── models/               # 统一数据模型
├── classifier/           # 6类分类引擎
│   ├── engine.ts         # 分类主引擎 + 关键信息提取
│   └── rules/tools.ts    # 分类规则
├── aggregator/           # 数据聚合（按日期/项目/总览）
├── report/markdown/      # Markdown 报告生成
└── web/                  # Web 服务 + 前端
```

## 命令

```bash
npm run scan    # 扫描数据并生成报告
npm run serve   # 扫描 + 启动 Web 服务
npm run build   # 编译 TypeScript
```

## 6类分类体系

基于 Claude Code 官方架构（核心 Agentic Loop + 扩展层）：

| 类别 | 对应概念 | 识别规则 |
|------|---------|---------|
| Core | Agentic Loop | 用户指令、AI回复 |
| Skills | 扩展层-Skills | Skill 工具调用 |
| Hooks | 扩展层-Hooks | stop_hook_summary |
| Memory | 扩展层-Memory | /memory 命令、MEMORY.md 读写 |
| Tools | 内置工具 | Bash/Read/Write/Edit 等 |
| Prompts | 系统提示词 | /model、/config、CLAUDE.md 编辑 |

## 配置

编辑 `new.config.yaml` 配置数据源、输出目录、Web 端口等。

## 扩展性

实现 `IDataSource` 接口即可支持新的 AI Agent 工具（Cursor、Cline、Aider 等）。
