// 위키 항해 지도 서비스 — 업무 위키 · 개인 볼트를 읽기만 해서 GraphData 를 만든다.
// electron 을 import 하지 않는다. 볼트 폴더가 없으면 그 볼트만 빠진다.
import path from 'node:path';
import { EMPTY_GRAPH, type GraphData, type GraphVault } from '../../shared/graph';
import { buildGraph } from './build';
import { readColorGroups } from './colorGroups';
import { scanVault } from './scan';

/** 업무 위키 기본 위치(설계 §구성) */
export const DEFAULT_WORK_WIKI = 'D:\\윤영욱\\다운로드\\윤영욱2\\00_AILAB\\02_위키';

/** 업무 위키 위치. 시험 모드(WIKI_RADAR_TEST_MODE=1)에서 지정이 없으면 '' — 실제 위키를 읽지 않는다 */
export function workWikiRoot(env: NodeJS.ProcessEnv): string {
  const v = env.WIKI_RADAR_WORK_WIKI?.trim();
  if (v) return v;
  return env.WIKI_RADAR_TEST_MODE === '1' ? '' : DEFAULT_WORK_WIKI;
}

const sameDir = (a: string, b: string): boolean =>
  path.resolve(a).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase() === path.resolve(b).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export class GraphService {
  constructor(private readonly o: { personalRoot: () => string; workRoot: string }) {}

  async get(): Promise<GraphData> {
    const work = this.o.workRoot;
    const roots: { vault: GraphVault; root: string }[] = work ? [{ vault: 'work', root: work }] : [];
    const personal = this.o.personalRoot();
    if (personal && !(work && sameDir(personal, work))) roots.push({ vault: 'personal', root: personal });
    const vaults = await Promise.all(
      roots.map(async ({ vault, root }) => {
        const notes = await scanVault(root, vault);
        return { vault, notes, rules: notes.length > 0 ? readColorGroups(root) : [] };
      }),
    );
    const live = vaults.filter((v) => v.notes.length > 0);
    return live.length === 0 ? { ...EMPTY_GRAPH, groups: [], nodes: [], links: [] } : buildGraph(live);
  }
}
