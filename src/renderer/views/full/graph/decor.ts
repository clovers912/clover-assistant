// 위키 항해 지도 — 노트가 아닌 배경(꾸밈 섬 22개 · 떠도는 배 10척). 고정 씨앗값이라 늘 같다.
import { mulberry32 } from './hash';

export const DECOR_SEED = 20261223;
export const ISLET_COUNT = 22;
export const BOAT_COUNT = 10;

export interface Islet {
  x: number;
  y: number;
  r: number;
  /** 0 풀 · 1 바위 · 2 모래톱 · 3 나무 */
  kind: number;
}

export interface Boat {
  from: number;
  to: number;
  /** 0 돛단배 · 1 범선 · 2 노 젓는 배 */
  type: 0 | 1 | 2;
  /** 0..1 */
  phase: number;
  /** 한 번 건너는 데 드는 ms */
  speed: number;
}

export function makeDecor(): { islets: Islet[]; boats: Boat[] } {
  const rnd = mulberry32(DECOR_SEED);
  const islets: Islet[] = [];
  for (let i = 0; i < ISLET_COUNT; i++) {
    const a = (i / ISLET_COUNT) * Math.PI * 2 + rnd() * 0.25;
    const rr = 520 + rnd() * 220;
    islets.push({ x: Math.cos(a) * rr * 1.15 + 80, y: Math.sin(a) * rr * 0.7, r: 8 + rnd() * 14, kind: Math.floor(rnd() * 4) });
  }
  const boats: Boat[] = [];
  for (let i = 0; i < BOAT_COUNT; i++) {
    const from = Math.floor(rnd() * ISLET_COUNT);
    const to = (from + 1 + Math.floor(rnd() * (ISLET_COUNT - 1))) % ISLET_COUNT;
    boats.push({ from, to, type: (i % 3) as 0 | 1 | 2, phase: rnd(), speed: 18000 + rnd() * 16000 });
  }
  return { islets, boats };
}
