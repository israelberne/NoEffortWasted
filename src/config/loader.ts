import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

export interface NewConfig {
  datasources: {
    'claude-code'?: {
      enabled: boolean;
      dataDir: string;
      includeProjects: string[];
      excludeProjects: string[];
    };
  };
  output: {
    dir: string;
    language: string;
  };
  server: {
    port: number;
    openBrowser: boolean;
  };
  report: {
    includeRawCommands: boolean;
    summaryMaxLength: number;
    generatePortfolio: boolean;
  };
  cache: {
    enabled: boolean;
    dir: string;
  };
}

const DEFAULT_CONFIG: NewConfig = {
  datasources: {
    'claude-code': {
      enabled: true,
      dataDir: '',
      includeProjects: [],
      excludeProjects: [],
    },
  },
  output: {
    dir: './output',
    language: 'zh-CN',
  },
  server: {
    port: 3456,
    openBrowser: true,
  },
  report: {
    includeRawCommands: false,
    summaryMaxLength: 200,
    generatePortfolio: true,
  },
  cache: {
    enabled: true,
    dir: './output/.cache',
  },
};

/** 加载配置文件 */
export function loadConfig(configPath: string): NewConfig {
  if (!fs.existsSync(configPath)) {
    throw new Error(`配置文件不存在: ${configPath}`);
  }

  const content = fs.readFileSync(configPath, 'utf-8');
  const parsed = yaml.load(content) as Partial<NewConfig>;

  // 深度合并默认配置
  return {
    datasources: {
      'claude-code': {
        ...DEFAULT_CONFIG.datasources['claude-code']!,
        ...parsed.datasources?.['claude-code'],
      },
    },
    output: { ...DEFAULT_CONFIG.output, ...parsed.output },
    server: { ...DEFAULT_CONFIG.server, ...parsed.server },
    report: { ...DEFAULT_CONFIG.report, ...parsed.report },
    cache: { ...DEFAULT_CONFIG.cache, ...parsed.cache },
  };
}
