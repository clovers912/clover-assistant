// 알림 N1 신호(2.9단계 명세 §6-1·§6-4·§12-2): 오늘 마감 · 아침 요약. 가짜 시계.
import { describe, expect, it } from 'vitest';
import { dueSignals, morningCounts, morningDue } from '../../src/main/notify/signals';
import { at, harness, snapshot, task } from './notifyFixtures';

const TODAY = '2026-09-23';

describe('오늘 마감(§6-1)', () => {
  const snap = snapshot(TODAY, [
    task({ id: 'c:aaa', due: TODAY, title: '보고서 제출' }),
    task({ id: 't:bbb', source: 'team', due: TODAY, title: '팀 점검표' }),
    task({ id: 'c:ccc', due: '2026-09-24' }),
    task({ id: 'c:ddd', due: TODAY, status: 'wip' }),
  ]);

  it('오후 4시 전에는 없고, 그 뒤 개인 + 팀 내 것', () => {
    expect(dueSignals(snap, at('2026-09-23T15:59'))?.signals).toEqual([]);
    const s = dueSignals(snap, at('2026-09-23T16:00'));
    expect(s?.signals.map((x) => x.key)).toEqual(['task:c:aaa:due-today', 'task:t:bbb:due-today', 'task:c:ddd:due-today']);
    expect(s?.signals[0]).toMatchObject({ kind: 'due', family: 'task:c:aaa:due:2026-09-23', title: '오늘 마감', body: '보고서 제출', target: 'c:aaa' });
  });

  it('스냅샷의 오늘이 지금 날짜와 다르면 판정하지 않는다', () => {
    expect(dueSignals(snap, at('2026-09-24T15:00'))).toBeNull();
  });

  it('서비스: 하루 한 번 — 16:00 에 한 장, 다시 판정해도·잠깐 빠졌다 돌아와도 다시 안 보낸다', () => {
    const h = harness('2026-09-23T15:00');
    h.settings = { ...h.settings, kinds: { ...h.settings.kinds, morning: 'off' } };
    h.service.setSnapshot(snap);
    expect(h.toasts).toHaveLength(0);
    h.tickAt('2026-09-23T16:00');
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0]).toMatchObject({ title: '오늘 마감 할 일 3건', body: '보고서 제출, 팀 점검표 외 1건', kinds: ['due'] });
    h.tickAt('2026-09-23T16:30');
    h.service.setSnapshot(snapshot(TODAY, [task({ id: 'c:aaa', due: TODAY })]));
    h.service.setSnapshot(snap);
    h.tickAt('2026-09-23T18:00');
    expect(h.toasts).toHaveLength(1);
  });
});

describe('오늘 마감 — 날짜가 바뀔 때(기한을 하루 미룸)', () => {
  it('어제 오늘 마감 알림 → 기한을 오늘로 미룸 → 오늘 오후 4시 뒤에 앱을 켜도 한 번 알린다', () => {
    const h = harness('2026-09-28T15:00');
    h.settings = { ...h.settings, kinds: { ...h.settings.kinds, morning: 'off' } };
    h.service.setSnapshot(snapshot('2026-09-28', [task({ id: 'c:aaa', due: '2026-09-28', title: '보고서 제출' })]));
    h.tickAt('2026-09-28T16:00');
    expect(h.toasts).toHaveLength(1);
    // 저장된 기록은 그대로 두고 다음 날 오후에 새로 켠다(그 사이 오전 판정 없음)
    const saved = h.saved;
    const h2 = harness('2026-09-29T17:00');
    h2.saved = saved;
    h2.settings = h.settings;
    h2.service.setSnapshot(snapshot('2026-09-29', [task({ id: 'c:aaa', due: '2026-09-29', title: '보고서 제출' })]));
    h2.tickAt('2026-09-29T17:01');
    expect(h2.toasts).toHaveLength(1);
    // 알림함: 어제 것 + 오늘 것
    expect(h2.lastInbox().items.filter((i) => i.kind === 'due')).toHaveLength(2);
    // 어제 가족은 지워지고 오늘 가족만 남는다
    expect(Object.keys(h2.saved?.families ?? {}).filter((f) => f.startsWith('task:'))).toEqual(['task:c:aaa:due:2026-09-29']);
  });
});

