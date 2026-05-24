import * as path from 'path';
import * as fs from 'fs';
import { InsightSummary, EfficiencyReport, PatternReport, MaturityReport, ProjectMaturity, ActivePhase } from '../../models/insight';
import { formatDuration, escapeMd } from './helpers';

const PHASE_LABEL: Record<ActivePhase, string> = {
  initial: '初始阶段',
  iterative: '迭代阶段',
  maintenance: '维护阶段',
};

/** 生成洞察报告 Markdown */
export function generateInsightReport(insight: InsightSummary): string {
  const lines: string[] = [];

  lines.push('# 协作洞察报告');
  lines.push('');
  lines.push('> 寸功不废 -- 深度分析你的 AI 编程实践');
  lines.push('');

  lines.push('## 协作效率');
  lines.push('');
  renderEfficiency(insight.efficiency, lines);

  lines.push('## 解决模式');
  lines.push('');
  renderPatterns(insight.patterns, lines);

  lines.push('## 项目成熟度');
  lines.push('');
  renderMaturity(insight.maturity, lines);

  return lines.join('\n');
}

/** 写入洞察报告文件 */
export function writeInsightReport(insight: InsightSummary, outputDir: string): string {
  const content = generateInsightReport(insight);
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
  const filePath = path.join(outputDir, 'insight-report.md');
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

function renderEfficiency(r: EfficiencyReport, lines: string[]): void {
  const pct = (r.avgPromptQuality * 100).toFixed(1);
  lines.push(`- **指令质量评分**: ${pct}%（高质量 prompt 占比）`);
  lines.push(`- **平均迭代轮次**: ${r.avgIterationRounds.toFixed(1)}`);
  lines.push(`- **平均会话长度**: ${r.avgSessionLength.toFixed(1)} 条消息`);
  lines.push(`- **高级能力使用**: Skill ${r.advancedToolUsage.skill ? '✓' : '✗'} | Plan Mode ${r.advancedToolUsage.planMode ? '✓' : '✗'} | Compact ${r.advancedToolUsage.compact ? '✓' : '✗'}`);
  if (r.lowQualityPrompts.length > 0) {
    lines.push('');
    lines.push('**低质量指令词样本**:');
    for (const p of r.lowQualityPrompts) {
      lines.push(`  - \`${escapeMd(p)}\``);
    }
  }
  lines.push('');
}

function renderPatterns(r: PatternReport, lines: string[]): void {
  lines.push(`- **自主修复**: ${r.selfFixCount} 次`);
  lines.push(`- **引导后修复**: ${r.guidedFixCount} 次`);
  lines.push(`- **反复试错循环**: ${r.retryLoopCount} 个`);
  if (r.avgFixTimeMs > 0) {
    lines.push(`- **平均修复耗时**: ${formatDuration(r.avgFixTimeMs)}`);
  }
  if (r.retryPatterns.length > 0) {
    lines.push('');
    lines.push('| 错误模式 | 出现次数 | 项目 |');
    lines.push('|----------|---------|------|');
    for (const rp of r.retryPatterns) {
      lines.push(`| ${escapeMd(rp.errorPattern)} | ${rp.count} | ${escapeMd(rp.projectPath || '')} |`);
    }
  }
  lines.push('');
}

function renderMaturity(r: MaturityReport, lines: string[]): void {
  if (r.projects.length === 0) {
    lines.push('_暂无项目数据_');
    lines.push('');
    return;
  }
  lines.push('| 项目 | 阶段 | 提交数 | 推送 | 编辑深度 |');
  lines.push('|------|------|--------|------|---------|');
  for (const p of r.projects) {
    lines.push(`| ${escapeMd(p.name)} | ${PHASE_LABEL[p.activePhase]} | ${p.commitCount} | ${p.hasPush ? '✓' : '✗'} | ${p.editDepth.toFixed(1)} |`);
  }
  lines.push('');
}
