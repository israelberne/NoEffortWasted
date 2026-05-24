import { generateDailyReport } from '../../../src/report/markdown/daily-report';
import { DailySummary } from '../../../src/models/daily-summary';
import { ClassifiedItem, ProblemSolution } from '../../../src/models/session';
import { Category } from '../../../src/models/category';

function makeSummary(): DailySummary {
  return {
    date: '2026-05-01',
    projects: ['E:\\ProjectA'],
    sessionCount: 1,
    messageCount: 10,
    toolCallCount: 5,
    totalDurationMs: 3600000,
    wallClockMs: 7200000,
    byCategory: {
      [Category.Core]: [
        { category: Category.Core, timestamp: '2026-05-01T10:00:00Z', description: 'Bash: npm test', sessionId: 's-1' },
        { category: Category.Core, timestamp: '2026-05-01T10:01:00Z', description: '帮我开发新功能', sessionId: 's-1' },
      ] as ClassifiedItem[],
      [Category.Tools]: [] as ClassifiedItem[],
      [Category.Skills]: [] as ClassifiedItem[],
      [Category.Memory]: [] as ClassifiedItem[],
      [Category.Hooks]: [] as ClassifiedItem[],
      [Category.Prompts]: [] as ClassifiedItem[],
    },
    problems: [],
    highlights: [],
  };
}

describe('generateDailyReport', () => {
  it('filters tool-call noise from Core by default', () => {
    const summary = makeSummary();
    const md = generateDailyReport(summary);
    // 默认 includeRawCommands=false，Core 中应过滤 Bash: 开头的条目
    expect(md).toContain('帮我开发新功能');
    expect(md).not.toContain('Bash: npm test');
  });

  it('includes raw commands when includeRawCommands=true', () => {
    const summary = makeSummary();
    const md = generateDailyReport(summary, { includeRawCommands: true });
    expect(md).toContain('帮我开发新功能');
    expect(md).toContain('Bash: npm test');
  });

  it('uses default summaryMaxLength of 200', () => {
    const summary = makeSummary();
    const md = generateDailyReport(summary);
    expect(md).toContain('2026-05-01');
  });

  it('truncates long descriptions with summaryMaxLength', () => {
    const longDesc = 'A'.repeat(300);
    const summary: DailySummary = {
      date: '2026-05-01',
      projects: ['E:\\ProjectA'],
      sessionCount: 1,
      messageCount: 1,
      toolCallCount: 0,
      totalDurationMs: 1000,
      wallClockMs: 2000,
      byCategory: {
        [Category.Core]: [
          { category: Category.Core, timestamp: '2026-05-01T10:00:00Z', description: longDesc, sessionId: 's-1' },
        ] as ClassifiedItem[],
        [Category.Tools]: [] as ClassifiedItem[],
        [Category.Skills]: [] as ClassifiedItem[],
        [Category.Memory]: [] as ClassifiedItem[],
        [Category.Hooks]: [] as ClassifiedItem[],
        [Category.Prompts]: [] as ClassifiedItem[],
      },
      problems: [],
      highlights: [],
    };
    const md = generateDailyReport(summary, { summaryMaxLength: 50, includeRawCommands: true });
    expect(md).toContain('A'.repeat(50) + '...');
    expect(md).not.toContain('A'.repeat(51));
  });
});