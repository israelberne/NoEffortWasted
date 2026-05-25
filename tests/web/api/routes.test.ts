import { registerRoutes } from '../../../src/web/api/routes';
import { Session } from '../../../src/models/session';
import { DailySummary } from '../../../src/models/daily-summary';
import { Portfolio } from '../../../src/models/project-summary';
import { InsightSummary } from '../../../src/models/insight';
import { Message, MessageType } from '../../../src/models/message';
import request from 'supertest';
import express from 'express';

function makeAppData() {
  const messages: Message[] = [
    { id: 'm-1', sessionId: 's-1', type: MessageType.User, timestamp: '2026-05-01T10:00:00Z', content: '帮我开发新功能' },
    { id: 'm-2', sessionId: 's-1', type: MessageType.Assistant, timestamp: '2026-05-01T10:01:00Z', content: '好的，我来实现' },
  ];

  const sessions: Session[] = [{
    id: 's-1',
    projectPath: 'E:\\ProjectA',
    startTime: '2026-05-01T10:00:00Z',
    endTime: '2026-05-01T11:00:00Z',
    messages,
    toolCalls: [],
    totalDurationMs: 3600000,
    wallClockMs: 7200000,
    dataSource: 'claude-code',
  }];

  const dailySummaries: DailySummary[] = [{
    date: '2026-05-01',
    projects: ['E:\\ProjectA'],
    sessionCount: 1,
    messageCount: 2,
    toolCallCount: 0,
    totalDurationMs: 3600000,
    wallClockMs: 7200000,
    byCategory: {} as any,
    problems: [],
    highlights: [],
  }];

  const portfolio: Portfolio = {
    startDate: '2026-05-01',
    endDate: '2026-05-01',
    totalSessions: 1,
    totalMessages: 2,
    totalToolCalls: 0,
    totalProjects: 1,
    totalDurationMs: 3600000,
    wallClockMs: 7200000,
    projects: [{
      name: 'ProjectA',
      path: 'E:\\ProjectA',
      startDate: '2026-05-01',
      endDate: '2026-05-01',
      sessionCount: 1,
      messageCount: 2,
      toolCallCount: 0,
      totalDurationMs: 3600000,
      wallClockMs: 7200000,
      coreTasks: ['开发新功能'],
      solvedProblems: 0,
      toolStats: {},
    }],
    toolStats: {},
    dailyTimeline: [{ date: '2026-05-01', durationMs: 3600000, wallClockMs: 7200000, sessionCount: 1 }],
  };

  return { sessions, dailySummaries, portfolio, insights: {
    efficiency: { avgPromptQuality: 0.5, avgIterationRounds: 2, advancedToolUsage: { skill: false, planMode: false, compact: false }, avgSessionLength: 10, lowQualityPrompts: [] },
    patterns: { selfFixCount: 0, guidedFixCount: 0, retryLoopCount: 0, avgFixTimeMs: 0, retryPatterns: [], fixChains: [] },
    maturity: { projects: [] },
    ahaMoments: [],
  } };
}

function makeApp() {
  const data = makeAppData();
  const app = express();
  app.use('/api', registerRoutes(data));
  return app;
}

describe('API Routes', () => {
  it('GET /api/portfolio returns portfolio data', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/portfolio');
    expect(res.status).toBe(200);
    expect(res.body.totalSessions).toBe(1);
    expect(res.body.totalProjects).toBe(1);
  });

  it('GET /api/daily returns daily list', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/daily');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].date).toBe('2026-05-01');
    expect(res.body[0].durationShort).toBeDefined();
    expect(res.body[0].wallClock).toBeDefined();
  });

  it('GET /api/daily/:date returns daily detail', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/daily/2026-05-01');
    expect(res.status).toBe(200);
    expect(res.body.date).toBe('2026-05-01');
  });

  it('GET /api/daily/:date returns 404 for unknown date', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/daily/2025-01-01');
    expect(res.status).toBe(404);
  });

  it('GET /api/projects returns project list', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('ProjectA');
  });

  it('GET /api/sessions returns session list', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/sessions');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].durationShort).toBeDefined();
  });

  it('GET /api/sessions?project= filters by project', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/sessions?project=E:\\ProjectA');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('GET /api/sessions/:id returns session detail', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/sessions/s-1');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('s-1');
  });

  it('GET /api/sessions/:id returns 404 for unknown id', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/sessions/nonexistent');
    expect(res.status).toBe(404);
  });

  it('GET /api/categories returns category stats', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.stats).toBeDefined();
    expect(res.body.labels).toBeDefined();
  });

  it('GET /api/categories/:name returns category detail', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/categories/Core');
    expect(res.status).toBe(200);
    expect(res.body.category).toBe('Core');
    expect(res.body.items).toBeDefined();
  });

  it('GET /api/categories/:name returns 400 for invalid category', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/categories/Invalid');
    expect(res.status).toBe(400);
  });
});