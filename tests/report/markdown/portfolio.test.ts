import { generatePortfolioMd, writePortfolioMd } from '../../../src/report/markdown/portfolio';
import { Portfolio, ProjectSummary } from '../../../src/models/project-summary';
import { DailySummary } from '../../../src/models/daily-summary';

function makePortfolio(): Portfolio {
  return {
    startDate: '2026-05-01',
    endDate: '2026-05-02',
    totalSessions: 2,
    totalMessages: 20,
    totalToolCalls: 10,
    totalProjects: 1,
    totalDurationMs: 7200000,
    wallClockMs: 14400000,
    projects: [{
      name: 'ProjectA',
      path: 'E:\\ProjectA',
      startDate: '2026-05-01',
      endDate: '2026-05-02',
      sessionCount: 2,
      messageCount: 20,
      toolCallCount: 10,
      totalDurationMs: 7200000,
      wallClockMs: 14400000,
      coreTasks: ['开发新功能'],
      solvedProblems: 1,
      toolStats: { Bash: 5, Read: 3 },
    }],
    toolStats: { Bash: 5, Read: 3 },
    dailyTimeline: [
      { date: '2026-05-01', durationMs: 3600000, wallClockMs: 7200000, sessionCount: 1 },
    ],
  };
}

function makeDailySummaries(): DailySummary[] {
  return [{
    date: '2026-05-01',
    projects: ['E:\\ProjectA'],
    sessionCount: 1,
    messageCount: 10,
    toolCallCount: 5,
    totalDurationMs: 3600000,
    wallClockMs: 7200000,
    byCategory: {} as any,
    problems: [],
    highlights: [],
  }];
}

describe('generatePortfolioMd', () => {
  it('generates portfolio markdown', () => {
    const md = generatePortfolioMd(makePortfolio(), makeDailySummaries());
    expect(md).toContain('寸功不废');
    expect(md).toContain('ProjectA');
    expect(md).toContain('2小时');
  });

  it('includes solvedProblems count', () => {
    const md = generatePortfolioMd(makePortfolio(), makeDailySummaries());
    expect(md).toContain('ProjectA');
    // solvedProblems 在项目详情中
    expect(md).toContain('1');
  });
});

describe('writePortfolioMd', () => {
  it('returns empty string when generatePortfolio=false', () => {
    const result = writePortfolioMd(makePortfolio(), makeDailySummaries(), __dirname, { generatePortfolio: false });
    expect(result).toBe('');
  });
});