import { InsightEngine } from '../../src/insight/engine';
import { Session } from '../../src/models/session';
import { Message, MessageType } from '../../src/models/message';
import { ToolCall } from '../../src/models/tool-call';

function makeSession(overrides: Partial<Session> & { messages: Message[]; toolCalls?: ToolCall[] }): Session {
  return {
    id: overrides.id || 'test-session',
    projectPath: overrides.projectPath || 'E:\\TestProject',
    startTime: overrides.startTime || '2026-05-01T10:00:00Z',
    endTime: overrides.endTime || '2026-05-01T11:00:00Z',
    messages: overrides.messages,
    toolCalls: overrides.toolCalls || [],
    totalDurationMs: overrides.totalDurationMs || 3600000,
    wallClockMs: overrides.wallClockMs || 7200000,
    dataSource: 'claude-code',
  };
}

describe('InsightEngine', () => {
  describe('assessEfficiency', () => {
    it('returns zero values for empty sessions', () => {
      const engine = new InsightEngine();
      const result = engine.assessEfficiency([]);
      expect(result.avgPromptQuality).toBe(0);
      expect(result.avgIterationRounds).toBe(0);
      expect(result.avgSessionLength).toBe(0);
    });

    it('classifies low quality prompts', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '继续' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '好的' },
        { id: 'm-3', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:02:00Z', content: 'ok' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.assessEfficiency([session]);
      expect(result.avgPromptQuality).toBe(0);
      expect(result.lowQualityPrompts).toHaveLength(2);
    });

    it('classifies high quality prompts with file paths', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '修改 src/index.ts 中的路由逻辑' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '已修改' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.assessEfficiency([session]);
      expect(result.avgPromptQuality).toBe(1);
    });

    it('classifies high quality prompts with code keywords', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: 'function add(a, b) { return a + b; }' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.assessEfficiency([session]);
      expect(result.avgPromptQuality).toBe(1);
    });

    it('classifies high quality prompts by length >= 30', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '请帮我实现一个完整的用户认证模块，需要包含登录注册和权限管理功能' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.assessEfficiency([session]);
      expect(result.avgPromptQuality).toBe(1);
    });

    it('detects advanced tool usage from tool calls', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:00:00Z', content: '规划中', toolCalls: [{ id: 'tc-1', name: 'Skill', input: {} }] },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '进入计划', toolCalls: [{ id: 'tc-2', name: 'EnterPlanMode', input: {} }] },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.assessEfficiency([session]);
      expect(result.advancedToolUsage.skill).toBe(true);
      expect(result.advancedToolUsage.planMode).toBe(true);
    });

    it('counts iteration rounds correctly', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '开始' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '好的' },
        { id: 'm-3', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:02:00Z', content: '继续' },
        { id: 'm-4', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:03:00Z', content: '完成' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.assessEfficiency([session]);
      expect(result.avgIterationRounds).toBe(2);
    });
  });

  describe('analyzePatterns', () => {
    it('detects self-fix pattern', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:00:00Z', content: 'Error occurred', isError: true },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '已修复这个问题' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.analyzePatterns([session]);
      expect(result.selfFixCount).toBe(1);
      expect(result.guidedFixCount).toBe(0);
    });

    it('detects guided-fix pattern', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:00:00Z', content: 'Error occurred', isError: true },
        { id: 'm-2', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:01:00Z', content: '这里有个bug，不对' },
        { id: 'm-3', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:02:00Z', content: '已修复' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.analyzePatterns([session]);
      expect(result.selfFixCount).toBe(0);
      expect(result.guidedFixCount).toBe(1);
    });

    it('returns zero for sessions without errors', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '写个函数' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '好的' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.analyzePatterns([session]);
      expect(result.selfFixCount).toBe(0);
      expect(result.guidedFixCount).toBe(0);
      expect(result.retryLoopCount).toBe(0);
      expect(result.fixChains).toHaveLength(0);
    });

    it('extracts fix chain for self-fix', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:00:00Z', content: 'Error: module not found', isError: true },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '已修复这个问题' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.analyzePatterns([session]);
      expect(result.fixChains).toHaveLength(1);
      const chain = result.fixChains[0];
      expect(chain.resolved).toBe(true);
      expect(chain.steps[0].type).toBe('error');
      expect(chain.steps[1].type).toBe('agent_fix');
    });

    it('extracts fix chain with user feedback', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:00:00Z', content: 'Error: connection failed', isError: true },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '正在排查' },
        { id: 'm-3', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:02:00Z', content: '路径不对，应该是src/app.ts而不是dist/app.ts' },
        { id: 'm-4', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:03:00Z', content: '已修复' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.analyzePatterns([session]);
      expect(result.fixChains).toHaveLength(1);
      const chain = result.fixChains[0];
      expect(chain.resolved).toBe(true);
      expect(chain.steps).toHaveLength(4);
      expect(chain.steps[0].type).toBe('error');
      expect(chain.steps[1].type).toBe('agent_retry');
      expect(chain.steps[2].type).toBe('user_feedback');
      expect(chain.steps[3].type).toBe('agent_fix');
    });

    it('extracts unresolved fix chain', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:00:00Z', content: 'Error: timeout', isError: true },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '正在排查' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.analyzePatterns([session]);
      expect(result.fixChains).toHaveLength(1);
      expect(result.fixChains[0].resolved).toBe(false);
    });

    it('extracts retry loop with repeated errors', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:00:00Z', content: 'Error: build failed', isError: true },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '重新编译' },
        { id: 'm-3', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:02:00Z', content: 'Error: build failed', isError: true },
        { id: 'm-4', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:03:00Z', content: '依赖没装，先npm install' },
        { id: 'm-5', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:04:00Z', content: '已修复' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.analyzePatterns([session]);
      expect(result.fixChains).toHaveLength(1);
      const chain = result.fixChains[0];
      expect(chain.steps).toHaveLength(5);
      expect(chain.steps[0].type).toBe('error');
      expect(chain.steps[1].type).toBe('agent_retry');
      expect(chain.steps[2].type).toBe('error');
      expect(chain.steps[3].type).toBe('user_feedback');
      expect(chain.steps[4].type).toBe('agent_fix');
      expect(chain.resolved).toBe(true);
    });
  });

  describe('assessProjectMaturity', () => {
    it('returns initial phase for short-span sessions', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: 'test' },
      ];
      const session = makeSession({ messages: msgs, startTime: '2026-05-01T10:00:00Z' });
      const engine = new InsightEngine();
      const result = engine.assessProjectMaturity([session]);
      expect(result.projects).toHaveLength(1);
      expect(result.projects[0].activePhase).toBe('initial');
    });

    it('calculates edit depth from tool calls', () => {
      const toolCalls: ToolCall[] = [
        { id: 'tc-1', sessionId: 's-1', messageId: 'm-1', name: 'Edit', input: { file_path: 'src/index.ts' }, timestamp: '2026-05-01T10:00:00Z' },
        { id: 'tc-2', sessionId: 's-1', messageId: 'm-2', name: 'Edit', input: { file_path: 'src/index.ts' }, timestamp: '2026-05-01T10:01:00Z' },
        { id: 'tc-3', sessionId: 's-1', messageId: 'm-3', name: 'Edit', input: { file_path: 'src/index.ts' }, timestamp: '2026-05-01T10:02:00Z' },
        { id: 'tc-4', sessionId: 's-1', messageId: 'm-4', name: 'Read', input: { file_path: 'src/other.ts' }, timestamp: '2026-05-01T10:03:00Z' },
      ];
      const session = makeSession({ messages: [], toolCalls });
      const engine = new InsightEngine();
      const result = engine.assessProjectMaturity([session]);
      expect(result.projects[0].editDepth).toBe(3);
    });

    it('returns zero edit depth when no Edit calls', () => {
      const session = makeSession({ messages: [], toolCalls: [] });
      const engine = new InsightEngine();
      const result = engine.assessProjectMaturity([session]);
      expect(result.projects[0].editDepth).toBe(0);
    });
  });

  describe('generateInsights', () => {
    it('returns complete InsightSummary', () => {
      const msgs: Message[] = [
        { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '修改 src/app.ts' },
        { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '已修改' },
      ];
      const session = makeSession({ messages: msgs });
      const engine = new InsightEngine();
      const result = engine.generateInsights([session]);
      expect(result.efficiency).toBeDefined();
      expect(result.patterns).toBeDefined();
      expect(result.maturity).toBeDefined();
      expect(result.ahaMoments).toBeDefined();
      expect(Array.isArray(result.ahaMoments)).toBe(true);
      expect(result.maturity).toBeDefined();
      expect(result.efficiency.avgPromptQuality).toBeGreaterThan(0);
    });
  });
});
