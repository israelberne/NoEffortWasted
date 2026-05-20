import { Session, ClassifiedItem, ProblemSolution } from '../models/session';
import { DailySummary } from '../models/daily-summary';
import { Category, ALL_CATEGORIES } from '../models/category';
import { Classifier } from '../classifier/engine';

/** 按日期聚合数据 */
export function aggregateDaily(sessions: Session[]): DailySummary[] {
  const classifier = new Classifier();
  const allItems = classifier.classify(sessions);
  const allProblems = classifier.extractProblems(sessions);
  const allHighlights = classifier.extractHighlights(sessions);

  // 按日期分组
  const byDate = new Map<string, {
    sessions: Session[];
    items: ClassifiedItem[];
    problems: ProblemSolution[];
    highlights: string[];
  }>();

  for (const session of sessions) {
    const date = toDateKey(session.startTime);
    if (!byDate.has(date)) {
      byDate.set(date, { sessions: [], items: [], problems: [], highlights: [] });
    }
    byDate.get(date)!.sessions.push(session);
  }

  for (const item of allItems) {
    const date = toDateKey(item.timestamp);
    if (!byDate.has(date)) {
      byDate.set(date, { sessions: [], items: [], problems: [], highlights: [] });
    }
    byDate.get(date)!.items.push(item);
  }

  for (const problem of allProblems) {
    const date = toDateKey(problem.timestamp);
    if (!byDate.has(date)) {
      byDate.set(date, { sessions: [], items: [], problems: [], highlights: [] });
    }
    byDate.get(date)!.problems.push(problem);
  }

  for (const highlight of allHighlights) {
    // highlights 没有 timestamp，分配到最近日期
    const dates = Array.from(byDate.keys()).sort();
    if (dates.length > 0) {
      byDate.get(dates[dates.length - 1])!.highlights.push(highlight);
    }
  }

  // 构建每日汇总
  const summaries: DailySummary[] = [];
  for (const [date, data] of byDate) {
    const byCategory: Record<string, ClassifiedItem[]> = {};
    for (const cat of ALL_CATEGORIES) {
      byCategory[cat] = [];
    }
    for (const item of data.items) {
      byCategory[item.category].push(item);
    }

    const projects = [...new Set(data.sessions.map(s => s.projectPath).filter(Boolean))] as string[];
    const messageCount = data.sessions.reduce((sum, s) => sum + s.messages.length, 0);
    const toolCallCount = data.sessions.reduce((sum, s) => sum + s.toolCalls.length, 0);
    const totalDurationMs = data.sessions.reduce((sum, s) => sum + s.totalDurationMs, 0);

    summaries.push({
      date,
      projects,
      sessionCount: data.sessions.length,
      messageCount,
      toolCallCount,
      totalDurationMs,
      byCategory: byCategory as Record<Category, ClassifiedItem[]>,
      problems: data.problems,
      highlights: data.highlights,
    });
  }

  return summaries.sort((a, b) => a.date.localeCompare(b.date));
}

function toDateKey(isoTimestamp: string): string {
  if (!isoTimestamp) return 'unknown';
  // ISO 格式: 2026-05-18T07:18:42.535Z
  return isoTimestamp.slice(0, 10);
}
