import { describe, expect, it } from 'vitest';
import { eventsPerDay } from '../../src/renderer/components/CloverLeaves';

describe('eventsPerDay — 주간 칸 클로버 잎 수', () => {
  it('여러 날에 걸친 일정은 걸친 날마다 센다', () => {
    const ev = [
      { start: '2026-12-16', end: '2026-12-16' },
      { start: '2026-12-17', end: '2026-12-17' },
      { start: '2026-12-15', end: '2026-12-17' },
    ];
    expect(eventsPerDay(ev, ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'])).toEqual({
      '2026-12-14': 0,
      '2026-12-15': 1,
      '2026-12-16': 2,
      '2026-12-17': 2,
    });
  });
});
