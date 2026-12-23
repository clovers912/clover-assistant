// 위키 항해 지도 — 땅 굽기. 바다·격자·얕은 물·땅(해안선)·땅 장식을 그림 한 장으로 그려 둔다.
// 해안선은 시안과 같은 「흐림 → 알파 문턱」 SVG 필터를 굽는 순간에만 한 번 쓴다(매 프레임 쓰지 않는다).
// 자리가 잡히면 움직이지 않는 뱃길 선·마을·깃발·리본도 함께 굽는다(drawMap.ts). 화면에 고정된 액자·나침반과
// 움직이는 것(배·구름·잔물결·이름표)은 위층(MapCanvas)이 그린다.
import { toScreen, type Camera } from './camera';
import type { makeDecor } from './decor';
import { hash01 } from './hash';
import { drawStatic } from './drawMap';
import { BIOME, HUB_LAND, LOOSE_LAND, PERSONAL_LAND, SAND, shade } from './mapArt';
import { PERSONAL_CENTER, nodeRadius, type Flag, type MapModel, type Village } from './mapModel';

export interface BakeScene {
  model: MapModel;
  pos: Map<string, { x: number; y: number }>;
  decor: ReturnType<typeof makeDecor>;
  /** 마을 크기(0~1) — 솟아남·흐려짐·타임랩스. 없으면 1 */
  grow: (id: string) => number;
  /** 꾸밈 섬을 그릴까(타임랩스 앞 절반에는 없다) */
  showIslets: boolean;
  mini: boolean;
  /** 깃발을 보일까(타임랩스) */
  flagShown: (f: Flag) => boolean;
}

const GOO_PREFIX = 'graph-goo-';

/** 문서에 숨은 SVG 필터를 한 번 만든다(배율마다 흐림 크기가 다르다). 돌려주는 값은 canvas filter 문자열 */
function gooFilter(std: number): string {
  const key = Math.round(std * 10);
  const id = `${GOO_PREFIX}${key}`;
  if (typeof document !== 'undefined' && !document.getElementById(id)) {
    let host = document.getElementById('graph-goo-defs');
    if (!host) {
      host = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as unknown as HTMLElement;
      host.id = 'graph-goo-defs';
      host.setAttribute('width', '0');
      host.setAttribute('height', '0');
      host.setAttribute('aria-hidden', 'true');
      host.style.position = 'absolute';
      document.body.appendChild(host);
    }
    host.insertAdjacentHTML(
      'beforeend',
      `<filter id="${id}" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${key / 10}"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -10"/></filter>`,
    );
  }
  return `url(#${id})`;
}

export function landColor(m: MapModel, v: Village): string {
  if (v.continent >= 0) return BIOME[m.continents[v.continent].biome];
  if (v.kind === 'lighthouse') return HUB_LAND;
  return v.side === 'personal' ? PERSONAL_LAND : LOOSE_LAND;
}

/** 땅 원의 지도 반지름 */
export function landRadius(v: Village): number {
  const r = nodeRadius(v.deg);
  // 대륙 밖 섬은 해안 흐림에 녹아 없어지지 않을 만큼(시안보다 조금 크게)
  return (v.kind === 'lighthouse' ? r * 1.6 : r * 1.25) + (v.continent < 0 ? 9 : 12);
}

let landLayer: HTMLCanvasElement | null = null;

/**
 * target 에 굽는다. target 크기 = (w + 2·margin)·dpr × (h + 2·margin)·dpr.
 * 굽은 그림의 (margin, margin) 이 화면 (0, 0) 이다.
 */