describe('아침 요약(§6-4)', () => {
  const base = { isBusinessDay: true, morningTime: '08:50', workEnd: '19:00', lastMorning: null, ready: true };

  it('08:50 전 없음 · 뒤에 켜면 켤 때 · 휴일 없음 · 업무 끝 뒤 없음 · 하루 한 번 · 입력 준비 전 없음', () => {
    expect(morningDue({ ...base, now: at('2026-09-23T08:49') })).toBe(false);
    expect(morningDue({ ...base, now: at('2026-09-23T08:50') })).toBe(true);
    expect(morningDue({ ...base, now: at('2026-09-23T11:30') })).toBe(true);
    expect(morningDue({ ...base, now: at('2026-09-24T09:00'), isBusinessDay: false })).toBe(false);
    expect(morningDue({ ...base, now: at('2026-09-23T19:00') })).toBe(false);
    expect(morningDue({ ...base, now: at('2026-09-23T09:00'), lastMorning: TODAY })).toBe(false);
    expect(morningDue({ ...base, now: at('2026-09-23T09:00'), ready: false })).toBe(false);
  });

  it('숫자: 오늘 마감 · 지남', () => {
    const snap = snapshot(TODAY, [task({ id: 'c:a', due: TODAY }), task({ id: 'c:b', due: '2026-09-24' })], 2);
    expect(morningCounts(snap, TODAY)).toEqual({ dueToday: 1, overdue: 2 });
    expect(morningCounts(null, TODAY)).toEqual({ dueToday: 0, overdue: 0 });
  });

  it('서비스: 스냅샷이 오면 한 장(따로 — 하루 한도·묶음과 별개), 하루 한 번', () => {
    const h = harness('2026-09-23T09:10');
    h.service.setSnapshot(snapshot(TODAY, [task({ id: 'c:a', due: TODAY })], 2));
    expect(h.toasts.map((t) => t.title)).toEqual(['오늘 요약']);
    expect(h.toasts[0]).toMatchObject({ body: '오늘 마감 1 · 지남 2', target: 'view:tasks', kinds: ['morning'] });
    expect(h.lastInbox().todayToasts).toBe(0); // 아침 요약은 세지 않는다
    h.tickAt('2026-09-23T11:00');
    expect(h.toasts.filter((t) => t.title === '오늘 요약')).toHaveLength(1);
  });

  it('서비스: 숫자가 모두 0 이면 Windows 알림 없이 알림함에만 "오늘 요약 — 급한 것 없음"', () => {
    const h = harness('2026-09-23T09:10');
    h.service.noteSnapshotMissing();
    expect(h.toasts).toHaveLength(0);
    expect(h.lastInbox().items.map((i) => [i.kind, i.grade, i.title])).toEqual([['morning', 'today', '오늘 요약 — 급한 것 없음']]);
  });

  it('서비스: 업무 끝 뒤 보류한 것은 다음 업무일 요약에 "보류 N"(추석 연휴에는 요약 없음)', () => {
    const h = harness('2026-09-23T20:00');
    // 오늘 마감 두 건(업무 끝 뒤라 보류) — 다음 업무일에도 열린 채로 남아 있다
    const open = [task({ id: 'c:a', due: TODAY }), task({ id: 'c:b', due: TODAY })];
    h.service.setSnapshot(snapshot(TODAY, open));
    expect(h.toasts).toHaveLength(0);
    expect(h.lastInbox().items.every((i) => i.deferred)).toBe(true);
    h.service.setSnapshot(snapshot('2026-09-24', open));
    h.tickAt('2026-09-24T09:00');
    expect(h.toasts).toHaveLength(0);
    h.service.setSnapshot(snapshot('2026-09-28', open));
    h.tickAt('2026-09-28T09:00');
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0].title).toBe('오늘 요약');
    expect(h.toasts[0].body).toContain('보류 2');
    // 보류 항목은 요약을 보내도 읽음이 되지 않는다
    expect(h.lastInbox().items.filter((i) => i.deferred && i.readAt === null)).toHaveLength(2);
  });
});
