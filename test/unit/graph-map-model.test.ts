// 위키 항해 지도 — 지도 모형(대륙·건물·깃발·뱃길) · 타임랩스 순서 · 비교 · 꾸밈.
import { describe, expect, it } from 'vitest';
import type { GraphData, GraphNode } from '../../src/shared/graph';
import { LAPSE_MS, PERSONAL_CENTER, buildMap, inView, diffGraph, lapseOrder } from '../../src/renderer/views/full/graph/mapModel';
import { makeDecor } from '../../src/renderer/views/full/graph/decor';

const N = (id: string, over: Partial<GraphNode> = {}): GraphNode => ({ id, label: id, vault: 'work', kind: 'note', group: -1, deg: 0, ...over });
const T = (id: string, vault: GraphNode['vault'] = 'work'): GraphNode => ({ id, label: id, vault, kind: 'tag', group: -1, deg: 0 });

/** links 로 deg 를 채운다(노트끼리만) */
function graph(nodes: GraphNode[], links: [string, string][], groups: GraphData['groups'] = []): GraphData {
  const kind = new Map(nodes.map((n) => [n.id, n.kind]));
  const deg = new Map<string, number>();
  for (const [a, b] of links) {
    if (kind.get(a) === 'note' && kind.get(b) === 'note') {
      deg.set(a, (deg.get(a) ?? 0) + 1);
      deg.set(b, (deg.get(b) ?? 0) + 1);
    }
  }
  return { groups, nodes: nodes.map((n) => ({ ...n, deg: n.kind === 'note' ? deg.get(n.id) ?? 0 : n.deg })), links };
}
const G = (name: string, vault: 'work' | 'personal' = 'work') => ({ name, color: '#aa0000', vault });

/** 대륙 A(a1~a5) · 대륙 B(b1,b2) · 업무 섬 l1~l6 · 개인 p1~p3 */
function sample(): GraphData {
  const nodes = [
    ...['a1', 'a2', 'a3', 'a4', 'a5'].map((id) => N(id, { group: 0, born: 100 })),
    ...['b1', 'b2'].map((id) => N(id, { group: 1, born: 50 })),
    ...['l1', 'l2', 'l3', 'l4', 'l5', 'l6'].map((id, i) => N(id, { born: i === 5 ? undefined : 10 + i })),
    ...['p1', 'p2', 'p3'].map((id) => N(id, { vault: 'personal', born: 5 })),
    T('t-a'),
    T('t-none'),
  ];
  const links: [string, string][] = [
    // a1 수도(차수 최다), a2 는 차수 4(테마), a5 는 2(오두막)
    ['a1', 'a2'], ['a1', 'a3'], ['a1', 'a4'], ['a1', 'a5'], ['a2', 'a3'], ['a2', 'a4'],
    // 대륙 A↔B 링크 여러 개 → 뱃길 한 줄
    ['a1', 'b1'], ['a2', 'b1'], ['a3', 'b2'], ['a4', 'b2'], ['a5', 'b1'],
    // 섬: l1(4) l2(4) l3(3) 등대(l3·l4 동률은 id 순) · l4(3) 초가 · l5(0) 야자
    ['l1', 'l2'], ['l1', 'l3'], ['l1', 'l4'], ['l1', 'b2'],
    ['l2', 'l3'], ['l2', 'l4'], ['l2', 'a3'],
    ['l3', 'a4'],
    ['l4', 'b1'],
    // 개인: p1 최다
    ['p1', 'p2'], ['p1', 'p3'],
    // 태그: t-a 는 A 3 · B 1 · 섬 1, t-none 은 섬만
    ['a1', 't-a'], ['a2', 't-a'], ['a3', 't-a'], ['b1', 't-a'], ['l5', 't-a'],
    ['l5', 't-none'],
  ];
  return graph(nodes, links, [G('A'), G('B')]);
}

const kindOf = (m: ReturnType<typeof buildMap>, id: string) => m.villages.find((v) => v.id === id)!.kind;

