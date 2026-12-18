// 알림 N1 신호(2.9단계 명세 §6-1·§6-4): 스냅샷 → 긴급 신호(오늘 마감)와 아침 요약 숫자.
// electron 없음. 시각·오늘은 인자로 받는다.
import { DUE_ALERT_TIME } from '../../shared/notify';
import type { Snapshot } from '../../shared/types';
import { dueFamily, hmOf, ymdOf, type UrgentSignal } from './rules';

/** 오늘 마감 신호와 그 출처의 지금 가족(오늘 마감인 열린 할 일 전부) */
export interface SignalSet {
  signals: UrgentSignal[];
  /** 지금 입력에 보이는 가족 — 여기 없는 그 종류의 가족은 지운다 */
  present: Set<string>;
}

/**
 * 오늘 마감(§6-1): 오늘 마감인 열린 할 일(개인 + 팀 내 것) — DUE_ALERT_TIME(오후 4시)부터.
 * 스냅샷의 오늘이 지금 날짜와 다르면(날짜가 막 바뀐 사이) 아무것도 내지 않는다(null — 가족도 건드리지 않는다)
 */
export function dueSignals(snapshot: Snapshot, now: Date): SignalSet | null {
  const today = ymdOf(now);
  if (snapshot.week.today !== today) return null;
  const out: SignalSet = { signals: [], present: new Set() };
  if (hmOf(now) < DUE_ALERT_TIME) return out;
  const seen = new Set<string>();
  for (const task of snapshot.tasks) {
    if (task.due !== today) continue;
    if (task.status !== 'open' && task.status !== 'wip') continue;
    if (seen.has(task.id)) continue;
    seen.add(task.id);
    const family = dueFamily(task.id, today);
    out.present.add(family);
    out.signals.push({
      kind: 'due',
      family,
      key: `task:${task.id}:due-today`,
      rank: 1,
      title: '오늘 마감',
      body: task.title,
      target: task.id,
      label: '오늘 마감',
    });
  }
  return out;
}

/** 아침 요약의 숫자(보류 제외 — 보류는 알림함에서 센다) */
export function morningCounts(snapshot: Snapshot | null, today: string): { dueToday: number; overdue: number } {
  let dueToday = 0;
  let overdue = 0;
  if (snapshot) {
    dueToday = snapshot.tasks.filter((t) => t.due === today).length;
    overdue = snapshot.counts.overdue;
  }
  return { dueToday, overdue };
}

/**
 * 아침 요약을 지금 보낼 때인가(§6-4): 업무일 · 지금 ≥ 요약 시각 · 지금 < 업무 끝 · 그날 아직 안 보냄 · 입력 준비됨.
 * 앱을 08:50 뒤에 켜면 켤 때, 업무 끝 뒤에 처음 켠 날은 보내지 않는다
 */
export function morningDue(input: {
  now: Date;
  isBusinessDay: boolean;
  morningTime: string;
  workEnd: string;
  lastMorning: string | null;
  ready: boolean;
}): boolean {
  const hm = hmOf(input.now);
  return (
    input.isBusinessDay &&
    hm >= input.morningTime &&
    hm < input.workEnd &&
    input.lastMorning !== ymdOf(input.now) &&
    input.ready
  );
}

/**
 * 미룬 항목의 출처가 아직 살아 있나(2.12단계 §3-2). 받지 못한 입력(스냅샷 없음)으로는 "끝났다"고 판정하지 않는다 — 모르면 참
 */
export function stillActive(
  item: { kind: string; key: string; target: string },
  snapshot: Snapshot | null,
): boolean {
  if (item.kind === 'due') {
    if (!snapshot) return true;
    return snapshot.tasks.some((t) => t.id === item.target && (t.status === 'open' || t.status === 'wip'));
  }
  return true;
}
