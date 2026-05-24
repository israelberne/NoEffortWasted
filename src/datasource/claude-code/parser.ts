import * as fs from 'fs';
import * as readline from 'readline';
import {
  JsonlLine, UserLine, AssistantLine, SystemLine, AiTitleLine, AttachmentLine,
  ContentBlock, ToolUseBlock,
} from './types';
import { SessionFile } from './types';
import { Session } from '../../models/session';
import { Message, MessageType, ToolCallRef } from '../../models/message';
import { ToolCall } from '../../models/tool-call';

/** 流式解析 JSONL 会话文件，构建统一模型 */
export class Parser {
  /** 解析单个会话文件 */
  async parseSessionFile(file: SessionFile): Promise<Session> {
    const messages: Message[] = [];
    const toolCalls: ToolCall[] = [];
    let title: string | undefined;
    let startTime = '';
    let endTime = '';
    let totalDurationMs = 0;

    const rl = readline.createInterface({
      input: fs.createReadStream(file.filePath, 'utf-8'),
      crlfDelay: Infinity,
    });

    let lineNum = 0;
    for await (const line of rl) {
      lineNum++;
      if (!line.trim()) continue;

      let jsonLine: JsonlLine;
      try {
        jsonLine = JSON.parse(line);
      } catch {
        continue; // 跳过无法解析的行
      }

      // 更新时间范围
      const ts = jsonLine.timestamp || '';
      if (ts) {
        if (!startTime || ts < startTime) startTime = ts;
        if (!endTime || ts > endTime) endTime = ts;
      }

      switch (jsonLine.type) {
        case 'user':
          this.parseUserLine(jsonLine as UserLine, file, messages);
          break;
        case 'assistant':
          this.parseAssistantLine(jsonLine as AssistantLine, file, messages, toolCalls);
          break;
        case 'system':
          this.parseSystemLine(jsonLine as SystemLine, file, messages);
          if ((jsonLine as SystemLine).subtype === 'turn_duration') {
            totalDurationMs += (jsonLine as SystemLine).durationMs || 0;
          }
          break;
        case 'ai-title':
          title = (jsonLine as AiTitleLine).aiTitle;
          break;
        case 'attachment':
          this.parseAttachmentLine(jsonLine as AttachmentLine, file, messages);
          break;
      }
    }

    const wallClockMs = (startTime && endTime)
      ? new Date(endTime).getTime() - new Date(startTime).getTime()
      : 0;

    return {
      id: file.sessionId,
      title,
      projectPath: file.projectPath,
      startTime,
      endTime,
      messages,
      toolCalls,
      totalDurationMs,
      wallClockMs,
      dataSource: 'claude-code',
    };
  }

  /** 解析 user 消息 */
  private parseUserLine(line: UserLine, file: SessionFile, messages: Message[]): void {
    const content = typeof line.message.content === 'string'
      ? line.message.content
      : this.extractTextFromBlocks(line.message.content);

    messages.push({
      id: line.uuid || `${file.sessionId}-user-${messages.length}`,
      sessionId: file.sessionId,
      type: MessageType.User,
      timestamp: line.timestamp,
      content,
      projectPath: file.projectPath,
      cwd: line.cwd,
      gitBranch: line.gitBranch,
    });
  }

  /** 解析 assistant 消息 */
  private parseAssistantLine(
    line: AssistantLine, file: SessionFile,
    messages: Message[], toolCalls: ToolCall[]
  ): void {
    const contentBlocks = line.message.content || [];
    const textParts: string[] = [];
    const toolRefs: ToolCallRef[] = [];

    for (const block of contentBlocks) {
      if (block.type === 'text') {
        textParts.push((block as { text: string }).text);
      } else if (block.type === 'tool_use') {
        const tu = block as ToolUseBlock;
        toolRefs.push({ id: tu.id, name: tu.name, input: tu.input });
        toolCalls.push({
          id: tu.id,
          sessionId: file.sessionId,
          messageId: line.uuid || '',
          name: tu.name,
          input: tu.input,
          timestamp: line.timestamp,
          projectPath: file.projectPath,
        });
      }
    }

    const isError = contentBlocks.some(
      b => b.type === 'tool_result' && (b as { is_error?: boolean }).is_error
    );

    messages.push({
      id: line.uuid || `${file.sessionId}-asst-${messages.length}`,
      sessionId: file.sessionId,
      type: MessageType.Assistant,
      timestamp: line.timestamp,
      content: textParts.join('\n'),
      toolCalls: toolRefs.length > 0 ? toolRefs : undefined,
      isError,
      model: line.message.model,
      projectPath: file.projectPath,
    });
  }

  /** 解析 system 消息 */
  private parseSystemLine(line: SystemLine, file: SessionFile, messages: Message[]): void {
    const isError = line.subtype === 'api_error';
    messages.push({
      id: line.uuid || `${file.sessionId}-sys-${messages.length}`,
      sessionId: file.sessionId,
      type: MessageType.System,
      timestamp: line.timestamp,
      content: line.summary || line.error?.message || line.subtype || '',
      systemSubtype: line.subtype,
      isError,
      errorMessage: isError ? line.error?.message : undefined,
      projectPath: file.projectPath,
    });
  }

  /** 解析 attachment 消息（用户粘贴的图片/文件） */
  private parseAttachmentLine(line: AttachmentLine, file: SessionFile, messages: Message[]): void {
    const attType = line.attachment?.type || 'unknown';
    messages.push({
      id: line.uuid || `${file.sessionId}-att-${messages.length}`,
      sessionId: file.sessionId,
      type: MessageType.User,
      timestamp: line.timestamp,
      content: `[附件: ${attType}]`,
      projectPath: file.projectPath,
    });
  }

  /** 从内容块数组中提取纯文本 */
  private extractTextFromBlocks(blocks: ContentBlock[] | string): string {
    if (typeof blocks === 'string') return blocks;
    if (!Array.isArray(blocks)) return '';
    return blocks
      .filter(b => b.type === 'text')
      .map(b => (b as { text: string }).text)
      .join('\n');
  }
}
