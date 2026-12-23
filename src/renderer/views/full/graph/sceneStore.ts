// 위키 항해 지도 — 장면 저장소. 메인 화면과 사이드바 간략판이 같은 장면(데이터·자리)을 쓴다.
// 보이는 쪽이 하나라도 있고 문서가 숨지 않았을 때만 60초마다 다시 받는다.
// 다시 받으면 id 로 비교해 새 노트는 이웃 옆에서 솟아나고, 지운 노트는 흐려진 뒤 빠진다. 남은 노트는 자리를 지킨다.
import type { GraphData } from '../../../../shared/graph';
import { makeDecor } from './decor';
import { createSim, type Sim } from './layout';
import { buildMap, diffGraph, type MapModel, type Village } from './mapModel';

export const REFRESH_MS = 60000;
export const FADE_MS = 1200;
export const RISE_MS = 900;

export interface Scene {
  data: GraphData;
  model: MapModel;
  sim: Sim;
  decor: ReturnType<typeof makeDecor>;
  /** 솟아나기 시작한 시각 */
  born: Map<string, number>;
  /** 흐려지는 마을과 시작 시각(모형에서는 이미 빠졌다) */
  fading: Map<string, { village: Village; since: number }>;
  /** 자리가 바뀔 때마다 +1 → 다시 굽기 */
  version: number;
}

export interface SceneStore {
  get(): Scene | null;
  subscribe(fn: () => void): () => void;
  /**
   * 보이는 쪽 하나 늘리기. 돌려준 함수로 줄인다.
   * live:false(간략판)는 처음 한 번만 받고 60초 갱신은 걸지 않는다 — 갱신은 그래프 화면이 보일 때만(설계 §가볍게)
   */
  retain(opts?: { live?: boolean }): () => void;
  setDocHidden(hidden: boolean): void;
  refresh(): Promise<void>;
  /** 자리가 바뀌었다(끌기·계산) — 굽기 다시 */
  bump(): void;
}

export function createSceneStore(o: { fetch: () => Promise<GraphData>; now: () => number; setTimer: (fn: () => void, ms: number) => () => void }): SceneStore {
  let scene: Scene | null = null;
  const subs = new Set<() => void>();
  let liveHolders = 0;
  let hidden = false;
  let cancelTimer: (() => void) | null = null;
  let inflight: Promise<void> | null = null;
  const decor = makeDecor();

  const notify = (): void => {
    for (const f of [...subs]) f();
  };
  const active = (): boolean => liveHolders > 0 && !hidden;

  const arm = (): void => {
    cancelTimer?.();
    cancelTimer = null;
    if (!active()) return;
    cancelTimer = o.setTimer(() => {
      cancelTimer = null;
      void store.refresh().finally(arm);
    }, REFRESH_MS);
  };

  const simInputs = (m: MapModel) => m.villages.map((v) => ({ id: v.id, ...m.homes.get(v.id)! }));

  const apply = (next: GraphData): void => {
    const model = buildMap(next);
    if (!scene) {
      const sim = createSim(simInputs(model), model.simLinks);
      sim.settle();
      scene = { data: next, model, sim, decor, born: new Map(), fading: new Map(), version: 1 };
      return;
    }
    const prev = scene;
    const diff = diffGraph(prev.data, next);
    const now = o.now();
    const { sim } = prev;
    // 남은 노트: 자리는 그대로, 집 자리·끌림만 새 모형으로
    for (const id of diff.kept) {
      const n = sim.nodes.get(id);
      const h = model.homes.get(id);
      if (n && h) Object.assign(n, { home: h.home, pull: h.pull, r: h.r, cluster: h.cluster });
    }
    const adj = new Map<string, string[]>();
    for (const [a, b] of next.links) {
      adj.set(a, [...(adj.get(a) ?? []), b]);
      adj.set(b, [...(adj.get(b) ?? []), a]);
    }
    const degOf = new Map(next.nodes.map((n) => [n.id, n.deg]));
    for (const id of diff.added) {
      const neighbor = (adj.get(id) ?? []).filter((x) => sim.nodes.has(x)).sort((a, b) => (degOf.get(b) ?? 0) - (degOf.get(a) ?? 0) || (a < b ? -1 : 1))[0];
      const h = model.homes.get(id)!;
      sim.addNear(id, h.home, neighbor, { pull: h.pull, r: h.r, cluster: h.cluster });
      prev.born.set(id, now);
    }
    const oldVillages = new Map(prev.model.villages.map((v) => [v.id, v]));
    for (const id of diff.removed) {
      const v = oldVillages.get(id);
      if (!v) continue;
      prev.fading.set(id, { village: v, since: now });
      o.setTimer(() => {
        sim.remove(id);
        scene?.fading.delete(id);
        if (scene) scene.version++;
        notify();
      }, FADE_MS);
    }
    const alive = new Set(sim.nodes.keys());
    sim.links = model.simLinks.filter(([a, b]) => alive.has(a) && alive.has(b));
    if (diff.added.length || diff.removed.length) sim.wake();
    scene = { ...prev, data: next, model, version: prev.version + 1 };
  };

  const store: SceneStore = {
    get: () => scene,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    retain(opts) {
      const live = opts?.live !== false;
      if (live) liveHolders++;
      if (!scene && !inflight) void store.refresh();
      arm();
      let done = false;
      return () => {
        if (done) return;
        done = true;
        if (live) liveHolders--;
        arm();
      };
    },
    setDocHidden(h) {
      if (hidden === h) return;
      hidden = h;
      arm();
    },
    refresh() {
      if (inflight) return inflight;
      inflight = (async () => {
        try {
          apply(await o.fetch());
          notify();
        } catch {
          // 이전 장면을 지킨다
        } finally {
          inflight = null;
        }
      })();
      return inflight;
    },
    bump() {
      if (scene) scene.version++;
    },
  };
  return store;
}

let shared: SceneStore | null = null;

/** window.radar 로 만든 하나뿐인 저장소 */
export function sceneStore(): SceneStore {
  if (!shared) {
    shared = createSceneStore({
      fetch: async () => {
        const get = window.radar.getGraph;
        if (!get) return { groups: [], nodes: [], links: [] };
        return get();
      },
      now: () => performance.now(),
      setTimer: (fn, ms) => {
        const t = window.setTimeout(fn, ms);
        return () => window.clearTimeout(t);
      },
    });
    document.addEventListener('visibilitychange', () => shared?.setDocHidden(document.hidden));
    shared.setDocHidden(document.hidden);
  }
  return shared;
}
