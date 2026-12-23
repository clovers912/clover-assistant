// 위키 항해 지도 — 자리가 잡히면 움직이지 않는 것(뱃길 선 · 마을 · 깃발 · 대륙 리본 · 꾸밈 섬 야자수).
// 땅과 함께 굽는다(bake.ts). 위층은 배·구름·잔물결·이름표만 그린다.
import * as art from './mapArt';
import type { Flag, MapModel, Village } from './mapModel';

type P2 = { x: number; y: number };
const TAU = Math.PI * 2;

export const BOATS = [art.BOAT, art.SHIP, art.ROW];

export function drawImg(ctx: CanvasRenderingContext2D, svg: string, x: number, y: number, s: number): void {
  const bmp = art.sprite(svg);
  if (bmp) ctx.drawImage(bmp, x - s / 2, y - s * 0.85, s, s);
}

export function spriteFor(m: MapModel, v: Village): { svg: string; size: number } {
  const c = v.continent >= 0 ? m.continents[v.continent] : null;
  switch (v.kind) {
    case 'castle':
      return { svg: art.CASTLE(c ? c.color : art.PERSONAL_ROOF), size: 42 };
    case 'theme':
      return c ? { svg: art.THEMES[c.biome](c.color), size: 28 } : { svg: art.HUT, size: 20 };
    case 'hut':
      return { svg: art.HUT, size: 20 };
    case 'lighthouse':
      return { svg: art.LIGHT, size: 32 };
    case 'cottage':
      return { svg: art.COTTAGE(art.LOOSE_ROOF), size: 28 };
    case 'palm':
      return { svg: art.PALM, size: 22 };
    case 'mushroom':
      return { svg: art.MUSH(art.PERSONAL_ROOF), size: 22 };
  }
}

export function ribbon(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size: number): void {
  ctx.font = `bold ${size}px Pretendard, "Malgun Gothic", sans-serif`;
  const w = ctx.measureText(text).width + size * 1.4;
  const h = size * 1.55;
  const l = x - w / 2;
  const tp = y - h / 2;
  ctx.fillStyle = art.shade(color, 0.55);
  for (const side of [-1, 1]) {
    const edge = side < 0 ? l + 2 : l + w - 2;
    ctx.beginPath();
    ctx.moveTo(edge + side * (size * 0.9 + 2), tp + h * 0.25);
    ctx.lineTo(edge, tp + h * 0.25);
    ctx.lineTo(edge, tp + h * 1.15);
    ctx.lineTo(edge + side * (size * 0.9 + 2), tp + h * 1.15);
    ctx.lineTo(edge + side * size * 0.45, tp + h * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#fff8e8';
  ctx.strokeStyle = art.shade(color, 0.75);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(l, tp, w, h, size * 0.35);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = art.shade(color, 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.textBaseline = 'alphabetic';
}

/** 마을 그림 배율 */
export const spriteScale = (z: number, mini: boolean): number => (mini ? Math.max(0.22, z * 0.9) : Math.min(1.5, z + 0.25));

/** 뱃길 곡선의 조절점 */
export function routeCurve(a: P2, b: P2): { mx: number; my: number } {
  return { mx: (a.x + b.x) / 2 + (b.y - a.y) * 0.15, my: (a.y + b.y) / 2 - (b.x - a.x) * 0.15 };
}

/** 깃발 자리(지도 좌표) — 수도 둘레에 차례로 */
export function flagSpot(capital: P2, i: number): P2 {
  const ang = Math.PI / 2 + (i - 1) * 0.9;
  const rr = 34 + (i % 3) * 10;
  return { x: capital.x + Math.cos(ang) * rr, y: capital.y + Math.sin(ang) * rr * 0.7 };
}

export interface StaticScene {
  model: MapModel;
  pos: Map<string, P2>;
  islets: { x: number; y: number; r: number; kind: number }[];
  grow: (id: string) => number;
  flagShown: (f: Flag) => boolean;
  showIslets: boolean;
  mini: boolean;
}

export function drawStatic(ctx: CanvasRenderingContext2D, s: StaticScene, P: (p: P2) => P2, z: number): void {
  const m = s.model;
  const k = spriteScale(z, s.mini);

  if (s.showIslets && !s.mini) {
    for (const it of s.islets) {
      if (it.kind === 1) continue;
      const p = P(it);
      drawImg(ctx, art.PALM, p.x, p.y, it.r * 2.6 * Math.min(1.4, z + 0.3));
    }
  }

  // 뱃길 선
  ctx.save();
  ctx.setLineDash(s.mini ? [] : [6, 7]);
  ctx.strokeStyle = 'rgba(255,255,255,.6)';
  ctx.lineWidth = s.mini ? 0.6 : 1.8;
  for (const r of m.routes) {
    const pa = s.pos.get(r.a);
    const pb = s.pos.get(r.b);
    const al = Math.min(s.grow(r.a), s.grow(r.b));
    if (!pa || !pb || al <= 0) continue;
    const a = P(pa);
    const b = P(pb);
    const { mx, my } = routeCurve(a, b);
    // 같은 편 뱃길(개인 쪽)은 연보라로 조금 굵게
    ctx.strokeStyle = r.bond ? 'rgba(178,128,214,.85)' : 'rgba(255,255,255,.6)';
    ctx.lineWidth = (s.mini ? 0.6 : 1.8) * (r.bond ? 1.3 : 1);
    ctx.globalAlpha = al;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();

  // 마을(아래쪽이 앞)
  const vis = m.villages.filter((v) => s.pos.has(v.id) && s.grow(v.id) > 0).sort((a, b) => s.pos.get(a.id)!.y - s.pos.get(b.id)!.y);
  for (const v of vis) {
    const g = s.grow(v.id);
    const p = P(s.pos.get(v.id)!);
    const sp = spriteFor(m, v);
    ctx.globalAlpha = Math.min(1, g * 1.5);
    drawImg(ctx, sp.svg, p.x, p.y, sp.size * k * (0.4 + 0.6 * g));
  }
  ctx.globalAlpha = 1;

  // 깃발
  const flagIdx = new Map<number, number>();
  for (const f of m.flags) {
    if (!s.flagShown(f)) continue;
    const c = m.continents[f.continent];
    const cp = c?.capital ? s.pos.get(c.capital) : undefined;
    if (!cp || s.grow(c.capital!) <= 0) continue;
    const i = flagIdx.get(f.continent) ?? 0;
    flagIdx.set(f.continent, i + 1);
    const p = P(flagSpot(cp, i));
    drawImg(ctx, art.FLAG(f.color), p.x, p.y, 22 * k);
  }

  // 대륙 이름 리본
  if (!s.mini) {
    for (const c of m.continents) {
      const cp = c.capital ? s.pos.get(c.capital) : undefined;
      if (!cp || (c.capital && s.grow(c.capital) < 1)) continue;
      const p = P(cp);
      ribbon(ctx, c.name, p.x, p.y - 42 * k, c.color, Math.round(13 * Math.min(1.35, z + 0.25)));
    }
  }
}

export { TAU };
