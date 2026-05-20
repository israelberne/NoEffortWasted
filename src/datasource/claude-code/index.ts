import { IDataSource } from '../interface';
import { Session } from '../../models/session';
import { Scanner } from './scanner';
import { Parser } from './parser';
import { SessionFile } from './types';

/** Claude Code 数据源实现 */
export class ClaudeCodeDataSource implements IDataSource {
  readonly name = 'claude-code';
  private dataDir: string;
  private excludeProjects: string[];
  private scanner: Scanner;
  private parser: Parser;
  private cachedSessions: Session[] | null = null;
  private sessionFiles: SessionFile[] = [];

  constructor(dataDir: string, excludeProjects: string[] = []) {
    this.dataDir = dataDir;
    this.excludeProjects = excludeProjects;
    this.scanner = new Scanner(dataDir, excludeProjects);
    this.parser = new Parser();
  }

  async scan(): Promise<number> {
    const result = await this.scanner.scan();
    this.sessionFiles = result.sessionFiles;
    this.cachedSessions = null; // 清除缓存
    return result.sessionFiles.length;
  }

  async getSessions(): Promise<Session[]> {
    if (this.cachedSessions) return this.cachedSessions;

    const sessions: Session[] = [];
    for (const file of this.sessionFiles) {
      try {
        const session = await this.parser.parseSessionFile(file);
        // 跳过空会话
        if (session.messages.length > 0) {
          sessions.push(session);
        }
      } catch (err) {
        // 跳过解析失败的文件
        console.error(`解析失败: ${file.filePath}`, err);
      }
    }

    this.cachedSessions = sessions;
    return sessions;
  }

  async getSessionsByProject(projectPath: string): Promise<Session[]> {
    const all = await this.getSessions();
    return all.filter(s => s.projectPath === projectPath);
  }
}
