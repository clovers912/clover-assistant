// 위키 항해 지도 — 그림판 두 장(아래: 구운 땅, 위: 움직이는 것). 메인과 사이드바 간략판이 같이 쓴다.
// 가볍게(설계 §가볍게): 땅은 바뀔 때만 굽고, 이동은 구운 그림을 CSS 로 옮기기만 한다. 확대 중엔 매 프레임 다시 굽는다.
// 자리 계산은 깨어 있을 때만, 간략판은 초당 20번까지, 문서가 숨으면 멈춘다.
import { useEffect, useRef, type ReactElement } from 'react';
import { bakeLand } from './bake';
import { bakeMargin, fit, toScreen, toWorld, zoomAt, type Bounds, type Camera } from './camera';
import { BOATS, drawImg, routeCurve } from './drawMap';
import { hash01, mulberry32 } from './hash';
import * as art from './mapArt';
import { LAPSE_MS, inView, lapseOrder, type Flag, type MapView, type Village } from './mapModel';
import { FADE_MS, RISE_MS, sceneStore, type Scene } from './sceneStore';

export interface MapCanvasProps {
  mode: 'main' | 'mini';
  /** 타임랩스(메인만) — 시작 시각(performance.now) */
  lapse?: { startedAt: number } | null;
  onOpen?: () => void;
  onLapseEnd?: () => void;
  /** 타임랩스 중 지금 자라는 날짜(바뀔 때만) */
  onLapseDate?: (date: string) => void;
  /** 바뀌면 처음 위치로 */
  resetSignal?: number;
  /** 보기(메인만) — 고른 쪽 마을만 그리고 화면을 그쪽에 맞춘다. 기본 전체 */
  view?: MapView;
}

const MINI_FRAME_MS = 50;
const TAU = Math.PI * 2;

type P2 = { x: number; y: number };

const CLOUDS = (() => {
  const r = mulberry32(7);
  return Array.from({ length: 7 }, () => ({ x: r(), y: r(), s: 0.7 + r(), v: 0.000005 + r() * 0.000006 }));
})();

// 구름·잔물결은 한 번 그린 비트맵을 옮겨 그린다(매 프레임 도형을 새로 그리면 CPU 를 많이 쓴다 — 12-23 실측)
const bitmapCache = new Map<string, HTMLCanvasElement>();
function bitmap(key: string, cw: number, ch: number, dpr: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const k = `${key}@${dpr}`;
  let c = bitmapCache.get(k);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(cw * dpr));
    c.height = Math.max(1, Math.ceil(ch * dpr));
    const x = c.getContext('2d');
    if (x) {
      x.scale(dpr, dpr);
      paint(x);
    }
    bitmapCache.set(k, c);
  }
  return c;
}

/** 구름 하나(가운데가 (sz·1.1, sz·0.7)) */
function cloudBitmap(sz: number, dpr: number): HTMLCanvasElement {
  return bitmap(`cloud${Math.round(sz)}`, sz * 2.2, sz * 1.4, dpr, (c) => {
    const cx = sz * 1.1;
    const cy = sz * 0.7;
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.beginPath();
    c.arc(cx, cy, sz * 0.5, 0, TAU);
    c.arc(cx + sz * 0.5, cy + sz * 0.1, sz * 0.4, 0, TAU);
    c.arc(cx - sz * 0.5, cy + sz * 0.12, sz * 0.36, 0, TAU);
    c.arc(cx + sz * 0.1, cy - sz * 0.22, sz * 0.42, 0, TAU);
    c.fill();
  });
}

/** 잔물결 하나(왼쪽 끝이 (1, 6)) */
function waveBitmap(dpr: number): HTMLCanvasElement {
  return bitmap('wave', 16, 8, dpr, (c) => {
    c.strokeStyle = 'rgba(255,255,255,.45)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(1, 6);
    c.quadraticCurveTo(8, 2, 15, 6);
    c.stroke();
  });
}

/** 액자·나침반 — 화면에 고정이라 크기가 바뀔 때만 그린다 */
function drawFrame(cv: HTMLCanvasElement, w: number, h: number, dpr: number): boolean {
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  const ctx = cv.getContext('2d');
  if (!ctx) return false;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.strokeStyle = 'rgba(255,248,232,.9)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(5, 5, w - 10, h - 10, 18);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,130,90,.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 14);
  ctx.stroke();
  const im = art.sprite(art.COMPASS);
  if (im) ctx.drawImage(im, 22, h - 108, 86, 86);
  return im !== null;
}

