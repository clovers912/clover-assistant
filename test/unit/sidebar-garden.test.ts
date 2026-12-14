// 사이드바 정원(포크 2026-12-14): 화분 포기 규칙 · 호랑이 기분 · 한마디.
import { describe, expect, it } from 'vitest';
import { potPlants } from '../../src/shared/cloverPot';
import { tigerLine, tigerLines, tigerMood, type TigerFacts } from '../../src/shared/tigerTalk';

describe('potPlants', () => {
  it('끝낸 것 하나 = 잎 하나, 셋이면 한 포기', () => {
    expect(potPlants(0, 5)).toEqual([]);
    expect(potPlants(1, 5)).toEqual([1]);
    expect(potPlants(3, 5)).toEqual([3]);
    expect(potPlants(4, 9)).toEqual([3, 1]);
  });
  it('다 끝내면 마지막 포기가 네잎', () => {
    expect(potPlants(5, 5)).toEqual([3, 4]);
    expect(potPlants(3, 3)).toEqual([4]);
    expect(potPlants(1, 1)).toEqual([4]);
  });
  it('할 일이 없으면 네잎 아님 · 음수·소수는 내림', () => {
    expect(potPlants(2, 0)).toEqual([2]);
    expect(potPlants(-1, 3)).toEqual([]);
    expect(potPlants(2.9, 9)).toEqual([2]);
  });
});

const base: TigerFacts = { hour: 10, weekday: 3, eventsToday: 1, total: 5, done: 2, carry: 0 };

describe('tigerMood', () => {
  it('다 끝냄 > 저녁 > 바쁨 > 보통', () => {
    expect(tigerMood(base)).toBe('idle');
    expect(tigerMood({ ...base, eventsToday: 4 })).toBe('busy');
    expect(tigerMood({ ...base, eventsToday: 4, hour: 18 })).toBe('night');
    expect(tigerMood({ ...base, done: 5, hour: 20 })).toBe('done');
    expect(tigerMood({ ...base, total: 0, done: 0 })).toBe('idle');
    expect(tigerMood({ ...base, hour: 5 })).toBe('night');
  });
});

describe('tigerLines / tigerLine', () => {
  it('상황 문장: 지난주 남은 것 · 금요일 · 바쁜 날 · 남은 할 일', () => {
    const lines = tigerLines({ ...base, weekday: 5, eventsToday: 5, carry: 2 });
    expect(lines).toContain('지난주 못 끝낸 게 2개 있어요. 데려올까요?');
    expect(lines).toContain('금요일! 주간보고만 내면 끝이에요');
    expect(lines).toContain('오늘 일정 5개… 물 한 잔 챙겨요');
    expect(lines).toContain('이번 주 3개 남았어요. 하나만 해치워요');
  });
  it('저녁에는 일하라는 말을 하지 않는다', () => {
    const lines = tigerLines({ ...base, hour: 19 });
    expect(lines[0]).toBe('이제 퇴근해요. 내일 또 봐요');
    expect(lines.some((l) => l.includes('남았어요'))).toBe(false);
  });
  it('시각은 말하지 않는다(소유자: 「항목만」)', () => {
    for (const l of tigerLines({ ...base, weekday: 1, total: 0, done: 0, carry: 3, eventsToday: 0 })) expect(l).not.toMatch(/\d{1,2}:\d{2}/);
  });
  it('pick 이 정해지면 같은 말 · 바로 앞 말은 피한다', () => {
    const f = { ...base, carry: 1 };
    expect(tigerLine(f, 0)).toBe(tigerLine(f, 0));
    const first = tigerLine(f, 0);
    expect(tigerLine(f, 0, first)).not.toBe(first);
    expect(tigerLines(f)).toContain(tigerLine(f, 2));
  });
});
