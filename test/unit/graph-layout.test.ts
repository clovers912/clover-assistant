// 위키 항해 지도 — 결정적 자리 계산.
import { describe, expect, it } from 'vitest';
import { hash01, mulberry32 } from '../../src/renderer/views/full/graph/hash';
import { createSim } from '../../src/renderer/views/full/graph/layout';

type In = { id: string; home: { x: number; y: number }; pull: number; r: number };
function sample(n: number): { nodes: In[]; links: [string, string][] } {
  const nodes: In[] = Array.from({ length: n }, (_, i) => ({ id: `n${i}`, home: { x: (i % 5) * 200, y: Math.floor(i / 5) * 40 }, pull: 0.05, r: 10 }));
  const links: [string, string][] = [];
  for (let i = 1; i < n; i++) links.push([`n${Math.floor(i / 3)}`, `n${i}`]);
  return { nodes, links };
}
const coords = (sim: ReturnType<typeof createSim>) =>
  [...sim.nodes.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map((n) => [n.id, n.x, n.y]);

describe('hash', () => {
  it('hash01 은 [0,1) 이고 같은 입력이면 같다', () => {
    expect(hash01('a')).toBe(hash01('a'));
    expect(hash01('a')).not.toBe(hash01('b'));
    for (const s of ['', 'x', '한글', 'w:abc']) {
      expect(hash01(s)).toBeGreaterThanOrEqual(0);
      expect(hash01(s)).toBeLessThan(1);
    }
  });
  it('mulberry32 는 씨앗이 같으면 같은 수열', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('createSim', () => {
  it('같은 입력이면 같은 자리, 입력 순서를 섞어도 같다', () => {
    const { nodes, links } = sample(40);
    const s1 = createSim(nodes, links);
    s1.settle();
    const s2 = createSim([...nodes].reverse(), [...links].reverse());
    s2.settle();
    expect(coords(s1)).toEqual(coords(s2));
  });
  it('600걸음 안에 잠든다', () => {
    const { nodes, links } = sample(60);
    const s = createSim(nodes, links);
    s.settle(600);
    expect(s.awake).toBe(false);
  });
  it('노드 1,000개 정착이 2초 안', () => {
    const { nodes, links } = sample(1000);
    const t = performance.now();
    createSim(nodes, links).settle();
    expect(performance.now() - t).toBeLessThan(2000);
  });
  it('wake 하면 다시 깨어난다', () => {
    const s = createSim(sample(10).nodes, sample(10).links);
    s.settle();
    s.wake();
    expect(s.awake).toBe(true);
  });
  it('addNear 는 이웃 40 안에 놓고 깨운다', () => {
    const { nodes, links } = sample(10);
    const s = createSim(nodes, links);
    s.settle();
    s.addNear('new', { x: 0, y: 0 }, 'n3');
    const a = s.nodes.get('new')!;
    const b = s.nodes.get('n3')!;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(40);
    expect(s.awake).toBe(true);
  });
  it('remove 하면 링크에서도 빠진다', () => {
    const { nodes, links } = sample(10);
    const s = createSim(nodes, links);
    s.remove('n1');
    expect(s.nodes.has('n1')).toBe(false);
    expect(s.links.some(([a, b]) => a === 'n1' || b === 'n1')).toBe(false);
    s.settle();
  });
  it('pinned 노드는 움직이지 않는다', () => {
    const { nodes, links } = sample(10);
    const s = createSim(nodes, links);
    const n = s.nodes.get('n0')!;
    n.pinned = true;
    n.x = 999;
    n.y = 999;
    s.wake();
    for (let i = 0; i < 20; i++) s.step();
    expect([n.x, n.y]).toEqual([999, 999]);
  });
});
