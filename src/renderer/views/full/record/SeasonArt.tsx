// 밭의 계절 꾸밈(소유자 2026-12-24 「월별 밭마다 계절성 · 12월은 눈이랑 크리스마스 트리」).
// 봄 꽃잎 · 여름 고래 물놀이터와 나비 · 가을 단풍 · 겨울 눈(12월은 트리와 선물). 직접 그린 SVG, 누를 수 없는 장식 층.
// 떨어지는 것은 CSS 애니메이션 — 움직임 줄이기 설정이면 멈춘 채로 흩어져 있다.
import type { CSSProperties, ReactElement } from 'react';
import type { FarmSeason } from '../../../../shared/farm';

/** 떨어지는 조각 수(밭 하나당) */
const FALL = { spring: 7, summer: 0, autumn: 7, winter: 16 } as const;

function Petal(): ReactElement {
  return (
    <svg viewBox="0 0 10 10" width="9" height="9">
      <path d="M5 1 C8 2 9 6 5 9 C1 6 2 2 5 1 Z" fill="#f8b9cf" stroke="#e98fb0" strokeWidth="0.6" />
    </svg>
  );
}

function Leaf({ hue }: { hue: number }): ReactElement {
  const fill = ['#e8743b', '#d9482f', '#f0a830'][hue % 3];
  return (
    <svg viewBox="0 0 12 12" width="11" height="11">
      <path d="M6 1 L7.4 4 L10.6 3.6 L9 6.4 L11 8.4 L7.6 8.4 L6 11 L4.4 8.4 L1 8.4 L3 6.4 L1.4 3.6 L4.6 4 Z" fill={fill} />
      <path d="M6 4.5 V11" stroke="#9a4a1f" strokeWidth="0.7" />
    </svg>
  );
}

function Flake(): ReactElement {
  return (
    <svg viewBox="0 0 10 10" width="9" height="9">
      <circle cx="5" cy="5" r="3.4" fill="#fff" opacity="0.95" />
    </svg>
  );
}

function Fall({ season }: { season: FarmSeason }): ReactElement {
  const n = FALL[season];
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        // 자리·속도는 순서로 정한다(그릴 때마다 같은 모양)
        const style = {
          left: `${((i * 37 + 11) % 94) + 2}%`,
          animationDelay: `${-((i * 1.7) % 9)}s`,
          animationDuration: `${(season === 'winter' ? 7 : 9) + ((i * 1.3) % 4)}s`,
        } as CSSProperties;
        return (
          <i key={i} className="season-fall" style={style}>
            {season === 'spring' ? <Petal /> : season === 'autumn' ? <Leaf hue={i} /> : <Flake />}
          </i>
        );
      })}
    </>
  );
}

function Blossom(): ReactElement {
  // 오른쪽 위 모서리로 늘어진 벚나무 가지
  return (
    <svg className="season-corner season-blossom" viewBox="0 0 60 34" width="60" height="34">
      <path d="M60 4 C44 6 30 10 16 22" stroke="#8d5a3b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M40 9 C38 16 34 20 30 24" stroke="#8d5a3b" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {[
        [18, 21],
        [28, 15],
        [31, 24],
        [42, 10],
        [52, 6],
        [37, 18],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-2.6" rx="1.9" ry="2.6" fill="#fbc6d8" transform={`rotate(${a})`} />
          ))}
          <circle r="1.1" fill="#e9799f" />
        </g>
      ))}
    </svg>
  );
}

