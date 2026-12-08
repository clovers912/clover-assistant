// 주간보고 초안 만들기 — 주간 할 일(이번 주·다음 주) · 업무 달력 · 지난 초안 엑셀을 모아 새 초안 엑셀을 쓴다.
// electron 을 import 하지 않는다(파일 열기는 부르는 쪽). 위키는 읽기만, 쓰는 곳은 저장 폴더 하나.
import fs from 'node:fs';
import path from 'node:path';
import type { CalEvent, CalendarRange } from '../../shared/calendar';
import { shiftWeek, weekOf, type WeeklyView } from '../../shared/weekly';
import { buildDraft } from './draft';
import type { PrevRow } from './types';
import { readPrevRows, writeDraft } from './xlsx';

export interface WeeklyReportDeps {
  weekly: { view(monday: string): WeeklyView };
  /** 달력이 꺼져 있으면 없음 */
  calendar?: { view(r: CalendarRange): { events: CalEvent[] } };
  /** 저장 폴더(대시보드 설정 reportDir) */
  dir(): string;
  /** C열 담당자(대시보드 설정 reportOwner) */
  owner(): string;
  /** 앱이 만든 초안과 그때의 수정 시각을 적어 두는 파일 — 손대지 않은 초안을 지난 초안 고르기에서 뒤로 미룬다 */
  madeFile?: string;
}

export const NO_DIR = '주간보고 저장 폴더가 없습니다';
const NO_OWNER = '설정에서 주간보고 담당자 이름을 적어 주세요';
const LOCKED = '엑셀에서 초안 파일을 닫고 다시 눌러 주세요';
const MAX_SUFFIX = 50;

/** '12월 2주차' → '주간보고초안_12월2주차' */
export function draftName(label: string): string {
  return `주간보고초안_${label.replace(/\s+/g, '')}`;
}

type Made = Record<string, number>;

function readMade(file?: string): Made {
  if (!file) return {};
  try {
    const o = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Made) : {};
  } catch {
    return {};
  }
}

function rememberMade(file: string | undefined, draft: string): void {
  if (!file) return;
  try {
    const made = readMade(file);
    made[path.basename(draft)] = fs.statSync(draft).mtimeMs;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(made), 'utf8');
  } catch {
    // 기억 못 해도 초안은 이미 만들었다 — 다음 주엔 최신 파일 규칙으로 고른다
  }
}

/**
 * 지난주 초안: 이름이 draftName(지난주) 로 시작하는 .xlsx(엑셀 잠금 파일 ~$ 제외).
 * 소유자가 고쳤거나 바깥에서 만든 것(v6 등)을 앞세우고, 앱이 만든 그대로인 것은 그런 게 없을 때만. 같은 무리 안에선 가장 최근 것.
 */
function findPrev(dir: string, monday: string, made: Made): string | null {
  const stem = draftName(weekOf(shiftWeek(monday, -1)).label);
  let best: { file: string; mtime: number; untouched: boolean } | null = null;
  for (const name of fs.readdirSync(dir)) {
    if (!name.startsWith(stem) || !name.toLowerCase().endsWith('.xlsx')) continue;
    const file = path.join(dir, name);
    let mtime: number;
    try {
      const st = fs.statSync(file);
      if (!st.isFile()) continue;
      mtime = st.mtimeMs;
    } catch {
      continue;
    }
    const untouched = made[name] !== undefined && Math.abs(made[name] - mtime) < 1;
    if (!best || (best.untouched && !untouched) || (best.untouched === untouched && mtime > best.mtime)) best = { file, mtime, untouched };
  }
  return best?.file ?? null;
}

function freeName(dir: string, stem: string, from: number): string | null {
  for (let n = from; n <= MAX_SUFFIX; n++) {
    const file = path.join(dir, `${stem}${n === 1 ? '' : `_${n}`}.xlsx`);
    if (!fs.existsSync(file)) return file;
  }
  return null;
}

const busy = (err: unknown): boolean => ['EBUSY', 'EPERM', 'EACCES'].includes((err as NodeJS.ErrnoException)?.code ?? '');

export async function makeWeeklyReport(d: WeeklyReportDeps, monday: string): Promise<{ file: string }> {
  const owner = d.owner().trim();
  if (!owner) throw new Error(NO_OWNER);
  const dir = d.dir();
  let isDir = false;
  try {
    isDir = !!dir && fs.statSync(dir).isDirectory();
  } catch {
    isDir = false;
  }
  if (!isDir) throw new Error(NO_DIR);

  const week = weekOf(monday);
  const next = shiftWeek(monday, 1);
  const todos = d.weekly.view(monday).items.map((it) => ({ done: it.done, text: it.text }));
  const nextTodos = d.weekly.view(next).items.map((it) => it.text);
  const range: CalendarRange = { from: monday, to: weekOf(next).sunday };
  const events = (d.calendar?.view(range).events ?? [])
    .filter((e) => e.kind === 'work')
    .map((e) => ({ date: e.start, title: e.title, ...(e.time ? { time: e.time } : {}) }));

  const prevFile = findPrev(dir, monday, readMade(d.madeFile));
  let prev: PrevRow[] = [];
  let prevNote: string;
  if (prevFile) {
    try {
      prev = await readPrevRows(prevFile);
      prevNote = `지난 초안: ${path.basename(prevFile)} (행 ${prev.length}개의 머리말·중분류·✔ 를 이어 씀)`;
    } catch {
      prevNote = `지난 초안 ${path.basename(prevFile)} 을 읽지 못해 머리말을 이어 쓰지 못했습니다`;
    }
  } else {
    prevNote = '지난 초안이 없어 머리말을 이어 쓰지 못했습니다 — 모두 새 행입니다';
  }

  const { rows, unused } = buildDraft({ monday, todos, nextTodos, events, prev });
  const notes = [
    `${week.label} 데일리 초안 — 재료: 주간 할 일(이번 주 ${todos.length}줄 · 다음 주 ${nextTodos.length}줄) + 업무 달력 + 지난 초안`,
    prevNote,
    '붙이는 법: 원본 「데일리」 맨 아래 빈 줄에 ① A열 날짜 ② C열 담당자 ③ E~M열 — 세 번 나눠 붙입니다. B·D(회색)는 원본 자동 칸이라 붙이지 않습니다(확인용으로만 채움).',
    '노란 칸 = 추정했거나 비어 있어 확인이 필요한 칸. N열 = 근거(붙이지 않음).',
    'H 완료일은 그 주 금요일로 임시로 넣었습니다 — 붙이면서 고치세요. L 보고항목은 비워 두었습니다(구글시트에서 고름).',
    '「지난주 행 중 …」 탭: 이번 주 할 일에 없어 초안에 넣지 않은 지난 초안 행. 필요하면 거기서 가져다 고쳐 쓰세요.',
    '이 파일을 고쳐 저장하면 다음 주 초안이 고친 내용을 이어 씁니다.',
  ];
  const draft = { monday, owner, rows, unused, notes };

  const stem = draftName(week.label);
  let from = 1;
  for (let attempt = 0; attempt < 2; attempt++) {
    const file = freeName(dir, stem, from);
    if (!file) throw new Error(LOCKED);
    try {
      await writeDraft(file, draft);
      rememberMade(d.madeFile, file);
      return { file };
    } catch (err) {
      if (!busy(err)) throw err;
      const m = /_(\d+)\.xlsx$/.exec(file);
      from = (m ? Number(m[1]) : 1) + 1;
    }
  }
  throw new Error(LOCKED);
}
