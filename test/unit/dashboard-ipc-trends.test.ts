// 대시보드 IPC — 지금 뜨는 검색어(radar:getTrends · radar:openTrend): id 검사 · 여는 주소는 늘 구글 뉴스 검색.
import { describe, expect, it, vi } from 'vitest';
import { registerDashboardIpc, type DashboardIpcDeps } from '../../src/main/dashboard/ipc';
import { DASHBOARD_IPC } from '../../src/shared/dashboardIpc';
import { trendNewsUrl } from '../../src/shared/trends';

const ID = 'abcdef0123456789';

function setup(trends: DashboardIpcDeps['trends']) {
  const handlers = new Map<string, (e: unknown, ...a: unknown[]) => unknown>();
  const deps = {
    store: { get: () => ({}), update: () => ({}) },
    openExternal: vi.fn(async () => undefined),
    ...(trends ? { trends } : {}),
  } as unknown as DashboardIpcDeps;
  registerDashboardIpc((ch, fn) => handlers.set(ch, fn), deps);
  const h = (ch: string) => (...a: unknown[]) => handlers.get(ch)!(null, ...a) as Promise<unknown>;
  return { get: h(DASHBOARD_IPC.getTrends), open: h(DASHBOARD_IPC.openTrend), deps };
}

describe('trends IPC', () => {
  it('서비스가 없으면 빈 목록', async () => {
    const { get } = setup(undefined);
    expect(await get()).toEqual({ items: [] });
  });

  it('아는 id 면 구글 뉴스 검색을 연다', async () => {
    const { open, deps } = setup({ view: () => ({ items: [] }), linkOf: (id) => (id === ID ? trendNewsUrl('개인택시') : null) });
    await open(ID);
    expect(deps.openExternal).toHaveBeenCalledWith(trendNewsUrl('개인택시'));
  });

  it('id 모양이 틀리거나 모르는 id 면 거절 · 열지 않음', async () => {
    const { open, deps } = setup({ view: () => ({ items: [] }), linkOf: () => null });
    await expect(open('https://evil.example')).rejects.toThrow('잘못된 요청입니다: 검색어');
    await expect(open(ID)).rejects.toThrow('열 수 없는 검색어입니다');
    expect(deps.openExternal).not.toHaveBeenCalled();
  });

  it('서비스가 다른 호스트를 돌려줘도 열지 않음', async () => {
    const { open, deps } = setup({ view: () => ({ items: [] }), linkOf: () => 'https://evil.example/x' });
    await expect(open(ID)).rejects.toThrow('열 수 없는 검색어입니다');
    expect(deps.openExternal).not.toHaveBeenCalled();
  });
});
