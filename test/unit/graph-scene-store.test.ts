// 위키 항해 지도 — 장면 저장소(받기 · 60초 갱신 · 솟아남/흐려짐 · 보일 때만).
import { describe, expect, it } from 'vitest';
import type { GraphData, GraphNode } from '../../src/shared/graph';
import { FADE_MS, REFRESH_MS, createSceneStore } from '../../src/renderer/views/full/graph/sceneStore';

const N = (id: string, over: Partial<GraphNode> = {}): GraphNode => ({ id, label: id, vault: 'work', kind: 'note', group: -1, deg: 1, born: 1, ...over });
const data = (ids: string[]): GraphData => ({ groups: [], nodes: ids.map((id) => N(id)), links: ids.slice(1).map((id) => [ids[0], id].sort() as [string, string]) });

function harness(responses: (GraphData | Error)[]) {
  let t = 0;
  const timers: { fn: () => void; at: number; live: boolean }[] = [];
  const store = createSceneStore({
    fetch: async () => {
      const r = responses.length > 1 ? responses.shift()! : responses[0];
      if (r instanceof Error) throw r;
      return r;
    },
    now: () => t,
    setTimer: (fn, ms) => {
      const rec = { fn, at: t + ms, live: true };
      timers.push(rec);
      return () => {
        rec.live = false;
      };
    },
  });
  const advance = async (ms: number) => {
    t += ms;
    for (const r of timers.filter((x) => x.live && x.at <= t)) {
      r.live = false;
      r.fn();
    }
    await new Promise((res) => setTimeout(res, 0));
  };
  const pending = () => timers.filter((x) => x.live).map((x) => x.at - t);
  return { store, advance, pending };
}

describe('sceneStore', () => {
  it('첫 데이터는 자리를 다 잡은 뒤 내놓는다', async () => {
    const { store } = harness([data(['a', 'b', 'c'])]);
    await store.refresh();
    const s = store.get()!;
    expect(s.sim.awake).toBe(false);
    expect(s.model.villages).toHaveLength(3);
  });

  it('새 노트는 솟아나고 지운 노트는 흐려진 뒤 빠진다, 남은 노트는 자리를 지킨다', async () => {
    const { store, advance } = harness([data(['a', 'b', 'c']), data(['a', 'b', 'd'])]);
    await store.refresh();
    const before = { ...store.get()!.sim.nodes.get('b')! };
    await store.refresh();
    const s = store.get()!;
    expect(s.born.has('d')).toBe(true);
    expect(s.fading.has('c')).toBe(true);
    expect(s.sim.nodes.has('c')).toBe(true);
    const b = s.sim.nodes.get('b')!;
    expect([b.x, b.y]).toEqual([before.x, before.y]);
    await advance(FADE_MS);
    expect(store.get()!.sim.nodes.has('c')).toBe(false);
    expect(store.get()!.fading.has('c')).toBe(false);
  });

  it('보이는 쪽이 있고 문서가 안 숨었을 때만 60초 타이머', async () => {
    const { store, pending } = harness([data(['a'])]);
    expect(REFRESH_MS).toBe(60000);
    const release = store.retain();
    await new Promise((r) => setTimeout(r, 0));
    expect(pending()).toContain(REFRESH_MS);
    store.setDocHidden(true);
    expect(pending()).toEqual([]);
    store.setDocHidden(false);
    expect(pending()).toContain(REFRESH_MS);
    release();
    expect(pending()).toEqual([]);
  });

  it('간략판(live:false)은 처음 한 번만 받고 60초 타이머를 걸지 않는다', async () => {
    const { store, pending } = harness([data(['a'])]);
    const release = store.retain({ live: false });
    await new Promise((r) => setTimeout(r, 0));
    expect(store.get()).not.toBeNull();
    expect(pending()).toEqual([]);
    const main = store.retain();
    expect(pending()).toContain(REFRESH_MS);
    main();
    expect(pending()).toEqual([]);
    release();
  });

  it('60초마다 다시 받는다', async () => {
    const { store, advance } = harness([data(['a']), data(['a', 'b'])]);
    const release = store.retain();
    await advance(0);
    expect(store.get()!.model.villages).toHaveLength(1);
    await advance(REFRESH_MS);
    expect(store.get()!.model.villages).toHaveLength(2);
    release();
  });

  it('받기가 실패하면 이전 장면을 지킨다', async () => {
    const { store } = harness([data(['a', 'b']), new Error('x')]);
    await store.refresh();
    const s1 = store.get();
    await store.refresh();
    expect(store.get()).toBe(s1);
  });

  it('구독자에게 알린다', async () => {
    const { store } = harness([data(['a'])]);
    let n = 0;
    const off = store.subscribe(() => n++);
    await store.refresh();
    expect(n).toBeGreaterThan(0);
    off();
  });
});
