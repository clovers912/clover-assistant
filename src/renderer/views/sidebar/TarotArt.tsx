// 오늘의 타로 카드 그림(2026-12-15 — 소유자 「그래도 그림은 나오면 좋을 거 같은데」).
// 22장 각각 상징 하나를 코드(SVG)로 그린다 — 바깥 이미지·이모지 없음. 선은 카드 글자 색(currentColor),
// 면은 크림(#fffaf2)과 옅은 같은 색. 상징은 전통 도상(라이더-웨이트 계열의 일반적 상징)에서 하나씩만 골랐다.
import type { ReactElement } from 'react';

const CREAM = '#fffaf2';
const S = { stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const soft = { fill: 'currentColor', fillOpacity: 0.22 } as const;

function star(cx: number, cy: number, r: number): string {
  const p: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return p.join(' ');
}

/** 카드 번호(0~21)의 그림 — viewBox 0 0 40 40 */
function art(no: number): ReactElement {
  switch (no) {
    case 0: // 바보 — 막대 끝 보따리와 작은 해
      return (
        <>
          <circle cx="31" cy="9" r="5" {...soft} />
          <path d="M7 33 L23 17" {...S} fill="none" />
          <path d="M23 13 c-5 1 -7 7 -3 11 c4 3 11 1 11 -5 c0 -5 -4 -7 -8 -6z" {...S} fill={CREAM} />
          <path d="M22 14 l2 -3 l2 3" {...S} fill="none" />
          <path d="M4 35 h18" {...S} />
        </>
      );
    case 1: // 마법사 — 별이 달린 지팡이와 반짝임
      return (
        <>
          <path d="M10 32 L25 14" {...S} strokeWidth={3} />
          <polygon points={star(27, 12, 7)} {...S} fill={CREAM} />
          <path d="M9 12 v4 M7 14 h4 M31 28 v4 M29 30 h4" {...S} />
        </>
      );
    case 2: // 여사제 — 초승달과 펼친 책
      return (
        <>
          <path d="M24 6 a9 9 0 1 0 6 15 a7 7 0 1 1 -6 -15z" {...S} {...soft} />
          <path d="M6 26 q7 -3 14 0 q7 -3 14 0 v8 q-7 -3 -14 0 q-7 -3 -14 0z" {...S} fill={CREAM} />
          <path d="M20 26 v8" {...S} />
        </>
      );
    case 3: // 여황제 — 하트 방패와 밀 이삭
      return (
        <>
          <path d="M20 31 C8 23 8 13 14 12 c3 0 5 2 6 4 c1 -2 3 -4 6 -4 c6 1 6 11 -6 19z" {...S} {...soft} />
          <path d="M33 34 V12" {...S} />
          <path d="M33 14 l-3 -3 M33 19 l-3 -3 M33 24 l-3 -3 M33 14 l3 -3 M33 19 l3 -3 M33 24 l3 -3" {...S} />
        </>
      );
    case 4: // 황제 — 왕관
      return (
        <>
          <path d="M8 28 L6 13 l8 7 l6 -10 l6 10 l8 -7 l-2 15z" {...S} fill={CREAM} />
          <path d="M8 32 h24" {...S} strokeWidth={3} />
          <circle cx="20" cy="22" r="2.5" {...soft} {...S} />
        </>
      );
    case 5: // 교황 — 엇갈린 열쇠 두 개
      return (
        <>
          <circle cx="12" cy="11" r="5" {...S} fill={CREAM} />
          <circle cx="28" cy="11" r="5" {...S} fill={CREAM} />
          <path d="M15 15 L30 33 M25 15 L10 33 M27 30 l3 -2 M13 30 l-3 -2" {...S} />
        </>
      );
    case 6: // 연인 — 겹친 하트 두 개
      return (
        <>
          <path d="M15 29 C5 22 5 13 10 12 c3 0 4 2 5 3 c1 -1 2 -3 5 -3 c5 1 5 10 -5 17z" {...S} {...soft} />
          <path d="M26 31 C16 24 16 15 21 14 c3 0 4 2 5 3 c1 -1 2 -3 5 -3 c5 1 5 10 -5 17z" {...S} fill={CREAM} />
        </>
      );
    case 7: // 전차 — 바퀴 달린 수레와 깃발
      return (
        <>
          <path d="M8 24 h22 l-3 -9 h-16z" {...S} fill={CREAM} />
          <circle cx="13" cy="29" r="4" {...S} {...soft} />
          <circle cx="26" cy="29" r="4" {...S} {...soft} />
          <path d="M19 15 V5 l7 3 l-7 3" {...S} fill="none" />
        </>
      );
    case 8: // 힘 — 꽃을 단 사자 얼굴
      return (
        <>
          <circle cx="20" cy="22" r="12" {...S} {...soft} />
          <circle cx="20" cy="23" r="7.5" {...S} fill={CREAM} />
          <circle cx="17" cy="22" r="1" fill="currentColor" />
          <circle cx="23" cy="22" r="1" fill="currentColor" />
          <path d="M18.5 25.5 q1.5 1.5 3 0" {...S} strokeWidth={1.5} fill="none" />
          <path d="M14 8 a8 4 0 0 0 12 0" {...S} fill="none" />
        </>
      );
    case 9: // 은둔자 — 등불
      return (
        <>
          <path d="M20 4 v5" {...S} />
          <path d="M14 13 h12 l-2 -4 h-8z" {...S} fill={CREAM} />
          <path d="M15 13 v14 h10 v-14" {...S} fill={CREAM} />
          <polygon points={star(20, 20, 4.5)} fill="currentColor" fillOpacity={0.55} />
          <path d="M13 27 h14 l-2 4 h-10z" {...S} {...soft} />
        </>
      );
    case 10: // 운명의 수레바퀴
      return (
        <>
          <circle cx="20" cy="20" r="13" {...S} fill={CREAM} />
          <circle cx="20" cy="20" r="4" {...S} {...soft} />
          <path d="M20 7 v9 M20 24 v9 M7 20 h9 M24 20 h9 M11 11 l6 6 M23 23 l6 6 M29 11 l-6 6 M17 23 l-6 6" {...S} strokeWidth={1.5} />
        </>
      );
    case 11: // 정의 — 저울
      return (
        <>
          <path d="M20 6 v26 M13 33 h14 M8 11 h24" {...S} />
          <path d="M8 11 l-4 10 h8z M32 11 l-4 10 h8z" {...S} fill={CREAM} />
          <path d="M4 21 a4 3 0 0 0 8 0 M28 21 a4 3 0 0 0 8 0" {...S} {...soft} />
        </>
      );
    case 12: // 매달린 사람 — 거꾸로 매달린 잎(관점 전환)
      return (
        <>
          <path d="M7 6 h26" {...S} strokeWidth={3} />
          <path d="M20 6 v8" {...S} />
          <path d="M20 14 c-9 4 -9 14 0 20 c9 -6 9 -16 0 -20z" {...S} {...soft} />
          <path d="M20 16 v16" {...S} strokeWidth={1.5} />
        </>
      );
    case 13: // 죽음 — 지는 해와 새싹(끝과 시작)
      return (
        <>
          <path d="M9 20 a11 11 0 0 1 22 0z" {...S} {...soft} />
          <path d="M4 20 h32" {...S} />
          <path d="M20 36 v-11" {...S} />
          <path d="M20 29 c-6 0 -9 -3 -9 -6 c5 0 8 2 9 6z M20 27 c6 0 9 -3 9 -6 c-5 0 -8 2 -9 6z" {...S} fill={CREAM} />
        </>
      );
    case 14: // 절제 — 두 잔 사이를 흐르는 물
      return (
        <>
          <path d="M5 10 h10 l-2 9 h-6z" {...S} fill={CREAM} />
          <path d="M25 22 h10 l-2 9 h-6z" {...S} {...soft} />
          <path d="M14 13 q8 2 14 9" {...S} fill="none" strokeDasharray="2 3" />
        </>
      );
    case 15: // 악마 — 이어진 사슬 고리(유혹)
      return (
        <>
          <rect x="5" y="15" width="14" height="10" rx="5" {...S} fill={CREAM} />
          <rect x="21" y="15" width="14" height="10" rx="5" {...S} fill={CREAM} />
          <rect x="14" y="17" width="12" height="6" rx="3" {...S} {...soft} />
        </>
      );
    case 16: // 탑 — 탑과 번개
      return (
        <>
          <path d="M13 34 V14 h14 v20z" {...S} fill={CREAM} />
          <path d="M12 14 v-4 h3 v2 h3 v-2 h4 v2 h3 v-2 h3 v4" {...S} fill={CREAM} />
          <path d="M18 34 v-6 a2 2 0 0 1 4 0 v6" {...S} {...soft} />
          <path d="M33 3 l-5 7 h4 l-5 7" {...S} fill="none" />
        </>
      );
    case 17: // 별 — 큰 별과 작은 별들
      return (
        <>
          <polygon points={star(20, 19, 11)} {...S} {...soft} />
          <polygon points={star(8, 8, 3)} fill="currentColor" fillOpacity={0.5} />
          <polygon points={star(33, 8, 3)} fill="currentColor" fillOpacity={0.5} />
          <polygon points={star(32, 33, 2.5)} fill="currentColor" fillOpacity={0.5} />
          <polygon points={star(8, 32, 2.5)} fill="currentColor" fillOpacity={0.5} />
        </>
      );
    case 18: // 달 — 초승달과 구름
      return (
        <>
          <path d="M22 5 a12 12 0 1 0 10 20 a10 10 0 1 1 -10 -20z" {...S} {...soft} />
          <path d="M8 32 a4 4 0 0 1 4 -5 a5 5 0 0 1 9 -1 a4 4 0 0 1 3 6z" {...S} fill={CREAM} />
        </>
      );
    case 19: // 태양
      return (
        <>
          <circle cx="20" cy="20" r="8" {...S} {...soft} />
          <path d="M20 4 v5 M20 31 v5 M4 20 h5 M31 20 h5 M9 9 l3.5 3.5 M27.5 27.5 L31 31 M31 9 l-3.5 3.5 M12.5 27.5 L9 31" {...S} />
          <path d="M17 21 q3 3 6 0" {...S} strokeWidth={1.5} fill="none" />
        </>
      );
    case 20: // 심판 — 나팔
      return (
        <>
          <path d="M6 18 h10 l14 -8 v20 l-14 -8 h-10z" {...S} fill={CREAM} />
          <path d="M30 10 v20" {...S} strokeWidth={3} />
          <path d="M9 22 v6" {...S} />
          <path d="M34 14 q3 6 0 12" {...S} fill="none" />
        </>
      );
    default: // 21 세계 — 월계관 안의 세잎클로버
      return (
        <>
          <path d="M20 34 C8 32 4 20 10 9 M20 34 C32 32 36 20 30 9" {...S} fill="none" />
          <path d="M9 14 l-3 -1 M8 20 l-3 1 M10 26 l-3 2 M31 14 l3 -1 M32 20 l3 1 M30 26 l3 2" {...S} />
          <circle cx="20" cy="15" r="3.6" {...S} {...soft} />
          <circle cx="16.5" cy="20.5" r="3.6" {...S} {...soft} />
          <circle cx="23.5" cy="20.5" r="3.6" {...S} {...soft} />
          <path d="M20 22 v6" {...S} />
        </>
      );
  }
}

export function TarotArt({ no, size }: { no: number; size: number }): ReactElement {
  return (
    <svg className="sb-tarot-art" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" data-testid="sb-tarot-art">
      {art(no)}
    </svg>
  );
}
