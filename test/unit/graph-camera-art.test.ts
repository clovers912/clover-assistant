// 위키 항해 지도 — 카메라(좌표·맞춤·확대 한계·실행 여부) · 그림 목록.
import { describe, expect, it } from 'vitest';
import { ZOOM_MAX, ZOOM_MIN, bakeMargin, fit, shouldRun, toScreen, toWorld, zoomAt } from '../../src/renderer/views/full/graph/camera';
import * as art from '../../src/renderer/views/full/graph/mapArt';

describe('camera', () => {
  const cam = { x: 30, y: -20, z: 1.3 };
  it('화면 ↔ 지도 왕복', () => {
    const p = { x: 123, y: -45 };
    const back = toWorld(cam, toScreen(cam, p, 800, 600), 800, 600);
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
  });
  it('확대는 0.35~2.5 로 자르고 커서 아래 지점을 고정', () => {
    expect(ZOOM_MIN).toBe(0.35);
    expect(ZOOM_MAX).toBe(2.5);
    const at = { x: 100, y: 200 };
    const before = toWorld(cam, at, 800, 600);
    const z2 = zoomAt(cam, 1.5, at, 800, 600);
    const after = toWorld(z2, at, 800, 600);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(zoomAt(cam, 100, at, 800, 600).z).toBe(2.5);
    expect(zoomAt(cam, 0.001, at, 800, 600).z).toBe(0.35);
  });
  it('fit 은 경계를 화면 안에 넣는다', () => {
    const b = { minX: -500, minY: -300, maxX: 900, maxY: 400 };
    const c = fit(b, 800, 600, 20);
    for (const p of [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }]) {
      const s = toScreen(c, p, 800, 600);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(800);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeLessThanOrEqual(600);
    }
  });
  it('fit 은 빈 경계·아주 작은 칸에서도 숫자를 낸다', () => {
    const c = fit({ minX: 0, minY: 0, maxX: 0, maxY: 0 }, 10, 10);
    expect(Number.isFinite(c.z)).toBe(true);
    expect(fit({ minX: -5000, minY: -5000, maxX: 5000, maxY: 5000 }, 160, 120, 0, false).z).toBeLessThan(0.35);
  });
  it('보이고 문서가 안 숨었을 때만 돈다', () => {
    expect(shouldRun({ pageVisible: true, docHidden: false })).toBe(true);
    expect(shouldRun({ pageVisible: false, docHidden: false })).toBe(false);
    expect(shouldRun({ pageVisible: true, docHidden: true })).toBe(false);
  });
  it('굽기 여유는 화면 긴 변의 절반', () => {
    expect(bakeMargin(800, 600)).toBe(400);
  });
});

describe('mapArt', () => {
  it('건물 8가지 · 지형 8가지 · 색', () => {
    expect(art.THEMES).toHaveLength(8);
    expect(art.BIOME).toEqual(['#f5cbd6', '#ecd88f', '#86c07d', '#b4dcc6', '#f2d29b', '#c3e294', '#c2cbb2', '#a9d690']);
    expect(art.PERSONAL_LAND).toBe('#d2c2f2');
    expect(art.SAND).toBe('#fbefc9');
  });
  it('모든 그림이 32×32 SVG 이고 색을 받는다', () => {
    const colored = [...art.THEMES, art.CASTLE, art.HOUSE, art.FLAG, art.COTTAGE, art.MUSH];
    for (const f of colored) {
      const s = f('#123456');
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).toContain('viewBox="0 0 32 32"');
    }
    expect(art.FLAG('#123456')).toContain('#123456');
    for (const s of [art.HUT, art.LIGHT, art.BOAT, art.SHIP, art.ROW, art.PALM, art.COMPASS]) {
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).toContain('viewBox="0 0 32 32"');
    }
  });
  it('shade 는 밝기를 곱한다', () => {
    expect(art.shade('#808080', 0.5)).toBe('#404040');
    expect(art.shade('#ffffff', 2)).toBe('#ffffff');
  });
});
