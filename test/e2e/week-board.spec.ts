// 「이번 주」 보드(포크 2026-12-15) e2e: 지난주 남은 것 → 이번 주로 · 이번 주 → 다음 주로 · 주 옮기기.
// 쓰기는 사본 위키의 주간 파일만. 먼저 `npm run package`.
import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import { CALENDAR_ENABLED, WEEK_BOARD_ENABLED } from '../../src/shared/fork';
import { closeApp, launchSandboxApp, windowByMode, type WikiSandbox } from './app';

test.describe.configure({ mode: 'serial' });
test.skip(!CALENDAR_ENABLED || !WEEK_BOARD_ENABLED, '「이번 주」 보드는 포크 전용(src/shared/fork.ts)');

const PREV = '_private/mgmt/주간/2026-12-1주.md';
const THIS = '_private/mgmt/주간/2026-12-2주.md';
const NEXT = '_private/mgmt/주간/2026-12-3주.md';

test.describe('이번 주 보드', () => {
  let app: ElectronApplication;
  let sandbox: WikiSandbox;
  let full: Page;
  const read = (rel: string): string => (fs.existsSync(sandbox.file(rel)) ? fs.readFileSync(sandbox.file(rel), 'utf8') : '');

  test.beforeAll(async () => {
    ({ app, sandbox } = await launchSandboxApp({ today: '2026-12-10' }));
    fs.mkdirSync(path.dirname(sandbox.file(PREV)), { recursive: true });
    fs.writeFileSync(sandbox.file(PREV), '# 12월 1주차 (2026-11-30 ~ 2026-12-06)\n\n- [ ] 원고 검토\n- [ ] 견적 회신\n- [x] 끝난 일\n', 'utf8');
    fs.writeFileSync(sandbox.file(THIS), '# 12월 2주차 (2026-12-07 ~ 2026-12-13)\n\n- [ ] 주간보고\n', 'utf8');
    const sidebar = await windowByMode(app, 'sidebar');
    await sidebar.getByTestId('btn-full').click();
    full = await windowByMode(app, 'full');
    await full.getByTestId('nav-week').click();
    await expect(full.getByTestId('week-page')).toHaveAttribute('data-monday', '2026-12-07');
  });

  test.afterAll(async () => {
    if (app) await closeApp(app);
  });

  test('메뉴 「이번 주」 · 세 칸 · 할 일 메뉴는 없음', async () => {
    await expect(full.getByTestId('nav-week')).toHaveAttribute('aria-current', 'page');
    await expect(full.getByTestId('nav-tasks')).toHaveCount(0);
    await expect(full.getByTestId('week-prev-item')).toHaveCount(2);
    await expect(full.getByTestId('week-prev-foot')).toHaveText('끝낸 것 1개');
    const panels = full.getByTestId('weekly-panel');
    await expect(panels).toHaveCount(2);
    await expect(panels.nth(0)).toHaveAttribute('data-monday', '2026-12-07');
    await expect(panels.nth(1)).toHaveAttribute('data-monday', '2026-12-14');
  });

  test('지난주 「이번 주로」 → 이번 주 맨 앞 · 지난주 줄에 넘김 표시', async () => {
    await full.getByTestId('week-prev-item').filter({ hasText: '원고 검토' }).getByTestId('week-prev-take').click();
    await expect(full.getByTestId('week-prev-item')).toHaveCount(1);
    const thisPanel = full.getByTestId('weekly-panel').nth(0);
    await expect(thisPanel.getByTestId('weekly-item').filter({ hasText: '원고 검토' })).toHaveCount(1);
    expect(read(THIS)).toContain('- [ ] 원고 검토\n- [ ] 주간보고');
    expect(read(PREV)).toContain('- [ ] 원고 검토 (→ 12월 2주차)');
  });

  test('이번 주 「다음 주로」 → 다음 주 칸에 · 이번 주 줄은 → 12월 3주차, 다시 못 미룸', async () => {
    const thisPanel = full.getByTestId('weekly-panel').nth(0);
    const row = thisPanel.getByTestId('weekly-item').filter({ hasText: '주간보고' });
    await row.getByTestId('weekly-postpone').click();
    const nextPanel = full.getByTestId('weekly-panel').nth(1);
    await expect(nextPanel.getByTestId('weekly-item').filter({ hasText: '주간보고' })).toHaveCount(1);
    await expect(row).toContainText('→ 12월 3주차');
    await expect(row.getByTestId('weekly-postpone')).toHaveCount(0);
    expect(read(NEXT)).toContain('- [ ] 주간보고');
    expect(read(THIS)).toContain('- [ ] 주간보고 (→ 12월 3주차)');
  });

  test('주 옮기기: › 다음 주 → 이번 주로 돌아오기', async () => {
    await full.getByTestId('week-next-week').click();
    await expect(full.getByTestId('week-page')).toHaveAttribute('data-monday', '2026-12-14');
    // 다음 주 보기에서는 지난주 칸 = 이번 주(12-07)의 남은 것(원고 검토)
    await expect(full.getByTestId('week-prev')).toHaveAttribute('data-monday', '2026-12-07');
    await expect(full.getByTestId('week-prev-item')).toHaveCount(1);
    await full.getByTestId('week-this').click();
    await expect(full.getByTestId('week-page')).toHaveAttribute('data-monday', '2026-12-07');
  });

  test('「기록」 — 새 주부터 · 끝낸 것/남은 것 · 오늘 뽑은 카드가 이번 주에', async () => {
    // 오늘(12-10) 카드를 뽑아 둔다(사이드바 창은 숨어 있으므로 같은 API 로)
    await full.evaluate(() => window.radar.drawTarot?.());
    await full.getByTestId('nav-record').click();
    const weeks = full.getByTestId('rec-week');
    // 이번 주(12-07)부터 거꾸로 — 다음 주(12-14) 파일은 기록이 아니다. 12-07 · 11-30(견적 회신 남음, 끝난 일 1)
    await expect(weeks.first()).toHaveAttribute('data-monday', '2026-12-07');
    await expect(weeks).toHaveCount(2);
    await expect(full.locator('[data-testid="rec-week"][data-monday="2026-11-30"]')).toHaveAttribute('data-done', '1');
    await expect(full.locator('[data-testid="rec-week"][data-monday="2026-11-30"]').getByTestId('rec-left')).toContainText('견적 회신');
    await expect(full.locator('[data-testid="rec-week"][data-monday="2026-12-07"]').getByTestId('rec-cards')).toHaveCount(1);
  });

  test('밭 — 달을 누르면 그 달 주별 기록 · 작물을 누르면 호랑이가 물 · 호랑이를 누르면 한마디', async () => {
    await full.getByTestId('nav-record').click();
    const farm = full.getByTestId('farm');
    await expect(farm).toBeVisible();
    // 11-30 주는 「12월 1주차」 → 12월 밭 하나(기본 = 이번 달)
    await expect(full.getByTestId('farm-month')).toHaveCount(1);
    await expect(full.getByTestId('farm-month')).toHaveAttribute('data-key', '2026-12');
    await expect(full.getByTestId('farm-month').getByTestId('farm-month-pick')).toHaveAttribute('aria-pressed', 'true');
    await expect(full.getByTestId('rec-month-title')).toHaveText('12월 주별 기록');
    await expect(full.getByTestId('rec-week')).toHaveCount(2);
    // 3D 호랑이(2026-12-18)가 그려졌다 — 못 그리면 예전 그림 호랑이로 바뀐다
    await expect(full.getByTestId('farm-tiger-3d')).toHaveAttribute('data-ready', '1', { timeout: 15_000 });
    const plant = full.getByTestId('farm-plant').first();
    await plant.click();
    await expect(full.getByTestId('farm-tiger')).toHaveAttribute('data-act', 'water', { timeout: 15_000 });
    await expect(plant).toHaveClass(/is-watered/);
    // 머리 쪽을 눌러도 쓰다듬는다(예전엔 발밑만 눌렸다)
    await full.getByTestId('farm-tiger').getByRole('button').click({ position: { x: 32, y: 14 } });
    await expect(full.getByTestId('farm-tiger-talk')).not.toHaveText('');
    await expect(full.getByTestId('farm-tiger')).toHaveAttribute('data-act', 'pet');
    // 표정 고르기(2026-12-18) — 누르면 그 표정으로 올려다본다
    await expect(full.getByTestId('farm-face')).toHaveCount(9);
    await full.getByRole('button', { name: '호랑이 표정: 신남' }).click();
    await expect(full.getByTestId('farm-tiger')).toHaveAttribute('data-act', 'look');
    await expect(full.getByRole('button', { name: '호랑이 표정: 신남' })).toHaveClass(/is-on/);
  });
});
