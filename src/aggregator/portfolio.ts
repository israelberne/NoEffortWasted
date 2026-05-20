import { Session } from '../models/session';
import { ProjectSummary, Portfolio } from '../models/project-summary';
import { DailySummary } from '../models/daily-summary';

/** 按项目聚合数据 */
export function aggregateProject(sessions: Session[]): ProjectSummary[] {
  const byProject = new Map<string, Session[]>();
  for (const session of sessions) {
    const key = session.projectPath || 'unknown';
    if (!byProject.has(key)) byProject.set(key, []);
    byProject.get(key)!.push(session);
  }

  const summaries: ProjectSummary[] = [];
  for (const [projectPath, projectSessions] of byProject) {
    const name = projectPath.split(/[/\\]/).pop() || projectPath;
    const dates = projectSessions
      .map(s => s.startTime.slice(0, 10))
      .filter(d => d !== 'unknown')
      .sort();

    const toolStats: Record<string, number> = {};
    for (const s of projectSessions) {
      for (const tc of s.toolCalls) {
        toolStats[tc.name] = (toolStats[tc.name] || 0) + 1;
      }
    }

    // 提取核心任务（从 user 消息中取前 5 条非空指令）
    const coreTasks = projectSessions
      .flatMap(s => s.messages.filter(m => m.type === 'user' && m.content.trim().length > 10))
      .map(m => m.content.slice(0, 100))
      .slice(0, 5);

    summaries.push({
      name,
      path: projectPath,
      startDate: dates[0] || '',
      endDate: dates[dates.length - 1] || '',
      sessionCount: projectSessions.length,
      messageCount: projectSessions.reduce((sum, s) => sum + s.messages.length, 0),
      toolCallCount: projectSessions.reduce((sum, s) => sum + s.toolCalls.length, 0),
      totalDurationMs: projectSessions.reduce((sum, s) => sum + s.totalDurationMs, 0),
      coreTasks,
      solvedProblems: 0, // 由 portfolio 聚合时填充
      toolStats,
    });
  }

  return summaries.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/** 生成作品集总览 */
export function aggregatePortfolio(sessions: Session[], dailySummaries: DailySummary[]): Portfolio {
  const projects = aggregateProject(sessions);

  const dates = sessions
    .map(s => s.startTime.slice(0, 10))
    .filter(d => d && d !== 'unknown')
    .sort();

  const toolStats: Record<string, number> = {};
  for (const s of sessions) {
    for (const tc of s.toolCalls) {
      toolStats[tc.name] = (toolStats[tc.name] || 0) + 1;
    }
  }

  const dailyTimeline = dailySummaries.map(d => ({
    date: d.date,
    durationMs: d.totalDurationMs,
    sessionCount: d.sessionCount,
  }));

  return {
    startDate: dates[0] || '',
    endDate: dates[dates.length - 1] || '',
    totalSessions: sessions.length,
    totalMessages: sessions.reduce((sum, s) => sum + s.messages.length, 0),
    totalToolCalls: sessions.reduce((sum, s) => sum + s.toolCalls.length, 0),
    totalProjects: projects.length,
    totalDurationMs: sessions.reduce((sum, s) => sum + s.totalDurationMs, 0),
    projects,
    toolStats,
    dailyTimeline,
  };
}
