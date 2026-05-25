import { Message, MessageType } from '../models/message';

export const LOW_QUALITY_KEYWORDS = ['继续', '再试', '改', '修', '好', '是的', 'ok', 'go', 'run', 'next', 'continue', '再', '对', '行'];
export const CODE_KEYWORDS = ['function', 'class', 'import', '=>', 'const ', 'let ', 'return ', 'interface ', 'type '];
export const FIX_KEYWORDS = ['fix', '修复', '解决', '已修', 'fixed', 'resolved', 'corrected'];
export const USER_PROBLEM_KEYWORDS = ['错误', 'bug', '不对', '问题', '报错', '失败', '异常', 'error', 'fail', 'wrong', 'broken'];

export function isLowQualityPrompt(content: string): boolean {
  if (content.length > 10) return false;
  const lower = content.toLowerCase().trim();
  return LOW_QUALITY_KEYWORDS.some(kw => lower === kw || lower.startsWith(kw));
}

export function isHighQualityPrompt(content: string): boolean {
  if (content.includes('/') || content.includes('\\')) return true;
  if (CODE_KEYWORDS.some(kw => content.includes(kw))) return true;
  if (content.length >= 30 && !isLowQualityPrompt(content)) return true;
  return false;
}

export function countIterationRounds(messages: Message[]): number {
  let rounds = 0;
  let lastType: string | null = null;
  for (const msg of messages) {
    if (msg.type === MessageType.User || msg.type === MessageType.Assistant) {
      if (msg.type !== lastType) rounds++;
      lastType = msg.type;
    }
  }
  return Math.max(0, Math.floor(rounds / 2));
}

export function findFixAfterError(messages: Message[], errorIdx: number): { fixed: boolean; selfFix: boolean; timeToFixMs: number } {
  const errMsg = messages[errorIdx];
  const errTime = errMsg.timestamp ? new Date(errMsg.timestamp).getTime() : 0;

  for (let i = errorIdx + 1; i < Math.min(errorIdx + 10, messages.length); i++) {
    const msg = messages[i];
    const content = msg.content.toLowerCase();
    if (msg.type === MessageType.Assistant && FIX_KEYWORDS.some(kw => content.includes(kw))) {
      return { fixed: true, selfFix: true, timeToFixMs: msg.timestamp ? new Date(msg.timestamp).getTime() - errTime : 0 };
    }
    if (msg.type === MessageType.User) {
      if (USER_PROBLEM_KEYWORDS.some(kw => content.includes(kw))) {
        for (let j = i + 1; j < Math.min(i + 5, messages.length); j++) {
          const m2 = messages[j];
          if (m2.type === MessageType.Assistant && FIX_KEYWORDS.some(kw => m2.content.toLowerCase().includes(kw))) {
            return { fixed: true, selfFix: false, timeToFixMs: m2.timestamp ? new Date(m2.timestamp).getTime() - errTime : 0 };
          }
        }
      }
      break;
    }
  }
  return { fixed: false, selfFix: false, timeToFixMs: 0 };
}

export function extractErrorPattern(problem: string): string | null {
  const lower = problem.toLowerCase();
  const match = lower.match(/(?:error|错误|失败|fail|exception)[^\n]{0,40}/);
  return match ? match[0] : null;
}