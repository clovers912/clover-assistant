// 그날 일정 수를 클로버 잎으로(2026-12-03 소유자 아이디어 — 할 일 화면 주간 칸이 늘 비어 있어서).
// 1개 = 잎 하나 · 2개 = 두 잎 · 3개 = 세잎클로버(앱 표지와 같은 모양) · 4개 = 네잎클로버 · 5개 이상 = 네잎 + 숫자.
// 잎 모양·색은 CloverMark(세잎 표지)와 같다.
import type { ReactElement } from 'react';

const LEAF = 'M0 0 C -15 -7 -21 -21 -11 -28 C -5 -32 0 -28 0 -23 C 0 -28 5 -32 11 -28 C 21 -21 15 -7 0 0 Z';
/** 잎 수 → 잎 각도(0 = 위). 3장은 CloverMark 와 같은 -60·60·180 */
const ANGLES: Readonly<Record<number, readonly number[]>> = {
  1: [0],
  2: [-50, 50],
  3: [-60, 60, 180],
  4: [-45, 45, 135, 225],
};
const COLORS = ['#7cc19b', '#86c9a4'];
export const CLOVER_MAX_LEAVES = 4;

export function CloverLeaves({ count, size = 22 }: { count: number; size?: number }): ReactElement | null {
  if (count <= 0) return null;
  const leaves = Math.min(count, CLOVER_MAX_LEAVES);
  return (
    <span className="clover-leaves" data-testid="clover-leaves" data-count={count} aria-hidden="true">
      <svg width={size} height={size} viewBox="-34 -34 68 68">
        <path d="M2 4 C 5 12 9 19 15 26" fill="none" stroke="#4f9a73" strokeWidth="4.5" strokeLinecap="round" />
        {ANGLES[leaves].map((a, i) => (
          <path key={a} d={LEAF} fill={COLORS[i % 2]} transform={`rotate(${a})`} />
        ))}
        <circle r="3.2" fill="#4f9a73" />
      </svg>
      {count > CLOVER_MAX_LEAVES && <span className="clover-leaves-num">{count}</span>}
    </span>
  );
}

/** 그날(양끝 포함 구간에 걸친) 일정 수 — 날짜 문자열 비교(YYYY-MM-DD) */
export function eventsPerDay(events: readonly { start: string; end: string }[], days: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of days) out[d] = events.filter((e) => e.start <= d && d <= e.end).length;
  return out;
}
