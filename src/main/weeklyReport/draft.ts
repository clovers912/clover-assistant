// 주간보고 초안 규칙 — 할 일 · 다음 주 할 일 · 업무 일정 · 지난 초안 행 → 데일리 행. 순수 함수(파일·electron 없음).
// 규칙의 원본은 2026-12-08 시험 스크립트 v6(소유자가 여섯 번 고쳐 확정). 설계 docs/superpowers/specs/2026-12-08-weekly-report-design.md
import type { FlagCol, PrevRow, ReportRow } from './types';

export interface DraftEvent {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 종일이면 없음 */
  time?: string;
  title: string;
}

export interface DraftInput {
  /** 그 주 월요일 */
  monday: string;
  /** 이번 주 할 일 */
  todos: { done: boolean; text: string }[];
  /** 다음 주 할 일(완료 여부 무시) */
  nextTodos: string[];
  /** 업무 달력 일정(이번 주 ~ 다음 주) */
  events: DraftEvent[];
  /** 지난 초안 「붙여넣기」 행 */
  prev: PrevRow[];
}

/** 업무 내용이 아니라 빼는 일정 — 제목에 이 말이 들어 있으면 뺀다 */
export const LEAVE_TITLES: readonly string[] = ['연차', '반차', '오전반차', '오후반차'];

/** 할 일·일정 → 지난 행 짝짓기(앞이 먼저): [지난 F 에서 찾을 말, 할 일·일정 제목에서 찾을 말들] */
const GROUPS: readonly [string, readonly string[]][] = [
  ['[이코노미스트', []],
  ['리스크컨설팅', ['리스크컨설팅']],
  ['KGPICK', ['KGPICK']],
  ['롯데인재개발원', ['롯데']],
  ['[개인정보', ['개인정보']],
  ['[법정필수]', ['법정필수', '장애인', '성희롱', '괴롭힘', '4대', '윤리경영']],
  ['워크숍', ['영업 천재', '웹툰', '학산']],
];
/** 앞말을 덜지 않는 묶음(낱말이 곧 하위 과정 이름) */
const NO_TRIM = new Set(['[법정필수]', '워크숍']);
const ECONOMIST = '이코노미스트리더스';
const WD = '월화수목금토일';

function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** '12/7(월)' */
function md(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return `${m}/${d}(${WD[dow]})`;
}

interface Ev extends DraftEvent {
  thisWeek: boolean;
}

/** 같은 제목은 한 줄로 — [제목, '12/15(화) 09:00 · 12/16(수) 09:00'] */
function evLines(evs: Ev[]): [string, string][] {
  const seen = new Map<string, string[]>();
  for (const e of evs) {
    const when = md(e.date) + (e.time ? ` ${e.time}` : '');
    const list = seen.get(e.title);
    if (list) list.push(when);
    else seen.set(e.title, [when]);
  }
  return [...seen].map(([t, w]) => [t, w.join(' · ')]);
}

const squash = (s: string): string => s.replace(/\s+/g, '');
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 회차 번호(1800~1999) +1 — 앞뒤가 숫자인 긴 수(과정키 등)는 건드리지 않는다 */
const incIssue = (t: string): string => t.replace(/(?<!\d)1[89]\d\d(?!\d)/g, (m) => String(Number(m) + 1));
const offHours = (t?: string): boolean => !!t && !(t >= '07:00' && t <= '19:00');

function groupOf(text: string): string | null {
  for (const [key, words] of GROUPS) if (words.some((w) => text.includes(w))) return key;
  return null;
}

