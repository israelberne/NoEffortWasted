import { Session } from '../models/session';
import { Message, MessageType } from '../models/message';
import { ToolCall } from '../models/tool-call';
import { AhaMoment, DailyMetricSnapshot, MetricChange } from '../models/aha-moment';
import { isLowQualityPrompt, isHighQualityPrompt, countIterationRounds, findFixAfterError, FIX_KEYWORDS, USER_PROBLEM_KEYWORDS } from './helpers';

const IMPROVED_ON_INCREASE = ['promptQualityRatio', 'selfFixRate', 'toolDiversity', 'avgMessageLength'];
const IMPROVED_ON_DECREASE = ['errorRate', 'iterationRounds'];
const WEIGHTS: Record<string, number> = { promptQualityRatio: 3, iterationRounds: 2, selfFixRate: 2, errorRate: 2, toolDiversity: 1 };
const PRIORITY_METRICS: (keyof DailyMetricSnapshot)[] = Object.keys(WEIGHTS) as (keyof DailyMetricSnapshot)[];

const METRIC_LABELS: Record<string, string> = {
  promptQualityRatio: '指令质量',
  iterationRounds: '迭代轮次',
  selfFixRate: '自主修复率',
  errorRate: '错误率',
  toolDiversity: '工具多样性',
  skillUsage: 'Skill使用',
  planModeUsage: 'PlanMode使用',
  avgMessageLength: '指令长度',
};

export class AhaDetector {
  private windowSize = 7;
  private minDataThreshold = 3;
  private minWindowFill = 0.6;
  private minScore = 0.5;
  private maxMoments = 3;

  detectAhaMoments(sessions: Session[]): AhaMoment[] {
    const snapshots = this.computeDailySnapshots(sessions);
    if (snapshots.length < this.windowSize * 2) return [];

    const candidates: AhaMoment[] = [];

    for (let i = this.windowSize; i <= snapshots.length - this.windowSize; i++) {
      const beforeWindow = snapshots.slice(i - this.windowSize, i);
      const afterWindow = snapshots.slice(i, i + this.windowSize);

      const beforeFill = beforeWindow.filter(s => s.totalUserMessages >= this.minDataThreshold).length;
      const afterFill = afterWindow.filter(s => s.totalUserMessages >= this.minDataThreshold).length;
      const minFill = Math.ceil(this.windowSize * this.minWindowFill);
      if (beforeFill < minFill || afterFill < minFill) continue;

      const beforeAvg = this.windowAverage(beforeWindow);
      const afterAvg = this.windowAverage(afterWindow);

      const changes = this.computeChanges(beforeAvg, afterAvg);
      const score = this.computeScore(changes);

      // aha must be net-positive: more priority metrics improved than regressed
      const priorityChanges = changes.filter(c => (PRIORITY_METRICS as string[]).includes(c.metric) && c.direction !== 'neutral');
      const improvedCount = priorityChanges.filter(c => c.direction === 'improved').length;
      const regressedCount = priorityChanges.filter(c => c.direction === 'regressed').length;
      if (improvedCount <= regressedCount) continue;

      if (score < this.minScore) continue;

      const summary = this.generateSummary(snapshots[i].date, changes, beforeAvg, afterAvg);
      candidates.push({ date: snapshots[i].date, score, changes, beforeSnapshot: beforeAvg, afterSnapshot: afterAvg, summary });
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, this.maxMoments);
  }

