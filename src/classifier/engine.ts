import { Session, ClassifiedItem, ProblemSolution } from '../models/session';
import { Message, MessageType } from '../models/message';
import { Category } from '../models/category';
import { classifyMessage } from './rules/tools';

/** 分类引擎：将会话数据分类并提取关键信息 */
export class Classifier {
  /** 对所有会话进行分类 */
  classify(sessions: Session[]): ClassifiedItem[] {
    const items: ClassifiedItem[] = [];
    for (const session of sessions) {
      for (const msg of session.messages) {
        items.push(...classifyMessage(msg, session.toolCalls));
      }
    }
    return items;
  }

  /** 提取问题与解决方案 */
  extractProblems(sessions: Session[]): ProblemSolution[] {
    const problems: ProblemSolution[] = [];

    for (const session of sessions) {
      const msgs = session.messages;
      for (let i = 0; i < msgs.length; i++) {
        const msg = msgs[i];
        if (!this.isError(msg)) continue;

        // 向后扫描排查过程
        const troubleshooting: string[] = [];
        let solution: string | undefined;
        for (let j = i + 1; j < Math.min(i + 10, msgs.length); j++) {
          const later = msgs[j];
          if (later.type === MessageType.Assistant && later.content.trim()) {
            troubleshooting.push(truncate(later.content, 200));
          }
          // 如果后续 assistant 明确表示修复完成
          if (later.content.includes('已修复') || later.content.includes('fixed') || later.content.includes('问题已解决')) {
            solution = truncate(later.content, 200);
            break;
          }
        }

        problems.push({
          problem: truncate(msg.errorMessage || msg.content, 200),
          timestamp: msg.timestamp,
          projectPath: session.projectPath,
          troubleshooting,
          solution,
          sessionId: session.id,
        });
      }
    }

    return problems;
  }

  /** 提取今日收获（来自 away_summary） */
  extractHighlights(sessions: Session[]): { content: string; timestamp: string; projectPath?: string }[] {
    const highlights: { content: string; timestamp: string; projectPath?: string }[] = [];
    for (const session of sessions) {
      for (const msg of session.messages) {
        if (msg.type === MessageType.System && msg.systemSubtype === 'away_summary' && msg.content.trim()) {
          highlights.push({ content: msg.content, timestamp: msg.timestamp, projectPath: session.projectPath });
        }
      }
    }
    return highlights;
  }

  private isError(msg: Message): boolean {
    if (msg.isError) return true;
    if (msg.type === MessageType.System && msg.systemSubtype === 'api_error') return true;
    // 检测常见错误关键词
    const errorKeywords = ['Error:', 'error:', '失败', '报错', 'BUG', 'Exception'];
    return errorKeywords.some(kw => msg.content.includes(kw));
  }
}

function truncate(s: string, max: number): string {
  if (!s) return '';
  return s.length > max ? s.slice(0, max) + '...' : s;
}
