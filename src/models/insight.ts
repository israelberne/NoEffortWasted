import { AhaMoment } from './aha-moment';

/** 协作效率报告 */
export interface EfficiencyReport {
  /** 指令质量评分 (0-1)，高质量 prompt 占比 */
  avgPromptQuality: number;
  /** 单功能点平均迭代轮次 */
  avgIterationRounds: number;
  /** 高级能力使用情况 */
  advancedToolUsage: {
    skill: boolean;
    planMode: boolean;
    compact: boolean;
  };
  /** 单会话平均消息数 */
  avgSessionLength: number;
  /** 低质量指令词样本 */
  lowQualityPrompts: string[];
}

/** 反复试错模式 */
export interface RetryPattern {
  errorPattern: string;
  count: number;
  projectPath?: string;
}

/** 修复步骤 */
export interface FixStep {
  type: 'error' | 'agent_retry' | 'user_feedback' | 'agent_fix';
  summary: string;
  timestamp: string;
}

/** 修复链条 */
export interface FixChain {
  errorPattern: string;
  steps: FixStep[];
  resolved: boolean;
  totalTimeMs: number;
  projectPath?: string;
}

/** 解决模式报告 */
export interface PatternReport {
  /** Assistant 自主修复数 */
  selfFixCount: number;
  /** User 引导后修复数 */
  guidedFixCount: number;
  /** 同一错误反复出现≥3次 */
  retryLoopCount: number;
  /** 平均修复耗时(ms) */
  avgFixTimeMs: number;
  /** 反复试错的具体模式 */
  retryPatterns: RetryPattern[];
  /** 修复链条 */
  fixChains: FixChain[];
}

/** 项目活跃阶段 */
export type ActivePhase = 'initial' | 'iterative' | 'maintenance';

/** 单项目成熟度 */
export interface ProjectMaturity {
  name: string;
  commitCount: number;
  hasPush: boolean;
  activePhase: ActivePhase;
  editDepth: number;
}

/** 项目成熟度报告 */
export interface MaturityReport {
  projects: ProjectMaturity[];
}

/** 综合洞察汇总 */
export interface InsightSummary {
  efficiency: EfficiencyReport;
  patterns: PatternReport;
  maturity: MaturityReport;
  ahaMoments: AhaMoment[];
}