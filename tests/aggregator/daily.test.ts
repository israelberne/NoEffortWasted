import { aggregateDaily } from '../../src/aggregator/daily';
import { Session } from '../../src/models/session';
import { Message, MessageType } from '../../src/models/message';

function makeSession(projectPath: string, startTime: string, durationMs: number): Session {
  return {
    id: 'test-session',
    projectPath,
    startTime,
    endTime: startTime,
    messages: [
      { id: 'm-1', sessionId: 'test-session', type: MessageType.User, timestamp: startTime, content: '帮我开发一个新功能' },
      { id: 'm-2', sessionId: 'test-session', type: MessageType.Assistant, timestamp: startTime, content: '好的，我来实现这个功能' },
    ],
    toolCalls: [],
    totalDurationMs: durationMs,
    wallClockMs: durationMs * 2,
    dataSource: 'claude-code',
  };
}

describe('aggregateDaily', () => {
  it('returns empty array for empty sessions', () => {
    expect(aggregateDaily([])).toHaveLength(0);
  });

  it('groups sessions by date', () => {
    const s1 = makeSession('E:\\ProjectA', '2026-05-01T10:00:00Z', 3600000);
    const s2 = makeSession('E:\\ProjectA', '2026-05-02T10:00:00Z', 7200000);

    const summaries = aggregateDaily([s1, s2]);
    expect(summaries).toHaveLength(2);
    expect(summaries[0].date).toBe('2026-05-01');
    expect(summaries[1].date).toBe('2026-05-02');
  });

  it('computes duration and wallClock correctly', () => {
    const s1 = makeSession('E:\\ProjectA', '2026-05-01T10:00:00Z', 3600000);
    const s2 = makeSession('E:\\ProjectA', '2026-05-01T14:00:00Z', 7200000);

    const summaries = aggregateDaily([s1, s2]);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].totalDurationMs).toBe(10800000);
    expect(summaries[0].wallClockMs).toBe(21600000);
  });

  it('assigns highlights to correct date based on timestamp', () => {
    const session: Session = {
      id: 's-1',
      projectPath: 'E:\\ProjectA',
      startTime: '2026-05-01T10:00:00Z',
      endTime: '2026-05-01T11:00:00Z',
      messages: [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '帮我开发一个新功能' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '好的' },
        { id: 'm-3', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T11:00:00Z', content: '完成了功能开发', systemSubtype: 'away_summary' },
      ],
      toolCalls: [],
      totalDurationMs: 3600000,
      wallClockMs: 7200000,
      dataSource: 'claude-code',
    };

    const summaries = aggregateDaily([session]);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].highlights).toHaveLength(1);
    expect(summaries[0].highlights[0]).toBe('完成了功能开发');
  });

  it('does not assign highlights to wrong date', () => {
    const s1: Session = {
      id: 's-1',
      projectPath: 'E:\\ProjectA',
      startTime: '2026-05-01T10:00:00Z',
      endTime: '2026-05-01T11:00:00Z',
      messages: [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '帮我开发一个新功能' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T11:00:00Z', content: '完成了功能开发', systemSubtype: 'away_summary' },
      ],
      toolCalls: [],
      totalDurationMs: 3600000,
      wallClockMs: 7200000,
      dataSource: 'claude-code',
    };

    const s2: Session = {
      id: 's-2',
      projectPath: 'E:\\ProjectA',
      startTime: '2026-05-02T10:00:00Z',
      endTime: '2026-05-02T11:00:00Z',
      messages: [
        { id: 'm-3', sessionId: 's-2', type: MessageType.User, timestamp: '2026-05-02T10:00:00Z', content: '继续开发' },
      ],
      toolCalls: [],
      totalDurationMs: 1800000,
      wallClockMs: 3600000,
      dataSource: 'claude-code',
    };

    const summaries = aggregateDaily([s1, s2]);
    expect(summaries).toHaveLength(2);
    // highlight 应在 5月1日，不在 5月2日
    const day1 = summaries.find(d => d.date === '2026-05-01');
    const day2 = summaries.find(d => d.date === '2026-05-02');
    expect(day1!.highlights).toHaveLength(1);
    expect(day2!.highlights).toHaveLength(0);
  });

  it('collects projects from sessions', () => {
    const s1 = makeSession('E:\\ProjectA', '2026-05-01T10:00:00Z', 3600000);
    const s2 = makeSession('E:\\ProjectB', '2026-05-01T14:00:00Z', 7200000);

    const summaries = aggregateDaily([s1, s2]);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].projects).toContain('E:\\ProjectA');
    expect(summaries[0].projects).toContain('E:\\ProjectB');
  });

  it('distributes cross-day session messages to correct dates', () => {
    const session: Session = {
      id: 's-cross',
      projectPath: 'E:\\ProjectA',
      startTime: '2026-05-01T23:50:00Z',
      endTime: '2026-05-02T01:10:00Z',
      messages: [
        { id: 'm-1', sessionId: 's-cross', type: MessageType.User, timestamp: '2026-05-01T23:50:00Z', content: '开始工作' },
        { id: 'm-2', sessionId: 's-cross', type: MessageType.Assistant, timestamp: '2026-05-01T23:55:00Z', content: '好的' },
        { id: 'm-3', sessionId: 's-cross', type: MessageType.User, timestamp: '2026-05-02T00:10:00Z', content: '继续工作' },
        { id: 'm-4', sessionId: 's-cross', type: MessageType.Assistant, timestamp: '2026-05-02T00:15:00Z', content: '继续' },
      ],
      toolCalls: [],
      totalDurationMs: 3600000,
      wallClockMs: 7200000,
      dataSource: 'claude-code',
    };

    const summaries = aggregateDaily([session]);
    expect(summaries).toHaveLength(2);
    const day1 = summaries.find(d => d.date === '2026-05-01');
    const day2 = summaries.find(d => d.date === '2026-05-02');
    // 消息按 timestamp 归日
    expect(day1!.messageCount).toBe(2);
    expect(day2!.messageCount).toBe(2);
    // session 在两天都出现
    expect(day1!.sessionCount).toBe(1);
    expect(day2!.sessionCount).toBe(1);
    // totalDurationMs/wallClockMs 按 startTime 归入第一天
    expect(day1!.totalDurationMs).toBe(3600000);
    expect(day2!.totalDurationMs).toBe(0);
  });
});