import { Session } from '../models/session';

/** 数据源接口，所有 AI Agent 工具的数据源都实现此接口 */
export interface IDataSource {
  /** 数据源名称，如 "claude-code"、"cursor"、"cline" */
  readonly name: string;

  /** 扫描数据目录，返回发现的会话文件数 */
  scan(): Promise<number>;

  /** 获取所有已解析的会话 */
  getSessions(): Promise<Session[]>;

  /** 获取指定项目的会话 */
  getSessionsByProject(projectPath: string): Promise<Session[]>;
}
