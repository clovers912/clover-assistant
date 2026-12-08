// 대시보드 IPC — 주간보고(radar:weeklyReport): 월요일 검사 · 폴더가 없으면 다시 고르기.
import { describe, expect, it, vi } from 'vitest';
import { registerDashboardIpc, type DashboardIpcDeps } from '../../src/main/dashboard/ipc';
import { DASHBOARD_IPC } from '../../src/shared/dashboardIpc';
import { NO_DIR } from '../../src/main/weeklyReport/service';

function setup(report: (m: string) => Promise<{ file: string }>, picked: string | null) {
  const handlers = new Map<string, (e: unknown, ...a: unknown[]) => unknown>();
  let settings = { reportDir: 'X:\old', reportOwner: '홍길동' };
  const deps = {
    report: vi.fn(report),
    pickFolder: vi.fn(async () => picked),
    store: { get: () => settings, update: (p: object) => (settings = { ...settings, ...p }) },
    afterSettings: vi.fn(),
  } as unknown as DashboardIpcDeps;
  registerDashboardIpc((ch, fn) => handlers.set(ch, fn), deps);
  const call = (...a: unknown[]) => handlers.get(DASHBOARD_IPC.weeklyReport)!(null, ...a) as Promise<{ file: string }>;
  return { call, deps, settings: () => settings };
}

describe('weeklyReport IPC', () => {
  it('월요일이 아니면 거절', async () => {
    const { call } = setup(async () => ({ file: 'a' }), null);
    await expect(call('2026-12-08')).rejects.toThrow('잘못된 요청입니다: 주');
  });
  it('만든 파일 경로를 돌려준다', async () => {
    const { call } = setup(async () => ({ file: 'X:\old\a.xlsx' }), null);
    expect(await call('2026-12-07')).toEqual({ file: 'X:\old\a.xlsx' });
  });
  it('폴더가 없으면 고르게 하고 기억한 뒤 한 번 더', async () => {
    let n = 0;
    const { call, deps, settings } = setup(async () => {
      if (n++ === 0) throw new Error(NO_DIR);
      return { file: 'X:\new\a.xlsx' };
    }, 'X:\new');
    expect(await call('2026-12-07')).toEqual({ file: 'X:\new\a.xlsx' });
    expect(settings().reportDir).toBe('X:\new');
    expect(deps.report).toHaveBeenCalledTimes(2);
  });
  it('고르기를 취소하면 빈 경로', async () => {
    const { call } = setup(async () => {
      throw new Error(NO_DIR);
    }, null);
    expect(await call('2026-12-07')).toEqual({ file: '' });
  });
});
