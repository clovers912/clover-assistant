// 알림 N1 단위 시험 공용 도구(2.9단계 §12-2): 가짜 시계·가짜 저장소·스냅샷 만들기. electron 없음.
import { loadConfig, parseLocalDateTime } from '../../src/main/config';
import { NotifyService, type NotifyServiceOptions, type ToastRequest } from '../../src/main/notify/service';
import { emptyNotifyState, type NotifyState } from '../../src/main/notify/store';
import { defaultNotifySettings } from '../../src/shared/notify';
import type { InboxState, NotifySettings, Snapshot, Task } from '../../src/shared/types';

/** config/holidays-kr.json(9/24~26 추석) */
export const HOLIDAYS = loadConfig({}).holidays;

export function at(text: string): Date {
  const d = parseLocalDateTime(text);
  if (!d) throw new Error(`시각이 아님: ${text}`);
  return d;
}

export function task(over: Partial<Task> & { id: string }): Task {
  return { source: 'checkbox', title: `할 일 ${over.id}`, status: 'open', bucket: 'other', ...over };
}

export function snapshot(today: string, tasks: Task[], overdue = 0): Snapshot {
  return {
    generatedAt: `${today}T00:00:00.000Z`,
    wikiRoot: '/wiki',
    week: { today } as Snapshot['week'],
    tasks,
    counts: { overdue, thisWeek: 0, chased: 0, stale: 0, other: 0 },
    pageCount: 0,
    warnings: [],
    partial: false,
  };
}

/** 오늘(today) 마감인 열린 할 일들(id 마다 하나) — 오후 4시(DUE_ALERT_TIME)부터 긴급 신호가 된다 */
export function dueSnap(today: string, ids: readonly string[], overdue = 0): Snapshot {
  return snapshot(
    today,
    ids.map((id) => task({ id, due: today, title: `마감 ${id}` })),
    overdue,
  );
}

/** 그날 아침 요약을 이미 보낸 것으로(긴급만 보려는 시험) — 첫 판정 전에 부른다 */
export function skipMorning(h: { saved: NotifyState | null }, day: string): void {
  h.saved = { ...(h.saved ?? emptyNotifyState()), morning: day };
}

/** 가짜 시계·저장소·Windows 알림으로 만든 NotifyService */
export function harness(
  start = '2026-09-23T09:10',
  opts: { toastMode?: InboxState['toastMode']; agenda?: NotifyServiceOptions['agenda']; urgent?: boolean } = {},
) {
  const h = {
    now: at(start),
    saved: null as NotifyState | null,
    saves: 0,
    toasts: [] as ToastRequest[],
    inboxes: [] as InboxState[],
    focused: false,
    settings: defaultNotifySettings() as NotifySettings,
    service: null as unknown as NotifyService,
    /** 가짜 QUNS(2.12단계) — 5 받을 수 있음 · 2 전체 화면 · 4 발표 중 … · null 실패. available 거짓이면 감지 없음 */
    quns: 5 as number | null,
    probeAvailable: true,
    probeCalls: 0,
    /** 시계를 옮기고 판정 */
    tickAt(text: string): void {
      h.now = at(text);
      h.service.tick();
    },
    lastInbox(): InboxState {
      return h.service.inbox();
    },
  };
  h.service = new NotifyService({
    store: {
      load: () => (h.saved ? structuredClone(h.saved) : emptyNotifyState()),
      save: (s) => {
        h.saves++;
        h.saved = structuredClone(s);
      },
    },
    now: () => new Date(h.now.getTime()),
    settings: () => h.settings,
    holidays: HOLIDAYS,
    toastMode: opts.toastMode ?? 'log',
    toast: (req) => {
      h.toasts.push(req);
      return true;
    },
    isFullFocused: () => h.focused,
    onInbox: (i) => h.inboxes.push(i),
    probe: {
      read: () => {
        h.probeCalls++;
        return h.probeAvailable ? { available: true, quns: h.quns } : { available: false, problem: '시험' };
      },
    },
    ...(opts.agenda ? { agenda: opts.agenda } : {}),
    ...(opts.urgent !== undefined ? { urgent: opts.urgent } : {}),
  });
  return h;
}
