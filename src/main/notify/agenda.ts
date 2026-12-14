// 아침 요약 — 캘린더판(포크, 소유자 결정 2026-12-14): 할 일 탭·VOC 숫자 대신 오늘 캘린더 일정의 제목만 싣는다.
// 「일별이 나의 최소 단위」 · 「항목만 중요해」(시각은 싣지 않는다) · 「캘린더 알림만 — 주간 할 일은 항상 있을 거 같아」.
// 일정이 없는 날은 알림을 만들지 않는다(알림함에도 「없음」을 쌓지 않는다 — service.ts).
// electron 없음 — 달력 회차를 인자로 받는다.
import type { CalEvent, CalendarKind } from '../../shared/calendar';

export interface MorningAgenda {
  /** 오늘 걸친 일정 제목(시작 시각 순, 종일 먼저, 같은 제목은 한 번) */
  events: string[];
}

/** 이름을 몇 개까지 적나 — 나머지는 「외 N」 */
export const AGENDA_NAMES_MAX = 5;

export function agendaOf(input: {
  today: string;
  events: readonly CalEvent[];
  show?: Partial<Record<CalendarKind, boolean>>;
}): MorningAgenda {
  const { today, events, show } = input;
  const todays = events
    .filter((e) => e.start <= today && today <= e.end && show?.[e.kind] !== false)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  const titles: string[] = [];
  for (const e of todays) {
    const t = e.title.trim();
    if (t && !titles.includes(t)) titles.push(t);
  }
  return { events: titles };
}

/**
 * 아침 요약 문구 — 제목 「오늘 일정 N」, 내용은 일정 이름(「주간회의, 원고 검토」). 일정이 없으면 quiet(service 가 만들지 않는다).
 * 내용 숨김이면 내용 「N건」.
 */
export function agendaText(a: MorningAgenda, hideContent: boolean): { title: string; body: string; quiet: boolean } {
  const n = a.events.length;
  if (n === 0) return { title: '오늘 일정 없음', body: '', quiet: true };
  const head = a.events.slice(0, AGENDA_NAMES_MAX).join(', ');
  const rest = n - AGENDA_NAMES_MAX;
  const body = hideContent ? `${n}건` : rest > 0 ? `${head} 외 ${rest}` : head;
  return { title: `오늘 일정 ${n}`, body, quiet: false };
}
