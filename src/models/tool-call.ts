/** 统一工具调用模型 */
export interface ToolCall {
  id: string;
  sessionId: string;
  messageId: string;
  name: string;
  input: Record<string, unknown>;
  /** 执行结果摘要 */
  resultSummary?: string;
  /** 是否执行失败 */
  isError?: boolean;
  timestamp: string;
  projectPath?: string;
}
