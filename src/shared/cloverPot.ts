// 사이드바 클로버 화분(포크 2026-12-14): 끝낸 할 일 하나 = 잎 하나, 잎 3장 = 세잎클로버 한 포기.
// 그 주를 다 끝내면(할 일 1개 이상) 마지막 포기가 네잎클로버. 순수 함수 — 지난 주 「들판」도 같은 규칙.

/** 한 화분에 그리는 최대 포기 수 — 넘으면 「외 N포기」 */
export const POT_MAX_PLANTS = 6;

/** 포기마다 잎 수(1~4). 끝낸 것이 없으면 빈 목록 */
export function potPlants(done: number, total: number): number[] {
  const d = Math.max(0, Math.floor(done));
  if (d === 0) return [];
  const plants: number[] = [];
  for (let i = 0; i < Math.floor(d / 3); i++) plants.push(3);
  if (d % 3 > 0) plants.push(d % 3);
  if (total > 0 && d >= total) plants[plants.length - 1] = 4;
  return plants;
}
