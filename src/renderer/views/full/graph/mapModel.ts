// 위키 항해 지도 — GraphData → 지도 모형(대륙·마을 건물·깃발·뱃길·집 자리) · 타임랩스 순서 · 새 데이터 비교.
// 순수 모듈(그리기 없음). 설계 docs/superpowers/specs/2026-12-23-wiki-graph-design.md §지도
import type { GraphData, GraphNode, GraphVault } from '../../../../shared/graph';
import { hash01 } from './hash';

export type Side = 'work' | 'personal';

/** 지도 보기 — 전체 · 업무만 · 개인만 */
export type MapView = 'all' | Side;

export const inView = (v: { side: Side }, view: MapView): boolean => view === 'all' || v.side === view;

export type BuildingKind = 'castle' | 'theme' | 'hut' | 'lighthouse' | 'cottage' | 'palm' | 'mushroom';

export interface Continent {
  group: number;
  name: string;
  color: string;
  vault: GraphVault;
  /** 지도에서 어느 바다 쪽인가 — 멤버 과반이 개인 쪽이면 personal */
  side: Side;
  /** 0..7 — 그 볼트의 그룹 순서 % 8 */
  biome: number;
  capital: string | null;
  members: string[];
  home: { x: number; y: number };
}

export interface Village {
  id: string;
  label: string;
  vault: GraphVault;
  side: Side;
  /** continents 인덱스, -1 = 대륙 밖 */
  continent: number;
  kind: BuildingKind;
  deg: number;
  born?: number;
}

export interface Flag {
  tag: string;
  continent: number;
  color: string;
  born?: number;
}

export interface Route {
  a: string;
  b: string;
  /** 개인 쪽 섬 ↔ 개인 성(링크가 아니라 같은 편 표시, 연보라) */
  bond?: true;
}

export interface HomeSpec {
  home: { x: number; y: number };
  pull: number;
  r: number;
  /** 같은 무리 — 자리 계산이 다른 무리끼리 더 멀리 민다 */
  cluster: string;
}

export interface MapModel {
  continents: Continent[];
  villages: Village[];
  flags: Flag[];
  routes: Route[];
  /** 자리 계산에 쓰는 링크(같은 무리 안만) */
  simLinks: [string, string][];
  homes: Map<string, HomeSpec>;
}

export const LAPSE_MS = 30000;
export const LIGHTHOUSE_COUNT = 3;
/** 개인의 바다 가운데(업무 대륙 타원 동쪽) */
export const PERSONAL_CENTER = { x: 660, y: 40 };
const ELLIPSE = { rx: 300, ry: 210 };

/** 개인 쪽인가 — 개인 볼트 노트 또는 업무 위키 「개인」 폴더 노트 */
const isPersonal = (n: GraphNode): boolean => n.vault === 'personal' || n.side === 'personal';

const rank = (a: GraphNode, b: GraphNode): number => b.deg - a.deg || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const nodeRadius = (deg: number): number => 6 + Math.sqrt(deg) * 3.2;

