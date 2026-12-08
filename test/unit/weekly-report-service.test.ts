// 주간보고 서비스 — 할 일·달력·지난 초안을 모아 엑셀을 쓴다. 가짜 weekly·calendar, 임시 폴더.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { draftName, makeWeeklyReport, type WeeklyReportDeps } from '../../src/main/weeklyReport/service';
import { writeDraft } from '../../src/main/weeklyReport/xlsx';
import { weekOf } from '../../src/shared/weekly';
import type { CalEvent } from '../../src/shared/calendar';
import type { WeeklyView } from '../../src/shared/weekly';

const MON = '2026-12-07';
const viewOf = (monday: string, items: { text: string; done: boolean }[]): WeeklyView => ({
  week: weekOf(monday),
  items: items.map((it, line) => ({ ...it, line })),
  exists: items.length > 0,
  carry: null,
});
const ev = (kind: CalEvent['kind'], start: string, title: string, time?: string): CalEvent => ({
  id: `${kind}:${title}:${start}`, uid: title, kind, title, start, end: start, recurring: false, ...(time ? { time } : {}),
});

async function sheet(file: string, name: string): Promise<ExcelJS.Worksheet> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  return wb.getWorksheet(name)!;
}
const colF = (s: ExcelJS.Worksheet): string[] => {
  const out: string[] = [];
  for (let n = 2; n <= s.rowCount; n++) out.push(String(s.getCell(n, 6).value ?? ''));
  return out;
};

describe('makeWeeklyReport', () => {
  let dir: string;
  let deps: WeeklyReportDeps;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-s-'));
    deps = {
      weekly: {
        view: (m) =>
          m === MON
            ? viewOf(m, [{ text: '리스크컨설팅 교안', done: true }, { text: '넷마루 회의', done: false }])
            : viewOf(m, [{ text: '리스크컨설팅 오픈', done: false }]),
      },
      calendar: {
        view: () => ({
          events: [ev('work', '2026-12-10', '리스크컨설팅 촬영', '14:00'), ev('personal', '2026-12-09', '병원'), ev('work', '2026-12-30', '먼 일정')],
        }),
      },
      dir: () => dir,
      owner: () => '홍길동',
    };
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('draftName 은 공백을 뺀다', () => {
    expect(draftName('12월 2주차')).toBe('주간보고초안_12월2주차');
  });

  it('첫 주(지난 초안 없음): 파일이 생기고 개인·범위 밖 일정은 없다', async () => {
    const { file } = await makeWeeklyReport(deps, MON);
    expect(path.basename(file)).toBe('주간보고초안_12월2주차.xlsx');
    const f = colF(await sheet(file, '붙여넣기')).join('\n');
    expect(f).toContain('리스크컨설팅 교안');
    expect(f).toContain('리스크컨설팅 촬영 12/10(목) 14:00');
    expect(f).not.toContain('병원');
    expect(f).not.toContain('먼 일정');
    const guide = await sheet(file, '읽는 법');
    const g = guide.getColumn(1).values.join('\n');
    expect(g).toContain('지난 초안이 없어');
  });

  it('지난주 초안(이름에 _v6 등)이 있으면 머리말을 잇고, 엑셀 잠금 파일(~$)은 무시', async () => {
    await writeDraft(path.join(dir, '주간보고초안_12월1주차_v6.xlsx'), {
      monday: '2026-11-30', owner: '홍길동', unused: [], notes: [],
      rows: [{ E: '과정개발', F: '[리스크컨설팅] 재무 과정\n- 지난 일', G: '진행중', I: '', L: '', M: '✔', note: '', flags: [] }],
    });
    fs.writeFileSync(path.join(dir, '~$주간보고초안_12월1주차.xlsx'), 'lock');
    const { file } = await makeWeeklyReport(deps, MON);
    const s = await sheet(file, '붙여넣기');
    expect(colF(s)[0]).toBe('[리스크컨설팅] 재무 과정\n- 교안\n- 촬영 12/10(목) 14:00');
    expect(s.getCell(2, 9).value).toBe('[리스크컨설팅] 재무 과정\n- 오픈');
    const g = (await sheet(file, '읽는 법')).getColumn(1).values.join('\n');
    expect(g).toContain('주간보고초안_12월1주차_v6.xlsx');
  });

  it('앱이 만들고 손대지 않은 초안보다, 바깥에서 만들었거나 고친 초안을 지난 초안으로 고른다', async () => {
    const made = path.join(dir, 'made.json');
    const d2 = { ...deps, madeFile: made };
    const v6 = path.join(dir, '주간보고초안_12월2주차_v6.xlsx');
    await writeDraft(v6, { monday: MON, owner: '홍길동', unused: [], notes: [], rows: [] });
    const past = new Date(Date.now() - 3600_000);
    fs.utimesSync(v6, past, past);
    await makeWeeklyReport(d2, MON); // 더 새것이지만 앱이 만든 그대로
    const { file } = await makeWeeklyReport(d2, '2026-12-14');
    const g = (await sheet(file, '읽는 법')).getColumn(1).values.join('\n');
    expect(g).toContain('주간보고초안_12월2주차_v6.xlsx');
  });

  it('고친 초안이 나중에 또 만든 _2 보다 앞선다', async () => {
    const made = path.join(dir, 'made.json');
    const d2 = { ...deps, madeFile: made };
    const first = (await makeWeeklyReport(d2, MON)).file;
    await makeWeeklyReport(d2, MON); // _2 (손대지 않음)
    await writeDraft(first, { monday: MON, owner: '홍길동', unused: [], notes: [], rows: [] }); // 소유자가 고쳐 저장
    const past = new Date(Date.now() - 3600_000);
    fs.utimesSync(first, past, past);
    const { file } = await makeWeeklyReport(d2, '2026-12-14');
    const g = (await sheet(file, '읽는 법')).getColumn(1).values.join('\n');
    expect(g).toContain(`지난 초안: ${path.basename(first)}`);
  });

  it('같은 이름이 있으면 _2', async () => {
    await makeWeeklyReport(deps, MON);
    const { file } = await makeWeeklyReport(deps, MON);
    expect(path.basename(file)).toBe('주간보고초안_12월2주차_2.xlsx');
  });

  it('달력이 없거나, 지난 초안에 붙여넣기 탭이 없어도 만든다', async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('다른');
    await wb.xlsx.writeFile(path.join(dir, '주간보고초안_12월1주차.xlsx'));
    const { file } = await makeWeeklyReport({ ...deps, calendar: undefined }, MON);
    expect(fs.existsSync(file)).toBe(true);
  });

  it('담당자 이름이 비었거나 폴더가 없으면 문장으로 던진다', async () => {
    await expect(makeWeeklyReport({ ...deps, owner: () => ' ' }, MON)).rejects.toThrow('설정에서 주간보고 담당자 이름을 적어 주세요');
    await expect(makeWeeklyReport({ ...deps, dir: () => path.join(dir, 'none') }, MON)).rejects.toThrow('주간보고 저장 폴더가 없습니다');
  });
});
