import { Session, ProblemSolution } from '../models/session';
import { Message, MessageType } from '../models/message';
import { InsightSummary, EfficiencyReport, PatternReport, MaturityReport, ProjectMaturity, RetryPattern, ActivePhase } from '../models/insight';
import { Classifier } from '../classifier/engine';
import * as fs from 'fs';
import * as child_process from 'child_process';
import * as path from 'path';

const LOW_QUALITY_KEYWORDS = ['继续', '再试', '改', '修', '好', '是的', 'ok', 'go', 'run', 'next', 'continue', '再', '对', '行'];
const CODE_KEYWORDS = ['function', 'class', 'import', '=>', 'const ', 'let ', 'return ', 'interface ', 'type '];
const FIX_KEYWORDS = ['fix', '修复', '解决', '已修', 'fixed', 'resolved', 'corrected'];
const USER_PROBLEM_KEYWORDS = ['错误', 'bug', '不对', '问题', '报错', '失败', '异常', 'error', 'fail', 'wrong', 'broken'];

export class InsightEngine {
  /** 综合洞察 */
  generateInsights(sessions: Session[]): InsightSummary {
    return {
      efficiency: this.assessEfficiency(sessions),
      patterns: this.analyzePatterns(sessions),
      maturity: this.assessProjectMaturity(sessions),
    };
  }

  /** 协作效率评估 */
  assessEfficiency(sessions: Session[]): EfficiencyReport {
    let highQuality = 0;
    let midQuality = 0;
    let lowQuality = 0;
    const lowQualityPrompts: string[] = [];

    let totalRounds = 0;
    let featureCount = 0;

    for (const session of sessions) {
      const userMsgs = session.messages.filter(m => m.type === MessageType.User && m.content.trim());
      for (const msg of userMsgs) {
        const content = msg.content.trim();
        if (this.isLowQualityPrompt(content)) {
          lowQuality++;
          if (lowQualityPrompts.length < 20) lowQualityPrompts.push(content.slice(0, 50));
        } else if (this.isHighQualityPrompt(content)) {
          highQuality++;
          featureCount++;
        } else {
          midQuality++;
        }
      }

      // 迭代轮次：User→Assistant 往返数
      const rounds = this.countIterationRounds(session.messages);
      totalRounds += rounds;
    }

    const total = highQuality + midQuality + lowQuality;
    return {
      avgPromptQuality: total > 0 ? highQuality / total : 0,
      avgIterationRounds: sessions.length > 0 ? totalRounds / sessions.length : 0,
      advancedToolUsage: this.detectAdvancedUsage(sessions),
      avgSessionLength: sessions.length > 0 ? sessions.reduce((s, ses) => s + ses.messages.length, 0) / sessions.length : 0,
      lowQualityPrompts,
    };
  }

  /** 解决模式分析 */
  analyzePatterns(sessions: Session[]): PatternReport {
    const classifier = new Classifier();
    const problems = classifier.extractProblems(sessions);

    let selfFixCount = 0;
    let guidedFixCount = 0;
    let retryLoopCount = 0;
    let totalFixTimeMs = 0;
    let fixedCount = 0;
    const retryPatterns: RetryPattern[] = [];

    // 按项目分组问题
    const byProject = new Map<string, ProblemSolution[]>();
    for (const p of problems) {
      const key = p.projectPath || 'unknown';
      if (!byProject.has(key)) byProject.set(key, []);
      byProject.get(key)!.push(p);
    }

    // 检测反复试错
    for (const [, projProblems] of Array.from(byProject)) {
      const errorPatterns = new Map<string, number>();
      for (const p of projProblems) {
        const pattern = this.extractErrorPattern(p.problem);
        if (pattern) {
          errorPatterns.set(pattern, (errorPatterns.get(pattern) || 0) + 1);
        }
      }
      for (const [pattern, count] of Array.from(errorPatterns)) {
        if (count >= 3) {
          retryLoopCount++;
          retryPatterns.push({ errorPattern: pattern, count, projectPath: byProject.keys().next().value });
        }
      }
    }

    // 分类修复路径 + 计算修复耗时
    for (const session of sessions) {
      const errorIndices: number[] = [];
      for (let i = 0; i < session.messages.length; i++) {
        if (session.messages[i].isError) errorIndices.push(i);
      }

      for (const errIdx of errorIndices) {
        const errMsg = session.messages[errIdx];
        const fixInfo = this.findFixAfterError(session.messages, errIdx);
        if (fixInfo.fixed) {
          if (fixInfo.selfFix) selfFixCount++;
          else guidedFixCount++;
          totalFixTimeMs += fixInfo.timeToFixMs;
          fixedCount++;
        }
      }
    }

    return {
      selfFixCount,
      guidedFixCount,
      retryLoopCount,
      avgFixTimeMs: fixedCount > 0 ? totalFixTimeMs / fixedCount : 0,
      retryPatterns,
    };
  }

  /** 项目成熟度评估 */
  assessProjectMaturity(sessions: Session[]): MaturityReport {
    const byProject = new Map<string, Session[]>();
    for (const session of sessions) {
      const key = session.projectPath || 'unknown';
      if (!byProject.has(key)) byProject.set(key, []);
      byProject.get(key)!.push(session);
    }

    const projects: ProjectMaturity[] = [];
    for (const [projectPath, projSessions] of Array.from(byProject)) {
      const name = projectPath.split(/[/\\]/).pop() || projectPath;
      const { commitCount, hasPush } = this.getGitInfo(projectPath);
      const activePhase = this.detectActivePhase(projSessions);
      const editDepth = this.calcEditDepth(projSessions);

      projects.push({ name, commitCount, hasPush, activePhase, editDepth });
    }

    return { projects };
  }

