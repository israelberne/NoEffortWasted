import { Message } from './message';
import { ToolCall } from './tool-call';
import { Category } from './category';

/** 统一会话模型 */
export interface Session {
  id: string;
  /** AI 生成的会话标题 */
  title?: string;
  /** 项目路径（解码后） */
  projectPath?: string;
  /** 起始时间 */
  startTime: string;
  /** 结束时间 */
  endTime: string;
  /** 消息列表 */
  messages: Message[];
  /** 工具调用列表 */
  toolCalls: ToolCall[];
  /** 总轮次时长（毫秒）— AI active processing time */
  totalDurationMs: number;
  /** 挂钟时长（毫秒）— endTime - startTime */
  wallClockMs: number;
  /** 数据来源 */
  dataSource: string;
}

/** 已分类的操作项 */
export interface ClassifiedItem {
  category: Category;
  timestamp: string;
  description: string;
  detail?: string;
  projectPath?: string;
  sessionId?: string;
}

/** 提取的问题与解决 */
export interface ProblemSolution {
  problem: string;
  timestamp: string;
  projectPath?: string;
  troubleshooting: string[];
  solution?: string;
  sessionId?: string;
}
