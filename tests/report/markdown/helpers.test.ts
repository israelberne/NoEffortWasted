import { formatDuration, formatDurationDual } from '../../../src/report/markdown/helpers';

describe('formatDuration', () => {
  it('returns "0分钟" for zero', () => {
    expect(formatDuration(0)).toBe('0分钟');
  });

  it('returns "0分钟" for negative', () => {
    expect(formatDuration(-1)).toBe('0分钟');
  });

  it('returns minutes for < 1 hour', () => {
    expect(formatDuration(1800000)).toBe('30分钟');
  });

  it('returns hours only for exact hours', () => {
    expect(formatDuration(7200000)).toBe('2小时');
  });

  it('returns hours + minutes for mixed', () => {
    expect(formatDuration(9000000)).toBe('2小时30分钟');
  });

  it('rounds minutes', () => {
    expect(formatDuration(60000)).toBe('1分钟');
    expect(formatDuration(90000)).toBe('2分钟');
  });
});

describe('formatDuration (short style)', () => {
  it('returns "0m" for zero', () => {
    expect(formatDuration(0, 'short')).toBe('0m');
  });

  it('returns minutes for < 1 hour', () => {
    expect(formatDuration(1800000, 'short')).toBe('30m');
  });

  it('returns hours only for exact hours', () => {
    expect(formatDuration(7200000, 'short')).toBe('2h');
  });

  it('returns hours + minutes for mixed', () => {
    expect(formatDuration(9000000, 'short')).toBe('2h 30m');
  });
});

describe('formatDurationDual', () => {
  it('shows only AI time when wall is zero', () => {
    expect(formatDurationDual(3600000, 0)).toBe('1小时');
  });

  it('shows only AI time when both are equal', () => {
    expect(formatDurationDual(3600000, 3600000)).toBe('1小时');
  });

  it('shows dual format in long style', () => {
    const result = formatDurationDual(3600000, 7200000);
    expect(result).toBe('1小时 AI处理 / 2小时 总时长');
  });

  it('shows dual format in short style', () => {
    const result = formatDurationDual(3600000, 7200000, 'short');
    expect(result).toBe('1h AI / 2h 总');
  });
});