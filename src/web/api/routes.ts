import { Router, Request, Response } from 'express';
import { Session } from '../../models/session';
import { DailySummary } from '../../models/daily-summary';
import { Portfolio } from '../../models/project-summary';
import { formatDuration } from '../../report/markdown/helpers';

interface AppData {
  sessions: Session[];
  dailySummaries: DailySummary[];
  portfolio: Portfolio;
}

export function registerRoutes(data: AppData): Router {
  const router = Router();

  // 作品集总览
  router.get('/portfolio', (_req: Request, res: Response) => {
    res.json(data.portfolio);
  });

  // 每日报告列表
  router.get('/daily', (_req: Request, res: Response) => {
    const list = data.dailySummaries.map(d => ({
      date: d.date,
      sessionCount: d.sessionCount,
      messageCount: d.messageCount,
      toolCallCount: d.toolCallCount,
      duration: formatDuration(d.totalDurationMs),
      projects: d.projects,
      problemCount: d.problems.length,
    }));
    res.json(list);
  });

  // 单日报告详情
  router.get('/daily/:date', (req: Request, res: Response) => {
    const summary = data.dailySummaries.find(d => d.date === req.params.date);
    if (!summary) {
      res.status(404).json({ error: '未找到该日期的记录' });
      return;
    }
    res.json(summary);
  });

  // 项目列表
  router.get('/projects', (_req: Request, res: Response) => {
    res.json(data.portfolio.projects);
  });

  // 会话列表
  router.get('/sessions', (req: Request, res: Response) => {
    const project = req.query.project as string | undefined;
    let sessions = data.sessions;
    if (project) {
      sessions = sessions.filter(s => s.projectPath === project);
    }
    // 只返回摘要信息
    const list = sessions.map(s => ({
      id: s.id,
      title: s.title,
      projectPath: s.projectPath,
      startTime: s.startTime,
      endTime: s.endTime,
      messageCount: s.messages.length,
      toolCallCount: s.toolCalls.length,
      duration: formatDuration(s.totalDurationMs),
    }));
    res.json(list);
  });

  // 单个会话详情
  router.get('/sessions/:id', (req: Request, res: Response) => {
    const session = data.sessions.find(s => s.id === req.params.id);
    if (!session) {
      res.status(404).json({ error: '未找到该会话' });
      return;
    }
    res.json(session);
  });

  return router;
}