  computeDailySnapshots(sessions: Session[]): DailyMetricSnapshot[] {
    const byDate = new Map<string, { messages: Message[]; toolCalls: ToolCall[]; sessionIds: Set<string> }>();

    for (const session of sessions) {
      for (const msg of session.messages) {
        const date = msg.timestamp ? msg.timestamp.slice(0, 10) : '';
        if (!date) continue;
        if (!byDate.has(date)) byDate.set(date, { messages: [], toolCalls: [], sessionIds: new Set() });
        const day = byDate.get(date)!;
        day.messages.push(msg);
        day.sessionIds.add(msg.sessionId);
      }
      for (const tc of session.toolCalls) {
        const date = tc.timestamp ? tc.timestamp.slice(0, 10) : '';
        if (!date) continue;
        if (!byDate.has(date)) byDate.set(date, { messages: [], toolCalls: [], sessionIds: new Set() });
        byDate.get(date)!.toolCalls.push(tc);
      }
    }

    const snapshots: DailyMetricSnapshot[] = [];
    const dates = Array.from(byDate.keys()).sort();

    for (const date of dates) {
      const day = byDate.get(date)!;
      snapshots.push(this.computeSnapshot(date, day.messages, day.toolCalls, day.sessionIds.size));
    }

    return snapshots;
  }

  private computeSnapshot(date: string, messages: Message[], toolCalls: ToolCall[], sessionCount: number): DailyMetricSnapshot {
    const userMsgs = messages.filter(m => m.type === MessageType.User && m.content.trim());
    let highQuality = 0;
    let lowQuality = 0;
    let totalLength = 0;

    for (const msg of userMsgs) {
      const content = msg.content.trim();
      totalLength += content.length;
      if (isLowQualityPrompt(content)) lowQuality++;
      else if (isHighQualityPrompt(content)) highQuality++;
    }

    const total = userMsgs.length;
    const promptQualityRatio = total > 0 ? highQuality / total : 0;

    // iteration rounds: average per session's messages for this day
    const bySessionId = new Map<string, Message[]>();
    for (const msg of messages) {
      if (msg.type === MessageType.User || msg.type === MessageType.Assistant) {
        if (!bySessionId.has(msg.sessionId)) bySessionId.set(msg.sessionId, []);
        bySessionId.get(msg.sessionId)!.push(msg);
      }
    }
    let totalRounds = 0;
    let sessionCountForRounds = 0;
    for (const [, msgs] of Array.from(bySessionId)) {
      totalRounds += countIterationRounds(msgs);
      sessionCountForRounds++;
    }
    const iterationRounds = sessionCountForRounds > 0 ? totalRounds / sessionCountForRounds : 0;

    // self-fix rate
    const errorIndices: number[] = [];
    for (let i = 0; i < messages.length; i++) {
      if (messages[i].isError) errorIndices.push(i);
    }
    let selfFixCount = 0;
    let guidedFixCount = 0;
    for (const errIdx of errorIndices) {
      const fixInfo = findFixAfterError(messages, errIdx);
      if (fixInfo.fixed) {
        if (fixInfo.selfFix) selfFixCount++;
        else guidedFixCount++;
      }
    }
    const totalFixes = selfFixCount + guidedFixCount;
    const selfFixRate = totalFixes > 0 ? selfFixCount / totalFixes : 0;

    const errorMessages = messages.filter(m => m.isError).length;
    const errorRate = messages.length > 0 ? errorMessages / messages.length : 0;

    const uniqueTools = new Set(toolCalls.map(tc => tc.name));
    const toolDiversity = uniqueTools.size;

    const skillUsage = uniqueTools.has('Skill') || userMsgs.some(m => m.content.toLowerCase().includes('skill'));
    const planModeUsage = uniqueTools.has('EnterPlanMode') || uniqueTools.has('ExitPlanMode') || userMsgs.some(m => m.content.toLowerCase().includes('plan mode') || m.content.toLowerCase().includes('planmode'));

    const avgMessageLength = total > 0 ? totalLength / total : 0;

    return { date, promptQualityRatio, iterationRounds, selfFixRate, errorRate, toolDiversity, skillUsage, planModeUsage, avgMessageLength, totalUserMessages: total, sessionCount };
  }