export function bakeLand(target: HTMLCanvasElement, s: BakeScene, cam: Camera, w: number, h: number, margin: number, dpr: number): void {
  const W = w + margin * 2;
  const H = h + margin * 2;
  const pw = Math.max(1, Math.round(W * dpr));
  const ph = Math.max(1, Math.round(H * dpr));
  if (target.width !== pw || target.height !== ph) {
    target.width = pw;
    target.height = ph;
  }
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const z = cam.z;
  const P = (p: { x: number; y: number }): { x: number; y: number } => {
    const q = toScreen(cam, p, w, h);
    return { x: q.x + margin, y: q.y + margin };
  };
  const shown = s.model.villages.filter((v) => s.pos.has(v.id) && s.grow(v.id) > 0);

  // 바다
  const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.6);
  g.addColorStop(0, '#a6dbe8');
  g.addColorStop(0.7, '#7cc0d8');
  g.addColorStop(1, '#5aa3c4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 경위선 격자
  if (!s.mini) {
    ctx.strokeStyle = 'rgba(255,255,255,.13)';
    ctx.lineWidth = 1;
    const gs = 140 * z;
    const o = P({ x: 0, y: 0 });
    ctx.beginPath();
    for (let gx = ((o.x % gs) + gs) % gs; gx < W; gx += gs) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
    }
    for (let gy = ((o.y % gs) + gs) % gs; gy < H; gy += gs) {
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
    }
    ctx.stroke();
  }

  // 개인 쪽 석호 — 개인 쪽 섬들 아래에 연보라 얕은 물을 넓게 깔아 같은 바다임을 보인다(섬은 따로)
  const pers = shown.filter((v) => v.side === 'personal');
  if (pers.length > 0) {
    ctx.save();
    ctx.filter = `blur(${s.mini ? 8 : 46}px)`;
    ctx.fillStyle = 'rgba(214,190,238,.6)';
    ctx.beginPath();
    for (const v of pers) {
      const p = P(s.pos.get(v.id)!);
      const r = (landRadius(v) + 70) * z * growScale(s.grow(v.id));
      ctx.moveTo(p.x + r, p.y);
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  // 얕은 물(해안 둘레가 밝게)
  ctx.save();
  ctx.filter = `blur(${s.mini ? 3 : 14}px)`;
  ctx.fillStyle = 'rgba(225,250,250,.55)';
  ctx.beginPath();
  for (const v of shown) {
    const p = P(s.pos.get(v.id)!);
    const r = (landRadius(v) + 2) * z * 1.9 * growScale(s.grow(v.id));
    ctx.moveTo(p.x + r, p.y);
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  }
  if (s.showIslets) {
    for (const it of s.decor.islets) {
      const p = P(it);
      const r = it.r * z * 2.4;
      ctx.moveTo(p.x + r, p.y);
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();

  // 땅 — 모래 원 → 땅 원을 따로 그린 뒤 goo 필터로 녹여 붙인다
  if (!landLayer) landLayer = document.createElement('canvas');
  if (landLayer.width !== pw || landLayer.height !== ph) {
    landLayer.width = pw;
    landLayer.height = ph;
  }
  const lx = landLayer.getContext('2d');
  if (!lx) return;
  lx.setTransform(1, 0, 0, 1, 0, 0);
  lx.clearRect(0, 0, pw, ph);
  lx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const pass of [0, 1]) {
    for (const v of shown) {
      const p = P(s.pos.get(v.id)!);
      const r = Math.max(1, landRadius(v) * z * (pass ? 1 : 1.13) * growScale(s.grow(v.id)));
      lx.fillStyle = pass ? landColor(s.model, v) : SAND;
      lx.beginPath();
      lx.arc(p.x, p.y, r, 0, Math.PI * 2);
      lx.fill();
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = gooFilter((s.mini ? 2.2 : 9) * dpr);
  ctx.drawImage(landLayer, 0, 0);
  ctx.restore();

  // 꾸밈 섬 — 작아서 해안 흐림에 녹으므로 필터 없이 모래 테두리 + 풀
  if (s.showIslets) {
    for (const pass of [0, 1]) {
      for (const it of s.decor.islets) {
        const p = P(it);
        ctx.fillStyle = pass ? LOOSE_LAND : SAND;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, it.r * z * (pass ? 0.8 : 1)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 땅 위 작은 장식(덤불·이삭·사탕 등)
  if (!s.mini) {
    for (const v of shown) {
      if (s.grow(v.id) < 1) continue;
      const p = P(s.pos.get(v.id)!);
      drawDeco(ctx, s.model, v, p.x, p.y, landRadius(v) * z);
    }
  }

  // 움직이지 않는 것(뱃길 선 · 마을 · 깃발 · 리본 · 꾸밈 섬 야자수)
  drawStatic(ctx, { model: s.model, pos: s.pos, islets: s.decor.islets, grow: s.grow, flagShown: s.flagShown, showIslets: s.showIslets, mini: s.mini }, P, z);

  // 바다 이름(섬에 가리지 않게 맨 마지막)
  if (!s.mini) {
    ctx.font = 'italic 15px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.textAlign = 'center';
    const a = P({ x: -120, y: 260 });
    if (shown.some((v) => v.side === 'work')) ctx.fillText('업무의 바다', a.x, a.y);
    if (shown.some((v) => v.side === 'personal')) {
      const b = P({ x: PERSONAL_CENTER.x, y: PERSONAL_CENTER.y + 320 });
      ctx.fillStyle = 'rgba(140,92,180,.8)';
      ctx.fillText('개인의 바다', b.x, b.y);
    }
  }
}

const growScale = (a: number): number => 0.25 + 0.75 * a;

function drawDeco(ctx: CanvasRenderingContext2D, m: MapModel, v: Village, x: number, y: number, r: number): void {
  if (v.continent < 0 && v.vault === 'work' && v.kind !== 'lighthouse') return;
  const b = v.continent >= 0 ? m.continents[v.continent].biome : v.vault === 'personal' ? 8 : 9;
  const ph = hash01(v.id);
  for (let i = 0; i < 4; i++) {
    const a = ph * 7 + i * 1.9;
    const d = r * (0.45 + 0.3 * ((i * 0.37 + ph) % 1));
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d * 0.8;
    ctx.beginPath();
    if (b === 0) {
      ctx.fillStyle = ['#f29bb0', '#8fd1e8', '#ffd66b', '#fff'][i];
      ctx.arc(px, py, r * 0.07 + 1, 0, Math.PI * 2);
      ctx.fill();
    } else if (b === 1) {
      ctx.strokeStyle = '#c9a948';
      ctx.lineWidth = 1;
      ctx.moveTo(px - 3, py);
      ctx.lineTo(px + 3, py);
      ctx.moveTo(px - 2, py + 2.5);
      ctx.lineTo(px + 2, py + 2.5);
      ctx.stroke();
    } else if (b === 2 || b === 5 || b === 7 || b === 9) {
      ctx.fillStyle = shade(BIOME[Math.min(b, 7)], 0.72);
      ctx.arc(px, py, r * 0.09 + 1.6, 0, Math.PI * 2);
      ctx.arc(px + 3, py + 1, r * 0.07 + 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (b === 3) {
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.arc(px, py, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (b === 4) {
      ctx.fillStyle = '#e8b86e';
      ctx.ellipse(px, py, 3.5, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (b === 8) {
      ctx.fillStyle = ['#f29bb0', '#fff', '#c98fd6', '#ffd66b'][i];
      ctx.arc(px, py, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(120,120,110,.45)';
      ctx.arc(px, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