export function buildMap(d: GraphData): MapModel {
  const notes = d.nodes.filter((n) => n.kind === 'note');
  const byId = new Map(d.nodes.map((n) => [n.id, n]));

  // 대륙 — 멤버가 있는 그룹만, 그룹 순서대로
  const continents: Continent[] = [];
  const contOfGroup = new Map<number, number>();
  const vaultOrder: Record<GraphVault, number> = { work: 0, personal: 0 };
  d.groups.forEach((g, gi) => {
    const order = vaultOrder[g.vault]++;
    const members = notes.filter((n) => n.group === gi).sort(rank);
    if (members.length === 0) return;
    contOfGroup.set(gi, continents.length);
    const side: Side = members.filter(isPersonal).length * 2 > members.length ? 'personal' : 'work';
    continents.push({ group: gi, name: g.name, color: g.color, vault: g.vault, side, biome: order % 8, capital: members[0].id, members: members.map((m) => m.id), home: { x: 0, y: 0 } });
  });
  const workConts = continents.filter((c) => c.side === 'work');
  const persConts = continents.filter((c) => c.side === 'personal');
  workConts.forEach((c, i) => {
    const a = (i / Math.max(1, workConts.length)) * Math.PI * 2;
    c.home = { x: Math.cos(a) * ELLIPSE.rx, y: Math.sin(a) * ELLIPSE.ry };
  });
  persConts.forEach((c, i) => {
    const a = (i / Math.max(1, persConts.length)) * Math.PI * 2 + 0.6;
    c.home = { x: PERSONAL_CENTER.x + Math.cos(a) * 150, y: PERSONAL_CENTER.y + Math.sin(a) * 150 };
  });

  const contOf = (n: GraphNode): number => (n.group >= 0 ? contOfGroup.get(n.group) ?? -1 : -1);
  const looseWork = notes.filter((n) => n.vault === 'work' && !isPersonal(n) && contOf(n) < 0).sort(rank);
  const loosePers = notes.filter((n) => n.vault === 'personal' && contOf(n) < 0).sort(rank);
  const lighthouse = new Set(looseWork.slice(0, LIGHTHOUSE_COUNT).map((n) => n.id));
  const persCastle = loosePers[0]?.id;

  const villages: Village[] = [];
  const homes = new Map<string, HomeSpec>();
  const cluster = new Map<string, string>();
  for (const n of [...notes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const ci = contOf(n);
    let kind: BuildingKind;
    let spec: HomeSpec;
    const r = nodeRadius(n.deg);
    if (ci >= 0) {
      const c = continents[ci];
      kind = c.capital === n.id ? 'castle' : n.deg >= 3 ? 'theme' : 'hut';
      spec = { home: c.home, pull: 0.06, r, cluster: `c${ci}` };
    } else if (n.vault === 'work' && n.side === 'personal') {
      // 업무 위키 「개인」 폴더의 섬 — 개인의 바다 둘레
      kind = n.deg >= 3 ? 'cottage' : 'palm';
      const a = hash01(n.id) * Math.PI * 2;
      const rr = 110 + hash01(`${n.id}r`) * 120;
      spec = { home: { x: PERSONAL_CENTER.x + Math.cos(a) * rr, y: PERSONAL_CENTER.y + Math.sin(a) * rr * 0.8 }, pull: 0.03, r, cluster: `i:${n.id}` };
    } else if (n.vault === 'work') {
      if (lighthouse.has(n.id)) {
        kind = 'lighthouse';
        spec = { home: { x: 0, y: 0 }, pull: 0.08, r, cluster: 'hub' };
      } else {
        kind = n.deg >= 3 ? 'cottage' : 'palm';
        const a = hash01(n.id) * Math.PI * 2;
        const rr = 170 + hash01(`${n.id}r`) * 260;
        spec = { home: { x: Math.cos(a) * rr * 1.25, y: Math.sin(a) * rr * 0.85 }, pull: 0.03, r, cluster: `i:${n.id}` };
      }
    } else {
      kind = n.id === persCastle ? 'castle' : 'mushroom';
      spec = { home: PERSONAL_CENTER, pull: 0.02, r, cluster: 'p' };
    }
    const side: Side = ci >= 0 ? continents[ci].side : isPersonal(n) ? 'personal' : 'work';
    villages.push({ id: n.id, label: n.label, vault: n.vault, side, continent: ci, kind, deg: n.deg, born: n.born });
    homes.set(n.id, spec);
    cluster.set(n.id, spec.cluster);
  }

  const noteLinks = d.links.filter(([a, b]) => byId.get(a)?.kind === 'note' && byId.get(b)?.kind === 'note');
  const simLinks = noteLinks.filter(([a, b]) => cluster.get(a) === cluster.get(b));

  // 뱃길 — 영역 = 대륙 또는 섬 자신. 등대·같은 영역 링크는 그리지 않는다
  const village = new Map(villages.map((v) => [v.id, v]));
  const region = (v: Village): string => (v.continent >= 0 ? `c${v.continent}` : `i:${v.id}`);
  const degOf = (id: string): number => byId.get(id)!.deg;
  const routes: Route[] = [];
  const seenPair = new Set<string>();
  const addRoute = (a: string, b: string): void => {
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (seenPair.has(k)) return;
    seenPair.add(k);
    routes.push(a < b ? { a, b } : { a: b, b: a });
  };
  const cross = noteLinks.filter(([a, b]) => {
    const va = village.get(a)!;
    const vb = village.get(b)!;
    return va.kind !== 'lighthouse' && vb.kind !== 'lighthouse' && region(va) !== region(vb);
  });
  // 대륙 짝마다 가장 굵은 한 줄
  const bestPair = new Map<string, [string, string]>();
  for (const [a, b] of cross) {
    const va = village.get(a)!;
    const vb = village.get(b)!;
    if (va.continent < 0 || vb.continent < 0) continue;
    const k = [va.continent, vb.continent].sort((x, y) => x - y).join('-');
    const cur = bestPair.get(k);
    const w = degOf(a) + degOf(b);
    if (!cur || w > degOf(cur[0]) + degOf(cur[1]) || (w === degOf(cur[0]) + degOf(cur[1]) && `${a}|${b}` < cur.join('|'))) bestPair.set(k, [a, b]);
  }
  for (const k of [...bestPair.keys()].sort()) addRoute(...bestPair.get(k)!);
  // 섬마다 상대 차수가 가장 큰 한 줄
  for (const v of villages) {
    if (v.continent >= 0 || v.kind === 'lighthouse') continue;
    let best: string | null = null;
    for (const [a, b] of cross) {
      const other = a === v.id ? b : b === v.id ? a : null;
      if (!other) continue;
      if (!best || degOf(other) > degOf(best) || (degOf(other) === degOf(best) && other < best)) best = other;
    }
    if (best) addRoute(v.id, best);
  }
  // 같은 편 뱃길 — 개인 쪽 대륙 수도마다 개인 성으로 한 줄(작은 섬까지 이으면 어지럽다 — 섬은 석호로 묶는다)
  const hub = persCastle ?? persConts[0]?.capital ?? null;
  if (hub) {
    const ends = persConts.map((c) => c.capital).filter((id): id is string => !!id);
    for (const id of [...new Set(ends)].sort()) {
      if (id === hub) continue;
      const k = id < hub ? `${id}|${hub}` : `${hub}|${id}`;
      const i = routes.findIndex((r) => `${r.a}|${r.b}` === k);
      if (i >= 0) routes.splice(i, 1);
      seenPair.add(k);
      routes.push(id < hub ? { a: id, b: hub, bond: true } : { a: hub, b: id, bond: true });
    }
  }

  // 깃발 — 태그를 단 노트가 가장 많은 대륙
  const flags: Flag[] = [];
  for (const t of d.nodes.filter((n) => n.kind === 'tag').sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const counts = new Map<number, number>();
    let born: number | undefined;
    for (const [a, b] of d.links) {
      const other = a === t.id ? b : b === t.id ? a : null;
      const v = other ? village.get(other) : undefined;
      if (!v) continue;
      if (v.born !== undefined) born = born === undefined ? v.born : Math.min(born, v.born);
      if (v.continent >= 0) counts.set(v.continent, (counts.get(v.continent) ?? 0) + 1);
    }
    if (counts.size === 0) continue;
    const ci = [...counts.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0];
    flags.push({ tag: t.label, continent: ci, color: continents[ci].color, ...(born !== undefined ? { born } : {}) });
  }

  return { continents, villages, flags, routes, simLinks, homes };
}

const ymd = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** 타임랩스 — 만든 순서대로 고르게(약 30초). 만든 날이 없으면 끝에 */
export function lapseOrder(m: MapModel): { id: string; at: number; date: string }[] {
  const vs = [...m.villages].sort((a, b) => {
    if (a.born === undefined && b.born === undefined) return a.id < b.id ? -1 : 1;
    if (a.born === undefined) return 1;
    if (b.born === undefined) return -1;
    return a.born - b.born || (a.id < b.id ? -1 : 1);
  });
  const n = vs.length;
  let lastDate = '';
  return vs.map((v, i) => {
    if (v.born !== undefined) lastDate = ymd(v.born);
    return { id: v.id, at: n <= 1 ? 0 : (i / (n - 1)) * LAPSE_MS, date: lastDate };
  });
}

/** 새로 불러온 데이터와 비교(노트만) */
export function diffGraph(prev: GraphData, next: GraphData): { added: string[]; removed: string[]; kept: string[] } {
  const ids = (g: GraphData) => new Set(g.nodes.filter((n) => n.kind === 'note').map((n) => n.id));
  const p = ids(prev);
  const n = ids(next);
  return {
    added: [...n].filter((id) => !p.has(id)),
    removed: [...p].filter((id) => !n.has(id)),
    kept: [...n].filter((id) => p.has(id)),
  };
}
