/** 统一消息类型 */
export enum MessageType {
  User = 'user',
  Assistant = 'assistant',
  System = 'system',
}

/** 统一消息模型 */
export interface Message {
  id: string;
  sessionId: string;
  type: MessageType;
  timestamp: string;
  content: string;
  /** 工具调用列表（仅 assistant 消息有） */
  toolCalls?: ToolCallRef[];
  /** 系统消息子类型 */
  systemSubtype?: string;
  /** 是否为错误 */
  isError?: boolean;
  /** 错误信息 */
  errorMessage?: string;
  /** 所属项目路径 */
  projectPath?: string;
  /** 当前工作目录 */
  cwd?: string;
  /** Git 分支 */
  gitBranch?: string;
  /** AI 模型名 */
  model?: string;
}

/** 工具调用引用（消息内嵌） */
export interface ToolCallRef {
  id: string;
  name: string;
  input: Record<string, unknown>;
}
