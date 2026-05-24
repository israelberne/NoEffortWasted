import express from 'express';
import * as path from 'path';
import { NewConfig } from '../config/loader';
import { Session } from '../models/session';
import { DailySummary } from '../models/daily-summary';
import { Portfolio } from '../models/project-summary';
import { InsightSummary } from '../models/insight';
import { registerRoutes } from './api/routes';

interface AppData {
  sessions: Session[];
  dailySummaries: DailySummary[];
  portfolio: Portfolio;
  insights: InsightSummary;
}

export async function startServer(config: NewConfig, data: AppData): Promise<void> {
  const app = express();
  const port = config.server.port;

  // API 路由
  app.use('/api', registerRoutes(data));

  // 首页 — serve bento dashboard
  const bentoPath = path.join(__dirname, '..', '..', 'concepts', 'concept-04-bento-v4.html');
  app.get('/', (_req: express.Request, res: express.Response) => {
    res.sendFile(bentoPath);
  });

  app.listen(port, () => {
    console.log(`\n寸功不废 Web 服务已启动: http://localhost:${port}`);
    if (config.server.openBrowser) {
      const openCmd = process.platform === 'win32' ? 'start' : process.platform === 'darwin' ? 'open' : 'xdg-open';
      const { exec } = require('child_process');
      exec(`${openCmd} http://localhost:${port}`);
    }
  });
}
