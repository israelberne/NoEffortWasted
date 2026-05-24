import { IDataSource } from '../interface';
import { Session } from '../../models/session';
import { Scanner } from './scanner';
import { Parser } from './parser';
import { SessionFile } from './types';
import * as fs from 'fs';
import * as path from 'path';

interface CacheEntry {
  mtime: number;
  session: Session;
}

/** Claude Code 数据源实现 */
export class ClaudeCodeDataSource implements IDataSource {
  readonly name = 'claude-code';
  private dataDir: string;
  private excludeProjects: string[];
  private includeProjects: string[];
  private scanner: Scanner;
  private parser: Parser;
  private cachedSessions: Session[] | null = null;
  private sessionFiles: SessionFile[] = [];
  private cacheDir: string | null = null;

  constructor(dataDir: string, excludeProjects: string[] = [], includeProjects: string[] = [], cacheDir?: string) {
    this.dataDir = dataDir;
    this.excludeProjects = excludeProjects;
    this.includeProjects = includeProjects;
    this.scanner = new Scanner(dataDir, excludeProjects, includeProjects);
    this.parser = new Parser();
    this.cacheDir = cacheDir || null;
  }

  async scan(): Promise<number> {
    const result = await this.scanner.scan();
    this.sessionFiles = result.sessionFiles;
    this.cachedSessions = null;
    return result.sessionFiles.length;
  }

  async getSessions(): Promise<Session[]> {
    if (this.cachedSessions) return this.cachedSessions;

    const sessions: Session[] = [];
    let fromCache = 0;
    let parsed = 0;

    for (const file of this.sessionFiles) {
      // 尝试从缓存加载
      const cached = this.loadFromCache(file.sessionId, file.mtime);
      if (cached && cached.messages.length > 0) {
        sessions.push(cached);
        fromCache++;
        continue;
      }

      try {
        const session = await this.parser.parseSessionFile(file);
        if (session.messages.length > 0) {
          sessions.push(session);
          parsed++;
          this.saveToCache(file.sessionId, file.mtime, session);
        }
      } catch (err) {
        console.error(`解析失败: ${file.filePath}`, err);
      }
    }

    if (fromCache > 0) {
      console.log(`缓存命中 ${fromCache} 个，新解析 ${parsed} 个`);
    }

    this.cachedSessions = sessions;
    return sessions;
  }

  async getSessionsByProject(projectPath: string): Promise<Session[]> {
    const all = await this.getSessions();
    return all.filter(s => s.projectPath === projectPath);
  }

  private loadFromCache(sessionId: string, mtime: number): Session | null {
    if (!this.cacheDir) return null;
    const cachePath = path.join(this.cacheDir, `${sessionId}.json`);
    if (!fs.existsSync(cachePath)) return null;
    try {
      const entry: CacheEntry = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
      if (entry.mtime === mtime) return entry.session;
    } catch {
      // 缓存损坏，忽略
    }
    return null;
  }

  private saveToCache(sessionId: string, mtime: number, session: Session): void {
    if (!this.cacheDir) return;
    try {
      fs.mkdirSync(this.cacheDir, { recursive: true });
      const entry: CacheEntry = { mtime, session };
      fs.writeFileSync(path.join(this.cacheDir, `${sessionId}.json`), JSON.stringify(entry));
    } catch {
      // 缓存写入失败，不影响主流程
    }
  }
}