describe('buildMap', () => {
  it('같은 입력이면 같은 모형', () => {
    const plain = (m: ReturnType<typeof buildMap>) => JSON.stringify({ ...m, homes: [...m.homes.entries()] });
    expect(plain(buildMap(sample()))).toBe(plain(buildMap(sample())));
  });

  it('대륙: 수도는 성, 차수 3 이상 테마, 나머지 오두막', () => {
    const m = buildMap(sample());
    expect(m.continents.map((c) => c.name)).toEqual(['A', 'B']);
    expect(m.continents[0].capital).toBe('a1');
    expect(kindOf(m, 'a1')).toBe('castle');
    expect(kindOf(m, 'a2')).toBe('theme');
    expect(kindOf(m, 'a5')).toBe('hut');
  });

  it('업무 섬: 상위 3 등대, 차수 3 이상 초가, 나머지 야자', () => {
    const m = buildMap(sample());
    expect(['l1', 'l2', 'l3'].map((id) => kindOf(m, id))).toEqual(['lighthouse', 'lighthouse', 'lighthouse']);
    expect(kindOf(m, 'l4')).toBe('cottage');
    expect(kindOf(m, 'l5')).toBe('palm');
  });

  it('개인: 최다는 성, 나머지 버섯집', () => {
    const m = buildMap(sample());
    expect(kindOf(m, 'p1')).toBe('castle');
    expect(kindOf(m, 'p2')).toBe('mushroom');
  });

  it('뱃길: 대륙 짝마다 한 줄, 등대 링크·같은 대륙 링크 없음, 섬은 가장 굵은 한 줄', () => {
    const m = buildMap(sample());
    const key = (r: { a: string; b: string }) => [r.a, r.b].sort().join('-');
    const keys = m.routes.map(key);
    const ab = m.routes.filter((r) => {
      const s = new Set([r.a, r.b].map((x) => x[0]));
      return s.has('a') && s.has('b');
    });
    expect(ab).toHaveLength(1);
    expect(keys.some((k) => /l[123]/.test(k))).toBe(false);
    expect(keys.some((k) => k === 'a1-a2')).toBe(false);
    // l4 의 링크: l1(등대 — 제외) · l2(등대 — 제외) · b1 → b1 한 줄
    expect(keys.filter((k) => k.includes('l4'))).toEqual(['b1-l4']);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('깃발: 단 노트가 가장 많은 대륙, 대륙이 없으면 깃발 없음', () => {
    const m = buildMap(sample());
    expect(m.flags).toHaveLength(1);
    expect(m.flags[0]).toMatchObject({ tag: 't-a', continent: 0, color: '#aa0000', born: 10 + 4 });
  });

  it('그룹 9개면 9번째는 다시 첫 지형', () => {
    const groups = Array.from({ length: 9 }, (_, i) => G(`g${i}`));
    const m = buildMap(graph(groups.map((_, i) => N(`n${i}`, { group: i })), [], groups));
    expect(m.continents.map((c) => c.biome)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0]);
  });

  it('빈 데이터면 빈 모형', () => {
    const m = buildMap({ groups: [], nodes: [], links: [] });
    expect(m.continents).toEqual([]);
    expect(m.villages).toEqual([]);
    expect(m.routes).toEqual([]);
  });

  it('자리 계산용 링크는 같은 무리 안만, 모든 마을에 집 자리가 있다', () => {
    const m = buildMap(sample());
    expect(m.simLinks.some(([a, b]) => a[0] !== b[0])).toBe(false);
    for (const v of m.villages) expect(m.homes.has(v.id)).toBe(true);
  });

  it('업무 위키 개인 쪽 노트·그룹은 개인의 바다 둘레에 모이고, 개인 쪽 대륙은 개인 성과 연보라 뱃길로 이어진다', () => {
    const d = graph(
      [
        N('h1', { group: 0, side: 'personal' }),
        N('h2', { group: 0, side: 'personal' }),
        N('w1', { group: 1 }),
        N('w2', { group: 1 }),
        N('x1', { side: 'personal' }),
        N('p1', { vault: 'personal' }),
        N('p2', { vault: 'personal' }),
      ],
      [['h1', 'h2'], ['w1', 'w2'], ['p1', 'p2']],
      [G('허니'), G('업무')],
    );
    const m = buildMap(d);
    const near = (id: string) => {
      const h = m.homes.get(id)!.home;
      return Math.hypot(h.x - PERSONAL_CENTER.x, h.y - PERSONAL_CENTER.y);
    };
    expect(m.continents.find((c) => c.name === '허니')!.side).toBe('personal');
    expect(m.continents.find((c) => c.name === '업무')!.side).toBe('work');
    expect(near('h1')).toBeLessThan(260);
    expect(near('x1')).toBeLessThan(260);
    expect(near('w1')).toBeGreaterThan(300);
    expect(m.villages.find((v) => v.id === 'x1')!.side).toBe('personal');
    expect(m.villages.find((v) => v.id === 'w1')!.side).toBe('work');
    // 개인 성(p1 또는 p2) ↔ 허니 수도만(작은 섬은 석호로 묶는다)
    const bonds = m.routes.filter((r) => r.bond);
    const castle = m.villages.find((v) => v.vault === 'personal' && v.kind === 'castle')!.id;
    const ends = bonds.map((r) => (r.a === castle ? r.b : r.a)).sort();
    expect(bonds.every((r) => r.a === castle || r.b === castle)).toBe(true);
    expect(ends).toEqual(['h1']);
    // 같은 짝에 일반 뱃길이 겹치지 않는다
    expect(m.routes.filter((r) => !r.bond).some((r) => [r.a, r.b].includes(castle) && (['h1', 'x1'].includes(r.a) || ['h1', 'x1'].includes(r.b)))).toBe(false);
  });
});

describe('inView', () => {
  it('전체는 다, 업무·개인은 그쪽 마을만', () => {
    expect(inView({ side: 'work' }, 'all')).toBe(true);
    expect(inView({ side: 'personal' }, 'all')).toBe(true);
    expect(inView({ side: 'work' }, 'work')).toBe(true);
    expect(inView({ side: 'personal' }, 'work')).toBe(false);
    expect(inView({ side: 'personal' }, 'personal')).toBe(true);
    expect(inView({ side: 'work' }, 'personal')).toBe(false);
  });
});

describe('lapseOrder', () => {
  it('만든 순서, 없는 것은 끝, 30초에 끝난다', () => {
    const o = lapseOrder(buildMap(sample()));
    expect(o[0].at).toBe(0);
    expect(o[o.length - 1].at).toBe(LAPSE_MS);
    expect(LAPSE_MS).toBe(30000);
    expect(o[o.length - 1].id).toBe('l6');
    expect(o.slice(0, 3).map((x) => x.id)).toEqual(['p1', 'p2', 'p3']);
    expect(o[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('하나면 0', () => {
    expect(lapseOrder(buildMap(graph([N('x', { born: 1 })], [])))).toEqual([{ id: 'x', at: 0, date: expect.any(String) }]);
  });
});

describe('diffGraph', () => {
  it('노트만 비교한다', () => {
    const a = graph([N('x'), N('y'), T('t1')], []);
    const b = graph([N('y'), N('z'), T('t2')], []);
    expect(diffGraph(a, b)).toEqual({ added: ['z'], removed: ['x'], kept: ['y'] });
  });
});

describe('makeDecor', () => {
  it('섬 22 · 배 10, 늘 같다', () => {
    const d = makeDecor();
    expect(d.islets).toHaveLength(22);
    expect(d.boats).toHaveLength(10);
    expect(makeDecor()).toEqual(d);
    for (const b of d.boats) expect(b.from).not.toBe(b.to);
  });
});
