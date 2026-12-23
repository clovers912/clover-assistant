// 위키 항해 지도 — 카메라(지도 좌표 ↔ 화면 좌표). 화면 가운데가 지도 (x, y), 배율 z.

export interface Camera {
  x: number;
  y: number;
  z: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const ZOOM_MIN = 0.35;
export const ZOOM_MAX = 2.5;

const clampZoom = (z: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

export function toScreen(c: Camera, p: { x: number; y: number }, w: number, h: number): { x: number; y: number } {
  return { x: w / 2 + (p.x - c.x) * c.z, y: h / 2 + (p.y - c.y) * c.z };
}

export function toWorld(c: Camera, p: { x: number; y: number }, w: number, h: number): { x: number; y: number } {
  return { x: (p.x - w / 2) / c.z + c.x, y: (p.y - h / 2) / c.z + c.y };
}

/** 경계를 칸에 맞춘다. clamp=false 면 확대 한계를 무시(간략판) */
export function fit(b: Bounds, w: number, h: number, pad = 40, clamp = true): Camera {
  const bw = Math.max(1, b.maxX - b.minX);
  const bh = Math.max(1, b.maxY - b.minY);
  const z = Math.max(0.01, Math.min((w - pad * 2) / bw, (h - pad * 2) / bh));
  return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, z: clamp ? clampZoom(z) : z };
}

/** factor 배로 확대·축소(한계로 자른다). at(화면 좌표) 아래 지도 지점은 그대로 */
export function zoomAt(c: Camera, factor: number, at: { x: number; y: number }, w: number, h: number): Camera {
  const z = clampZoom(c.z * factor);
  const before = toWorld(c, at, w, h);
  return { x: before.x - (at.x - w / 2) / z, y: before.y - (at.y - h / 2) / z, z };
}

/** 그리기·자리 계산을 돌릴까 — 화면이 보이고 문서가 숨지 않았을 때만 */
export function shouldRun(s: { pageVisible: boolean; docHidden: boolean }): boolean {
  return s.pageVisible && !s.docHidden;
}

/** 이동할 때 다시 굽지 않게 화면 밖으로 넉넉히 굽는 여유(px) */
export function bakeMargin(w: number, h: number): number {
  return Math.max(w, h) * 0.5;
}
