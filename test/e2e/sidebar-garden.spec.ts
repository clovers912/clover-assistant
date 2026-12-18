// 사이드바 정원(포크 2026-12-14 — 설계 docs/superpowers/specs/2026-12-14-sidebar-garden-design.md) e2e:
// 위키 할 일 목록 · VOC 칸 대신 이번 주 할 일 · 화분 · 호랑이. 추가 → 체크하면 잎 · 다 끝내면 네잎 · 들판 · 한마디. 먼저 `npm run package`.
import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import { CALENDAR_ENABLED, SIDEBAR_GARDEN_ENABLED } from '../../src/shared/fork';
import { closeApp, launchSandboxApp, windowByMode, type WikiSandbox } from './app';

test.describe.configure({ mode: 'serial' });
test.skip(!CALENDAR_ENABLED || !SIDEBAR_GARDEN_ENABLED, '사이드바 정원은 포크 전용(src/shared/fork.ts)');

test.describe('사이드바 정원', () => {
  let app: ElectronApplication;
  let sandbox: WikiSandbox;
  let sidebar: Page;

  test.beforeAll(async () => {
    ({ app, sandbox } = await launchSandboxApp({ today: '2026-12-10' }));
    sidebar = await windowByMode(app, 'sidebar');
  });

  test.afterAll(async () => {
    if (app) await closeApp(app);
  });

  test('위키 할 일 목록 · VOC 칸 대신 이번 주 할 일 · 화분 · 호랑이', async () => {
    await expect(sidebar.getByTestId('sb-garden')).toBeVisible();
    await expect(sidebar.getByTestId('weekly-panel')).toHaveAttribute('data-variant', 'sidebar');
    await expect(sidebar.getByTestId('weekly-report')).toHaveCount(0);
    await expect(sidebar.getByTestId('task-row')).toHaveCount(0);
    await expect(sidebar.getByTestId('sidebar-voc')).toHaveCount(0);
    await expect(sidebar.getByTestId('clover-pot')).toHaveAttribute('data-leaves', '0');
    await expect(sidebar.getByTestId('sb-tiger')).toBeVisible();
  });

  test('추가 → 체크하면 잎 하나 · 다 끝내면 네잎 · 호랑이는 반짝', async () => {
    // 지난주 파일(들판에 나올 것) — 다음 추가가 「weekly」 알림을 보내 들판도 다시 읽는다
    const prev = sandbox.file('_private/mgmt/주간/2026-12-1주.md');
    fs.mkdirSync(path.dirname(prev), { recursive: true });
    fs.writeFileSync(prev, '- [x] a\n- [x] b\n- [x] c\n- [ ] d\n');

    const input = sidebar.getByTestId('weekly-add');
    await input.fill('원고 확정');
    await input.press('Enter');
    await expect(sidebar.getByTestId('weekly-item')).toHaveCount(1);
    await sidebar.getByTestId('weekly-item').locator('input[type="checkbox"]').check();
    await expect(sidebar.getByTestId('clover-pot')).toHaveAttribute('data-leaves', '1');
    await expect(sidebar.getByTestId('clover-pot')).toHaveAttribute('data-four', 'true');
    await expect(sidebar.getByTestId('pot-plant')).toHaveAttribute('data-leaves', '4');
    await expect(sidebar.getByTestId('weekly-count')).toHaveText('1/1');
    await expect(sidebar.getByTestId('sb-tiger')).toHaveAttribute('data-mood', 'done');
    await expect.poll(() => fs.readFileSync(sandbox.file('_private/mgmt/주간/2026-12-2주.md'), 'utf8')).toContain('- [x] 원고 확정');
  });

  test('호랑이를 누르면 한마디(시각 없이)', async () => {
    await sidebar.getByTestId('sb-tiger').click();
    const talk = sidebar.getByTestId('sb-tiger-talk');
    await expect(talk).toBeVisible();
    await expect(talk).not.toHaveText('');
    await expect(talk).not.toHaveText(/\d{1,2}:\d{2}/);
  });

  test('오늘의 타로 — 누르면 한 장 · 다시 눌러도 같은 카드', async () => {
    const card = sidebar.getByTestId('sb-tarot-card');
    await expect(sidebar.getByTestId('sb-tarot')).not.toHaveAttribute('data-card', /.+/);
    await card.click();
    await expect(sidebar.getByTestId('sb-tarot')).toHaveAttribute('data-card', /^\d{1,2}$/);
    const no = await sidebar.getByTestId('sb-tarot').getAttribute('data-card');
    await expect(sidebar.getByTestId('sb-tarot-line')).not.toHaveText('');
    await expect(sidebar.getByTestId('sb-tarot-art')).toBeVisible();
    await card.click();
    await expect(sidebar.getByTestId('sb-tarot')).toHaveAttribute('data-card', no!);
  });

  test('풀스크린 메뉴 아래에도 화분 · 들판 · 같은 오늘의 카드', async () => {
    const no = await sidebar.getByTestId('sb-tarot').getAttribute('data-card');
    await sidebar.getByTestId('btn-full').click();
    const full = await windowByMode(app, 'full');
    const garden = full.getByTestId('nav-garden');
    await expect(garden).toBeVisible();
    await expect(garden.getByTestId('clover-pot')).toBeVisible();
    await expect(garden.getByTestId('sb-tarot')).toHaveAttribute('data-card', no!);
    // 들판(2026-12-16) → 「기록」의 밭
    await garden.getByTestId('nav-field-toggle').click();
    await expect(full.getByTestId('nav-record')).toHaveAttribute('aria-current', 'page');
    await expect(full.getByTestId('farm')).toBeVisible();
  });

  test('사이드바 「들판 ›」 → 풀스크린 기록의 밭 · 포기 수 = 할 일 수 · 끝낸 것은 열매', async () => {
    const full = await windowByMode(app, 'full');
    await full.evaluate(() => window.radar.setMode('sidebar'));
    await expect(sidebar.getByTestId('sb-field-toggle')).toBeVisible();
    await sidebar.getByTestId('sb-field-toggle').click();
    await expect(full.getByTestId('record-page')).toBeVisible();
    await expect(full.getByTestId('nav-record')).toHaveAttribute('aria-current', 'page');
    // 지난주(11-30 「12월 1주차」) 3/4 — 열매 3 · 새싹 1
    const row = full.locator('[data-testid="farm-row"][data-monday="2026-11-30"]');
    await expect(row.getByTestId('farm-plant')).toHaveCount(4);
    await expect(row.locator('[data-testid="farm-plant"][data-ripe="1"]')).toHaveCount(3);
  });
});
