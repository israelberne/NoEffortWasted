import * as fs from 'fs';
import * as path from 'path';
import { decodeProjectPath } from './path-decoder';
import { ScanResult, SessionFile } from './types';

/** 扫描 Claude Code 数据目录，发现所有会话文件 */
export class Scanner {
  private dataDir: string;
  private excludeProjects: string[];
  private includeProjects: string[];

  constructor(dataDir: string, excludeProjects: string[] = [], includeProjects: string[] = []) {
    this.dataDir = dataDir;
    this.excludeProjects = excludeProjects;
    this.includeProjects = includeProjects;
  }

  async scan(): Promise<ScanResult> {
    const projectsDir = path.join(this.dataDir, 'projects');
    if (!fs.existsSync(projectsDir)) {
      return { projectDirs: [], sessionFiles: [], totalSize: 0 };
    }

    const sessionFiles: SessionFile[] = [];
    const projectDirs: string[] = [];
    let totalSize = 0;

    const entries = fs.readdirSync(projectsDir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (this.excludeProjects.includes(entry.name)) continue;
      // 当 includeProjects 非空时，只扫描包含的项目
      if (this.includeProjects.length > 0 && !this.includeProjects.includes(entry.name)) continue;

      const projectPath = decodeProjectPath(entry.name);
      const projectDir = path.join(projectsDir, entry.name);

      projectDirs.push(projectPath);

      // 扫描项目目录下的 .jsonl 会话文件
      const files = fs.readdirSync(projectDir);
      for (const file of files) {
        if (!file.endsWith('.jsonl')) continue;
        if (file === 'history.jsonl') continue;

        const filePath = path.join(projectDir, file);
        const stat = fs.statSync(filePath);
        const sessionId = path.basename(file, '.jsonl');

        sessionFiles.push({
          filePath,
          sessionId,
          projectPath,
          size: stat.size,
          mtime: stat.mtimeMs,
        });

        totalSize += stat.size;
      }
    }

    return { projectDirs, sessionFiles, totalSize };
  }
}
