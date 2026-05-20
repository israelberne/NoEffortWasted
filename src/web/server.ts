import express from 'express';
import * as path from 'path';
import { NewConfig } from '../config/loader';
import { Session } from '../models/session';
import { DailySummary } from '../models/daily-summary';
import { Portfolio } from '../models/project-summary';
import { registerRoutes } from './api/routes';

interface AppData {
  sessions: Session[];
  dailySummaries: DailySummary[];
  portfolio: Portfolio;
}

export async function startServer(config: NewConfig, data: AppData): Promise<void> {
  const app = express();
  const port = config.server.port;

  // API 路由
  app.use('/api', registerRoutes(data));

  // 静态文件（前端）
  const frontendDir = path.join(__dirname, 'frontend');
  app.use(express.static(frontendDir));

  // 首页
  app.get('/', (_req: express.Request, res: express.Response) => {
    res.sendFile(path.join(frontendDir, 'index.html'));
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
