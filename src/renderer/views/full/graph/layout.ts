// 위키 항해 지도 — 자리 계산(집 자리 끌림 + 링크 용수철 + 밀어내기). 결정적이다:
// 처음 자리는 id 해시, 처리 순서는 id 정렬. 다 자리 잡으면 잠들고(awake=false) 끌기·새 노트에 깬다.
import { hash01 } from './hash';

export interface SimNode {
  id: string;
  home: { x: number; y: number };
  pull: number;
  r: number;
  /** 같은 무리(대륙·섬) 표시 — 다른 무리끼리는 더 세게·멀리 밀어낸다 */
  cluster: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 끌고 있는 노드 — 계산이 움직이지 않는다 */
  pinned?: boolean;
}

export interface SimInput {
  id: string;
  home: { x: number; y: number };
  pull: number;
  r: number;
  cluster?: string;
}

export interface Sim {
  nodes: Map<string, SimNode>;
  links: [string, string][];
  /** 한 걸음. 움직임 합을 돌려준다 */
  step(): number;
  settle(maxIter?: number): void;
  awake: boolean;
  wake(): void;
  addNear(id: string, home: { x: number; y: number }, neighbor?: string, extra?: { pull?: number; r?: number; cluster?: string }): void;
  remove(id: string): void;
}

/** 노드당 평균 움직임이 이 밑이면 잠든다 */
export const SETTLE_EPS = 0.05;
const DAMP = 0.85;
const SPRING_LEN = 60;
const SPRING_K = 0.01;
const CELL = 180;
const SAME_RANGE2 = 75 * 75;
const OTHER_RANGE2 = 170 * 170;

const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function createSim(input: SimInput[], links: [string, string][]): Sim {
  const nodes = new Map<string, SimNode>();
  const make = (n: SimInput, x: number, y: number): SimNode => ({
    id: n.id,
    home: { ...n.home },
    pull: n.pull,
    r: n.r,
    cluster: n.cluster ?? '',
    x,
    y,
    vx: 0,
    vy: 0,
  });
  for (const n of [...input].sort(byId)) {
    nodes.set(n.id, make(n, n.home.x + (hash01(n.id) - 0.5) * 120, n.home.y + (hash01(`${n.id}y`) - 0.5) * 120));
  }
  const sortLinks = (ls: [string, string][]): [string, string][] =>
    ls
      .map(([a, b]): [string, string] => (a < b ? [a, b] : [b, a]))
      .sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : 0));

  const sim: Sim = {
    nodes,
    links: sortLinks(links.filter(([a, b]) => nodes.has(a) && nodes.has(b))),
    awake: true,
    step() {
      const list = [...nodes.values()];
      // 밀어내기 — 격자 버킷으로 가까운 것끼리만
      const grid = new Map<string, SimNode[]>();
      for (const n of list) {
        const k = `${Math.floor(n.x / CELL)},${Math.floor(n.y / CELL)}`;
        const cell = grid.get(k);
        if (cell) cell.push(n);
        else grid.set(k, [n]);
      }
      for (const a of list) {
        const cx = Math.floor(a.x / CELL);
        const cy = Math.floor(a.y / CELL);
        for (let gx = cx - 1; gx <= cx + 1; gx++) {
          for (let gy = cy - 1; gy <= cy + 1; gy++) {
            const cell = grid.get(`${gx},${gy}`);
            if (!cell) continue;
            for (const b of cell) {
              if (b.id <= a.id) continue;
              const dx = a.x - b.x;
              const dy = a.y - b.y;
              const d2 = dx * dx + dy * dy + 0.01;
              const same = a.cluster === b.cluster;
              const range2 = same ? SAME_RANGE2 : OTHER_RANGE2;
              if (d2 > range2) continue;
              // 경계에서 힘이 0 으로 부드럽게 줄게(끊기면 경계에서 떨며 잠들지 못한다)
              const taper = 1 - d2 / range2;
              const f = ((same ? 140 : 600) / d2) * taper * taper;
              a.vx += dx * f;
              a.vy += dy * f;
              b.vx -= dx * f;
              b.vy -= dy * f;
            }
          }
        }
      }
      for (const [ia, ib] of sim.links) {
        const a = nodes.get(ia)!;
        const b = nodes.get(ib)!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = ((d - SPRING_LEN) * SPRING_K) / d;
        a.vx += dx * f;
        a.vy += dy * f;
        b.vx -= dx * f;
        b.vy -= dy * f;
      }
      let moved = 0;
      for (const n of list) {
        if (n.pinned) {
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx += (n.home.x - n.x) * n.pull;
        n.vy += (n.home.y - n.y) * n.pull;
        n.vx *= DAMP;
        n.vy *= DAMP;
        n.x += n.vx;
        n.y += n.vy;
        moved += Math.abs(n.vx) + Math.abs(n.vy);
      }
      if (list.length === 0 || moved / list.length < SETTLE_EPS) sim.awake = false;
      return moved;
    },
    settle(maxIter = 600) {
      sim.awake = true;
      for (let i = 0; i < maxIter && sim.awake; i++) sim.step();
    },
    wake() {
      sim.awake = true;
    },
    addNear(id, home, neighbor, extra = {}) {
      const nb = neighbor ? nodes.get(neighbor) : undefined;
      const base = nb ?? { x: home.x, y: home.y };
      const ang = hash01(id) * Math.PI * 2;
      const n = make(
        { id, home, pull: extra.pull ?? 0.04, r: extra.r ?? 10, cluster: extra.cluster },
        base.x + Math.cos(ang) * 30,
        base.y + Math.sin(ang) * 30,
      );
      // 정렬 순서 유지(결정적)
      const all = [...nodes.values(), n].sort(byId);
      nodes.clear();
      for (const x of all) nodes.set(x.id, x);
      sim.awake = true;
    },
    remove(id) {
      nodes.delete(id);
      sim.links = sim.links.filter(([a, b]) => a !== id && b !== id);
      sim.awake = true;
    },
  };
  return sim;
}