  // --- 私有方法 ---

  private isLowQualityPrompt(content: string): boolean {
    if (content.length > 10) return false;
    const lower = content.toLowerCase().trim();
    return LOW_QUALITY_KEYWORDS.some(kw => lower === kw || lower.startsWith(kw));
  }

  private isHighQualityPrompt(content: string): boolean {
    if (content.includes('/') || content.includes('\\')) return true;
    if (CODE_KEYWORDS.some(kw => content.includes(kw))) return true;
    if (content.length >= 30 && !this.isLowQualityPrompt(content)) return true;
    return false;
  }

  private countIterationRounds(messages: Message[]): number {
    let rounds = 0;
    let lastType: string | null = null;
    for (const msg of messages) {
      if (msg.type === MessageType.User || msg.type === MessageType.Assistant) {
        if (msg.type !== lastType) rounds++;
        lastType = msg.type;
      }
    }
    return Math.max(0, Math.floor(rounds / 2));
  }

  private detectAdvancedUsage(sessions: Session[]): { skill: boolean; planMode: boolean; compact: boolean } {
    let skill = false;
    let planMode = false;
    let compact = false;
    for (const session of sessions) {
      for (const msg of session.messages) {
        if (msg.type === MessageType.User) {
          const lower = msg.content.toLowerCase();
          if (lower.includes('skill')) skill = true;
          if (lower.includes('plan mode') || lower.includes('planmode')) planMode = true;
          if (lower.includes('compact') || lower.includes('/compact')) compact = true;
        }
        if (msg.toolCalls) {
          for (const tc of msg.toolCalls) {
            if (tc.name === 'Skill') skill = true;
            if (tc.name === 'EnterPlanMode' || tc.name === 'ExitPlanMode') planMode = true;
          }
        }
      }
    }
    return { skill, planMode, compact };
  }

  private findFixAfterError(messages: Message[], errorIdx: number): { fixed: boolean; selfFix: boolean; timeToFixMs: number } {
    const errMsg = messages[errorIdx];
    const errTime = errMsg.timestamp ? new Date(errMsg.timestamp).getTime() : 0;

    for (let i = errorIdx + 1; i < Math.min(errorIdx + 10, messages.length); i++) {
      const msg = messages[i];
      const content = msg.content.toLowerCase();
      if (msg.type === MessageType.Assistant && FIX_KEYWORDS.some(kw => content.includes(kw))) {
        return { fixed: true, selfFix: true, timeToFixMs: msg.timestamp ? new Date(msg.timestamp).getTime() - errTime : 0 };
      }
      if (msg.type === MessageType.User) {
        if (USER_PROBLEM_KEYWORDS.some(kw => content.includes(kw))) {
          // User 指出了问题，继续看后面是否修复
          for (let j = i + 1; j < Math.min(i + 5, messages.length); j++) {
            const m2 = messages[j];
            if (m2.type === MessageType.Assistant && FIX_KEYWORDS.some(kw => m2.content.toLowerCase().includes(kw))) {
              return { fixed: true, selfFix: false, timeToFixMs: m2.timestamp ? new Date(m2.timestamp).getTime() - errTime : 0 };
            }
          }
        }
        break;
      }
    }
    return { fixed: false, selfFix: false, timeToFixMs: 0 };
  }

  private extractErrorPattern(problem: string): string | null {
    const lower = problem.toLowerCase();
    const match = lower.match(/(?:error|错误|失败|fail|exception)[^\n]{0,40}/);
    return match ? match[0] : null;
  }

  private getGitInfo(projectPath: string): { commitCount: number; hasPush: boolean } {
    try {
      if (!fs.existsSync(path.join(projectPath, '.git'))) return { commitCount: 0, hasPush: false };
      const count = parseInt(
        child_process.execSync(`git -C "${projectPath}" log --oneline 2>/dev/null | wc -l`, { encoding: 'utf-8' }).trim(),
        10,
      ) || 0;
      const remote = child_process.execSync(`git -C "${projectPath}" remote 2>/dev/null`, { encoding: 'utf-8' }).trim();
      return { commitCount: count, hasPush: remote.length > 0 };
    } catch {
      return { commitCount: 0, hasPush: false };
    }
  }

  private detectActivePhase(sessions: Session[]): ActivePhase {
    if (sessions.length === 0) return 'initial';
    const dates = sessions.map(s => s.startTime.slice(0, 10)).filter(Boolean).sort();
    if (dates.length === 0) return 'initial';
    const first = dates[0];
    const last = dates[dates.length - 1];
    const daySpan = (new Date(last).getTime() - new Date(first).getTime()) / 86400000 + 1;
    if (daySpan <= 3) return 'initial';
    // 均匀度：日期数 / 跨度天数
    const uniqueDays = new Set(dates).size;
    const density = uniqueDays / daySpan;
    return density > 0.5 ? 'iterative' : 'maintenance';
  }

  private calcEditDepth(sessions: Session[]): number {
    const fileEditCounts = new Map<string, number>();
    for (const session of sessions) {
      for (const tc of session.toolCalls) {
        if (tc.name === 'Edit') {
          const fp = (tc.input.file_path || tc.input.filePath || '') as string;
          if (fp) fileEditCounts.set(fp, (fileEditCounts.get(fp) || 0) + 1);
        }
      }
    }
    if (fileEditCounts.size === 0) return 0;
    const sorted = Array.from(fileEditCounts.values()).sort((a, b) => b - a);
    const top5 = sorted.slice(0, 5);
    return top5.reduce((s, c) => s + c, 0) / top5.length;
  }
}