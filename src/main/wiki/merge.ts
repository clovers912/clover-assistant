// 팀 위키 할 일과 개인 위키 잇기(2.9단계 명세 §3). electron 을 import 하지 않는 모듈이다.
// 파일 스냅샷에 팀 위키 할 일(내 것)을 합친다. 팀 할 일이 새로 오면 위키 파일을 다시 읽지 않고 팀 할 일만 바꿔
// 구간·건수·주간 트랙을 다시 매긴다. 구간 규칙은 snapshot.ts 와 같다(buckets.ts·calendar.ts).
import type { Holiday, Snapshot, Task, TaskStatus } from '../../shared/types';
import { bucketOf, orderTasks, overdueDaysOf } from './buckets';
import { BusinessCalendar, addDays, buildWeekInfo, isValidYmd, mondayOf } from './calendar';

export interface MergeOptions {
  /** 오늘(YYYY-MM-DD, 로컬). 보통 base 를 만든 날(base.week.today) */
  today: string;
  holidays: readonly Holiday[];
}

/** 스냅샷에 들어가는 상태(열린 것만 — snapshot.ts 와 같다) */
const OPEN_STATUSES: ReadonlySet<TaskStatus> = new Set<TaskStatus>(['open', 'wip']);

/** 구간·지난 영업일 수를 다시 매긴 사본. snapshot.ts 와 같은 순서(지난 영업일 수를 먼저 세고 → 구간) */
function withBucket(task: Task, today: string, friday: string, cal: BusinessCalendar): Task {
  const out: Task = { ...task };
  delete out.overdueDays;
  const overdueDays = out.due !== undefined && out.due < today ? overdueDaysOf(out.due, today, cal) : undefined;
  out.bucket = bucketOf({ ...out, overdueDays }, today, friday);
  if (overdueDays !== undefined) out.overdueDays = overdueDays;
  return out;
}

/** 합칠 팀 위키 할 일 하나를 다듬는다(2.9단계 §3 — 구간 규칙은 체크박스와 같다). 넣을 수 없으면 null */
function cleanTeamTask(task: Task): Task | null {
  if (!task || typeof task !== 'object' || typeof task.id !== 'string' || !task.id.startsWith('t:')) return null;
  if (!OPEN_STATUSES.has(task.status)) return null;
  const out: Task = { ...task, source: 'team' };
  if (out.due !== undefined && !isValidYmd(out.due)) delete out.due;
  return out;
}

/** 파일 스냅샷에 더할 할 일(팀 위키 내 것) */
export interface ExtraTasks {
  team?: readonly Task[];
}

/**
 * base(파일 스냅샷)의 팀 할 일을 빼고 extra 의 팀 할 일을 넣은 뒤 구간·순서·counts·주간 트랙을 다시 매긴다.
 * base 의 큐레이션·체크박스 항목은 그대로 둔다(같은 날이면 같은 객체) — 날짜가 base 와 다르면 그것들도 오늘 기준으로
 * 구간을 다시 매긴다. 같은 ID 의 할 일이 둘이면 처음 것만, base 항목과 ID 가 같으면 넣지 않는다.
 * 팀 할 일은 체크박스와 같은 구간 규칙이다(2.9단계 §3).
 * 파일은 다시 읽지 않는다. base·extra 는 고치지 않는다.
 */
export function mergeExtraTasks(base: Snapshot, extra: ExtraTasks, opts: MergeOptions): Snapshot {
  const { today } = opts;
  if (!isValidYmd(today)) throw new Error(`오늘 날짜 형식이 아님(YYYY-MM-DD): ${String(today)}`);
  const cal = new BusinessCalendar(Array.isArray(opts.holidays) ? opts.holidays : []);
  const friday = addDays(mondayOf(today), 4);
  const sameDay = base.week.today === today;

  const all: Task[] = [];
  const ids = new Set<string>();
  for (const task of base.tasks) {
    if (task.source === 'team') continue;
    all.push(sameDay ? task : withBucket(task, today, friday, cal));
    ids.add(task.id);
  }
  const add = (list: readonly Task[] | undefined, clean: (t: Task) => Task | null): void => {
    for (const raw of Array.isArray(list) ? list : []) {
      const task = clean(raw);
      if (!task || ids.has(task.id)) continue;
      ids.add(task.id);
      all.push(withBucket(task, today, friday, cal));
    }
  };
  add(extra.team, cleanTeamTask);

  const { tasks, counts } = orderTasks(all);
  const week = buildWeekInfo(today, cal, tasks, counts.overdue);
  return { ...base, week, tasks, counts, warnings: [...base.warnings] };
}

/**
 * 개인 위키가 없을 때의 빈 개인 스냅샷(2.9단계 §3): 할 일 없음, 주간 트랙은 오늘 기준, 문서 0개, personalMissing.
 * 팀 동기화가 켜져 있을 때만 쓴다 — 팀 것을 여기에 합친다.
 */
export function emptyPersonalSnapshot(opts: { today: string; holidays: readonly Holiday[]; wikiRoot: string; now?: Date }): Snapshot {
  const { today } = opts;
  if (!isValidYmd(today)) throw new Error(`오늘 날짜 형식이 아님(YYYY-MM-DD): ${String(today)}`);
  const cal = new BusinessCalendar(Array.isArray(opts.holidays) ? [...opts.holidays] : []);
  const counts = { overdue: 0, thisWeek: 0, chased: 0, stale: 0, other: 0 };
  return {
    generatedAt: (opts.now ?? new Date()).toISOString(),
    wikiRoot: opts.wikiRoot,
    week: buildWeekInfo(today, cal, [], 0),
    tasks: [],
    counts,
    pageCount: 0,
    warnings: [],
    partial: false,
    personalMissing: true,
  };
}
