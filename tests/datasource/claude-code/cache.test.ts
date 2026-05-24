import { ClaudeCodeDataSource } from '../../../src/datasource/claude-code/index';
import * as fs from 'fs';
import * as path from 'path';

// 创建临时数据目录
function createTempDataDir(): string {
  const tmpDir = path.join(__dirname, '.cache-test-' + Date.now());
  const projectsDir = path.join(tmpDir, 'projects');
  const projA = path.join(projectsDir, 'E--AIPROJECT-TestProject');
  fs.mkdirSync(projA, { recursive: true });
  fs.writeFileSync(path.join(projA, 'session-abc.jsonl'), '{"type":"summary","summary":"test session"}\n{"type":"user","message":{"role":"user","content":"hello world"}}\n');
  return tmpDir;
}

describe('ClaudeCodeDataSource cache', () => {
  it('creates cache files when cacheDir is provided', async () => {
    const tmpDir = createTempDataDir();
    const cacheDir = path.join(__dirname, '.cache-dir-' + Date.now());

    const ds = new ClaudeCodeDataSource(tmpDir, [], [], cacheDir);
    await ds.scan();
    const sessions = await ds.getSessions();

    // 缓存目录应该被创建
    expect(fs.existsSync(cacheDir)).toBe(true);
    // 应该有缓存文件
    const cacheFiles = fs.readdirSync(cacheDir);
    expect(cacheFiles.length).toBeGreaterThan(0);

    // 清理
    fs.rmSync(tmpDir, { recursive: true });
    fs.rmSync(cacheDir, { recursive: true });
  });

  it('loads from cache on second call', async () => {
    const tmpDir = createTempDataDir();
    const cacheDir = path.join(__dirname, '.cache-dir-' + Date.now());

    // 第一次扫描+解析，写入缓存
    const ds1 = new ClaudeCodeDataSource(tmpDir, [], [], cacheDir);
    await ds1.scan();
    const sessions1 = await ds1.getSessions();

    // 第二次扫描+解析，应该从缓存加载
    const ds2 = new ClaudeCodeDataSource(tmpDir, [], [], cacheDir);
    await ds2.scan();
    const sessions2 = await ds2.getSessions();

    expect(sessions2.length).toBe(sessions1.length);

    // 清理
    fs.rmSync(tmpDir, { recursive: true });
    fs.rmSync(cacheDir, { recursive: true });
  });

  it('skips cache when cacheDir is null', async () => {
    const tmpDir = createTempDataDir();

    const ds = new ClaudeCodeDataSource(tmpDir, [], [], undefined);
    await ds.scan();
    const sessions = await ds.getSessions();

    expect(sessions.length).toBeGreaterThan(0);

    // 清理
    fs.rmSync(tmpDir, { recursive: true });
  });
});