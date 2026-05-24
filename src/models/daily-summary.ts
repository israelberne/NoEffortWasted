import { Category } from './category';
import { ClassifiedItem, ProblemSolution } from './session';

/** 每日汇总 */
export interface DailySummary {
  date: string;
  /** 活跃项目列表 */
  projects: string[];
  /** 会话数 */
  sessionCount: number;
  /** 总消息数 */
  messageCount: number;
  /** 总工具调用数 */
  toolCallCount: number;
  /** 总投入时间（毫秒）— AI active time */
  totalDurationMs: number;
  /** 挂钟时长（毫秒）— wall-clock span */
  wallClockMs: number;
  /** 按分类汇总 */
  byCategory: Record<Category, ClassifiedItem[]>;
  /** 提取的问题与解决 */
  problems: ProblemSolution[];
  /** 今日收获（来自 away_summary） */
  highlights: string[];
}
