// 사이드바 호랑이(포크 2026-12-14 — 설계 docs/superpowers/specs/2026-12-14-sidebar-garden-design.md):
// 상태(기분)와 누르면 하는 한마디. 순수 함수 — 시각·요일·수는 인자로 받고, 고르는 수(pick)도 밖에서 넣는다(시험).

export type TigerMood = 'idle' | 'busy' | 'done' | 'night';

export interface TigerFacts {
  /** 0~23 */
  hour: number;
  /** 0=일 … 6=토 */
  weekday: number;
  /** 오늘 일정 수. 달력이 없으면 null */
  eventsToday: number | null;
  /** 이번 주 할 일 수 · 끝낸 수 */
  total: number;
  done: number;
  /** 지난주 못 끝낸 것(아직 안 가져온 것) */
  carry: number;
}

/** 바쁜 날로 보는 일정 수 */
export const TIGER_BUSY_EVENTS = 4;
/** 졸린 시각(이후) */
export const TIGER_NIGHT_HOUR = 18;

/** 기분 — 다 끝냄 > 저녁 > 바쁨 > 보통 */
export function tigerMood(f: Pick<TigerFacts, 'hour' | 'eventsToday' | 'total' | 'done'>): TigerMood {
  if (f.total > 0 && f.done >= f.total) return 'done';
  if (f.hour >= TIGER_NIGHT_HOUR || f.hour < 6) return 'night';
  if ((f.eventsToday ?? 0) >= TIGER_BUSY_EVENTS) return 'busy';
  return 'idle';
}

/** 지금 할 수 있는 말들(상황에 맞는 것 먼저 — 앞쪽 몇 개만 상황 문장이고 뒤는 늘 하는 말) */
export function tigerLines(f: TigerFacts): string[] {
  const left = Math.max(0, f.total - f.done);
  const lines: string[] = [];
  const mood = tigerMood(f);
  if (mood === 'done') lines.push('이번 주 다 끝냈어요! 네잎클로버가 피었어요', '오늘은 일찍 들어가도 돼요');
  if (mood === 'night') lines.push('이제 퇴근해요. 내일 또 봐요', '오늘도 수고 많았어요, 꾸벅');
  if (f.carry > 0) lines.push(`지난주 못 끝낸 게 ${f.carry}개 있어요. 데려올까요?`);
  if (f.weekday === 1 && f.total === 0) lines.push('월요일이에요. 이번 주 할 일부터 적어 볼까요?');
  if (f.weekday === 5) lines.push('금요일! 주간보고만 내면 끝이에요');
  if (mood === 'busy' && f.eventsToday !== null) lines.push(`오늘 일정 ${f.eventsToday}개… 물 한 잔 챙겨요`, '회의 사이사이 숨 돌려요');
  if (f.eventsToday === 0 && mood !== 'night') lines.push('오늘은 일정이 없어요. 밀린 일 하기 좋은 날');
  if (left > 0 && mood !== 'night') lines.push(`이번 주 ${left}개 남았어요. 하나만 해치워요`);
  if (f.done > 0 && mood !== 'done') lines.push(`벌써 잎이 ${f.done}장이에요`);
  lines.push('콩!', '머리 위 클로버 예쁘죠?', '쓰다듬어 줘서 고마워요');
  return lines;
}

/**
 * 한마디 고르기 — 상황 문장(늘 하는 말 3개를 뺀 앞쪽)이 있으면 셋 중 둘은 그중에서.
 * pick 은 0 이상 정수(보통 Math.random 으로 만든다). 바로 앞에 한 말(prev)은 되도록 피한다.
 */
export function tigerLine(f: TigerFacts, pick: number, prev?: string): string {
  const all = tigerLines(f);
  const situational = all.slice(0, all.length - 3);
  const pool = situational.length > 0 && pick % 3 !== 2 ? situational : all;
  const n = Math.floor(pick / 3);
  let line = pool[n % pool.length];
  if (line === prev && pool.length > 1) line = pool[(n + 1) % pool.length];
  return line;
}
