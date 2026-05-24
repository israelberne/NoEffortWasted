import { Classifier } from '../../src/classifier/engine';
import { Session, ProblemSolution } from '../../src/models/session';
import { Message, MessageType } from '../../src/models/message';

function makeSession(projectPath: string, messages: Message[]): Session {
  return {
    id: 'test-session',
    projectPath,
    startTime: '2026-05-01T10:00:00Z',
    endTime: '2026-05-01T11:00:00Z',
    messages,
    toolCalls: [],
    totalDurationMs: 3600000,
    wallClockMs: 7200000,
    dataSource: 'claude-code',
  };
}

describe('Classifier', () => {
  describe('classify', () => {
    it('returns ClassifiedItem[] from sessions', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '帮我修复这个bug' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const items = classifier.classify([session]);
      expect(items.length).toBeGreaterThan(0);
    });
  });

  describe('extractProblems', () => {
    it('detects api_error as a problem', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T10:00:00Z', content: 'Error: connection failed', systemSubtype: 'api_error' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '已修复连接问题' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const problems = classifier.extractProblems([session]);
      expect(problems).toHaveLength(1);
      expect(problems[0].solution).toBeDefined();
      expect(problems[0].projectPath).toBe('E:\\ProjectA');
    });

    it('detects unsolved problems', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T10:00:00Z', content: 'Error: something broke', systemSubtype: 'api_error' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '正在排查中...' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const problems = classifier.extractProblems([session]);
      expect(problems).toHaveLength(1);
      expect(problems[0].solution).toBeUndefined();
    });

    it('detects error keywords in content', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '遇到了一个报错，代码运行失败' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const problems = classifier.extractProblems([session]);
      expect(problems).toHaveLength(1);
    });

    it('returns empty for sessions without errors', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '帮我开发新功能' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const problems = classifier.extractProblems([session]);
      expect(problems).toHaveLength(0);
    });

    it('uses session.projectPath for problem projectPath', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T10:00:00Z', content: 'Error: test', systemSubtype: 'api_error' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const problems = classifier.extractProblems([session]);
      expect(problems[0].projectPath).toBe('E:\\ProjectA');
    });
  });

  describe('extractHighlights', () => {
    it('extracts away_summary content with timestamp', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T11:00:00Z', content: '完成了功能开发', systemSubtype: 'away_summary' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const highlights = classifier.extractHighlights([session]);
      expect(highlights).toHaveLength(1);
      expect(highlights[0].content).toBe('完成了功能开发');
      expect(highlights[0].timestamp).toBe('2026-05-01T11:00:00Z');
      expect(highlights[0].projectPath).toBe('E:\\ProjectA');
    });

    it('skips empty away_summary', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T11:00:00Z', content: '', systemSubtype: 'away_summary' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const highlights = classifier.extractHighlights([session]);
      expect(highlights).toHaveLength(0);
    });

    it('skips non-away_summary system messages', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.System, timestamp: '2026-05-01T10:00:00Z', content: 'hook result', systemSubtype: 'stop_hook_summary' },
      ];
      const session = makeSession('E:\\ProjectA', msgs);
      const classifier = new Classifier();
      const highlights = classifier.extractHighlights([session]);
      expect(highlights).toHaveLength(0);
    });
  });
});