export interface DailyMetricSnapshot {
  date: string;
  promptQualityRatio: number;
  iterationRounds: number;
  selfFixRate: number;
  errorRate: number;
  toolDiversity: number;
  skillUsage: boolean;
  planModeUsage: boolean;
  avgMessageLength: number;
  totalUserMessages: number;
  sessionCount: number;
}

export interface MetricChange {
  metric: string;
  beforeValue: number;
  afterValue: number;
  delta: number;
  relativeChange: number;
  direction: 'improved' | 'regressed' | 'neutral';
}

export interface AhaMoment {
  date: string;
  score: number;
  changes: MetricChange[];
  beforeSnapshot: DailyMetricSnapshot;
  afterSnapshot: DailyMetricSnapshot;
  summary: string;
}