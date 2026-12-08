// 주간보고 — 초안 파일이 엑셀에 열려 있어 쓰기가 막힐 때(EBUSY): 다음 번호로 한 번 더, 그래도 막히면 문장.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { weekOf } from '../../src/shared/weekly';

const written: string[] = [];
let failTimes = 0;
vi.mock('../../src/main/weeklyReport/xlsx', () => ({
  readPrevRows: async () => [],
  writeDraft: async (file: string) => {
    written.push(path.basename(file));
    if (failTimes > 0) {
      failTimes--;
      throw Object.assign(new Error('busy'), { code: 'EBUSY' });
    }
  },
}));
const { makeWeeklyReport } = await import('../../src/main/weeklyReport/service');

describe('makeWeeklyReport — 잠긴 파일', () => {
  let dir: string;
  const deps = () => ({
    weekly: { view: (m: string) => ({ week: weekOf(m), items: [], exists: false, carry: null }) },
    dir: () => dir,
    owner: () => '홍길동',
  });
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-l-'));
    written.length = 0;
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('한 번 막히면 _2 로 쓴다', async () => {
    failTimes = 1;
    const { file } = await makeWeeklyReport(deps(), '2026-12-07');
    expect(written).toEqual(['주간보고초안_12월2주차.xlsx', '주간보고초안_12월2주차_2.xlsx']);
    expect(path.basename(file)).toBe('주간보고초안_12월2주차_2.xlsx');
  });

  it('두 번 막히면 「엑셀에서 초안 파일을 닫고」', async () => {
    failTimes = 2;
    await expect(makeWeeklyReport(deps(), '2026-12-07')).rejects.toThrow('엑셀에서 초안 파일을 닫고 다시 눌러 주세요');
  });
});
