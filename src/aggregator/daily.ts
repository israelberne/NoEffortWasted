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
    sessions: Set<string>;
    items: ClassifiedItem[];
    problems: ProblemSolution[];
    highlights: string[];
    messageCount: number;
    toolCallCount: number;
    totalDurationMs: number;
    wallClockMs: number;
  }>();

  function emptyEntry() {
    return { sessions: new Set<string>(), items: [] as ClassifiedItem[], problems: [] as ProblemSolution[], highlights: [] as string[], messageCount: 0, toolCallCount: 0, totalDurationMs: 0, wallClockMs: 0 };
  }

  // 按消息 timestamp 归日，跨日会话的消息分到各自日期
  for (const session of sessions) {
    for (const msg of session.messages) {
      const date = toDateKey(msg.timestamp);
      if (!byDate.has(date)) {
        byDate.set(date, emptyEntry());
      }
      const d = byDate.get(date)!;
      d.sessions.add(session.id);
      d.messageCount++;
    }
    for (const tc of session.toolCalls) {
      const date = toDateKey(tc.timestamp);
      if (!byDate.has(date)) {
        byDate.set(date, emptyEntry());
      }
      byDate.get(date)!.toolCallCount++;
    }
    // totalDurationMs 和 wallClockMs 按 session.startTime 归日
    const startDate = toDateKey(session.startTime);
    if (!byDate.has(startDate)) {
      byDate.set(startDate, { sessions: new Set(), items: [], problems: [], highlights: [], messageCount: 0, toolCallCount: 0, totalDurationMs: 0, wallClockMs: 0 });
    }
    byDate.get(startDate)!.totalDurationMs += session.totalDurationMs;
    byDate.get(startDate)!.wallClockMs += session.wallClockMs;
  }

  for (const item of allItems) {
    const date = toDateKey(item.timestamp);
    if (!byDate.has(date)) {
      byDate.set(date, emptyEntry());
    }
    byDate.get(date)!.items.push(item);
  }

  for (const problem of allProblems) {
    const date = toDateKey(problem.timestamp);
    if (!byDate.has(date)) {
      byDate.set(date, emptyEntry());
    }
    byDate.get(date)!.problems.push(problem);
  }

  for (const highlight of allHighlights) {
    const date = toDateKey(highlight.timestamp);
    if (!byDate.has(date)) {
      byDate.set(date, emptyEntry());
    }
    byDate.get(date)!.highlights.push(highlight.content);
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

    const projects = [...new Set(
      sessions.filter(s => data.sessions.has(s.id)).map(s => s.projectPath).filter(Boolean)
    )] as string[];

    summaries.push({
      date,
      projects,
      sessionCount: data.sessions.size,
      messageCount: data.messageCount,
      toolCallCount: data.toolCallCount,
      totalDurationMs: data.totalDurationMs,
      wallClockMs: data.wallClockMs,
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
