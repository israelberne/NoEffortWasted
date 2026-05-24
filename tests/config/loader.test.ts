import { loadConfig } from '../../src/config/loader';
import * as fs from 'fs';
import * as path from 'path';

function createTempConfig(content: string): string {
  const tmpFile = path.join(__dirname, `.config-test-${Date.now()}.yaml`);
  fs.writeFileSync(tmpFile, content);
  return tmpFile;
}

describe('loadConfig', () => {
  it('loads full config from YAML', () => {
    const tmpFile = createTempConfig(`
datasources:
  claude-code:
    enabled: true
    dataDir: 'C:\\Users\\test\\.claude'
    includeProjects: []
    excludeProjects: []
output:
  dir: "./output"
  language: "zh-CN"
server:
  port: 3456
  openBrowser: true
report:
  includeRawCommands: false
  summaryMaxLength: 200
  generatePortfolio: true
cache:
  enabled: true
  dir: "./output/.cache"
`);
    const config = loadConfig(tmpFile);
    expect(config.datasources['claude-code']!.enabled).toBe(true);
    expect(config.datasources['claude-code']!.dataDir).toBe('C:\\Users\\test\\.claude');
    expect(config.server.port).toBe(3456);
    expect(config.report.summaryMaxLength).toBe(200);
    expect(config.cache.enabled).toBe(true);
    fs.unlinkSync(tmpFile);
  });

  it('merges with defaults for partial config', () => {
    const tmpFile = createTempConfig(`
datasources:
  claude-code:
    enabled: true
    dataDir: 'C:\\test'
`);
    const config = loadConfig(tmpFile);
    // Provided values
    expect(config.datasources['claude-code']!.dataDir).toBe('C:\\test');
    // Default values
    expect(config.server.port).toBe(3456);
    expect(config.report.summaryMaxLength).toBe(200);
    expect(config.cache.enabled).toBe(true);
    expect(config.output.dir).toBe('./output');
    fs.unlinkSync(tmpFile);
  });

  it('throws when config file does not exist', () => {
    expect(() => loadConfig('/nonexistent/path.yaml')).toThrow('配置文件不存在');
  });

  it('overrides defaults with explicit values', () => {
    const tmpFile = createTempConfig(`
server:
  port: 8080
report:
  includeRawCommands: true
  summaryMaxLength: 100
cache:
  enabled: false
`);
    const config = loadConfig(tmpFile);
    expect(config.server.port).toBe(8080);
    expect(config.report.includeRawCommands).toBe(true);
    expect(config.report.summaryMaxLength).toBe(100);
    expect(config.cache.enabled).toBe(false);
    fs.unlinkSync(tmpFile);
  });
});