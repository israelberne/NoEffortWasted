import { classifyMessage } from '../../../src/classifier/rules/tools';
import { Message, MessageType, ToolCallRef } from '../../../src/models/message';
import { Category } from '../../../src/models/category';
import { ToolCall } from '../../../src/models/tool-call';

function makeUserMsg(content: string): Message {
  return {
    id: 'test-id',
    sessionId: 'test-session',
    type: MessageType.User,
    timestamp: '2026-05-18T10:00:00.000Z',
    content,
  };
}

function makeAssistantMsg(content: string, toolRefs?: ToolCallRef[]): Message {
  return {
    id: 'test-id',
    sessionId: 'test-session',
    type: MessageType.Assistant,
    timestamp: '2026-05-18T10:01:00.000Z',
    content,
    toolCalls: toolRefs,
  };
}

function makeSystemMsg(subtype: string, content: string): Message {
  return {
    id: 'test-id',
    sessionId: 'test-session',
    type: MessageType.System,
    timestamp: '2026-05-18T10:02:00.000Z',
    content,
    systemSubtype: subtype,
  };
}

function makeToolRef(name: string, input: Record<string, unknown>): ToolCallRef {
  return { id: 'tc-1', name, input };
}

function makeToolCall(name: string, input: Record<string, unknown>): ToolCall {
  return {
    id: 'tc-1',
    sessionId: 'test-session',
    messageId: 'test-id',
    name,
    input,
    timestamp: '2026-05-18T10:01:00.000Z',
  };
}

describe('classifyMessage', () => {
  describe('User messages', () => {
    it('short content (<5 chars) produces no items', () => {
      const items = classifyMessage(makeUserMsg('hi'), []);
      expect(items).toHaveLength(0);
    });

    it('empty content produces no items', () => {
      const items = classifyMessage(makeUserMsg(''), []);
      expect(items).toHaveLength(0);
    });

    it('normal user message -> Core', () => {
      const items = classifyMessage(makeUserMsg('帮我修复这个bug'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Core);
    });

    it('<local-command content is filtered', () => {
      const items = classifyMessage(makeUserMsg('<local-command-caveat>...'), []);
      expect(items).toHaveLength(0);
    });

    it('<command-name content is filtered', () => {
      const items = classifyMessage(makeUserMsg('<command-name>/model</command-name>'), []);
      expect(items).toHaveLength(0);
    });

    it('/memory keyword -> Memory', () => {
      const items = classifyMessage(makeUserMsg('/memory save this important fact'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Memory);
    });

    it('MEMORY.md keyword -> Memory', () => {
      const items = classifyMessage(makeUserMsg('更新 MEMORY.md 文件内容'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Memory);
    });

    it('/model command -> Prompts', () => {
      const items = classifyMessage(makeUserMsg('/model claude-opus-4'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Prompts);
    });

    it('/config command -> Prompts', () => {
      const items = classifyMessage(makeUserMsg('/config set theme dark'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Prompts);
    });
  });

  describe('Assistant messages', () => {
    it('Skill tool call -> Skills', () => {
      const tc = makeToolRef('Skill', { skill: 'frontend-design' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Skills);
    });

    it('Bash tool call -> Tools', () => {
      const tc = makeToolRef('Bash', { command: 'npm test' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Tools);
    });

    it('Read tool call -> Tools', () => {
      const tc = makeToolRef('Read', { file_path: '/src/index.ts' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Tools);
    });

    it('TaskCreate is filtered (no item)', () => {
      const tc = makeToolRef('TaskCreate', { subject: 'test' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(0);
    });

    it('Read with MEMORY.md file_path -> Memory', () => {
      const tc = makeToolRef('Read', { file_path: 'MEMORY.md' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Memory);
    });

    it('Read with CLAUDE.md file_path -> Prompts', () => {
      const tc = makeToolRef('Read', { file_path: '/project/CLAUDE.md' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Prompts);
    });

    it('Write with .claude/rules file_path -> Prompts', () => {
      const tc = makeToolRef('Write', { file_path: '.claude/rules/typescript.md' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Prompts);
    });

    it('Write with CLAUDE.md file_path ending -> Prompts', () => {
      const tc = makeToolRef('Write', { file_path: '/project/CLAUDE.md' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Prompts);
    });

    it('non-builtin tool with MEMORY.md file_path -> Memory', () => {
      const tc = makeToolRef('SomeTool', { file_path: 'MEMORY.md' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Memory);
    });

    it('non-builtin tool with CLAUDE.md file_path -> Prompts', () => {
      const tc = makeToolRef('SomeTool', { file_path: '/project/CLAUDE.md' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Prompts);
    });

    it('non-builtin tool with .claude/rules file_path -> Prompts', () => {
      const tc = makeToolRef('SomeTool', { file_path: '.claude/rules/typescript.md' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Prompts);
    });

    it('unknown tool name defaults to Tools', () => {
      const tc = makeToolRef('CustomTool', { arg: 'value' });
      const items = classifyMessage(makeAssistantMsg('', [tc]), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Tools);
    });

    it('text-only reply >10 chars -> Core', () => {
      const items = classifyMessage(makeAssistantMsg('这是AI的回复内容，长度超过十个字符'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Core);
    });

    it('text-only reply <=10 chars -> no Core item', () => {
      const items = classifyMessage(makeAssistantMsg('好的'), []);
      expect(items).toHaveLength(0);
    });

    it('text starting with "No response" -> no Core item', () => {
      const items = classifyMessage(makeAssistantMsg('No response requested.'), []);
      expect(items).toHaveLength(0);
    });

    it('multiple tool calls produce multiple items', () => {
      const tc1 = makeToolRef('Bash', { command: 'npm test' });
      const tc2 = makeToolRef('Read', { file_path: '/src/index.ts' });
      const items = classifyMessage(makeAssistantMsg('', [tc1, tc2]), []);
      expect(items).toHaveLength(2);
      expect(items[0].category).toBe(Category.Tools);
      expect(items[1].category).toBe(Category.Tools);
    });
  });

  describe('System messages', () => {
    it('stop_hook_summary -> Hooks', () => {
      const items = classifyMessage(makeSystemMsg('stop_hook_summary', 'hook result'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Hooks);
    });

    it('api_error -> Core', () => {
      const items = classifyMessage(makeSystemMsg('api_error', 'connection failed'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Core);
    });

    it('away_summary -> Core', () => {
      const items = classifyMessage(makeSystemMsg('away_summary', 'session summary'), []);
      expect(items).toHaveLength(1);
      expect(items[0].category).toBe(Category.Core);
    });

    it('other subtype -> no items', () => {
      const items = classifyMessage(makeSystemMsg('turn_duration', ''), []);
      expect(items).toHaveLength(0);
    });
  });
});