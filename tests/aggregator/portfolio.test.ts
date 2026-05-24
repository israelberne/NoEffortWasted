import { aggregateProject, aggregatePortfolio } from '../../src/aggregator/portfolio';
import { Session } from '../../src/models/session';
import { Message, MessageType } from '../../src/models/message';
import { DailySummary } from '../../src/models/daily-summary';

function makeSession(projectPath: string, startTime: string, durationMs: number, msgCount: number, tcCount: number): Session {
  const messages: Message[] = [];
  for (let i = 0; i < msgCount; i++) {
    messages.push({
      id: `msg-${i}`,
      sessionId: 'test-session',
      type: i % 2 === 0 ? MessageType.User : MessageType.Assistant,
      timestamp: startTime,
      content: i === 0 ? '帮我开发一个新功能' : '好的，我来实现',
    });
  }

  const toolCalls = [];
  for (let i = 0; i < tcCount; i++) {
    toolCalls.push({
      id: `tc-${i}`,
      sessionId: 'test-session',
      messageId: 'msg-1',
      name: 'Bash',
      input: { command: 'echo test' },
      timestamp: startTime,
      projectPath,
    });
  }

  return {
    id: 'test-session',
    projectPath,
    startTime,
    endTime: startTime,
    messages,
    toolCalls,
    totalDurationMs: durationMs,
    wallClockMs: durationMs * 2,
    dataSource: 'claude-code',
  };
}

describe('aggregateProject', () => {
  it('returns empty array for empty sessions', () => {
    expect(aggregateProject([])).toHaveLength(0);
  });

  it('groups sessions by projectPath', () => {
    const s1 = makeSession('E:\\ProjectA', '2026-05-01T10:00:00Z', 3600000, 10, 5);
    const s2 = makeSession('E:\\ProjectA', '2026-05-02T10:00:00Z', 7200000, 20, 10);
    const s3 = makeSession('E:\\ProjectB', '2026-05-01T10:00:00Z', 1800000, 5, 2);

    const projects = aggregateProject([s1, s2, s3]);
    expect(projects).toHaveLength(2);

    const projA = projects.find(p => p.name === 'ProjectA');
    expect(projA).toBeDefined();
    expect(projA!.sessionCount).toBe(2);
    expect(projA!.messageCount).toBe(30);
    expect(projA!.toolCallCount).toBe(15);
    expect(projA!.totalDurationMs).toBe(10800000);
    expect(projA!.wallClockMs).toBe(21600000);

    const projB = projects.find(p => p.name === 'ProjectB');
    expect(projB).toBeDefined();
    expect(projB!.sessionCount).toBe(1);
  });

  it('uses "unknown" for sessions without projectPath', () => {
    const s = makeSession('', '2026-05-01T10:00:00Z', 1000, 2, 0);
    s.projectPath = undefined as any;
    const projects = aggregateProject([s]);
    expect(projects[0].name).toBe('unknown');
  });

  it('sorts projects by startDate', () => {
    const s1 = makeSession('E:\\Later', '2026-05-10T10:00:00Z', 1000, 2, 0);
    const s2 = makeSession('E:\\Earlier', '2026-04-25T10:00:00Z', 1000, 2, 0);
    const projects = aggregateProject([s1, s2]);
    expect(projects[0].name).toBe('Earlier');
    expect(projects[1].name).toBe('Later');
  });

  it('counts solvedProblems from Classifier.extractProblems', () => {
    // 构造一个包含错误消息和修复消息的 session
    const session: Session = {
      id: 's-1',
      projectPath: 'E:\\ProjectA',
      startTime: '2026-05-01T10:00:00Z',
      endTime: '2026-05-01T11:00:00Z',
      messages: [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T10:00:00Z', content: 'Error: connection failed', systemSubtype: 'api_error' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '已修复连接问题' },
      ],
      toolCalls: [],
      totalDurationMs: 1000,
      wallClockMs: 2000,
      dataSource: 'claude-code',
    };

    const projects = aggregateProject([session]);
    expect(projects).toHaveLength(1);
    expect(projects[0].solvedProblems).toBe(1);
  });

  it('counts unsolved problems separately', () => {
    const session: Session = {
      id: 's-1',
      projectPath: 'E:\\ProjectA',
      startTime: '2026-05-01T10:00:00Z',
      endTime: '2026-05-01T11:00:00Z',
      messages: [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T10:00:00Z', content: 'Error: something broke', systemSubtype: 'api_error' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '正在排查...' },
      ],
      toolCalls: [],
      totalDurationMs: 1000,
      wallClockMs: 2000,
      dataSource: 'claude-code',
    };

    const projects = aggregateProject([session]);
    expect(projects[0].solvedProblems).toBe(0);
  });
});

describe('aggregatePortfolio', () => {
  it('computes total stats correctly', () => {
    const s1 = makeSession('E:\\ProjectA', '2026-05-01T10:00:00Z', 3600000, 10, 5);
    const s2 = makeSession('E:\\ProjectB', '2026-05-02T10:00:00Z', 7200000, 20, 10);

    const dailySummaries: DailySummary[] = [{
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

    const portfolio = aggregatePortfolio([s1, s2], dailySummaries);
    expect(portfolio.totalSessions).toBe(2);
    expect(portfolio.totalMessages).toBe(30);
    expect(portfolio.totalToolCalls).toBe(15);
    expect(portfolio.totalDurationMs).toBe(10800000);
    expect(portfolio.wallClockMs).toBe(21600000);
    expect(portfolio.totalProjects).toBe(2);
  });

  it('builds daily timeline from summaries', () => {
    const dailySummaries: DailySummary[] = [
      { date: '2026-05-01', totalDurationMs: 3600000, wallClockMs: 7200000, sessionCount: 1, projects: [], messageCount: 0, toolCallCount: 0, byCategory: {} as any, problems: [], highlights: [] },
      { date: '2026-05-02', totalDurationMs: 7200000, wallClockMs: 14400000, sessionCount: 2, projects: [], messageCount: 0, toolCallCount: 0, byCategory: {} as any, problems: [], highlights: [] },
    ];

    const portfolio = aggregatePortfolio([], dailySummaries);
    expect(portfolio.dailyTimeline).toHaveLength(2);
    expect(portfolio.dailyTimeline[0].date).toBe('2026-05-01');
    expect(portfolio.dailyTimeline[0].durationMs).toBe(3600000);
  });
});