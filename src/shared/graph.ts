// 위키 항해 지도(관상용 그래프) — main · renderer 가 함께 쓰는 타입과 상한. 순수 타입/상수만.
// 설계 docs/superpowers/specs/2026-12-23-wiki-graph-design.md

export type GraphVault = 'work' | 'personal';

/** Obsidian 색 그룹 하나 = 지도의 대륙 하나 */
export interface GraphGroup {
  name: string;
  /** '#rrggbb' */
  color: string;
  vault: GraphVault;
}

/** 노트 또는 태그. 경로·본문은 싣지 않는다(id 는 경로 해시) */
export interface GraphNode {
  id: string;
  label: string;
  vault: GraphVault;
  kind: 'note' | 'tag';
  /** groups 인덱스. -1 = 어느 그룹에도 안 속함 */
  group: number;
  /** 노트: 노트-노트 링크 수 · 태그: 단 노트 수 */
  deg: number;
  /** 만든 시각(ms) — 파일 생성 시각, 없으면 수정 시각. 태그는 없음 */
  born?: number;
  /** 업무 위키의 맨 위 「개인」 폴더 노트 — 지도에서 개인의 바다 쪽에 둔다 */
  side?: 'personal';
}

/** 업무 위키에서 개인 쪽으로 보는 맨 위 폴더 이름 */
export const PERSONAL_FOLDER = '개인';

export interface GraphData {
  groups: GraphGroup[];
  nodes: GraphNode[];
  /** 무방향, [a, b] 는 a < b */
  links: [string, string][];
}

export const GRAPH_NOTES_MAX = 3000;
export const GRAPH_LINKS_MAX = 20000;

export const EMPTY_GRAPH: GraphData = { groups: [], nodes: [], links: [] };