function Whale(): ReactElement {
  // 여름 물놀이터(소유자 2026-12-24 「여름에는 물놀이터 · 고래 미끄럼틀 느낌」) — 고개 든 고래, 등에서 내려오는 미끄럼틀, 머리 위 물줄기, 물웅덩이
  return (
    <svg className="season-whale" viewBox="0 0 100 82" width="112" height="92">
      <defs>
        <linearGradient id="season-whale-body" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#5aa9ec" />
          <stop offset="1" stopColor="#2f72c4" />
        </linearGradient>
      </defs>
      <ellipse className="season-pool" cx="52" cy="74" rx="47" ry="7.5" fill="#8fd6f6" stroke="#5cbbe8" strokeWidth="1.2" />
      <path d="M30 74 Q38 71 46 74 M60 75 Q68 72 76 75" stroke="#fff" strokeWidth="1.2" fill="none" opacity="0.85" />
      <path d="M70 40 C84 46 88 60 94 73" stroke="#9fdcff" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M70 40 C84 46 88 60 94 73" stroke="#e6f6ff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M74 68 C82 64 86 58 90 52 C89 59 92 62 97 61 C92 68 84 72 74 72 Z" fill="#2f72c4" />
      <path d="M20 74 C15 52 22 28 40 20 C55 13 68 22 71 36 C74 48 74 62 70 74 Z" fill="url(#season-whale-body)" stroke="#255fa6" strokeWidth="1.2" />
      <path d="M23 74 C20 55 25 36 38 25 C34 42 32 58 35 74 Z" fill="#f4f9ff" />
      <path d="M26 46 L33 46 M24 54 L33 54 M24 62 L33 62 M25 69 L34 69" stroke="#bcd6ee" strokeWidth="1.4" strokeLinecap="round" />
      {[[48, 46], [56, 52], [50, 58], [60, 62], [54, 66]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill="#1f4f8a" opacity="0.55" />
      ))}
      <path d="M58 54 C66 56 70 62 68 68 C64 64 60 61 56 60 Z" fill="#2a68b6" />
      <circle cx="50" cy="33" r="3" fill="#173a63" />
      <circle cx="51" cy="32" r="1" fill="#fff" />
      <path d="M37 31 Q42 34 46 31" stroke="#173a63" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <g className="season-spray" stroke="#8fd6f6" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M44 18 C40 4 28 2 18 12" />
        <path d="M46 17 C50 2 62 0 70 10" />
        <path d="M45 17 C44 6 40 2 34 2" />
      </g>
      {[[18, 14], [70, 12], [26, 8]].map(([x, y], i) => (
        <circle key={i} className="season-drop" cx={x} cy={y} r="1.6" fill="#8fd6f6" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
    </svg>
  );
}

function Butterfly({ n }: { n: number }): ReactElement {
  const c = n ? '#8fc8f0' : '#f7a8c4';
  return (
    <i className={`season-butterfly season-butterfly-${n}`}>
      <svg viewBox="0 0 16 12" width="14" height="11">
        <g className="season-wing">
          <ellipse cx="4.5" cy="4.5" rx="4" ry="3.6" fill={c} />
          <ellipse cx="11.5" cy="4.5" rx="4" ry="3.6" fill={c} />
          <ellipse cx="5" cy="9" rx="2.6" ry="2.2" fill={c} />
          <ellipse cx="11" cy="9" rx="2.6" ry="2.2" fill={c} />
        </g>
        <rect x="7.3" y="2" width="1.4" height="9" rx="0.7" fill="#5b3a1f" />
      </svg>
    </i>
  );
}

function FallenLeaves(): ReactElement {
  return (
    <span className="season-ground season-ground-leaves">
      {[6, 21, 48, 70, 88].map((x, i) => (
        <i key={x} style={{ left: `${x}%`, transform: `rotate(${i * 67}deg)` }}>
          <Leaf hue={i + 1} />
        </i>
      ))}
    </span>
  );
}

function Tree(): ReactElement {
  // 크리스마스 트리 — 세 단 잎, 꼭대기 별, 반짝이 방울, 밑동 옆 선물 상자 둘
  return (
    <svg className="season-xmas" viewBox="0 0 70 62" width="98" height="87">
      <rect x="21" y="49" width="6" height="7" fill="#8a5a36" />
      <path d="M24 10 L36 26 L30 26 L40 38 L33 38 L44 51 L4 51 L15 38 L8 38 L18 26 L12 26 Z" fill="#3f9a5c" stroke="#2c7444" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12 26 Q24 31 36 26 M8 38 Q24 44 40 38" stroke="#fff" strokeWidth="2" fill="none" opacity="0.9" />
      <path d="M24 2.5 L25.9 7 L30.6 7.2 L27 10.2 L28.2 14.8 L24 12.2 L19.8 14.8 L21 10.2 L17.4 7.2 L22.1 7 Z" className="season-star" fill="#ffd34d" stroke="#e8a92a" strokeWidth="0.8" />
      {[
        [19, 22, '#e5484d'],
        [28, 30, '#f2c14e'],
        [14, 34, '#5aa0e6'],
        [30, 43, '#e5484d'],
        [17, 46, '#f2c14e'],
        [24, 38, '#ffffff'],
      ].map(([x, y, c], i) => (
        <circle key={i} className="season-bauble" cx={x} cy={y} r="2.2" fill={c as string} style={{ animationDelay: `${i * 0.35}s` }} />
      ))}
      <g>
        <rect x="44" y="45" width="13" height="11" rx="1.5" fill="#e5484d" />
        <rect x="49.3" y="45" width="2.4" height="11" fill="#ffe08a" />
        <rect x="44" y="49.3" width="13" height="2.4" fill="#ffe08a" />
        <path d="M50.5 45 C47 41 45 44 50.5 45 C56 44 54 41 50.5 45" fill="none" stroke="#ffe08a" strokeWidth="1.4" />
        <rect x="57" y="49" width="10" height="7" rx="1.2" fill="#5aa0e6" />
        <rect x="61" y="49" width="2" height="7" fill="#fff" />
      </g>
      <path d="M0 57 Q12 53 24 57 T48 56 T70 57 V62 H0 Z" fill="#fff" />
    </svg>
  );
}

export function SeasonArt({ season, xmas }: { season: FarmSeason; xmas: boolean }): ReactElement {
  return (
    <span className="farm-season" aria-hidden="true" data-testid="farm-season" data-season={season}>
      <span className="season-sky">
        <Fall season={season} />
      </span>
      {season === 'spring' && <Blossom />}
      {season === 'summer' && (
        <>
          <Whale />
          <Butterfly n={0} />
          <Butterfly n={1} />
        </>
      )}
      {season === 'autumn' && <FallenLeaves />}
      {season === 'winter' && <span className="season-snowcap" />}
      {xmas && <Tree />}
    </span>
  );
}
