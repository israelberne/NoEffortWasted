import { Category, CategoryLabel, ALL_CATEGORIES } from '../../models/category';
import { ClassifiedItem } from '../../models/session';

export type DurationStyle = 'long' | 'short';

/** 格式化时长 */
export function formatDuration(ms: number, style: DurationStyle = 'long'): string {
  if (ms <= 0) return style === 'short' ? '0m' : '0分钟';
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return style === 'short' ? `${minutes}m` : `${minutes}分钟`;
  const hours = Math.floor(minutes / 60);
  const remainMin = minutes % 60;
  if (style === 'short') {
    return remainMin > 0 ? `${hours}h ${remainMin}m` : `${hours}h`;
  }
  return remainMin > 0 ? `${hours}小时${remainMin}分钟` : `${hours}小时`;
}

/** 双时长格式：AI处理 / 总时长 */
export function formatDurationDual(aiMs: number, wallMs: number, style: DurationStyle = 'long'): string {
  const ai = formatDuration(aiMs, style);
  const wall = formatDuration(wallMs, style);
  if (wallMs <= 0 || aiMs === wallMs) return ai;
  if (style === 'short') return `${ai} AI / ${wall} 总`;
  return `${ai} AI处理 / ${wall} 总时长`;
}

/** 格式化日期 */
export function formatDate(date: string): string {
  if (!date || date === 'unknown') return '未知日期';
  return date; // 已经是 YYYY-MM-DD 格式
}

/** 格式化项目路径为短名 */
export function shortProjectName(path: string): string {
  return path.split(/[/\\]/).pop() || path;
}

/** 格式化分类统计 */
export function formatCategoryStats(byCategory: Record<string, ClassifiedItem[]>): string {
  const lines: string[] = [];
  for (const cat of ALL_CATEGORIES) {
    const items = byCategory[cat] || [];
    if (items.length === 0) continue;
    lines.push(`| ${CategoryLabel[cat as Category]} | ${items.length} |`);
  }
  return lines.join('\n');
}

/** 转义 Markdown 特殊字符 */
export function escapeMd(s: string): string {
  return s.replace(/([|`*_\[\]#])/g, '\\$1');
}
