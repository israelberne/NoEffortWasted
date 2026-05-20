import { Category } from '../../models/category';
import { Message, MessageType } from '../../models/message';
import { ToolCall } from '../../models/tool-call';
import { ClassifiedItem } from '../../models/session';

/** 内置工具白名单（归入 Tools 类） */
const BUILTIN_TOOLS = new Set([
  'Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep',
  'WebSearch', 'WebFetch', 'Agent',
  'NotebookEdit', 'CronCreate', 'CronDelete',
]);

/** Task 管理工具（归入 Core 类） */
const TASK_TOOLS = new Set(['TaskCreate', 'TaskUpdate', 'TaskGet', 'TaskList']);

/** Memory 相关关键词 */
const MEMORY_KEYWORDS = ['/memory', 'MEMORY.md', 'memory/'];
const CLAUDE_MD = 'CLAUDE.md';

/** Prompts 相关关键词 */
const PROMPT_COMMANDS = ['/model', '/config', '/clear', '/compact'];

/** 将一条消息分类 */
export function classifyMessage(msg: Message, toolCalls: ToolCall[]): ClassifiedItem[] {
  const items: ClassifiedItem[] = [];

  if (msg.type === MessageType.User) {
    // 跳过空消息和系统噪音
    const content = msg.content.trim();
    if (!content || content.length < 5) return items;
    // 跳过纯系统命令输出（如 <local-command-*> 标签）
    if (content.startsWith('<local-command') || content.startsWith('<command-name')) return items;

    // 检查是否为 Memory 操作
    if (MEMORY_KEYWORDS.some(kw => content.includes(kw))) {
      items.push(makeItem(Category.Memory, msg));
      return items;
    }
    // 检查是否为 Prompts 操作
    if (PROMPT_COMMANDS.some(cmd => content.startsWith(cmd))) {
      items.push(makeItem(Category.Prompts, msg));
      return items;
    }
    // 默认归入 Core
    items.push(makeItem(Category.Core, msg));
  }

  if (msg.type === MessageType.Assistant) {
    // 分类 tool_use 块
    if (msg.toolCalls && msg.toolCalls.length > 0) {
      for (const tc of msg.toolCalls) {
        if (tc.name === 'Skill') {
          items.push(makeToolItem(Category.Skills, msg, tc));
        } else if (BUILTIN_TOOLS.has(tc.name)) {
          items.push(makeToolItem(Category.Tools, msg, tc));
        } else if (TASK_TOOLS.has(tc.name)) {
          // Task 管理不单独列出，归入 Core 但不生成 item
        } else if (isMemoryTool(tc)) {
          items.push(makeToolItem(Category.Memory, msg, tc));
        } else if (isPromptTool(tc)) {
          items.push(makeToolItem(Category.Prompts, msg, tc));
        } else {
          items.push(makeToolItem(Category.Tools, msg, tc));
        }
      }
    }
    // assistant 的文本回复归入 Core，但只保留有实质内容的
    const textContent = msg.content.trim();
    if (textContent && textContent.length > 10 && !textContent.startsWith('No response')) {
      items.push(makeItem(Category.Core, msg));
    }
  }

  if (msg.type === MessageType.System) {
    if (msg.systemSubtype === 'stop_hook_summary') {
      items.push(makeItem(Category.Hooks, msg));
    } else if (msg.systemSubtype === 'api_error') {
      items.push(makeItem(Category.Core, msg));
    } else if (msg.systemSubtype === 'away_summary') {
      items.push(makeItem(Category.Core, msg));
    }
  }

  return items;
}

function makeItem(category: Category, msg: Message): ClassifiedItem {
  return {
    category,
    timestamp: msg.timestamp,
    description: truncate(msg.content, 200),
    detail: msg.content.length > 200 ? msg.content : undefined,
    projectPath: msg.projectPath,
    sessionId: msg.sessionId,
  };
}

function makeToolItem(category: Category, msg: Message, tc: { name: string; input: Record<string, unknown> }): ClassifiedItem {
  const desc = `${tc.name}: ${summarizeToolInput(tc.name, tc.input)}`;
  return {
    category,
    timestamp: msg.timestamp,
    description: desc,
    projectPath: msg.projectPath,
    sessionId: msg.sessionId,
  };
}

/** 判断工具调用是否为 Memory 操作 */
function isMemoryTool(tc: { name: string; input: Record<string, unknown> }): boolean {
  const filePath = (tc.input.file_path || tc.input.filePath || '') as string;
  return MEMORY_KEYWORDS.some(kw => filePath.includes(kw)) || filePath.includes(CLAUDE_MD);
}

/** 判断工具调用是否为 Prompts 操作 */
function isPromptTool(tc: { name: string; input: Record<string, unknown> }): boolean {
  const filePath = (tc.input.file_path || tc.input.filePath || '') as string;
  return filePath.endsWith(CLAUDE_MD) || filePath.includes('.claude/rules');
}

/** 工具输入摘要 */
function summarizeToolInput(name: string, input: Record<string, unknown>): string {
  switch (name) {
    case 'Bash':
      return truncate(String(input.command || ''), 100);
    case 'Edit':
      return truncate(String(input.file_path || ''), 100);
    case 'Write':
      return truncate(String(input.file_path || ''), 100);
    case 'Read':
      return truncate(String(input.file_path || ''), 100);
    case 'Grep':
      return truncate(String(input.pattern || ''), 50);
    case 'Glob':
      return truncate(String(input.pattern || ''), 50);
    case 'Skill':
      return truncate(String(input.skill || ''), 50);
    case 'Agent':
      return truncate(String(input.description || ''), 50);
    default:
      return '';
  }
}

function truncate(s: string, max: number): string {
  if (!s) return '';
  return s.length > max ? s.slice(0, max) + '...' : s;
}
