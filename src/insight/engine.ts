import { Session, ProblemSolution } from '../models/session';
import { Message, MessageType } from '../models/message';
import { InsightSummary, EfficiencyReport, PatternReport, MaturityReport, ProjectMaturity, RetryPattern, ActivePhase, FixChain, FixStep } from '../models/insight';
import { Classifier } from '../classifier/engine';
import { isLowQualityPrompt, isHighQualityPrompt, countIterationRounds, findFixAfterError, extractErrorPattern, FIX_KEYWORDS, USER_PROBLEM_KEYWORDS } from './helpers';
import { AhaDetector } from './aha-detector';
import * as fs from 'fs';
import * as child_process from 'child_process';
import * as path from 'path';

export class InsightEngine {
  generateInsights(sessions: Session[]): InsightSummary {
    return {
      efficiency: this.assessEfficiency(sessions),
      patterns: this.analyzePatterns(sessions),
      maturity: this.assessProjectMaturity(sessions),
      ahaMoments: new AhaDetector().detectAhaMoments(sessions),
    };
  }

  assessEfficiency(sessions: Session[]): EfficiencyReport {
    let highQuality = 0;
    let midQuality = 0;
    let lowQuality = 0;
    const lowQualityPrompts: string[] = [];
    let totalRounds = 0;

    for (const session of sessions) {
      const userMsgs = session.messages.filter(m => m.type === MessageType.User && m.content.trim());
      for (const msg of userMsgs) {
        const content = msg.content.trim();
        if (isLowQualityPrompt(content)) {
          lowQuality++;
          if (lowQualityPrompts.length < 20) lowQualityPrompts.push(content.slice(0, 50));
        } else if (isHighQualityPrompt(content)) {
          highQuality++;
        } else {
          midQuality++;
        }
      }
      totalRounds += countIterationRounds(session.messages);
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

  analyzePatterns(sessions: Session[]): PatternReport {
    const classifier = new Classifier();
    const problems = classifier.extractProblems(sessions);

    let selfFixCount = 0;
    let guidedFixCount = 0;
    let retryLoopCount = 0;
    let totalFixTimeMs = 0;
    let fixedCount = 0;
    const retryPatterns: RetryPattern[] = [];

    const byProject = new Map<string, ProblemSolution[]>();
    for (const p of problems) {
      const key = p.projectPath || 'unknown';
      if (!byProject.has(key)) byProject.set(key, []);
      byProject.get(key)!.push(p);
    }

    for (const [, projProblems] of Array.from(byProject)) {
      const errorPatterns = new Map<string, number>();
      for (const p of projProblems) {
        const pattern = extractErrorPattern(p.problem);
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

    const fixChains: FixChain[] = [];
    for (const session of sessions) {
      const errorIndices: number[] = [];
      for (let i = 0; i < session.messages.length; i++) {
        if (session.messages[i].isError) errorIndices.push(i);
      }

      for (const errIdx of errorIndices) {
        const fixInfo = findFixAfterError(session.messages, errIdx);
        if (fixInfo.fixed) {
          if (fixInfo.selfFix) selfFixCount++;
          else guidedFixCount++;
          totalFixTimeMs += fixInfo.timeToFixMs;
          fixedCount++;
        }
      }

      fixChains.push(...this.extractFixChains(session));
    }

    return {
      selfFixCount,
      guidedFixCount,
      retryLoopCount,
      avgFixTimeMs: fixedCount > 0 ? totalFixTimeMs / fixedCount : 0,
      retryPatterns,
      fixChains,
    };
  }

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

  // --- 私有方法（仅 InsightEngine 专用）---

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

  private extractFixChains(session: Session): FixChain[] {
    const messages = session.messages;
    const chains: FixChain[] = [];
    const visited = new Set<number>();

    for (let i = 0; i < messages.length; i++) {
      if (!messages[i].isError || visited.has(i)) continue;

      const errorPattern = extractErrorPattern(messages[i].content) || messages[i].content.slice(0, 50);
      const steps: FixStep[] = [];
      const startTime = messages[i].timestamp ? new Date(messages[i].timestamp).getTime() : 0;

      steps.push({ type: 'error', summary: messages[i].content.slice(0, 80), timestamp: messages[i].timestamp || '' });
      visited.add(i);

      let resolved = false;
      let endTime = startTime;

      for (let j = i + 1; j < Math.min(i + 20, messages.length); j++) {
        const msg = messages[j];
        const content = msg.content.toLowerCase();
        const ts = msg.timestamp || '';
        const tsMs = msg.timestamp ? new Date(msg.timestamp).getTime() : 0;

        if (msg.isError) {
          if (this.isSimilarError(messages[i].content, msg.content)) {
            visited.add(j);
            steps.push({ type: 'error', summary: msg.content.slice(0, 80), timestamp: ts });
            continue;
          }
          break;
        }

        if (msg.type === MessageType.Assistant) {
          if (FIX_KEYWORDS.some(kw => content.includes(kw))) {
            steps.push({ type: 'agent_fix', summary: msg.content.slice(0, 80), timestamp: ts });
            resolved = true;
            endTime = tsMs;
            break;
          }
          if (steps.length > 0) {
            steps.push({ type: 'agent_retry', summary: msg.content.slice(0, 80), timestamp: ts });
          }
        }

        if (msg.type === MessageType.User) {
          if (USER_PROBLEM_KEYWORDS.some(kw => content.includes(kw))) {
            steps.push({ type: 'user_feedback', summary: msg.content.slice(0, 80), timestamp: ts });
          } else if (content.trim().length > 10) {
            steps.push({ type: 'user_feedback', summary: msg.content.slice(0, 80), timestamp: ts });
          }
        }
      }

      if (steps.length > 1) {
        chains.push({ errorPattern, steps, resolved, totalTimeMs: endTime > startTime ? endTime - startTime : 0, projectPath: session.projectPath });
      }
    }

    return chains;
  }

  private isSimilarError(err1: string, err2: string): boolean {
    const p1 = extractErrorPattern(err1);
    const p2 = extractErrorPattern(err2);
    if (!p1 || !p2) return false;
    return p1 === p2;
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
    const uniqueDays = new Set(dates).size;
    return (uniqueDays / daySpan) > 0.5 ? 'iterative' : 'maintenance';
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