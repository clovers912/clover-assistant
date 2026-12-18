// 2.12단계 e2e(docs/stage2.12-contract.md §12-2): 창 닫기 — 기본은 트레이로 숨김 · 풀스크린 닫기 → 사이드바 · 「클로버 끝내기」.
// 시험 모드는 실제 트레이를 쓰지 않는다: 트레이 상태는 __radarTest.shell(), 트레이 클릭은 __radarTest.trayClick 으로 넣는다.
// 위키는 test/fixtures/wiki 를 읽기만 한다(원본 해시 비교). 먼저 `npm run package`.
// (트레이·오버레이·[나중에]·보류·조용한 시간·v1 호환 시나리오는 VOC 신호로 돌던 것이라 VOC 와 함께 뺐다 — 판정은 단위 시험 notify-*·shell-state 가 본다)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import type { TrayLevel } from '../../src/shared/types';
import {
  FIXTURE_WIKI,
  closeApp,
  launchApp,
  radarTest,
  treeDigest,
  watchLogs,
  windowByMode,
  windowVisibility,
  type AppLogs,
} from './app';

const temps: string[] = [];
function tempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  temps.push(dir);
  return dir;
}

let app: ElectronApplication | null = null;
let logs: AppLogs | null = null;
let fixtureBefore: Record<string, string> | undefined;

test.beforeAll(() => {
  fixtureBefore = treeDigest(FIXTURE_WIKI);
});

test.afterAll(() => {
  if (fixtureBefore) expect(treeDigest(FIXTURE_WIKI), '원본 test/fixtures/wiki 가 바뀌었다').toEqual(fixtureBefore);
});

test.afterEach(async ({}, testInfo) => {
  if (app && logs && testInfo.status !== testInfo.expectedStatus) {
    await testInfo.attach('renderer-console.txt', { body: logs.renderer.join('\n') || '(없음)', contentType: 'text/plain' });
    await testInfo.attach('main-console.txt', { body: logs.main.join('\n') || '(없음)', contentType: 'text/plain' });
  }
  if (app) await closeApp(app);
  app = null;
  logs = null;
  while (temps.length) {
    try {
      fs.rmSync(temps.pop() as string, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      // 임시 폴더라 남아도 괜찮다
    }
  }
});

interface ShellState {
  level: TrayLevel;
  tooltip: string;
  menu: { inboxLabel: string };
  overlay: { count: number; description: string };
  closeAction: 'tray' | 'quit';
}

const shellOf = (target: ElectronApplication): Promise<ShellState | null> => radarTest<ShellState | null>(target, 'shell');

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

async function openFull(target: ElectronApplication, sidebar: Page): Promise<Page> {
  await sidebar.getByTestId('btn-full').click();
  return windowByMode(target, 'full');
}

/** 그 모드의 창에 close() 를 부른다(Alt+F4 와 같은 경로) */
async function closeWindow(target: ElectronApplication, which: 'sidebar' | 'full'): Promise<void> {
  await target.evaluate(({ BrowserWindow }, mode) => {
    const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes(`mode=${mode}`));
    win?.close();
  }, which);
}

test('7. 창 닫기: 기본은 숨김 → 트레이 클릭으로 다시 · 풀스크린 닫기 → 사이드바 · 「클로버 끝내기」 저장 → 사이드바 닫기로 앱 종료', async () => {
  test.setTimeout(150_000);
  const dataDir = tempDir('wiki-radar-e2e-s212-7-');
  app = await launchApp({ wiki: FIXTURE_WIKI, dataDir });
  logs = watchLogs(app);
  const a = app;
  const sidebar = await windowByMode(a, 'sidebar');
  await expect(sidebar.getByTestId('week-track')).toBeVisible();

  await closeWindow(a, 'sidebar');
  await expect.poll(async () => (await windowVisibility(a)).sidebar).toBe(false);
  await radarTest(a, 'trayClick');
  await expect.poll(async () => (await windowVisibility(a)).sidebar).toBe(true);

  const full = await openFull(a, sidebar);
  await closeWindow(a, 'full');
  await expect.poll(async () => (await windowVisibility(a)).sidebar).toBe(true);
  expect((await windowVisibility(a)).full).toBe(false);

  // 「클로버 끝내기」 저장
  await sidebar.getByTestId('btn-full').click();
  await full.getByTestId('nav-setup').click();
  await full.getByTestId('settings-tab-notify').click();
  await expect(full.getByTestId('shell-close-tray')).toHaveAttribute('aria-checked', 'true');
  await full.getByTestId('shell-close-quit').check();
  await expect(full.getByTestId('notify-save')).toBeEnabled();
  await full.getByTestId('notify-save').click();
  await expect.poll(() => readJson<Record<string, unknown>>(path.join(dataDir, 'app-settings.json')).shell).toEqual({ closeAction: 'quit' });
  expect(readJson<Record<string, unknown>>(path.join(dataDir, 'app-settings.json')).notify).toBeUndefined();
  expect((await shellOf(a))?.closeAction).toBe('quit');

  // 풀스크린 닫기는 여전히 사이드바로
  await closeWindow(a, 'full');
  await expect.poll(async () => (await windowVisibility(a)).sidebar).toBe(true);

  // 사이드바 닫기 → 앱 프로세스가 끝난다
  const exited = new Promise<void>((resolve) => a.process().once('exit', () => resolve()));
  await closeWindow(a, 'sidebar').catch(() => undefined);
  await exited;
  // 끝난 프로세스라도 closeApp 이 시험용 사용자 데이터 폴더를 지운다
  await closeApp(a);
  app = null;
});
