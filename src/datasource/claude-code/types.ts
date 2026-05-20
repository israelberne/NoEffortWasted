/** Claude Code JSONL 消息的原始类型定义 */

/** JSONL 每行的通用结构 */
export interface JsonlLine {
  type: string;
  sessionId: string;
  uuid: string;
  timestamp: string;
  [key: string]: unknown;
}

/** user 消息 */
export interface UserLine extends JsonlLine {
  type: 'user';
  message: {
    role: 'user';
    content: string | ContentBlock[];
  };
  promptId?: string;
  permissionMode?: string;
  cwd?: string;
  gitBranch?: string;
  entrypoint?: string;
  isSidechain?: boolean;
}

/** assistant 消息 */
export interface AssistantLine extends JsonlLine {
  type: 'assistant';
  message: {
    role: 'assistant';
    model: string;
    stop_reason: string;
    content: ContentBlock[];
  };
  isSidechain?: boolean;
}

/** system 消息 */
export interface SystemLine extends JsonlLine {
  type: 'system';
  subtype?: string;
  /** turn_duration 子类型 */
  durationMs?: number;
  messageCount?: number;
  /** api_error 子类型 */
  error?: { status?: number; message?: string };
  /** stop_hook_summary 子类型 */
  hookCount?: number;
  hookErrors?: number;
  hookInfos?: unknown[];
  /** away_summary 子类型 */
  summary?: string;
}

/** ai-title 消息 */
export interface AiTitleLine extends JsonlLine {
  type: 'ai-title';
  aiTitle: string;
}

/** attachment 消息 */
export interface AttachmentLine extends JsonlLine {
  type: 'attachment';
  attachment: {
    type: string;
    content: unknown;
  };
}

/** 内容块 */
export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock;

export interface TextBlock {
  type: 'text';
  text: string;
}

export interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string | ContentBlock[];
  is_error?: boolean;
}

/** history.jsonl 每行 */
export interface HistoryLine {
  display: string;
  timestamp: number;
  project: string;
  sessionId: string;
}

/** 扫描结果 */
export interface ScanResult {
  projectDirs: string[];
  sessionFiles: SessionFile[];
  totalSize: number;
}

export interface SessionFile {
  filePath: string;
  sessionId: string;
  projectPath: string;
  size: number;
  mtime: number;
}
