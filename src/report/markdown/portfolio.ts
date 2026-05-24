import * as path from 'path';
import * as fs from 'fs';
import { Portfolio, ProjectSummary } from '../../models/project-summary';
import { DailySummary } from '../../models/daily-summary';
import { formatDuration } from './helpers';

interface ReportOptions {
  /** 是否生成作品集报告 */
  generatePortfolio?: boolean;
}

/** 生成作品集总览 Markdown */
export function generatePortfolioMd(portfolio: Portfolio, dailySummaries: DailySummary[], options?: ReportOptions): string {
  const lines: string[] = [];

  lines.push('# 寸功不废 -- AI 编程实践作品集');
  lines.push('');
  lines.push('> 你的每一分钟投入，都会被记录，不会被浪费。每一份努力都沉淀为新成果。');
  lines.push('');

  // 总览数据
  lines.push('## 实践总览');
  lines.push('');
  lines.push(`| 指标 | 数值 |`);
  lines.push(`|------|------|`);
  lines.push(`| 实践周期 | ${portfolio.startDate} ~ ${portfolio.endDate} |`);
  lines.push(`| 活跃项目 | ${portfolio.totalProjects} |`);
  lines.push(`| 会话数 | ${portfolio.totalSessions} |`);
  lines.push(`| 消息数 | ${portfolio.totalMessages} |`);
  lines.push(`| 工具调用 | ${portfolio.totalToolCalls} |`);
  lines.push(`| 累计投入 | ${formatDuration(portfolio.totalDurationMs)} |`);
  lines.push('');

  // 项目详情
  lines.push('## 项目详情');
  lines.push('');

  for (const proj of portfolio.projects) {
    lines.push(`### ${proj.name}`);
    lines.push('');
    lines.push(`- 路径: \`${proj.path}\``);
    lines.push(`- 活跃期: ${proj.startDate} ~ ${proj.endDate}`);
    lines.push(`- 会话数: ${proj.sessionCount}`);
    lines.push(`- 消息数: ${proj.messageCount}`);
    lines.push(`- 工具调用: ${proj.toolCallCount}`);
    lines.push(`- 投入时间: ${formatDuration(proj.totalDurationMs)}`);
    lines.push('');

    if (proj.coreTasks.length > 0) {
      lines.push('**核心任务**:');
      for (const task of proj.coreTasks) {
        lines.push(`- ${task}`);
      }
      lines.push('');
    }

    if (Object.keys(proj.toolStats).length > 0) {
      lines.push('**工具使用**:');
      const sorted = Object.entries(proj.toolStats).sort((a, b) => b[1] - a[1]);
      for (const [tool, count] of sorted) {
        lines.push(`- ${tool}: ${count}次`);
      }
      lines.push('');
    }
  }

  // 工具使用统计
  lines.push('## 工具使用统计');
  lines.push('');
  const sortedTools = Object.entries(portfolio.toolStats).sort((a, b) => b[1] - a[1]);
  lines.push('| 工具 | 调用次数 |');
  lines.push('|------|---------|');
  for (const [tool, count] of sortedTools) {
    lines.push(`| ${tool} | ${count} |`);
  }
  lines.push('');

  // 每日投入时间线
  lines.push('## 每日投入时间线');
  lines.push('');
  lines.push('```');
  for (const day of portfolio.dailyTimeline) {
    const bar = '█'.repeat(Math.max(1, Math.round(day.durationMs / 60000 / 5)));
    lines.push(`${day.date} ${bar} ${formatDuration(day.durationMs)}`);
  }
  lines.push('```');
  lines.push('');

  // 每日报告索引
  lines.push('## 每日报告');
  lines.push('');
  for (const day of dailySummaries) {
    lines.push(`- [${day.date}](./daily/${day.date}.md) -- ${day.sessionCount}个会话，${formatDuration(day.totalDurationMs)}`);
  }
  lines.push('');

  lines.push('---');
  lines.push(`*由 [寸功不废](https://github.com/loganlink/no-effort-wasted) 自动生成*`);

  return lines.join('\n');
}

/** 将作品集写入文件 */
export function writePortfolioMd(portfolio: Portfolio, dailySummaries: DailySummary[], outputDir: string, options?: ReportOptions): string {
  if (options?.generatePortfolio === false) return '';
  const content = generatePortfolioMd(portfolio, dailySummaries, options);
  const filePath = path.join(outputDir, 'portfolio.md');
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}
