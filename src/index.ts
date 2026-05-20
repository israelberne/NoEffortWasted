import * as path from 'path';
import * as fs from 'fs';
import { loadConfig, NewConfig } from './config/loader';
import { ClaudeCodeDataSource } from './datasource/claude-code';
import { aggregateDaily } from './aggregator/daily';
import { aggregatePortfolio } from './aggregator/portfolio';
import { writeDailyReport } from './report/markdown/daily-report';
import { writePortfolioMd } from './report/markdown/portfolio';
import { DailySummary } from './models/daily-summary';
import { Portfolio } from './models/project-summary';
import { Session } from './models/session';

async function scan(config: NewConfig): Promise<{
  sessions: Session[];
  dailySummaries: DailySummary[];
  portfolio: Portfolio;
}> {
  const cc = config.datasources['claude-code'];
  if (!cc || !cc.enabled) {
    throw new Error('Claude Code 数据源未启用');
  }

  console.log('扫描 Claude Code 数据目录...');
  const dataSource = new ClaudeCodeDataSource(cc.dataDir, cc.excludeProjects);
  const fileCount = await dataSource.scan();
  console.log(`发现 ${fileCount} 个会话文件`);

  console.log('解析会话数据...');
  const sessions = await dataSource.getSessions();
  console.log(`成功解析 ${sessions.length} 个会话`);

  console.log('分类与聚合...');
  const dailySummaries = aggregateDaily(sessions);
  const portfolio = aggregatePortfolio(sessions, dailySummaries);

  console.log(`生成 ${dailySummaries.length} 份每日报告`);

  return { sessions, dailySummaries, portfolio };
}

function generateReports(
  dailySummaries: DailySummary[],
  portfolio: Portfolio,
  outputDir: string,
): void {
  const absOutput = path.resolve(outputDir);
  fs.mkdirSync(absOutput, { recursive: true });

  console.log('生成每日报告...');
  for (const summary of dailySummaries) {
    const filePath = writeDailyReport(summary, absOutput);
    console.log(`  -> ${filePath}`);
  }

  console.log('生成作品集总览...');
  const portfolioPath = writePortfolioMd(portfolio, dailySummaries, absOutput);
  console.log(`  -> ${portfolioPath}`);
}

async function serve(config: NewConfig): Promise<void> {
  // 先扫描生成数据
  const { sessions, dailySummaries, portfolio } = await scan(config);
  generateReports(dailySummaries, portfolio, config.output.dir);

  // 启动 Web 服务
  const { startServer } = await import('./web/server');
  await startServer(config, { sessions, dailySummaries, portfolio });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0] || 'serve';

  const configPath = path.resolve(__dirname, '..', 'new.config.yaml');
  const config = loadConfig(configPath);

  switch (command) {
    case 'scan': {
      const { dailySummaries, portfolio } = await scan(config);
      generateReports(dailySummaries, portfolio, config.output.dir);
      console.log('\n扫描完成！报告已生成到 output/ 目录。');
      break;
    }
    case 'serve': {
      await serve(config);
      break;
    }
    default:
      console.log(`用法: new [scan|serve]`);
      console.log('  scan  - 扫描数据并生成报告');
      console.log('  serve - 扫描数据、生成报告并启动 Web 服务');
  }
}

main().catch(err => {
  console.error('运行出错:', err);
  process.exit(1);
});
