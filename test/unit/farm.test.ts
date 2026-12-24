import { describe, expect, it } from 'vitest';
import { FARM_CROPS, FARM_ROW_MAX, cropOf, farmMonths, seasonOf } from '../../src/shared/farm';
import { shiftWeek, weekOf, type WeeklyRecordWeek } from '../../src/shared/weekly';

function wk(monday: string, done: string[], left: string[] = [], carried = 0): WeeklyRecordWeek {
  const w = weekOf(monday);
  return { id: w.id, label: w.label, monday: w.monday, sunday: w.sunday, done, left, carried, total: done.length + left.length + carried };
}

describe('밭(기록 2026-12-16)', () => {
  it('주 이름의 달로 묶는다 — 옛 달이 왼쪽, 한 달 안에서는 1주가 위', () => {
    // 기록은 새 주가 앞으로 온다
    const weeks = [wk('2026-12-07', ['a']), wk('2026-11-30', ['b'], ['c']), wk('2026-11-23', ['d']), wk('2026-11-02', [])];
    const m = farmMonths(weeks);
    expect(m.map((x) => x.key)).toEqual(['2026-11', '2026-12']);
    expect(m[0].label).toBe('11월');
    expect(m[0].rows.map((r) => r.monday)).toEqual(['2026-11-02', '2026-11-23']);
    // 11-30 주는 「12월 1주차」 — 12월 밭
    expect(m[1].rows.map((r) => r.week)).toEqual(['1주', '2주']);
  });

  it('해 넘김 — 1월 이름인데 월요일이 12월이면 다음 해 밭', () => {
    const w = weekOf('2026-12-28');
    const m = farmMonths([wk('2026-12-28', ['x']), wk('2026-12-21', ['y'])]);
    expect(m.map((x) => x.key)).toEqual(w.label.startsWith('1월') ? ['2026-12', '2027-01'] : ['2026-12']);
  });

  it('포기 — 끝낸 것은 열매, 남은 것은 새싹, 넘긴 것은 심지 않음 · 상한 넘으면 +N · 다 끝낸 주는 네잎', () => {
    const many = Array.from({ length: 15 }, (_, i) => `일${i}`);
    const [m] = farmMonths([wk('2026-12-07', many), wk('2026-12-14', ['끝'], ['남음'], 2)]);
    const full = m.rows.find((r) => r.monday === '2026-12-07')!;
    expect(full.plants).toHaveLength(FARM_ROW_MAX);
    expect(full.more).toBe(15 - FARM_ROW_MAX);
    expect(full.four).toBe(true);
    const mixed = m.rows.find((r) => r.monday === '2026-12-14')!;
    expect(mixed.plants.map((p) => [p.text, p.ripe])).toEqual([
      ['끝', true],
      ['남음', false],
    ]);
    expect(mixed.four).toBe(false);
  });

  it('작물은 월요일로 정해지고 이웃한 주는 다르다', () => {
    let mon = '2026-10-05';
    let prev = cropOf(mon);
    expect(cropOf(mon)).toBe(prev);
    for (let i = 0; i < 20; i++) {
      mon = shiftWeek(mon, 1);
      const c = cropOf(mon);
      expect(FARM_CROPS).toContain(c);
      expect(c).not.toBe(prev);
      prev = c;
    }
  });
});

describe('밭의 계절(소유자 2026-12-24 「월별 밭마다 계절성」)', () => {
  it('3~5월 봄 · 6~8월 여름 · 9~11월 가을 · 12~2월 겨울', () => {
    expect(['2026-03', '2026-05'].map(seasonOf)).toEqual(['spring', 'spring']);
    expect(['2026-06', '2026-08'].map(seasonOf)).toEqual(['summer', 'summer']);
    expect(['2026-09', '2026-11'].map(seasonOf)).toEqual(['autumn', 'autumn']);
    expect(['2026-12', '2027-01', '2027-02'].map(seasonOf)).toEqual(['winter', 'winter', 'winter']);
  });
  it('밭마다 계절이 붙고, 크리스마스 트리는 12월 밭에만', () => {
    const m = farmMonths([wk('2026-11-23', ['a']), wk('2026-12-07', ['b']), wk('2027-01-11', ['c'])]);
    expect(m.map((x) => [x.key, x.season, x.xmas])).toEqual([
      ['2026-11', 'autumn', false],
      ['2026-12', 'winter', true],
      ['2027-01', 'winter', false],
    ]);
  });
});