  private windowAverage(window: DailyMetricSnapshot[]): DailyMetricSnapshot {
    const n = window.length;
    if (n === 0) return this.emptySnapshot();

    const avg = (field: keyof DailyMetricSnapshot): number => {
      const values = window.map(s => s[field] as number);
      return values.reduce((a, b) => a + b, 0) / n;
    };

    return {
      date: '',
      promptQualityRatio: avg('promptQualityRatio'),
      iterationRounds: avg('iterationRounds'),
      selfFixRate: avg('selfFixRate'),
      errorRate: avg('errorRate'),
      toolDiversity: avg('toolDiversity'),
      skillUsage: window.some(s => s.skillUsage),
      planModeUsage: window.some(s => s.planModeUsage),
      avgMessageLength: avg('avgMessageLength'),
      totalUserMessages: avg('totalUserMessages'),
      sessionCount: avg('sessionCount'),
    };
  }

  private emptySnapshot(): DailyMetricSnapshot {
    return { date: '', promptQualityRatio: 0, iterationRounds: 0, selfFixRate: 0, errorRate: 0, toolDiversity: 0, skillUsage: false, planModeUsage: false, avgMessageLength: 0, totalUserMessages: 0, sessionCount: 0 };
  }

  private computeChanges(before: DailyMetricSnapshot, after: DailyMetricSnapshot): MetricChange[] {
    const metrics: (keyof DailyMetricSnapshot)[] = [...PRIORITY_METRICS, 'skillUsage', 'planModeUsage', 'avgMessageLength'];
    return metrics.map(metric => {
      const beforeVal = before[metric] as number;
      const afterVal = after[metric] as number;
      const delta = afterVal - beforeVal;

      let relativeChange: number;
      if (beforeVal === 0 && afterVal === 0) relativeChange = 0;
      else if (beforeVal === 0) relativeChange = 1;
      else relativeChange = delta / beforeVal;

      let direction: MetricChange['direction'] = 'neutral';
      if (Math.abs(relativeChange) < 0.05) direction = 'neutral';
      else if (IMPROVED_ON_INCREASE.includes(metric)) direction = delta > 0 ? 'improved' : 'regressed';
      else if (IMPROVED_ON_DECREASE.includes(metric)) direction = delta < 0 ? 'improved' : 'regressed';
      else direction = delta > 0 ? 'improved' : delta < 0 ? 'regressed' : 'neutral';

      return { metric, beforeValue: beforeVal, afterValue: afterVal, delta, relativeChange, direction };
    });
  }

  private computeScore(changes: MetricChange[]): number {
    return changes
      .filter(c => (PRIORITY_METRICS as string[]).includes(c.metric))
      .reduce((sum, c) => sum + WEIGHTS[c.metric] * (c.direction === 'improved' ? Math.abs(c.relativeChange) : c.direction === 'regressed' ? -Math.abs(c.relativeChange) : 0), 0);
  }

  private generateSummary(date: string, changes: MetricChange[], before: DailyMetricSnapshot, after: DailyMetricSnapshot): string {
    const parts: string[] = [];

    for (const c of changes) {
      if (c.direction === 'neutral') continue;
      const label = METRIC_LABELS[c.metric] || c.metric;
      const pct = Math.abs(c.relativeChange * 100).toFixed(0);

      if (c.direction === 'improved') {
        if (IMPROVED_ON_INCREASE.includes(c.metric)) parts.push(`${label}上升${pct}%`);
        else if (IMPROVED_ON_DECREASE.includes(c.metric)) parts.push(`${label}下降${pct}%`);
        else parts.push(`${label}提升${pct}%`);
      } else {
        if (IMPROVED_ON_INCREASE.includes(c.metric)) parts.push(`${label}下降${pct}%`);
        else if (IMPROVED_ON_DECREASE.includes(c.metric)) parts.push(`${label}上升${pct}%`);
        else parts.push(`${label}回落${pct}%`);
      }
    }

    const newAbilities: string[] = [];
    if (!before.skillUsage && after.skillUsage) newAbilities.push('Skill');
    if (!before.planModeUsage && after.planModeUsage) newAbilities.push('PlanMode');
    if (newAbilities.length) parts.push(`开始使用${newAbilities.join('和')}`);

    if (parts.length === 0) return `从${date}起，协作模式发生变化`;
    return `从${date}起：${parts.join('，')}`;
  }
}