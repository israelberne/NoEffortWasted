/** 项目汇总 */
export interface ProjectSummary {
  name: string;
  path: string;
  /** 活跃日期范围 */
  startDate: string;
  endDate: string;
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
  /** 核心任务列表 */
  coreTasks: string[];
  /** 遇到并解决的问题数 */
  solvedProblems: number;
  /** 使用过的工具统计 */
  toolStats: Record<string, number>;
}

/** 作品集总览 */
export interface Portfolio {
  /** 实践周期 */
  startDate: string;
  endDate: string;
  /** 总会话数 */
  totalSessions: number;
  /** 总消息数 */
  totalMessages: number;
  /** 总工具调用数 */
  totalToolCalls: number;
  /** 活跃项目数 */
  totalProjects: number;
  /** 累计投入时间（毫秒）— AI active time */
  totalDurationMs: number;
  /** 累计挂钟时长（毫秒） */
  wallClockMs: number;
  /** 项目列表 */
  projects: ProjectSummary[];
  /** 工具使用统计 */
  toolStats: Record<string, number>;
  /** 每日投入时间线 */
  dailyTimeline: { date: string; durationMs: number; wallClockMs: number; sessionCount: number }[];
}
