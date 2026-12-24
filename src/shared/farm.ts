// 「기록」 밭(2026-12-16 — 설계 docs/superpowers/specs/2026-12-16-record-farm-design.md).
// 밭 한 칸 = 한 달(주 이름의 달), 이랑 한 줄 = 한 주, 포기 하나 = 할 일 하나. 순수 함수.
import type { WeeklyRecordWeek } from './weekly';

export const FARM_CROPS = ['carrot', 'tomato', 'pumpkin', 'strawberry', 'corn', 'sunflower', 'tulip', 'clover'] as const;
export type FarmCrop = (typeof FARM_CROPS)[number];
export const FARM_CROP_NAMES: Record<FarmCrop, string> = {
  carrot: '당근',
  tomato: '토마토',
  pumpkin: '호박',
  strawberry: '딸기',
  corn: '옥수수',
  sunflower: '해바라기',
  tulip: '튤립',
  clover: '클로버',
};
/** 한 이랑에 심는 최대 포기 */
export const FARM_ROW_MAX = 12;

export interface FarmPlant {
  text: string;
  /** 끝낸 것 = 열매·꽃 / 아니면 새싹 */
  ripe: boolean;
}
export interface FarmRow {
  monday: string;
  /** '1주' */
  week: string;
  /** 주 이름 전체 '12월 1주차' */
  label: string;
  crop: FarmCrop;
  plants: FarmPlant[];
  /** 상한을 넘어 못 심은 수 */
  more: number;
  /** 다 끝낸 주(네잎 팻말) */
  four: boolean;
}
export type FarmSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export interface FarmMonth {
  /** 'YYYY-MM' */
  key: string;
  /** '12월' */
  label: string;
  rows: FarmRow[];
  /** 밭 꾸밈의 계절(소유자 2026-12-24) */
  season: FarmSeason;
  /** 12월 밭 — 눈 위에 크리스마스 트리 */
  xmas: boolean;
}

/** 'YYYY-MM' → 계절. 3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울 */
export function seasonOf(key: string): FarmSeason {
  const m = Number(key.slice(5, 7));
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}

const DAY = 86_400_000;

/** 그 주의 작물 — 1970-01-05(월)부터 센 주 번호로. 8종을 차례로 돌아 이웃한 주는 늘 다르다 */
export function cropOf(monday: string): FarmCrop {
  const ms = Date.UTC(Number(monday.slice(0, 4)), Number(monday.slice(5, 7)) - 1, Number(monday.slice(8, 10)));
  const n = Math.round((ms - Date.UTC(1970, 0, 5)) / (7 * DAY));
  return FARM_CROPS[((n % FARM_CROPS.length) + FARM_CROPS.length) % FARM_CROPS.length];
}

/** 주 이름 '12월 1주차' → [달, '1주']. 모양이 다르면 월요일의 달 */
function nameParts(w: WeeklyRecordWeek): { month: number; week: string } {
  const m = /^(\d{1,2})월\s*(\d)주/.exec(w.label);
  if (m) return { month: Number(m[1]), week: `${m[2]}주` };
  return { month: Number(w.monday.slice(5, 7)), week: w.label };
}

/** 기록(새 주가 앞) → 달별 밭(옛 달이 앞), 달 안에서는 이른 주가 앞 */
export function farmMonths(weeks: readonly WeeklyRecordWeek[]): FarmMonth[] {
  const byKey = new Map<string, FarmMonth>();
  const sorted = [...weeks].sort((a, b) => (a.monday < b.monday ? -1 : a.monday > b.monday ? 1 : 0));
  for (const w of sorted) {
    const { month, week } = nameParts(w);
    const monYear = Number(w.monday.slice(0, 4));
    const monMonth = Number(w.monday.slice(5, 7));
    // 이름은 1월인데 월요일이 12월 → 다음 해 / 이름은 12월인데 월요일이 1월(그럴 일 없지만) → 전 해
    const year = month < monMonth - 6 ? monYear + 1 : month > monMonth + 6 ? monYear - 1 : monYear;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    let bucket = byKey.get(key);
    if (!bucket) {
      bucket = { key, label: `${month}월`, rows: [], season: seasonOf(key), xmas: month === 12 };
      byKey.set(key, bucket);
    }
    const all: FarmPlant[] = [...w.done.map((text) => ({ text, ripe: true })), ...w.left.map((text) => ({ text, ripe: false }))];
    bucket.rows.push({
      monday: w.monday,
      week,
      label: w.label,
      crop: cropOf(w.monday),
      plants: all.slice(0, FARM_ROW_MAX),
      more: Math.max(0, all.length - FARM_ROW_MAX),
      four: w.total > 0 && w.done.length >= w.total,
    });
  }
  return [...byKey.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}
