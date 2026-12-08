// 주간보고 초안 엑셀 — 쓰고 다시 읽기(exceljs). 합성 문구만 쓴다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readPrevRows, writeDraft } from '../../src/main/weeklyReport/xlsx';
import type { DraftFile } from '../../src/main/weeklyReport/types';

const draft = (): DraftFile => ({
  monday: '2026-12-07',
  owner: '홍길동',
  rows: [
    { E: '과정개발', F: '[가 과정]\n- 원고 검수\n- 촬영 12/10(목) 14:00', G: '진행중', I: '[가 과정]\n- 오픈', L: '', M: '✔', note: '근거 1', flags: ['F'] },
    { E: '', F: '', G: '미착수', I: '새 일', L: '', M: '', note: '근거 2', flags: ['E', 'G'] },
  ],
  unused: [{ E: '기타', F: '[나]\n- 지난 일', I: '', L: '나 항목', M: '' }],
  notes: ['읽는 법 한 줄'],
});

const fill = (c: ExcelJS.Cell): string | undefined => {
  const f = c.fill as ExcelJS.FillPattern | undefined;
  return f && f.type === 'pattern' && f.fgColor?.argb ? f.fgColor.argb.slice(-6) : undefined;
};

describe('writeDraft · readPrevRows', () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-x-'));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('탭 · 칸 · 색 · 수식', async () => {
    const file = path.join(dir, 'a.xlsx');
    await writeDraft(file, draft());
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(file);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['읽는 법', '붙여넣기', '지난주 행 중 이번 주 할 일에 없는 것']);
    const s = wb.getWorksheet('붙여넣기')!;
    expect(s.getCell('F1').value).toBe('금주 업무 내용 ([항목])');
    expect(fill(s.getCell('A1'))).toBe('D9E8D2');
    const a = s.getCell('A2').value as Date;
    // 엑셀 날짜는 시간대 없는 일련번호 — exceljs 는 UTC 로 바꾸므로 UTC 칸으로 본다(로컬 자정으로 쓰면 하루 앞당겨짐)
    expect([a.getUTCFullYear(), a.getUTCMonth() + 1, a.getUTCDate(), a.getUTCHours()]).toEqual([2026, 12, 7, 0]);
    expect(s.getCell('A2').numFmt).toBe('yyyy-mm-dd');
    expect((s.getCell('B2').value as ExcelJS.CellFormulaValue).formula).toBe(
      'IF($A2="","",MONTH($A2)&"월 "&(WEEKNUM($A2,2)-WEEKNUM(DATE(YEAR($A2),MONTH($A2),1),2)+1)&"주차")',
    );
    expect(s.getCell('C2').value).toBe('홍길동');
    expect(s.getCell('D2').value).toBe('신규');
    const h = s.getCell('H2').value as Date;
    expect([h.getUTCMonth() + 1, h.getUTCDate(), h.getUTCHours()]).toEqual([12, 11, 0]);
    expect(s.getCell('H3').value).toBeNull();
    expect(s.getCell('L2').value).toBeNull();
    expect(s.getCell('N2').value).toBe('근거 1');
    expect(fill(s.getCell('F2'))).toBe('FFF2A8');
    expect(fill(s.getCell('B2'))).toBe('E7E6E6');
    expect(fill(s.getCell('D3'))).toBe('E7E6E6');
    expect(fill(s.getCell('E3'))).toBe('FFF2A8');
    expect(fill(s.getCell('I2'))).toBeUndefined();
    const g = wb.getWorksheet('지난주 행 중 이번 주 할 일에 없는 것')!;
    expect(g.getCell('L2').value).toBe('나 항목');
    expect(wb.getWorksheet('읽는 법')!.getCell('A1').value).toBe('읽는 법 한 줄');
  });

  it('readPrevRows 는 붙여넣기 탭의 E·F·I·L·M 을 줄바꿈 그대로', async () => {
    const file = path.join(dir, 'a.xlsx');
    await writeDraft(file, draft());
    expect(await readPrevRows(file)).toEqual([
      { E: '과정개발', F: '[가 과정]\n- 원고 검수\n- 촬영 12/10(목) 14:00', I: '[가 과정]\n- 오픈', L: '', M: '✔' },
      { E: '', F: '', I: '새 일', L: '', M: '' },
    ]);
  });

  it('붙여넣기 탭이 없으면 빈 목록', async () => {
    const file = path.join(dir, 'b.xlsx');
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('다른 탭').getCell('A1').value = 'x';
    await wb.xlsx.writeFile(file);
    expect(await readPrevRows(file)).toEqual([]);
  });
});