function boundsOf(s: Scene, keep: (id: string) => boolean, all: boolean): Bounds {
  const b: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const add = (p: P2, r: number): void => {
    b.minX = Math.min(b.minX, p.x - r);
    b.minY = Math.min(b.minY, p.y - r);
    b.maxX = Math.max(b.maxX, p.x + r);
    b.maxY = Math.max(b.maxY, p.y + r);
  };
  for (const n of s.sim.nodes.values()) if (keep(n.id)) add(n, 30);
  if (all) for (const it of s.decor.islets) add(it, it.r * 2);
  if (!Number.isFinite(b.minX)) return { minX: -400, minY: -300, maxX: 400, maxY: 300 };
  return b;
}

/** 타임랩스 상태(한 프레임) */
interface LapseNow {
  at: Map<string, number>;
  elapsed: number;
  date: string;
  /** 지금까지 나온 마을 중 가장 늦은 만든 시각 */
  bornUpTo: number;
}

export function MapCanvas(props: MapCanvasProps): ReactElement {
  const { mode } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const camRef = useRef<Camera | null>(null);
  const fitReq = useRef(true);

  useEffect(() => {
    fitReq.current = true;
  }, [props.resetSignal]);

  useEffect(() => {
    const store = sceneStore();
    const release = store.retain({ live: props.mode === 'main' });
    const wrap = wrapRef.current!;
    const base = baseRef.current!;
    const top = topRef.current!;
    const mini = mode === 'mini';
    let w = 0;
    let h = 0;
    let dirty = true;
    let baked: { cam: Camera; version: number; margin: number; sprites: number } | null = null;
    let raf = 0;
    let lastFrame = 0;
    let hover: string | null = null;
    let drag: { kind: 'pan'; last: P2 } | { kind: 'node'; id: string } | null = null;
    let lapseCache: { startedAt: number; order: ReturnType<typeof lapseOrder>; at: Map<string, number> } | null = null;
    let lastDate = '';
    let lapseEnded = false;
    let frameDone = '';
    let lastView: MapView = 'all';
    let sideScene: Scene | null = null;
    let sideOf = new Map<string, Village>();

    const resize = (): void => {
      const r = wrap.getBoundingClientRect();
      if (Math.round(r.width) !== w || Math.round(r.height) !== h) {
        w = Math.round(r.width);
        h = Math.round(r.height);
        dirty = true;
        if (mini) fitReq.current = true;
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const lapseNow = (s: Scene, t: number): LapseNow | null => {
      const lp = propsRef.current.lapse;
      if (mini || !lp) {
        lapseCache = null;
        return null;
      }
      if (!lapseCache || lapseCache.startedAt !== lp.startedAt) {
        const order = lapseOrder(s.model);
        lapseCache = { startedAt: lp.startedAt, order, at: new Map(order.map((o) => [o.id, o.at])) };
        lapseEnded = false;
      }
      const elapsed = t - lp.startedAt;
      let date = '';
      let bornUpTo = -Infinity;
      const born = new Map(s.model.villages.map((v) => [v.id, v.born]));
      for (const o of lapseCache.order) {
        if (o.at > elapsed) break;
        date = o.date;
        bornUpTo = Math.max(bornUpTo, born.get(o.id) ?? -Infinity);
      }
      return { at: lapseCache.at, elapsed, date, bornUpTo };
    };

    const growOf = (s: Scene, t: number, L: LapseNow | null) => {
      return (id: string): number => {
        const f = s.fading.get(id);
        if (f) return Math.max(0, 1 - (t - f.since) / FADE_MS);
        let a = 1;
        if (L) {
          const at = L.at.get(id);
          a = at === undefined ? 1 : Math.max(0, Math.min(1, (L.elapsed - at) / RISE_MS));
        }
        const b = s.born.get(id);
        if (b !== undefined) a = Math.min(a, Math.max(0, Math.min(1, (t - b) / RISE_MS)));
        return a;
      };
    };

    // 흐려지는 마을은 옛 모형의 것 — 대륙 번호가 지금 모형에 없으면 바다 섬으로 그린다
    const villagesOf = (s: Scene): Village[] => [
      ...s.model.villages,
      ...[...s.fading.values()].map((f) => {
        const c = s.model.continents[f.village.continent];
        const ok = f.village.continent >= 0 && c !== undefined;
        return ok ? f.village : { ...f.village, continent: -1, kind: f.village.kind === 'theme' || f.village.kind === 'hut' ? ('palm' as const) : f.village.kind === 'castle' && f.village.vault === 'work' ? ('cottage' as const) : f.village.kind };
      }),
    ];

    const frame = (t: number): void => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      if (mini && t - lastFrame < MINI_FRAME_MS) return;
      lastFrame = t;
      const s = store.get();
      if (!s || w < 2 || h < 2) return;
      const dpr = window.devicePixelRatio || 1;

      // 자리 계산(깨어 있을 때만 — 메인이 맡고, 메인이 없으면 간략판이)
      if (s.sim.awake && (!mini || !document.querySelector('[data-testid="graph-map"]'))) {
        s.sim.step();
        store.bump();
      }
      // 보기(전체·업무·개인) — 바뀌면 그쪽에 맞춰 다시 굽는다
      const view: MapView = mini ? 'all' : propsRef.current.view ?? 'all';
      if (view !== lastView) {
        lastView = view;
        fitReq.current = true;
      }
      if (sideScene !== s) {
        sideScene = s;
        sideOf = new Map(villagesOf(s).map((v) => [v.id, v]));
      }
      const keep = (id: string): boolean => {
        const v = sideOf.get(id);
        return !v || inView(v, view);
      };
      if (fitReq.current || !camRef.current) {
        camRef.current = fit(boundsOf(s, keep, view === 'all'), w, h, mini ? 4 : 40, !mini);
        fitReq.current = false;
        dirty = true;
      }
      const cam = camRef.current;
      const L = lapseNow(s, t);
      const animating = L !== null || s.born.size > 0 || s.fading.size > 0;
      for (const [id, b] of s.born) if (t - b > RISE_MS) s.born.delete(id);
      const grow0 = growOf(s, t, L);
      const grow = (id: string): number => (keep(id) ? grow0(id) : 0);
      const pos = new Map<string, P2>();
      for (const n of s.sim.nodes.values()) pos.set(n.id, n);

      // ---- 아래층: 구운 땅 ----
      const margin = mini ? 0 : bakeMargin(w, h);
      const off = baked ? { x: (baked.cam.x - cam.x) * cam.z, y: (baked.cam.y - cam.y) * cam.z } : { x: 0, y: 0 };
      const needBake =
        dirty || !baked || baked.version !== s.version || baked.sprites !== art.spritesLoaded() || baked.cam.z !== cam.z || baked.margin !== margin || animating || Math.abs(off.x) > margin || Math.abs(off.y) > margin;
      if (needBake) {
        const vis = villagesOf(s);
        const flagShown = (f: Flag): boolean => !L || (f.born === undefined ? L.elapsed >= LAPSE_MS : f.born <= L.bornUpTo);
        const sprites = art.spritesLoaded();
        bakeLand(base, { model: { ...s.model, villages: vis }, pos, decor: s.decor, grow, showIslets: view === 'all' && (!L || L.elapsed >= LAPSE_MS / 2), mini, flagShown }, cam, w, h, margin, dpr);
        base.style.width = `${w + margin * 2}px`;
        base.style.height = `${h + margin * 2}px`;
        base.style.left = `${-margin}px`;
        base.style.top = `${-margin}px`;
        base.style.transform = '';
        baked = { cam: { ...cam }, version: s.version, margin, sprites };
        dirty = false;
      } else {
        base.style.transform = `translate(${off.x}px, ${off.y}px)`;
      }

      // ---- 위층: 움직이는 것 ----
      if (top.width !== Math.round(w * dpr) || top.height !== Math.round(h * dpr)) {
        top.width = Math.round(w * dpr);
        top.height = Math.round(h * dpr);
        top.style.width = `${w}px`;
        top.style.height = `${h}px`;
      }
      const ctx = top.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const P = (p: P2): P2 => toScreen(cam, p, w, h);
      const z = cam.z;
      const m = s.model;

      // 간략판은 그림이 작아 움직임이 잘 안 보이므로 배를 두 배 빠르게, 작게
      const boatSpeed = mini ? 2 : 1;
      const boatScale = mini ? 0.45 : Math.min(1.4, z + 0.2);

      // 잔물결
      {
        const wave = waveBitmap(dpr);
        const count = mini ? 22 : 70;
        const ww = mini ? 8 : 16;
        for (let i = 0; i < count; i++) {
          const px = (i * 97.3) % w;
          const py = ((i * 57.7) % h) + Math.sin(t * 0.0006 + i) * (mini ? 2 : 4);
          ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.0012 + i));
          ctx.drawImage(wave, px - 1, py - ww * 0.375, ww, ww / 2);
        }
        ctx.globalAlpha = 1;
      }

      // 뱃길 위 왕복 배(선은 구웠다)
      {
        for (const r of m.routes) {
          const pa = pos.get(r.a);
          const pb = pos.get(r.b);
          if (!pa || !pb || grow(r.a) < 1 || grow(r.b) < 1) continue;
          const a = P(pa);
          const b = P(pb);
          const { mx, my } = routeCurve(a, b);
          const seed = hash01(`${r.a}|${r.b}`);
          const ph = (seed + t * boatSpeed * (0.00004 + seed * 0.00003)) % 1;
          const u = 0.5 - 0.5 * Math.cos(ph * TAU);
          const back = ph > 0.5;
          const iu = 1 - u;
          const bx = iu * iu * a.x + 2 * iu * u * mx + u * u * b.x;
          const by = iu * iu * a.y + 2 * iu * u * my + u * u * b.y + Math.sin(t * 0.003 + seed * 9) * (mini ? 0.6 : 1.5);
          ctx.save();
          ctx.translate(bx, by);
          if (b.x < a.x !== back) ctx.scale(-1, 1);
          drawImg(ctx, BOATS[Math.floor(seed * 3)], 0, 0, 20 * boatScale);
          ctx.restore();
        }
      }

      // 떠도는 배(꾸밈 섬 사이)
      const showIslets = view === 'all' && (!L || L.elapsed >= LAPSE_MS / 2);
      if (showIslets) {
        s.decor.boats.forEach((bt, i) => {
          const A = P(s.decor.islets[bt.from]);
          const B = P(s.decor.islets[bt.to]);
          const ph = (bt.phase + (t * boatSpeed) / bt.speed / 2) % 1;
          const u = 0.5 - 0.5 * Math.cos(ph * TAU);
          const back = ph > 0.5;
          const bx = A.x + (B.x - A.x) * u;
          const by = A.y + (B.y - A.y) * u + Math.sin(t * 0.003 + i) * (mini ? 0.6 : 1.5);
          const sz = (bt.type === 1 ? 24 : 18) * boatScale;
          const dir = back ? -1 : 1;
          ctx.strokeStyle = 'rgba(255,255,255,.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx - dir * (B.x - A.x) * 0.03, by - dir * (B.y - A.y) * 0.03);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.save();
          ctx.translate(bx, by);
          if (B.x < A.x !== back) ctx.scale(-1, 1);
          drawImg(ctx, BOATS[bt.type], 0, 0, sz);
          ctx.restore();
        });
      }

      // 이름표: 올린 마을 · 끄는 마을 · 막 솟아난 마을
      if (!mini) {
        const named = new Set<string>([...s.born.keys()]);
        if (hover) named.add(hover);
        if (drag?.kind === 'node') named.add(drag.id);
        const vis = villagesOf(s);
        for (const id of named) {
          const v = vis.find((x) => x.id === id);
          const pp = pos.get(id);
          if (!v || !pp || grow(id) <= 0) continue;
          const p = P(pp);
          ctx.font = 'bold 12px Pretendard, "Malgun Gothic", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255,250,235,.9)';
          ctx.strokeText(v.label, p.x, p.y + 15);
          ctx.fillStyle = 'rgba(60,50,35,.9)';
          ctx.fillText(v.label, p.x, p.y + 15);
        }
      }

      // 구름(가장자리를 흘러감)
      for (const c of CLOUDS) {
        const cx = (((c.x + t * c.v) % 1.3) - 0.15) * w;
        const cy = (c.y < 0.5 ? c.y * 0.25 : 0.75 + c.y * 0.25) * h;
        const sz = (mini ? 18 : 70) * c.s;
        ctx.drawImage(cloudBitmap(sz, dpr), cx - sz * 1.1, cy - sz * 0.7, sz * 2.2, sz * 1.4);
      }

      // 액자 · 나침반(화면 고정 — 크기가 바뀔 때만)
      const frameKey = `${w}x${h}@${dpr}`;
      if (!mini && frameDone !== frameKey && frameRef.current) {
        if (drawFrame(frameRef.current, w, h, dpr)) frameDone = frameKey;
      }

      // 타임랩스 날짜 · 끝
      if (L) {
        if (L.date !== lastDate) {
          lastDate = L.date;
          propsRef.current.onLapseDate?.(L.date);
        }
        if (!lapseEnded && L.elapsed > LAPSE_MS + 1500) {
          lapseEnded = true;
          propsRef.current.onLapseEnd?.();
        }
      } else lastDate = '';
    };
    raf = requestAnimationFrame(frame);

    // ---- 조작(메인만) ----
    const local = (e: PointerEvent | WheelEvent): P2 => {
      const r = wrap.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const pick = (p: P2): string | null => {
      const s = store.get();
      const cam = camRef.current;
      if (!s || !cam) return null;
      let best: string | null = null;
      let bd = 18;
      for (const v of s.model.villages) {
        const n = s.sim.nodes.get(v.id);
        if (!n || !inView(v, lastView)) continue;
        const q = toScreen(cam, n, w, h);
        const d = Math.hypot(q.x - p.x, q.y - 8 - p.y);
        if (d < bd) {
          bd = d;
          best = v.id;
        }
      }
      return best;
    };
    const onDown = (e: PointerEvent): void => {
      if (mini) return;
      wrap.setPointerCapture(e.pointerId);
      const p = local(e);
      const id = pick(p);
      const s = store.get();
      if (id && s) {
        const n = s.sim.nodes.get(id)!;
        n.pinned = true;
        drag = { kind: 'node', id };
      } else drag = { kind: 'pan', last: p };
      wrap.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent): void => {
      if (mini) return;
      const p = local(e);
      const cam = camRef.current;
      if (!drag) {
        hover = pick(p);
        wrap.style.cursor = hover ? 'pointer' : 'grab';
        return;
      }
      if (!cam) return;
      if (drag.kind === 'pan') {
        camRef.current = { ...cam, x: cam.x - (p.x - drag.last.x) / cam.z, y: cam.y - (p.y - drag.last.y) / cam.z };
        drag.last = p;
      } else {
        const s = store.get();
        const n = s?.sim.nodes.get(drag.id);
        if (s && n) {
          const wpt = toWorld(cam, p, w, h);
          n.x = wpt.x;
          n.y = wpt.y;
          s.sim.wake();
          store.bump();
        }
      }
    };
    const onUp = (): void => {
      if (drag?.kind === 'node') {
        const n = store.get()?.sim.nodes.get(drag.id);
        if (n) n.pinned = false;
        store.get()?.sim.wake();
      }
      drag = null;
      wrap.style.cursor = mini ? 'pointer' : 'grab';
    };
    const onWheel = (e: WheelEvent): void => {
      if (mini || !camRef.current) return;
      e.preventDefault();
      camRef.current = zoomAt(camRef.current, Math.exp(-e.deltaY * 0.001), local(e), w, h);
    };
    const onClick = (): void => {
      if (mini) propsRef.current.onOpen?.();
    };
    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerup', onUp);
    wrap.addEventListener('pointercancel', onUp);
    wrap.addEventListener('wheel', onWheel, { passive: false });
    wrap.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      release();
      wrap.removeEventListener('pointerdown', onDown);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerup', onUp);
      wrap.removeEventListener('pointercancel', onUp);
      wrap.removeEventListener('wheel', onWheel);
      wrap.removeEventListener('click', onClick);
    };
  }, [mode]);

  return (
    <div
      ref={wrapRef}
      className={`graph-canvas graph-canvas--${mode}`}
      data-testid={mode === 'main' ? 'graph-map' : 'graph-mini'}
      role={mode === 'mini' ? 'button' : 'img'}
      aria-label={mode === 'mini' ? '위키 항해 지도 — 누르면 크게 보기' : '위키 항해 지도'}
      tabIndex={mode === 'mini' ? 0 : undefined}
      onKeyDown={mode === 'mini' ? (e) => (e.key === 'Enter' || e.key === ' ') && props.onOpen?.() : undefined}
    >
      <canvas ref={baseRef} className="graph-canvas-base" />
      <canvas ref={topRef} className="graph-canvas-top" />
      {mode === 'main' && <canvas ref={frameRef} className="graph-canvas-top" />}
    </div>
  );
}
