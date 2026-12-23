// 두 볼트의 노트 → GraphData. 경로·본문은 싣지 않는다(id 는 경로 해시, label 은 파일 이름).
// electron 을 import 하지 않는 순수 모듈.
import { createHash } from 'node:crypto';
import { GRAPH_LINKS_MAX, GRAPH_NOTES_MAX, PERSONAL_FOLDER, type GraphData, type GraphGroup, type GraphNode, type GraphVault } from '../../shared/graph';
import type { ColorGroupRule } from './colorGroups';
import type { ScannedNote } from './scan';

const h12 = (s: string): string => createHash('sha1').update(s.normalize('NFC')).digest('hex').slice(0, 12);

export function noteId(vault: GraphVault, relPath: string): string {
  return `${vault === 'work' ? 'w' : 'p'}:${h12(relPath)}`;
}

export function tagId(vault: GraphVault, tag: string): string {
  return `${vault === 'work' ? 'tw' : 'tp'}:${h12(tag.normalize('NFC').toLowerCase())}`;
}

const pair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

export function buildGraph(vaults: { vault: GraphVault; notes: ScannedNote[]; rules: ColorGroupRule[] }[]): GraphData {
  const groups: GraphGroup[] = [];
  const nodes: GraphNode[] = [];
  const noteLinks = new Map<string, [string, string]>();
  const tagLinks = new Map<string, [string, string]>();

  for (const v of vaults) {
    const offset = groups.length;
    for (const r of v.rules) groups.push({ name: r.name, color: r.color, vault: v.vault });
    const ids = new Map(v.notes.map((n) => [n.path, noteId(v.vault, n.path)]));
    const tags = new Map<string, GraphNode>();
    for (const n of v.notes) {
      const id = ids.get(n.path)!;
      const g = v.rules.findIndex((r) => r.match(n));
      const side = v.vault === 'work' && n.path.split('/')[0] === PERSONAL_FOLDER ? { side: 'personal' as const } : {};
      nodes.push({ id, label: n.name, vault: v.vault, kind: 'note', group: g < 0 ? -1 : offset + g, deg: 0, born: n.born, ...side });
      for (const target of n.links) {
        const tid = ids.get(target);
        if (!tid || tid === id) continue;
        const p = pair(id, tid);
        noteLinks.set(p.join('|'), p);
      }
      for (const t of n.tags) {
        const tid = tagId(v.vault, t);
        if (!tags.has(tid)) tags.set(tid, { id: tid, label: t, vault: v.vault, kind: 'tag', group: -1, deg: 0 });
        const p = pair(id, tid);
        tagLinks.set(p.join('|'), p);
      }
    }
    nodes.push(...tags.values());
  }

  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const [a, b] of noteLinks.values()) {
    byId.get(a)!.deg++;
    byId.get(b)!.deg++;
  }

  // 노트 상한: 차수 큰 순(같으면 id)
  let notes = nodes.filter((n) => n.kind === 'note');
  if (notes.length > GRAPH_NOTES_MAX) {
    notes = [...notes].sort((x, y) => y.deg - x.deg || (x.id < y.id ? -1 : 1)).slice(0, GRAPH_NOTES_MAX);
  }
  const keep = new Set(notes.map((n) => n.id));
  let links = [...noteLinks.values(), ...tagLinks.values()].filter(([a, b]) => {
    const an = byId.get(a)!;
    const bn = byId.get(b)!;
    return (an.kind === 'tag' || keep.has(a)) && (bn.kind === 'tag' || keep.has(b));
  });
  // 남은 노트로 차수 다시 세기
  for (const n of nodes) n.deg = 0;
  for (const [a, b] of links) {
    const an = byId.get(a)!;
    const bn = byId.get(b)!;
    if (an.kind === 'tag') an.deg++;
    else if (bn.kind === 'tag') bn.deg++;
    else {
      an.deg++;
      bn.deg++;
    }
  }
  if (links.length > GRAPH_LINKS_MAX) {
    const w = ([a, b]: [string, string]): number => byId.get(a)!.deg + byId.get(b)!.deg;
    links = [...links].sort((x, y) => w(y) - w(x) || (x.join('|') < y.join('|') ? -1 : 1)).slice(0, GRAPH_LINKS_MAX);
  }
  const usedTags = new Set(links.flat());
  const outNodes = nodes.filter((n) => (n.kind === 'note' ? keep.has(n.id) : usedTags.has(n.id)));
  return { groups, nodes: outNodes, links };
}