export function buildDraft(i: DraftInput): { rows: ReportRow[]; unused: PrevRow[] } {
  const rows: ReportRow[] = [];
  const used = new Set<PrevRow>();
  const row = (r: Omit<ReportRow, 'flags'>, flags: FlagCol[] = []): void => {
    rows.push({ ...r, flags });
  };

  // 0 매주 반복 — 이코노미스트 콘텐츠 업로드(할 일에 적지 않는 운영 업무). 지난 행의 회차 번호 +1
  const eco = i.prev.find((p) => p.E === ECONOMIST);
  if (eco) {
    used.add(eco);
    row(
      { E: eco.E, F: incIssue(eco.F).trimEnd(), G: '진행중', I: incIssue(eco.I).trimEnd(), L: eco.L, M: eco.M,
        note: '매주 반복 업무 — 지난주 행의 회차 번호를 1씩 올림. 이번 주 실제 회차와 맞는지 확인' },
      ['F', 'I'],
    );
  }

  // 일정: 업무만 들어온다. 연차류를 빼고 이번 주 / 다음 주로 가른다
  const w0 = i.monday;
  const w6 = addDays(w0, 6);
  const n0 = addDays(w0, 7);
  const n6 = addDays(w0, 13);
  const events: Ev[] = [];
  for (const e of i.events) {
    const title = e.title.trim();
    if (LEAVE_TITLES.some((w) => title.includes(w))) continue; // 「윤영욱 연차」「오후반차(병원)」도
    if (e.date >= w0 && e.date <= w6) events.push({ ...e, title, thisWeek: true });
    else if (e.date >= n0 && e.date <= n6) events.push({ ...e, title, thisWeek: false });
  }

  // 묶음 나누기
  const todoB = new Map<string, { done: boolean; text: string }[]>();
  const nextB = new Map<string, string[]>();
  const evB = new Map<string, Ev[]>();
  const push = <T>(m: Map<string, T[]>, k: string, v: T): void => {
    const l = m.get(k);
    if (l) l.push(v);
    else m.set(k, [v]);
  };
  let looseTodo: { done: boolean; text: string }[] = [];
  let looseNext: string[] = [];
  let looseEv: Ev[] = [];
  for (const t of i.nextTodos) {
    const k = groupOf(t);
    if (k) push(nextB, k, t);
    else looseNext.push(t);
  }
  for (const t of i.todos) {
    const k = groupOf(t.text);
    if (k) push(todoB, k, t);
    else looseTodo.push(t);
  }
  for (const e of events) {
    const k = groupOf(e.title);
    if (k) push(evB, k, e);
    else looseEv.push(e);
  }

  for (const [key, words] of GROUPS) {
    let ts = todoB.get(key) ?? [];
    const evs = evB.get(key) ?? [];
    const nts = nextB.get(key) ?? [];
    if (!ts.length && !evs.length && !nts.length) continue;
    const p = i.prev.find((v) => !used.has(v) && v.F.includes(key));
    if (!p) {
      // 지난 행이 없다 → 새 행 규칙으로
      looseTodo = looseTodo.concat(ts);
      looseNext = looseNext.concat(nts);
      looseEv = looseEv.concat(evs);
      continue;
    }
    used.add(p);
    // 머리말만 — 지난주 불릿은 지난주에 한 일
    const h = key === 'KGPICK' ? '[KGPICK]' : p.F.split('\n')[0].trim();
    ts = [...ts.filter((x) => x.done), ...ts.filter((x) => !x.done)];
    // 머리말을 되풀이하는 앞말은 뺀다(「롯데 WBS…」→「WBS…」), 머리말에 이미 있는 괄호도 뺀다
    const pat = !NO_TRIM.has(key) && words.length ? new RegExp(`^(${words.map(escapeRe).join('|')})(\\([^)]*\\))?\\s+`) : null;
    const trim = (t: string): string => {
      const a = pat ? t.replace(pat, '') || t : t;
      return a
        .split(/(\([^)]*\))/)
        .filter((x) => !(x.startsWith('(') && h.includes(x)))
        .join('')
        .trim();
    };
    const now = evLines(evs.filter((e) => e.thisWeek));
    const nxt = evLines(evs.filter((e) => !e.thisWeek));
    const bul: string[] = [];
    const merged = new Set<string>();
    for (const { done, text } of ts) {
      let line = `- ${trim(text)}`;
      for (const [title, when] of now) {
        if (squash(title).includes(squash(text)) || squash(text).includes(squash(title))) {
          line += ` ${when}`;
          merged.add(title);
        }
      }
      bul.push(line);
      if (key === 'KGPICK' && done && text.includes('게시') && p.I.includes('\n')) {
        for (const x of p.I.split('\n').slice(1)) if (x.trim()) bul.push(`  ${x.trim().replace(/^[- ]+/, '')}`);
      }
    }
    for (const [title, when] of now) if (!merged.has(title)) bul.push(`- ${trim(title)} ${when}`);
    const plan = [...nts.map((t) => `- ${trim(t)}`), ...nxt.map(([title, when]) => `- ${trim(title)} ${when}`)];
    // 할 일이 모두 끝났을 때만 완료. 이번 주 일정만 있는 행은 아직 진행중(월요일에 만들므로)
    const G: ReportRow['G'] = ts.length || now.length ? (ts.length && ts.every((t) => t.done) ? '완료' : '진행중') : '미착수';
    const I = plan.length ? [h, ...plan].join('\n') : '';
    const flags: FlagCol[] = [];
    const src = [
      ...ts.map((t) => `할 일 「${t.text}」(${t.done ? '완료' : '미완료'})`),
      ...nts.map((t) => `다음 주 할 일 「${t}」`),
      ...evs.map((e) => `일정 「${e.title}」 ${md(e.date)}${e.time ? ` ${e.time}` : ''}`),
    ];
    let note = `지난주 행의 머리말·중분류·보고항목 + ${src.join(' · ')}`;
    if (p.M && !I) {
      flags.push('I'); // ✔ 인데 차주 칸이 비면 양식 위반
      note += ' — ✔ 행이라 차주 계획이 필요합니다';
    }
    if (key === '워크숍') {
      flags.push('F');
      note += ' — 워크숍이 끝났으면 머리말을 바꿔 주세요';
    }
    const odd = evs.filter((e) => offHours(e.time));
    if (odd.length) {
      if (!flags.includes('F')) flags.push('F');
      note += ` — 근무시간 밖 일정 ${odd.map((e) => `${md(e.date)} ${e.time}`).join(', ')}: 구글 캘린더 시간이 맞는지 확인`;
    }
    row({ E: p.E, F: [h, ...bul].join('\n'), G, I, L: p.L, M: p.M, note }, flags);
  }

  const NEW: FlagCol[] = ['E', 'G'];
  for (const t of looseNext) row({ E: '', F: '', G: '미착수', I: t, L: '', M: '', note: '다음 주 할 일 — 지난주에 같은 건 없음 → 새 행' }, [...NEW]);
  for (const t of looseTodo) {
    row(
      { E: '', F: t.text, G: t.done ? '완료' : '진행중', I: '', L: '', M: '',
        note: '지난주에 같은 건 없음 → 새 행. 어느 건인지(중분류·보고항목) 골라 주세요' },
      [...NEW],
    );
  }
  for (const [title, when] of evLines(looseEv.filter((e) => e.thisWeek))) {
    row({ E: '', F: `${title} ${when}`, G: '진행중', I: '', L: '', M: '', note: '달력 일정(업무) — 지난주에 같은 건 없음 → 새 행' }, [...NEW]);
  }
  for (const [title, when] of evLines(looseEv.filter((e) => !e.thisWeek))) {
    row({ E: '', F: '', G: '미착수', I: `${title} ${when}`, L: '', M: '', note: '다음 주 달력 일정(업무) — 지난주에 같은 건 없음 → 새 행' }, [...NEW]);
  }

  return { rows, unused: i.prev.filter((p) => !used.has(p)) };
}
