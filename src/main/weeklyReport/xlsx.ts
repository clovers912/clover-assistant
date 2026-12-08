// 주간보고 초안 엑셀 쓰기 · 지난 초안 읽기(exceljs — 순수 JS). electron 을 import 하지 않는다.
// 탭: 읽는 법 / 붙여넣기(A~M + N 근거) / 지난주 행 중 이번 주 할 일에 없는 것.
import ExcelJS from 'exceljs';
import type { DraftFile, PrevRow } from './types';

export const HEADERS = [
  '날짜', '주차', '담당자', '대분류', '중분류', '금주 업무 내용 ([항목])', '상태', '완료일',
  '차주 계획', '이슈\n체크', '이슈 사유', '보고항목', '보고포함 ✔',
] as const;
const NOTE_HEADER = '근거 · 확인할 점 (붙이지 않음)';
export const PASTE_SHEET = '붙여넣기';
const UNUSED_SHEET = '지난주 행 중 이번 주 할 일에 없는 것';
const GUIDE_SHEET = '읽는 법';

/** 원본 「설정」 탭 H4:I16 — 중분류 → 대분류 */
export const BIG: Record<string, string> = {
  과정개발: '신규',
  '수주-위탁사': '제휴·수주',
  '수주-가족사': '제휴·수주',
  제휴: '제휴·수주',
  평생교육: '평생교육',
  과정관리: '위탁',
  아카이브: '정부사업',
  AI기초: '정부사업',
  온드미디어: '위탁',
  이코노미스트리더스: '위탁',
  B2C: 'B2C',
  KGEDU: '위탁',
  기타: '기타',
};

const solid = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${argb}` } });
const YEL = solid('FFF2A8');
const GRY = solid('E7E6E6');
const HDR = solid('D9E8D2');
const WRAP: Partial<ExcelJS.Alignment> = { wrapText: true, vertical: 'top' };
const COLS = 'ABCDEFGHIJKLMN';

/** 엑셀 날짜 칸 값 — exceljs 는 Date 를 UTC 기준 일련번호로 바꾸므로 UTC 자정으로 만든다(로컬 자정이면 한국에선 하루 앞당겨짐) */
function excelDate(ymd: string, addDays = 0): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + addDays));
}

const weekFormula = (r: number): string =>
  `IF($A${r}="","",MONTH($A${r})&"월 "&(WEEKNUM($A${r},2)-WEEKNUM(DATE(YEAR($A${r}),MONTH($A${r}),1),2)+1)&"주차")`;

function header(ws: ExcelJS.Worksheet, names: readonly string[]): void {
  names.forEach((v, i) => {
    const c = ws.getCell(1, i + 1);
    c.value = v;
    c.fill = HDR;
    c.font = { bold: true };
    c.alignment = WRAP;
  });
}

function widths(ws: ExcelJS.Worksheet, w: number[]): void {
  w.forEach((n, i) => {
    ws.getColumn(i + 1).width = n;
  });
}

export async function writeDraft(file: string, d: DraftFile): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const guide = wb.addWorksheet(GUIDE_SHEET);
  d.notes.forEach((t, i) => {
    guide.getCell(i + 1, 1).value = t;
  });
  guide.getColumn(1).width = 120;

  const s = wb.addWorksheet(PASTE_SHEET);
  header(s, [...HEADERS, NOTE_HEADER]);
  const fri = excelDate(d.monday, 4);
  d.rows.forEach((r, k) => {
    const n = k + 2;
    const vals: (ExcelJS.CellValue | undefined)[] = [
      excelDate(d.monday),
      { formula: weekFormula(n) } as ExcelJS.CellFormulaValue,
      d.owner,
      BIG[r.E] || undefined,
      r.E || undefined,
      r.F || undefined,
      r.G,
      r.F ? fri : undefined,
      r.I || undefined,
      undefined,
      undefined,
      undefined, // L 보고항목 — 구글시트에서 고른다
      r.M || undefined,
      r.note || undefined,
    ];
    vals.forEach((v, i) => {
      const c = s.getCell(n, i + 1);
      if (v !== undefined) c.value = v;
      c.alignment = WRAP;
      const col = COLS[i];
      if (col === 'B' || col === 'D') c.fill = GRY;
      if ((r.flags as string[]).includes(col)) c.fill = YEL;
    });
    s.getCell(n, 1).numFmt = 'yyyy-mm-dd';
    s.getCell(n, 8).numFmt = 'yyyy-mm-dd';
  });
  widths(s, [11, 8, 8, 8, 12, 60, 8, 11, 45, 6, 10, 30, 6, 50]);

  const g = wb.addWorksheet(UNUSED_SHEET);
  header(g, HEADERS);
  d.unused.forEach((p, k) => {
    const n = k + 2;
    const vals: [number, string][] = [[5, p.E], [6, p.F], [9, p.I], [12, p.L], [13, p.M]];
    for (const [c, v] of vals) {
      const cell = g.getCell(n, c);
      if (v) cell.value = v;
      cell.alignment = WRAP;
    }
  });
  widths(g, [11, 10, 8, 8, 12, 60, 8, 11, 45, 6, 10, 30, 6]);

  await wb.xlsx.writeFile(file);
}

/** 셀 값을 글자로 — 서식 있는 글(richText)·수식 결과도 글자로 */
function text(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return '';
  const o = v as { richText?: { text: string }[]; result?: unknown; text?: unknown };
  if (Array.isArray(o.richText)) return o.richText.map((t) => t.text).join('');
  if (typeof o.text === 'string') return o.text;
  if (typeof o.result === 'string') return o.result;
  return '';
}

/** 지난 초안의 「붙여넣기」 탭 → 행. 탭이 없으면 빈 목록. F·I 가 둘 다 빈 행은 건너뛴다 */
export async function readPrevRows(file: string): Promise<PrevRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const s = wb.getWorksheet(PASTE_SHEET);
  if (!s) return [];
  const out: PrevRow[] = [];
  for (let n = 2; n <= s.rowCount; n++) {
    const at = (c: number): string => text(s.getCell(n, c).value).replace(/\r\n/g, '\n');
    const row: PrevRow = { E: at(5), F: at(6), I: at(9), L: at(12), M: at(13) };
    if (!row.F && !row.I) continue;
    out.push(row);
  }
  return out;
}
