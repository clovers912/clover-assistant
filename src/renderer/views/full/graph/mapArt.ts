// 위키 항해 지도 — 그림(32×32 SVG, 클로버 코지 톤 · 기록 밭 CropArt 와 같은 화풍)과 땅 색.
// 로스트아크 항해지도에서는 구성만 빌렸다. 그림은 새로 그린 것이다. 확정 시안 graph-mock/map.html 에서 옮김.

export const BIOME = ['#f5cbd6', '#ecd88f', '#86c07d', '#b4dcc6', '#f2d29b', '#c3e294', '#c2cbb2', '#a9d690'];
export const PERSONAL_LAND = '#d2c2f2';
export const HUB_LAND = '#d6ecb8';
export const LOOSE_LAND = '#b6dc98';
export const SAND = '#fbefc9';
/** 대륙 밖 지붕색 · 개인 지붕색 */
export const LOOSE_ROOF = '#c9a27a';
export const PERSONAL_ROOF = '#c98fd6';

/** 색 밝기를 k 배(0~255 로 자름) */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number): string => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

const svg = (inner: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${inner}</svg>`;
const sh = (o = 0.12): string => `<ellipse cx="16" cy="28" rx="10" ry="2.4" fill="#000" opacity="${o}"/>`;

export type Painted = (color: string) => string;

export const HOUSE: Painted = (c) =>
  svg(`<ellipse cx="16" cy="27" rx="9" ry="2.4" fill="#000" opacity=".12"/><rect x="9" y="15" width="14" height="11" rx="1" fill="#fff6e2" stroke="#b9a37a" stroke-width=".8"/><path d="M7 16 L16 7 L25 16 Z" fill="${c}" stroke="${shade(c, 0.7)}" stroke-width=".9"/><rect x="14.3" y="19.5" width="3.4" height="6.5" fill="#a77b52"/><rect x="10.8" y="18" width="2.6" height="2.6" fill="#9ed0e6"/>`);

export const HUT = svg(`<ellipse cx="16" cy="25" rx="6" ry="1.8" fill="#000" opacity=".12"/><rect x="11" y="17" width="10" height="8" fill="#fff6e2" stroke="#b9a37a" stroke-width=".7"/><path d="M9.5 18 L16 12 L22.5 18 Z" fill="#c98c5a"/>`);

export const FLAG: Painted = (c) =>
  svg(`<path d="M12 28 V6" stroke="#7a5a3a" stroke-width="1.6" stroke-linecap="round"/><path d="M12.5 6.5 L24 10 L12.5 13.5 Z" fill="${c}" stroke="${shade(c, 0.7)}" stroke-width=".7"/><ellipse cx="12" cy="28" rx="3" ry="1" fill="#000" opacity=".15"/>`);

export const LIGHT = svg(`<ellipse cx="16" cy="29" rx="7" ry="1.8" fill="#000" opacity=".15"/><path d="M12 28 L13.5 10 H18.5 L20 28 Z" fill="#fffaf0" stroke="#b9a37a" stroke-width=".8"/><path d="M12.6 21 H19.4 L19.7 24.5 H12.3 Z M13.2 14 H18.8 L19 17 H13 Z" fill="#e9705a"/><rect x="13" y="6" width="6" height="4" fill="#ffd66b" stroke="#c9a33a" stroke-width=".6"/><path d="M12 6 L16 2.5 L20 6 Z" fill="#e9705a"/>`);

export const BOAT = svg(`<path d="M6 20 H26 L22 25 H10 Z" fill="#b9845a"/><path d="M16 19 V6" stroke="#8a5d3b" stroke-width="1"/><path d="M16.5 7 L24 17 H16.5 Z" fill="#fffaf0" stroke="#d9cfb8" stroke-width=".5"/><path d="M15.5 9 L10 17 H15.5 Z" fill="#f29b7a"/>`);

export const SHIP = svg(`<path d="M3 20 H29 L25 26 H7 Z" fill="#9a6a45"/><path d="M3 20 H29" stroke="#e9d8b0" stroke-width="1.2"/><path d="M11 19 V5 M21 19 V7" stroke="#7a5a3a" stroke-width="1"/><path d="M11.5 6 Q17 11 11.5 17 Z M21.5 8 Q26 12 21.5 17 Z" fill="#fffaf0" stroke="#d9cfb8" stroke-width=".5"/><path d="M11 5 L15 6 L11 7 Z" fill="#e9564a"/>`);

export const ROW = svg(`<path d="M8 22 H24 L21 26 H11 Z" fill="#c99a6a"/><circle cx="16" cy="19" r="2" fill="#f6d36b"/><path d="M16 21 v1.5" stroke="#5a8fd6" stroke-width="2"/><path d="M6 25 L26 19" stroke="#8a5d3b" stroke-width=".8"/>`);

export const PALM = svg(`<path d="M15 28 Q16 20 18 13" stroke="#a0754c" stroke-width="1.6" fill="none"/><path d="M18 13 q-6 -1.5 -9 2.5 M18 13 q6 -1.5 9 2.5 M18 13 q-3 -5 -7.5 -5 M18 13 q3.5 -5 8 -3.5" stroke="#4f9a70" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="17.5" cy="14" r="1" fill="#8a5d3b"/>`);

export const COMPASS = svg(`<circle cx="16" cy="16" r="13" fill="#fff8e8" stroke="#b9a37a" stroke-width=".8"/><circle cx="16" cy="16" r="10.5" fill="none" stroke="#d9c9a5" stroke-width=".5"/><path d="M16 3 L18 16 L16 29 L14 16 Z" fill="#c9b48e"/><path d="M16 3 L18 16 H14 Z" fill="#e9705a"/><path d="M3 16 L16 14 L29 16 L16 18 Z" fill="#d9c9a5"/><circle cx="16" cy="16" r="1.6" fill="#8a5d3b"/><text x="16" y="2.6" font-size="3.4" text-anchor="middle" fill="#8a5d3b" font-family="sans-serif" font-weight="bold">N</text>`);

export const CASTLE: Painted = (c) =>
  svg(
    sh(0.15) +
      `<rect x="6" y="13" width="20" height="14" fill="#efe6d2" stroke="#a8977a" stroke-width=".8"/><rect x="3.5" y="9" width="6" height="18" fill="#f6eedc" stroke="#a8977a" stroke-width=".8"/><rect x="22.5" y="9" width="6" height="18" fill="#f6eedc" stroke="#a8977a" stroke-width=".8"/><path d="M2.8 9.5 L6.5 3 L10.2 9.5 Z M21.8 9.5 L25.5 3 L29.2 9.5 Z" fill="${c}" stroke="${shade(c, 0.7)}" stroke-width=".7"/><rect x="12" y="7" width="8" height="8" fill="#f6eedc" stroke="#a8977a" stroke-width=".8"/><path d="M11 7.5 L16 1 L21 7.5 Z" fill="${c}" stroke="${shade(c, 0.7)}" stroke-width=".7"/><path d="M13.5 27 V21.5 Q16 18.5 18.5 21.5 V27 Z" fill="#8a5d3b"/><rect x="5.5" y="14" width="2" height="3" fill="#7fb6d6"/><rect x="24.5" y="14" width="2" height="3" fill="#7fb6d6"/>`,
  );

export const CANDY: Painted = (c) =>
  svg(
    sh() +
      `<rect x="8" y="15" width="16" height="12" rx="1.5" fill="#c98a52"/><path d="M8 15 h16" stroke="#fff" stroke-width="2" stroke-dasharray="2 1.5"/><path d="M5.5 16 L16 6 L26.5 16 Z" fill="#f6b6c8" stroke="#e07f9c" stroke-width=".8"/><path d="M7.5 14 L16 6.5 L24.5 14" stroke="#fff" stroke-width="1.4" fill="none" stroke-dasharray="1.6 1.6"/><circle cx="12" cy="11.8" r="1.1" fill="#ffd66b"/><circle cx="19.5" cy="12" r="1.1" fill="#8fd1e8"/><circle cx="16" cy="9" r="1" fill="#e9564a"/><path d="M13.8 27 V21 h4.4 v6" fill="#f6b6c8" stroke="#fff" stroke-width=".6"/><circle cx="10.8" cy="19.5" r="1.6" fill="#fff" stroke="${c}" stroke-width="1"/><circle cx="21.2" cy="19.5" r="1.6" fill="#fff" stroke="${c}" stroke-width="1"/><path d="M26 27 V19" stroke="#e9564a" stroke-width="1.4" stroke-dasharray="1.2 1.2"/><circle cx="26" cy="18" r="2" fill="#f29bb0"/>`,
  );

export const WINDMILL: Painted = (c) =>
  svg(
    sh() +
      `<path d="M11 27 L13 11 H19 L21 27 Z" fill="#f6eedc" stroke="#a8977a" stroke-width=".8"/><path d="M12.4 12 L16 7.5 L19.6 12 Z" fill="${c}"/><g transform="translate(16 11)">${[0, 90, 180, 270]
        .map((a) => `<rect x="-1" y="-10" width="2.6" height="9" fill="#fffaf0" stroke="#b9a37a" stroke-width=".5" transform="rotate(${a + 20})"/>`)
        .join('')}<circle r="1.2" fill="#8a5d3b"/></g><rect x="14.6" y="21" width="2.8" height="6" fill="#a77b52"/>`,
  );

export const MUSH: Painted = (c) =>
  svg(
    sh() +
      `<path d="M11 27 V17 h10 v10 Z" fill="#fff6e2" stroke="#c9b48e" stroke-width=".7"/><path d="M5 18 Q16 2 27 18 Z" fill="#e9564a" stroke="#c23f36" stroke-width=".7"/><rect x="11" y="24.4" width="10" height="1.2" fill="${c}" opacity=".7"/><circle cx="11" cy="13" r="1.6" fill="#fff"/><circle cx="18" cy="10" r="1.9" fill="#fff"/><circle cx="22.5" cy="15" r="1.3" fill="#fff"/><circle cx="15" cy="16" r="1" fill="#fff"/><path d="M14.5 27 v-5 q1.5 -1.6 3 0 v5 Z" fill="#a77b52"/><circle cx="19" cy="21" r="1.2" fill="#9ed0e6"/>`,
  );

export const TOWER: Painted = (c) =>
  svg(
    sh() +
      `<rect x="11" y="9" width="10" height="18" fill="#eef0f2" stroke="#9aa3ad" stroke-width=".8"/><path d="M10 9.5 L16 2 L22 9.5 Z" fill="${c}" stroke="${shade(c, 0.7)}" stroke-width=".7"/><rect x="13" y="12" width="2" height="2.6" fill="#7fb6d6"/><rect x="17" y="12" width="2" height="2.6" fill="#7fb6d6"/><rect x="13" y="17" width="2" height="2.6" fill="#7fb6d6"/><rect x="17" y="17" width="2" height="2.6" fill="#7fb6d6"/><path d="M14.4 27 v-4 h3.2 v4" fill="#8a5d3b"/>`,
  );

export const TENT: Painted = (c) =>
  svg(
    sh() +
      `<path d="M4 27 L16 7 L28 27 Z" fill="${c}" stroke="${shade(c, 0.7)}" stroke-width=".8"/><path d="M16 7 L10 27 M16 7 L22 27" stroke="#fff" stroke-width="1.6" opacity=".7"/><path d="M13 27 L16 18 L19 27 Z" fill="#5a3f2a"/><path d="M16 7 V3" stroke="#7a5a3a"/><path d="M16 3 L20 4 L16 5 Z" fill="#ffd66b"/>`,
  );

export const COTTAGE: Painted = (c) =>
  svg(
    sh() +
      `<rect x="7" y="15" width="18" height="12" rx=".8" fill="#fbf3e2" stroke="#b9a37a" stroke-width=".8"/><path d="M5 16 Q16 4 27 16 Z" fill="#d9b25a" stroke="#b08a3a" stroke-width=".7"/><path d="M8 14 Q16 6 24 14" stroke="#c9a04a" fill="none"/><rect x="20" y="6" width="2.6" height="6" fill="${c}"/><rect x="14" y="20" width="4" height="7" rx="2" fill="${c}"/><rect x="9" y="18.5" width="3" height="3" fill="#9ed0e6"/><circle cx="24" cy="25" r="2" fill="#f29bb0"/>`,
  );

export const STONE: Painted = (c) =>
  svg(
    sh() +
      `<rect x="7" y="13" width="18" height="14" fill="#cfc8bb" stroke="#8f877a" stroke-width=".8"/><path d="M7 17 h18 M7 21 h18 M12 13 v4 M19 17 v4 M11 21 v6 M20 21 v6" stroke="#a9a194" stroke-width=".6"/><path d="M5.5 14 L16 6 L26.5 14 Z" fill="${c}" stroke="${shade(c, 0.7)}" stroke-width=".7"/><path d="M14 27 v-5 h4 v5" fill="#8a5d3b"/>`,
  );

/** 대륙 건물 — 색 그룹 순서(과자의 집 · 풍차 · 버섯집 · 탑 · 천막 · 초가 · 돌집 · 기본 집) */
export const THEMES: Painted[] = [CANDY, WINDMILL, MUSH, TOWER, TENT, COTTAGE, STONE, HOUSE];

const SPRITE_PX = 96;
const spriteCache = new Map<string, { img: HTMLImageElement; bmp: HTMLCanvasElement | null }>();
let loaded = 0;

/** 지금까지 비트맵으로 바뀐 그림 수 — 바뀌면 굽기를 다시 한다(늦게 뜬 그림을 채우려고) */
export function spritesLoaded(): number {
  return loaded;
}

/**
 * SVG → 비트맵(한 번만 그려 둔다). 매 프레임 SVG 를 다시 그리지 않게 하려는 것.
 * 아직 준비가 안 됐으면 null — 그리는 쪽은 건너뛰고, 준비되면 spritesLoaded() 가 늘어 다시 굽는다.
 */
export function sprite(svgText: string): HTMLCanvasElement | null {
  let rec = spriteCache.get(svgText);
  if (!rec) {
    const img = new Image();
    const r: { img: HTMLImageElement; bmp: HTMLCanvasElement | null } = { img, bmp: null };
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = SPRITE_PX;
      c.height = SPRITE_PX;
      c.getContext('2d')?.drawImage(img, 0, 0, SPRITE_PX, SPRITE_PX);
      r.bmp = c;
      loaded++;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    spriteCache.set(svgText, r);
    rec = r;
  }
  return rec.bmp;
}
