import { Parser } from '../../../src/datasource/claude-code/parser';
import { SessionFile } from '../../../src/datasource/claude-code/types';
import { MessageType } from '../../../src/models/message';
import * as fs from 'fs';
import * as path from 'path';

function makeSessionFile(filePath: string, sessionId: string, projectPath: string): SessionFile {
  return { filePath, sessionId, projectPath, size: 100, mtime: Date.now() };
}

function writeJsonl(filePath: string, lines: object[]): void {
  fs.writeFileSync(filePath, lines.map(l => JSON.stringify(l)).join('\n'));
}

describe('Parser', () => {
  const tmpDir = path.join(__dirname, '.parser-test-tmp');

  beforeAll(() => { fs.mkdirSync(tmpDir, { recursive: true }); });
  afterAll(() => { fs.rmSync(tmpDir, { recursive: true }); });

  it('parses user message with string content', async () => {
    const file = path.join(tmpDir, 'user.jsonl');
    writeJsonl(file, [
      { type: 'user', message: { role: 'user', content: '帮我写代码' }, timestamp: '2026-05-01T10:00:00Z', uuid: 'u-1', sessionId: 's-1' },
    ]);
    const sf = makeSessionFile(file, 's-1', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.messages).toHaveLength(1);
    expect(session.messages[0].type).toBe(MessageType.User);
    expect(session.messages[0].content).toBe('帮我写代码');
  });

  it('parses assistant message with text content', async () => {
    const file = path.join(tmpDir, 'assistant.jsonl');
    writeJsonl(file, [
      { type: 'assistant', message: { role: 'assistant', model: 'claude-3', stop_reason: 'end_turn', content: [{ type: 'text', text: '好的' }] }, timestamp: '2026-05-01T10:01:00Z', uuid: 'a-1', sessionId: 's-2' },
    ]);
    const sf = makeSessionFile(file, 's-2', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.messages).toHaveLength(1);
    expect(session.messages[0].type).toBe(MessageType.Assistant);
    expect(session.messages[0].content).toBe('好的');
  });

  it('parses assistant message with tool_use', async () => {
    const file = path.join(tmpDir, 'tooluse.jsonl');
    writeJsonl(file, [
      {
        type: 'assistant',
        message: {
          role: 'assistant',
          model: 'claude-3',
          stop_reason: 'tool_use',
          content: [
            { type: 'text', text: '读取文件' },
            { type: 'tool_use', id: 'tu-1', name: 'Read', input: { file_path: '/tmp/test.txt' } },
          ],
        },
        timestamp: '2026-05-01T10:02:00Z',
        uuid: 'a-2',
        sessionId: 's-3',
      },
    ]);
    const sf = makeSessionFile(file, 's-3', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.messages).toHaveLength(1);
    expect(session.messages[0].type).toBe(MessageType.Assistant);
    expect(session.toolCalls).toHaveLength(1);
    expect(session.toolCalls[0].name).toBe('Read');
  });

  it('parses system message with away_summary subtype', async () => {
    const file = path.join(tmpDir, 'system.jsonl');
    writeJsonl(file, [
      { type: 'system', subtype: 'away_summary', summary: '完成了功能开发', timestamp: '2026-05-01T10:03:00Z', uuid: 'sys-1', sessionId: 's-4' },
    ]);
    const sf = makeSessionFile(file, 's-4', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.messages).toHaveLength(1);
    expect(session.messages[0].type).toBe(MessageType.System);
    expect(session.messages[0].systemSubtype).toBe('away_summary');
    expect(session.messages[0].content).toBe('完成了功能开发');
  });

  it('parses ai-title line and sets session title', async () => {
    const file = path.join(tmpDir, 'title.jsonl');
    writeJsonl(file, [
      { type: 'ai-title', aiTitle: '开发新功能', timestamp: '2026-05-01T10:00:00Z', uuid: 't-1', sessionId: 's-5' },
      { type: 'user', message: { role: 'user', content: '帮我' }, timestamp: '2026-05-01T10:00:00Z', uuid: 'u-1', sessionId: 's-5' },
    ]);
    const sf = makeSessionFile(file, 's-5', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.title).toBe('开发新功能');
  });

  it('parses attachment message', async () => {
    const file = path.join(tmpDir, 'attachment.jsonl');
    writeJsonl(file, [
      { type: 'attachment', attachment: { type: 'image/png' }, timestamp: '2026-05-01T10:04:00Z', uuid: 'att-1', sessionId: 's-6' },
    ]);
    const sf = makeSessionFile(file, 's-6', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.messages).toHaveLength(1);
    expect(session.messages[0].type).toBe(MessageType.User);
    expect(session.messages[0].content).toContain('附件');
    expect(session.messages[0].content).toContain('image/png');
  });

  it('skips unknown line types', async () => {
    const file = path.join(tmpDir, 'unknown.jsonl');
    writeJsonl(file, [
      { type: 'unknown_type', timestamp: '2026-05-01T10:00:00Z', uuid: 'x-1', sessionId: 's-7' },
      { type: 'user', message: { role: 'user', content: 'hi' }, timestamp: '2026-05-01T10:01:00Z', uuid: 'u-1', sessionId: 's-7' },
    ]);
    const sf = makeSessionFile(file, 's-7', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.messages).toHaveLength(1);
    expect(session.messages[0].content).toBe('hi');
  });

  it('handles empty file', async () => {
    const file = path.join(tmpDir, 'empty.jsonl');
    fs.writeFileSync(file, '');
    const sf = makeSessionFile(file, 's-8', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.messages).toHaveLength(0);
    expect(session.toolCalls).toHaveLength(0);
  });

  it('sets session time range from messages', async () => {
    const file = path.join(tmpDir, 'timerange.jsonl');
    writeJsonl(file, [
      { type: 'user', message: { role: 'user', content: 'start' }, timestamp: '2026-05-01T10:00:00Z', uuid: 'u-1', sessionId: 's-9' },
      { type: 'assistant', message: { role: 'assistant', model: 'claude-3', stop_reason: 'end_turn', content: [{ type: 'text', text: 'end' }] }, timestamp: '2026-05-01T11:00:00Z', uuid: 'a-1', sessionId: 's-9' },
    ]);
    const sf = makeSessionFile(file, 's-9', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.startTime).toBe('2026-05-01T10:00:00Z');
    expect(session.endTime).toBe('2026-05-01T11:00:00Z');
  });

  it('accumulates totalDurationMs from turn_duration', async () => {
    const file = path.join(tmpDir, 'duration.jsonl');
    writeJsonl(file, [
      { type: 'system', subtype: 'turn_duration', durationMs: 5000, timestamp: '2026-05-01T10:00:00Z', uuid: 'd-1', sessionId: 's-10' },
      { type: 'system', subtype: 'turn_duration', durationMs: 3000, timestamp: '2026-05-01T10:01:00Z', uuid: 'd-2', sessionId: 's-10' },
    ]);
    const sf = makeSessionFile(file, 's-10', 'E:\\Test');
    const parser = new Parser();
    const session = await parser.parseSessionFile(sf);
    expect(session.totalDurationMs).toBe(8000);
  });
});