// 보류(2.12단계 명세 §5·§12-1): NotifyService + 가짜 저장소·시계·probe. 보류 중 긴급 → 기록 없음·held · 풀리면 1장 ·
// 아침 요약 + 긴급 → 「보류한 알림 N건」 1장 · 아침 요약만 → morningText · 보류 중 업무 끝 → deferred·요약 버림 · 한도 → 아침 요약 부분만 ·
// 5분 창 안에서 풀림 → 창 지나서 · 보류 중 읽음·종류 끔 → 빠짐 · 내용 숨김 문구 · 설정 조용한 시간.
import { describe, expect, it } from 'vitest';
import { QUNS } from '../../src/main/notify/quiet';
import { heldText } from '../../src/main/notify/rules';
import { at, dueSnap, harness, skipMorning, snapshot, task } from './notifyFixtures';

const TODAY = '2026-09-23';
/** 오늘 마감 두 건(오후 4시부터 긴급) */
const DUE_TWO = () => dueSnap(TODAY, ['c:a', 'c:b']);

describe('보류(§5-1)', () => {
  it('전체 화면 중 긴급은 기록하지 않고 모아 두었다가(held), 끝나면 그 판정에 1장', () => {
    const h = harness('2026-09-23T16:00');
    skipMorning(h, TODAY);
    h.quns = QUNS.BUSY;
    h.service.setSnapshot(DUE_TWO());
    expect(h.toasts).toHaveLength(0);
    expect(h.lastInbox().held).toMatchObject({ reason: 'fullscreen', label: '전체 화면 앱 사용 중', count: 2 });
    expect(h.lastInbox().unreadUrgent).toBe(2);
    h.tickAt('2026-09-23T16:30');
    expect(h.toasts).toHaveLength(0);
    expect(h.saved?.pending?.held?.since).toBe(at('2026-09-23T16:00').toISOString());
    h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
    h.tickAt('2026-09-23T16:31');
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0]).toMatchObject({ title: '오늘 마감 할 일 2건', snoozable: true });
    expect(h.lastInbox().held).toBeNull();
    expect(h.lastInbox().todayToasts).toBe(1);
  });

  it('아침 요약 + 긴급이 함께 모였으면 「보류한 알림 N건」 1장(요약 + 긴급 2 = 3건, 「오늘 요약 ·」로 시작)', () => {
    const h = harness('2026-09-23T16:10');
    h.quns = QUNS.PRESENTATION_MODE;
    h.service.setSnapshot(dueSnap(TODAY, ['c:a', 'c:b'], 2));
    expect(h.toasts).toHaveLength(0);
    expect(h.lastInbox().held).toMatchObject({ reason: 'presentation', count: 3 });
    expect(h.saved?.pending?.morningItemId).toMatch(/^n_/);
    h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
    h.tickAt('2026-09-23T16:20');
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0].title).toBe('보류한 알림 3건');
    expect(h.toasts[0].body).toBe('오늘 요약 · 오늘 마감 2');
    expect(h.toasts[0]).toMatchObject({ target: 'view:inbox', snoozable: true });
    expect(h.toasts[0].kinds.sort()).toEqual(['due', 'morning']);
    expect(h.lastInbox().items.every((i) => i.toastAt !== null)).toBe(true);
    expect(h.lastInbox().todayToasts).toBe(1);
  });

  it('아침 요약만 모였으면 morningText 그대로(단추 없음, 한도에 세지 않음)', () => {
    const h = harness('2026-09-23T09:10');
    h.quns = QUNS.NOT_PRESENT;
    h.service.setSnapshot(snapshot(TODAY, [task({ id: 'c:a', due: TODAY })], 2));
    expect(h.lastInbox().held).toMatchObject({ reason: 'away', count: 1 });
    h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
    h.tickAt('2026-09-23T09:40');
    expect(h.toasts).toEqual([
      expect.objectContaining({ title: '오늘 요약', body: '오늘 마감 1 · 지남 2', kinds: ['morning'], snoozable: false }),
    ]);
    expect(h.lastInbox().todayToasts).toBe(0);
  });

  it('보류 중 업무 시간이 끝나면 긴급은 deferred, 아침 요약 Windows 알림은 버린다', () => {
    const h = harness('2026-09-23T18:50');
    skipMorning(h, TODAY);
    h.quns = QUNS.BUSY;
    h.service.setSnapshot(DUE_TWO());
    expect(h.lastInbox().held).not.toBeNull();
    h.tickAt('2026-09-23T19:00');
    expect(h.lastInbox().held).toBeNull();
    expect(h.lastInbox().items.every((i) => i.deferred)).toBe(true);
    h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
    h.tickAt('2026-09-23T19:10');
    expect(h.toasts).toHaveLength(0);
  });

  it('하루 한도에 닿았으면 아침 요약 부분만 보낸다', () => {
    const h = harness('2026-09-23T16:00');
    h.settings = { ...h.settings, morningTime: '17:30' };
    const ids: string[] = [];
    // 6분 간격(묶음 창 5분 밖)으로 오늘 마감이 하나씩 늘어 10장
    for (let i = 0; i < 10; i++) {
      ids.push(`c:x${i}`);
      h.now = at(`2026-09-23T16:${String(i * 6).padStart(2, '0')}`);
      h.service.setSnapshot(dueSnap(TODAY, ids));
    }
    expect(h.toasts).toHaveLength(10);
    h.quns = QUNS.BUSY;
    h.now = at('2026-09-23T17:30');
    ids.push('c:x10');
    h.service.setSnapshot(dueSnap(TODAY, ids, 3));
    expect(h.lastInbox().held?.count).toBe(2);
    h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
    h.tickAt('2026-09-23T17:40');
    expect(h.toasts).toHaveLength(11);
    expect(h.toasts[10]).toMatchObject({ title: '오늘 요약', kinds: ['morning'] });
    expect(h.lastInbox().items.find((i) => i.key === 'task:c:x10:due-today')?.toastAt).toBeNull();
  });

  it('5분 창 안에서 풀리면 창이 지날 때 보낸다', () => {
    const h = harness('2026-09-23T16:00');
    skipMorning(h, TODAY);
    h.service.setSnapshot(dueSnap(TODAY, ['c:a']));
    expect(h.toasts).toHaveLength(1);
    h.quns = QUNS.BUSY;
    h.now = at('2026-09-23T16:02');
    h.service.setSnapshot(dueSnap(TODAY, ['c:a', 'c:b']));
    expect(h.lastInbox().held).not.toBeNull();
    h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
    h.tickAt('2026-09-23T16:03');
    expect(h.toasts).toHaveLength(1);
    expect(h.lastInbox().held).toBeNull();
    h.tickAt('2026-09-23T16:05');
    expect(h.toasts).toHaveLength(2);
    expect(h.toasts[1].keys).toEqual(['task:c:b:due-today']);
  });

  it('보류 중 읽거나 종류를 끄면 묶음에서 빠진다', () => {
    {
      const h = harness('2026-09-23T16:00');
      skipMorning(h, TODAY);
      h.quns = QUNS.BUSY;
      h.service.setSnapshot(DUE_TWO());
      h.service.markRead('all');
      h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
      h.tickAt('2026-09-23T16:10');
      expect(h.toasts).toHaveLength(0);
      expect(h.saved?.pending).toBeNull();
    }
    {
      const h = harness('2026-09-23T16:00');
      skipMorning(h, TODAY);
      h.quns = QUNS.BUSY;
      h.service.setSnapshot(DUE_TWO());
      h.settings = { ...h.settings, kinds: { ...h.settings.kinds, due: 'inbox' } };
      h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
      h.tickAt('2026-09-23T16:10');
      expect(h.toasts).toHaveLength(0);
    }
  });

  it('내용 숨김이면 보류 요약은 건수만', () => {
    expect(heldText({ title: '오늘 요약', body: '오늘 마감 1' }, [{ label: '오늘 마감' }, { label: '오늘 마감' }], true)).toEqual({
      title: '보류한 알림 3건',
      body: '3건',
    });
    const h = harness('2026-09-23T09:10');
    h.settings = { ...h.settings, hideContent: true };
    h.quns = QUNS.BUSY;
    h.service.setSnapshot(snapshot(TODAY, [task({ id: 'c:a', due: TODAY })], 2));
    h.quns = QUNS.ACCEPTS_NOTIFICATIONS;
    h.tickAt('2026-09-23T09:20');
    expect(h.toasts[0]).toMatchObject({ title: '오늘 요약', body: '3건' });
  });

  it('설정의 조용한 시간(16:00~17:00)은 quietHold·QUNS 와 상관없이 모으고, 17:00 판정에 1장(소리 켬이면 silent 거짓)', () => {
    const h = harness('2026-09-23T16:10');
    skipMorning(h, TODAY);
    h.settings = { ...h.settings, quietStart: '16:00', quietEnd: '17:00', quietHold: false, sound: true };
    h.service.setSnapshot(dueSnap(TODAY, ['c:a']));
    expect(h.toasts).toHaveLength(0);
    expect(h.lastInbox().held).toMatchObject({ reason: 'userQuiet', label: '조용한 시간(설정)' });
    expect(h.probeCalls).toBe(0);
    h.tickAt('2026-09-23T16:59');
    expect(h.toasts).toHaveLength(0);
    h.tickAt('2026-09-23T17:00');
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0].silent).toBe(false);
  });
});
