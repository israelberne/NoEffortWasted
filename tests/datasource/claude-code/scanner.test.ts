import { Scanner } from '../../../src/datasource/claude-code/scanner';
import * as fs from 'fs';
import * as path from 'path';

// 创建临时数据目录结构用于测试
function createTempDataDir(): string {
  const tmpDir = path.join(__dirname, '.test-tmp-' + Date.now());
  const projectsDir = path.join(tmpDir, 'projects');

  // 创建两个项目目录，各含一个 .jsonl 文件
  const projA = path.join(projectsDir, 'E--AIPROJECT-ProjectA');
  const projB = path.join(projectsDir, 'E--AIPROJECT-ProjectB');
  fs.mkdirSync(projA, { recursive: true });
  fs.mkdirSync(projB, { recursive: true });
  fs.writeFileSync(path.join(projA, 'session-1.jsonl'), '{"type":"user","message":{"content":"hello"}}\n');
  fs.writeFileSync(path.join(projB, 'session-2.jsonl'), '{"type":"user","message":{"content":"hello"}}\n');

  return tmpDir;
}

describe('Scanner', () => {
  it('scans all projects when no filters', async () => {
    const tmpDir = createTempDataDir();
    const scanner = new Scanner(tmpDir);
    const result = await scanner.scan();
    expect(result.sessionFiles).toHaveLength(2);
    fs.rmSync(tmpDir, { recursive: true });
  });

  it('excludes projects from excludeProjects', async () => {
    const tmpDir = createTempDataDir();
    const scanner = new Scanner(tmpDir, ['E--AIPROJECT-ProjectA']);
    const result = await scanner.scan();
    expect(result.sessionFiles).toHaveLength(1);
    expect(result.sessionFiles[0].projectPath).toContain('ProjectB');
    fs.rmSync(tmpDir, { recursive: true });
  });

  it('only includes projects from includeProjects when non-empty', async () => {
    const tmpDir = createTempDataDir();
    const scanner = new Scanner(tmpDir, [], ['E--AIPROJECT-ProjectB']);
    const result = await scanner.scan();
    expect(result.sessionFiles).toHaveLength(1);
    expect(result.sessionFiles[0].projectPath).toContain('ProjectB');
    fs.rmSync(tmpDir, { recursive: true });
  });

  it('includeProjects and excludeProjects work together', async () => {
    const tmpDir = createTempDataDir();
    // includeProjects 包含 A 和 B，但 excludeProjects 排除 A
    const scanner = new Scanner(tmpDir, ['E--AIPROJECT-ProjectA'], ['E--AIPROJECT-ProjectA', 'E--AIPROJECT-ProjectB']);
    const result = await scanner.scan();
    expect(result.sessionFiles).toHaveLength(1);
    expect(result.sessionFiles[0].projectPath).toContain('ProjectB');
    fs.rmSync(tmpDir, { recursive: true });
  });

  it('returns empty when projects dir does not exist', async () => {
    const tmpDir = path.join(__dirname, '.test-tmp-empty-' + Date.now());
    const scanner = new Scanner(tmpDir);
    const result = await scanner.scan();
    expect(result.sessionFiles).toHaveLength(0);
    expect(result.projectDirs).toHaveLength(0);
  });
});