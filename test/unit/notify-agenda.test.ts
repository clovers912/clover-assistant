// 아침 요약 — 캘린더판(포크, 2026-12-14): 오늘 캘린더 일정의 이름만(시각 없음), 누르면 대시보드,
// 일정이 없는 날은 알림함 항목도 만들지 않음 · 긴급 알림 끔.
import { describe, expect, it } from 'vitest';
import { agendaOf, agendaText } from '../../src/main/notify/agenda';
import type { CalEvent } from '../../src/shared/calendar';
import { board, harness, snapshot, task, ticket } from './notifyFixtures';

const ev = (over: Partial<CalEvent> & { title: string }): CalEvent => ({
  id: `work:${over.title}`,
  uid: over.title,
  kind: 'work',
  start: '2026-09-23',
  end: '2026-09-23',
  recurring: false,
  ...over,
});

describe('agendaOf', () => {
  it('오늘 걸친 일정만 · 시작 시각 순(종일 먼저) · 같은 제목은 한 번 · 꺼 둔 달력은 뺀다', () => {
    const a = agendaOf({
      today: '2026-09-23',
      events: [
        ev({ title: '원고 검토', time: '14:00' }),
        ev({ title: '주간회의', time: '10:00' }),
        ev({ title: '워크숍', start: '2026-09-22', end: '2026-09-24' }),
        ev({ title: '주간회의', time: '10:00', id: 'dup' }),
        ev({ title: '어제 일', start: '2026-09-22', end: '2026-09-22' }),
        ev({ title: '치과', kind: 'personal', time: '18:00' }),
      ],
      show: { work: true, personal: false },
    });
    expect(a).toEqual({ events: ['워크숍', '주간회의', '원고 검토'] });
  });
});

describe('agendaText', () => {
  it('제목 「오늘 일정 N」 · 내용은 이름(시각 없음) · 다섯 개 넘으면 「외 N」', () => {
    expect(agendaText({ events: ['주간회의', '원고 검토'] }, false)).toEqual({ title: '오늘 일정 2', body: '주간회의, 원고 검토', quiet: false });
    expect(agendaText({ events: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, false).body).toBe('a, b, c, d, e 외 2');
  });

  it('내용 숨김이면 「N건」 · 일정이 없으면 quiet', () => {
    expect(agendaText({ events: ['a', 'b'] }, true).body).toBe('2건');
    expect(agendaText({ events: [] }, false).quiet).toBe(true);
  });
});

describe('NotifyService — 캘린더판', () => {
  it('아침 요약은 오늘 일정 이름 · 누르면 대시보드(view:calendar)', () => {
    const h = harness('2026-09-23T09:10', { agenda: () => ({ events: ['주간회의'] }), urgent: false });
    h.service.setBoard(board({}));
    h.service.setSnapshot(snapshot('2026-09-23', []));
    expect(h.toasts).toEqual([
      expect.objectContaining({ title: '오늘 일정 1', body: '주간회의', target: 'view:calendar', kinds: ['morning'] }),
    ]);
  });

  it('일정이 없는 날은 Windows 알림도 알림함 항목도 없다 · 그날 다시 만들지도 않는다', () => {
    const h = harness('2026-09-23T09:10', { agenda: () => ({ events: [] }), urgent: false });
    h.service.setBoard(board({}));
    h.service.setSnapshot(snapshot('2026-09-23', []));
    h.tickAt('2026-09-23T11:00');
    expect(h.toasts).toEqual([]);
    expect(h.lastInbox().items).toEqual([]);
  });

  it('긴급 알림을 끄면 오늘 마감 · SLA 가 있어도 아침 요약 한 장뿐이고 낮에도 더 오지 않는다', () => {
    const h = harness('2026-09-23T09:10', { agenda: () => ({ events: ['주간회의'] }), urgent: false });
    h.service.setBoard(board({ mine: [ticket(1004, { slaStatus: 'exceeded' })] }));
    h.service.setSnapshot(snapshot('2026-09-23', [task({ id: 'c:a', due: '2026-09-23' })], 2));
    h.tickAt('2026-09-23T14:00');
    expect(h.toasts.map((t) => t.kinds)).toEqual([['morning']]);
    expect(h.lastInbox().items.map((i) => i.kind)).toEqual(['morning']);
  });

  it('재료를 읽다 실패하면 예전 숫자 요약으로', () => {
    const h = harness('2026-09-23T09:10', {
      agenda: () => {
        throw new Error('잠김');
      },
      urgent: false,
    });
    h.service.setBoard(board({}));
    h.service.setSnapshot(snapshot('2026-09-23', [task({ id: 'c:a', due: '2026-09-23' })]));
    expect(h.toasts[0]).toMatchObject({ title: '오늘 요약', body: '오늘 마감 1', target: 'view:tasks' });
  });
});
