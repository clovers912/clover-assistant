// 위키 항해 지도 — 서비스(두 볼트 위치 · 없는 볼트 빼기) · IPC.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { GraphService, workWikiRoot, DEFAULT_WORK_WIKI } from '../../src/main/graph/service';
import { registerDashboardIpc, type DashboardIpcDeps } from '../../src/main/dashboard/ipc';
import { DASHBOARD_IPC } from '../../src/shared/dashboardIpc';
import type { GraphData } from '../../src/shared/graph';

const dirs: string[] = [];
function vault(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-svc-'));
  dirs.push(root);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});
const missing = path.join(os.tmpdir(), 'graph-없는-볼트-xyz');
const vaultsOf = (g: GraphData) => [...new Set(g.nodes.map((n) => n.vault))].sort();

describe('GraphService', () => {
  it('업무 폴더가 없으면 개인만', async () => {
    const g = await new GraphService({ personalRoot: () => vault({ 'a.md': '' }), workRoot: missing }).get();
    expect(vaultsOf(g)).toEqual(['personal']);
  });
  it('개인 폴더가 없으면 업무만', async () => {
    const g = await new GraphService({ personalRoot: () => missing, workRoot: vault({ 'a.md': '' }) }).get();
    expect(vaultsOf(g)).toEqual(['work']);
  });
  it('둘 다 없으면 빈 지도', async () => {
    expect(await new GraphService({ personalRoot: () => missing, workRoot: missing }).get()).toEqual({ groups: [], nodes: [], links: [] });
  });
  it('같은 폴더면 업무로 한 번만', async () => {
    const root = vault({ 'a.md': '' });
    const g = await new GraphService({ personalRoot: () => root.toUpperCase().replace(/\\/g, '/'), workRoot: root }).get();
    expect(g.nodes).toHaveLength(1);
    expect(g.nodes[0].vault).toBe('work');
  });
  it('업무 위키의 색 그룹을 읽는다', async () => {
    const root = vault({
      'a.md': '#프로젝트/x',
      '.obsidian/graph.json': JSON.stringify({ colorGroups: [{ query: 'tag:#프로젝트/x', color: { a: 1, rgb: 255 } }] }),
    });
    const g = await new GraphService({ personalRoot: () => missing, workRoot: root }).get();
    expect(g.groups).toEqual([{ name: 'x', color: '#0000ff', vault: 'work' }]);
    expect(g.nodes.find((n) => n.kind === 'note')!.group).toBe(0);
  });
});

describe('workWikiRoot', () => {
  it('환경 변수 → 기본 위치', () => {
    expect(workWikiRoot({})).toBe(DEFAULT_WORK_WIKI);
    expect(workWikiRoot({ WIKI_RADAR_WORK_WIKI: ' X:\\w ' })).toBe('X:\\w');
    expect(workWikiRoot({ WIKI_RADAR_WORK_WIKI: '  ' })).toBe(DEFAULT_WORK_WIKI);
  });
  it('시험 모드에서 지정이 없으면 업무 위키를 읽지 않는다(실제 위키 보호)', async () => {
    expect(workWikiRoot({ WIKI_RADAR_TEST_MODE: '1' })).toBe('');
    expect(workWikiRoot({ WIKI_RADAR_TEST_MODE: '1', WIKI_RADAR_WORK_WIKI: 'X:\\w' })).toBe('X:\\w');
    const g = await new GraphService({ personalRoot: () => missing, workRoot: '' }).get();
    expect(g.nodes).toEqual([]);
  });
});

describe('getGraph IPC', () => {
  function call(deps: Partial<DashboardIpcDeps>): Promise<GraphData> {
    const handlers = new Map<string, (e: unknown, ...a: unknown[]) => unknown>();
    registerDashboardIpc((ch, fn) => handlers.set(ch, fn), deps as DashboardIpcDeps);
    return handlers.get(DASHBOARD_IPC.getGraph)!(null) as Promise<GraphData>;
  }
  it('서비스 결과를 그대로', async () => {
    const data: GraphData = { groups: [], nodes: [{ id: 'w:1', label: 'a', vault: 'work', kind: 'note', group: -1, deg: 0 }], links: [] };
    expect(await call({ graph: async () => data })).toEqual(data);
  });
  it('서비스가 없으면 빈 지도', async () => {
    expect(await call({})).toEqual({ groups: [], nodes: [], links: [] });
  });
});
