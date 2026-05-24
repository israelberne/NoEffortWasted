import * as path from 'path';
import * as fs from 'fs';
import { DailySummary } from '../../models/daily-summary';
import { Category, CategoryLabel, ALL_CATEGORIES } from '../../models/category';
import { ClassifiedItem } from '../../models/session';
import { formatDuration, formatDate, shortProjectName, escapeMd } from './helpers';

interface ReportOptions {
  /** 描述截断长度 */
  summaryMaxLength?: number;
  /** 是否包含原始命令输出 */
  includeRawCommands?: boolean;
}

const DEFAULT_OPTIONS: ReportOptions = {
  summaryMaxLength: 200,
  includeRawCommands: false,
};

/** 生成每日报告 Markdown */
export function generateDailyReport(summary: DailySummary, options?: ReportOptions): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const maxLen = opts.summaryMaxLength || 200;
  const lines: string[] = [];

  lines.push(`# ${formatDate(summary.date)} 实践记录`);
  lines.push('');
  lines.push('> 寸功不废 -- 每一分钟投入，都被记录');
  lines.push('');

  // 概览
  lines.push('## 今日概览');
  lines.push('');
  lines.push(`| 指标 | 数值 |`);
  lines.push(`|------|------|`);
  lines.push(`| 活跃项目 | ${summary.projects.map(shortProjectName).join('、')} |`);
  lines.push(`| 会话数 | ${summary.sessionCount} |`);
  lines.push(`| 消息数 | ${summary.messageCount} |`);
  lines.push(`| 工具调用 | ${summary.toolCallCount} |`);
  lines.push(`| 投入时间 | ${formatDuration(summary.totalDurationMs)} |`);
  lines.push('');

  // 分类详情
  lines.push('## 分类详情');
  lines.push('');

  for (const cat of ALL_CATEGORIES) {
    const items = summary.byCategory[cat] || [];
    if (items.length === 0) continue;

    lines.push(`### ${CategoryLabel[cat]}（${items.length}项）`);
    lines.push('');

    // Tools 类按工具名汇总统计，不逐条列出
    if (cat === Category.Tools) {
      const toolStats = new Map<string, number>();
      for (const item of items) {
        const toolName = item.description.split(':')[0] || 'unknown';
        toolStats.set(toolName, (toolStats.get(toolName) || 0) + 1);
      }
      const sorted = Array.from(toolStats.entries()).sort((a, b) => b[1] - a[1]);
      lines.push('| 工具 | 调用次数 |');
      lines.push('|------|---------|');
      for (const [name, count] of sorted) {
        lines.push(`| ${name} | ${count} |`);
      }
      lines.push('');

      // 按项目分组，每项目列出前5条代表性操作
      const byProject = new Map<string, ClassifiedItem[]>();
      for (const item of items) {
        const proj = shortProjectName(item.projectPath || '');
        if (!byProject.has(proj)) byProject.set(proj, []);
        byProject.get(proj)!.push(item);
      }
      for (const [proj, projItems] of byProject) {
        lines.push(`**${proj}** 代表性操作:`);
        for (const item of projItems.slice(0, 5)) {
          const desc = item.description.length > maxLen ? item.description.slice(0, maxLen) + '...' : item.description;
          lines.push(`- ${escapeMd(desc)}`);
        }
        lines.push('');
      }
      continue;
    }

    // 按项目分组
    const byProject = new Map<string, ClassifiedItem[]>();
    for (const item of items) {
      const proj = shortProjectName(item.projectPath || '');
      if (!byProject.has(proj)) byProject.set(proj, []);
      byProject.get(proj)!.push(item);
    }

    for (const [proj, projItems] of byProject) {
      lines.push(`**${proj}**`);
      lines.push('');
      // Core 类默认过滤工具调用噪音，includeRawCommands 时保留
      const displayItems = cat === Category.Core && !opts.includeRawCommands
        ? projItems.filter(i => !i.description.startsWith('Bash:') && !i.description.startsWith('Read:') && !i.description.startsWith('Edit:') && !i.description.startsWith('Write:'))
        : projItems;
      for (const item of displayItems.slice(0, 15)) {
        const desc = item.description.length > maxLen ? item.description.slice(0, maxLen) + '...' : item.description;
        lines.push(`- ${escapeMd(desc)}`);
      }
      if (displayItems.length > 15) {
        lines.push(`- ... 还有 ${displayItems.length - 15} 项`);
      }
      lines.push('');
    }
  }

  // 问题与解决
  if (summary.problems.length > 0) {
    lines.push('## 问题与解决');
    lines.push('');
    for (let i = 0; i < summary.problems.length; i++) {
      const p = summary.problems[i];
      lines.push(`### 问题 ${i + 1}`);
      lines.push('');
      lines.push(`**现象**: ${escapeMd(p.problem)}`);
      lines.push('');
      if (p.troubleshooting.length > 0) {
        lines.push('**排查过程**:');
        for (const step of p.troubleshooting) {
          lines.push(`- ${escapeMd(step)}`);
        }
        lines.push('');
      }
      if (p.solution) {
        lines.push(`**解决**: ${escapeMd(p.solution)}`);
        lines.push('');
      } else {
        lines.push('**解决**: 待解决');
        lines.push('');
      }
    }
  }

  // 今日收获
  if (summary.highlights.length > 0) {
    lines.push('## 今日收获');
    lines.push('');
    for (const h of summary.highlights) {
      lines.push(escapeMd(h));
      lines.push('');
    }
  }

  lines.push('---');
  lines.push(`*由 [寸功不废](https://github.com/loganlink/no-effort-wasted) 自动生成*`);

  return lines.join('\n');
}

/** 将每日报告写入文件 */
export function writeDailyReport(summary: DailySummary, outputDir: string, options?: ReportOptions): string {
  const content = generateDailyReport(summary, options);
  const dir = path.join(outputDir, 'daily');
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${summary.date}.md`);
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}
