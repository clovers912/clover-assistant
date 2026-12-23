// 대시보드(포크) IPC — 주간 할 일 · 대시보드 설정 · 업무딸깍 · 스터디 · 인사/날씨 · 뉴스.
// 인자는 여기서 모두 검사한다. renderer 는 경로를 보내지 않는다(툴은 id, 스터디는 파일 이름, 뉴스는 id).
// electron 을 import 하지 않는다 — 대화상자·열기·실행은 deps 로 받는다(시험이 가짜를 넣는다).
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { CALENDAR_KINDS, type CalendarKind } from '../../shared/calendar';
import {
  TOOLS_MAX,
  TOOL_NAME_MAX,
  greetingNameProblem,
  newsKeywordsProblem,
  type DashboardSettings,
} from '../../shared/dashboard';
import type { GreetingView } from '../../shared/greeting';
import type { NewsView } from '../../shared/news';
import type { TrendsView } from '../../shared/trends';
import type { TarotLogEntry, TarotView } from '../../shared/tarot';
import { STUDY_FILE_RE, type StudyView } from '../../shared/study';
import { weekOf, weeklyTextProblem, type WeeklyHistoryWeek, type WeeklyRecordWeek, type WeeklyLineRef, type WeeklyView } from '../../shared/weekly';
import type { DashboardStore } from './store';
import { launchSpecOf, toolPathProblem, type LaunchSpec } from './tools';
import type { WeeklyService } from '../weekly/service';
import { NO_DIR } from '../weeklyReport/service';
import type { StudyService } from '../study/service';
import type { NewsService } from '../news/service';
import type { TrendsService } from '../trends/service';
import type { TarotService } from '../tarot/service';
import type { WeatherService } from '../weather/service';
import { DASHBOARD_IPC } from '../../shared/dashboardIpc';
import { EMPTY_GRAPH, type GraphData } from '../../shared/graph';

export { DASHBOARD_IPC, DASHBOARD_EVENT_KINDS, type DashboardEventKind } from '../../shared/dashboardIpc';


export interface DashboardIpcDeps {
  weekly: Pick<WeeklyService, 'view' | 'history' | 'record' | 'add' | 'setDone' | 'edit' | 'remove' | 'carry' | 'postpone' | 'hideCarry'>;
  store: Pick<DashboardStore, 'get' | 'update'>;
  study: Pick<StudyService, 'view' | 'resolve'>;
  news: Pick<NewsService, 'view' | 'linkOf'>;
  /** 지금 뜨는 검색어(없으면 빈 목록) */
  trends?: Pick<TrendsService, 'view' | 'linkOf'>;
  /** 오늘의 타로(사이드바 — 없으면 뽑을 수 없음) */
  tarot?: Pick<TarotService, 'view' | 'draw' | 'log'>;
  weather: Pick<WeatherService, 'current'>;
  /** 앱을 띄울 때 그날 첫 실행이었나 */
  firstToday: () => boolean;
  launch: (spec: LaunchSpec) => Promise<void>;
  openPath: (p: string) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  /** 툴 파일 고르기 대화상자. 취소면 null */
  pickToolFile: () => Promise<string | null>;
  /** 폴더 고르기 대화상자(기본 제목: 스터디 폴더). 취소면 null */
  pickFolder: (title?: string) => Promise<string | null>;
  /** 설정이 바뀐 뒤(뉴스 키워드 → 다시 받기, 스터디 폴더 → 다시 감시, 방송) */
  afterSettings: (changed: keyof DashboardSettings) => void;
  /** 주간 파일을 쓴 뒤 방송 */
  afterWeekly: () => void;
  /** 파일이 있나(툴 실행 전) — 시험이 덮어쓴다 */
  exists?: (p: string) => boolean;
  /** 주간 파일을 쓰면 안 되는 이유(위키 「없음」 · 위키 폴더 없음). 쓸 수 있으면 null */
  weeklyWriteBlock?: () => string | null;
  /** 주간보고 초안 만들고 열기 — 만든 파일 경로 */
  report?: (monday: string) => Promise<{ file: string }>;
  /** 위키 항해 지도 데이터(두 볼트를 읽기만) — 없으면 빈 지도 */
  graph?: () => Promise<GraphData>;
}

type Register = (channel: string, fn: (event: unknown, ...args: unknown[]) => unknown) => void;

const bad = (what: string): Error => new Error(`잘못된 요청입니다: ${what}`);

function requireMonday(v: unknown): string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw bad('주');
  let ok = false;
  try {
    ok = weekOf(v).monday === v;
  } catch {
    ok = false;
  }
  if (!ok) throw bad('주');
  return v;
}

function requireRef(v: unknown): WeeklyLineRef {
  const r = v as Partial<WeeklyLineRef> | null;
  if (!r || typeof r !== 'object' || !Number.isInteger(r.line) || (r.line as number) < 0 || (r.line as number) > 9999) throw bad('줄');
  if (typeof r.text !== 'string' || r.text.length > 400) throw bad('줄');
  return { line: r.line as number, text: r.text };
}

function requireText(v: unknown): string {
  const p = weeklyTextProblem(v);
  if (p) throw new Error(p);
  return (v as string).trim();
}

function requireToolId(store: DashboardIpcDeps['store'], v: unknown): string {
  if (typeof v !== 'string' || !store.get().tools.some((t) => t.id === v)) throw bad('툴');
  return v;
}

function toolNameProblem(v: unknown): string | null {
  if (typeof v !== 'string') return '툴 이름이 글자가 아닙니다';
  const t = v.trim();
  if (t.length === 0) return '툴 이름을 넣으세요';
  if (t.length > TOOL_NAME_MAX) return `툴 이름은 ${TOOL_NAME_MAX}자까지입니다`;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(t)) return '툴 이름에 쓸 수 없는 글자가 있습니다';
  return null;
}

export function registerDashboardIpc(handle: Register, d: DashboardIpcDeps): void {
  const C = DASHBOARD_IPC;
  const exists = d.exists ?? ((p: string) => fs.existsSync(p));
  const wrote = (v: WeeklyView): WeeklyView => {
    d.afterWeekly();
    return v;
  };
  /** 쓰는 핸들러 앞 문지기 — 위키가 없으면 빈 볼트 골격을 만들지 않게 */
  const canWrite = (): void => {
    const why = d.weeklyWriteBlock?.() ?? null;
    if (why) throw new Error(why);
  };

  // ---- 주간 할 일
  handle(C.getWeekly, (_e, monday): WeeklyView => d.weekly.view(requireMonday(monday)));
  handle(C.getWeeklyHistory, (_e, monday): WeeklyHistoryWeek[] => d.weekly.history(requireMonday(monday)));
  handle(C.getWeeklyRecord, (_e, monday): WeeklyRecordWeek[] => d.weekly.record(requireMonday(monday)));
  handle(C.weeklyAdd, (_e, monday, text): WeeklyView => (canWrite(), wrote(d.weekly.add(requireMonday(monday), requireText(text)))));
  handle(C.weeklySetDone, (_e, monday, ref, done): WeeklyView => {
    if (typeof done !== 'boolean') throw bad('완료 여부');
    canWrite();
    return wrote(d.weekly.setDone(requireMonday(monday), requireRef(ref), done));
  });
  handle(C.weeklyEdit, (_e, monday, ref, text): WeeklyView => (canWrite(), wrote(d.weekly.edit(requireMonday(monday), requireRef(ref), requireText(text)))));
  handle(C.weeklyRemove, (_e, monday, ref): WeeklyView => (canWrite(), wrote(d.weekly.remove(requireMonday(monday), requireRef(ref)))));
  handle(C.weeklyCarry, (_e, monday, refs): WeeklyView => {
    if (!Array.isArray(refs) || refs.length < 1 || refs.length > 50) throw bad('가져올 줄');
    canWrite();
    return wrote(d.weekly.carry(requireMonday(monday), refs.map(requireRef)));
  });
  handle(C.weeklyPostpone, (_e, monday, refs): WeeklyView => {
    if (!Array.isArray(refs) || refs.length < 1 || refs.length > 50) throw bad('미룰 줄');
    canWrite();
    return wrote(d.weekly.postpone(requireMonday(monday), refs.map(requireRef)));
  });
  handle(C.weeklyHideCarry, (_e, monday): WeeklyView => wrote(d.weekly.hideCarry(requireMonday(monday))));
  // 위키 항해 지도 — 인자 없음
  handle(C.getGraph, async (): Promise<GraphData> => (d.graph ? d.graph() : { ...EMPTY_GRAPH, groups: [], nodes: [], links: [] }));
  // 주간보고 초안 — 저장 폴더가 없어졌으면 다시 고르게 하고 기억한 뒤 한 번 더. 취소면 빈 경로
  handle(C.weeklyReport, async (_e, monday): Promise<{ file: string }> => {
    const m = requireMonday(monday);
    if (!d.report) throw new Error('주간보고를 쓸 수 없습니다');
    try {
      return await d.report(m);
    } catch (err) {
      if ((err as Error)?.message !== NO_DIR) throw err;
      const dir = await d.pickFolder('주간보고 저장 폴더 고르기');
      if (!dir) return { file: '' };
      save({ reportDir: dir }, 'reportDir');
      return d.report(m);
    }
  });

  // ---- 대시보드 설정
  const save = (patch: Partial<DashboardSettings>, changed: keyof DashboardSettings): DashboardSettings => {
    const out = d.store.update(patch);
    d.afterSettings(changed);
    return out;
  };
  handle(C.getDashboard, (): DashboardSettings => d.store.get());
  handle(C.setGreetingName, (_e, name): DashboardSettings => {
    const trimmed = typeof name === 'string' ? name.trim() : name;
    const p = greetingNameProblem(trimmed);
    if (p) throw new Error(p);
    return save({ greetingName: trimmed as string }, 'greetingName');
  });
  handle(C.setNewsKeywords, (_e, list): DashboardSettings => {
    const p = newsKeywordsProblem(list);
    if (p) throw new Error(p);
    return save({ newsKeywords: (list as string[]).map((k) => k.trim()) }, 'newsKeywords');
  });
  handle(C.chooseStudyDir, async (): Promise<DashboardSettings> => {
    const dir = await d.pickFolder();
    if (!dir) return d.store.get();
    return save({ studyDir: dir }, 'studyDir');
  });
  handle(C.setCalendarShow, (_e, kind, on): DashboardSettings => {
    if (typeof kind !== 'string' || !(CALENDAR_KINDS as readonly string[]).includes(kind)) throw bad('달력 종류');
    if (typeof on !== 'boolean') throw bad('켜짐');
    const show = { ...d.store.get().show, [kind as CalendarKind]: on };
    return save({ show }, 'show');
  });

  // ---- 업무딸깍
  handle(C.runTool, async (_e, id): Promise<void> => {
    const tool = d.store.get().tools.find((t) => t.id === requireToolId(d.store, id));
    if (!tool) throw bad('툴');
    const spec = launchSpecOf(tool.path);
    if (!spec || toolPathProblem(tool.path)) throw new Error('실행할 수 없는 툴입니다');
    if (!exists(tool.path)) throw new Error('툴을 찾을 수 없습니다');
    await d.launch(spec);
  });
  handle(C.addTool, async (): Promise<DashboardSettings> => {
    const cur = d.store.get();
    if (cur.tools.length >= TOOLS_MAX) throw new Error(`툴은 ${TOOLS_MAX}개까지 등록할 수 있습니다`);
    const p = await d.pickToolFile();
    if (!p) return cur;
    const problem = toolPathProblem(p);
    if (problem) throw new Error(problem);
    const name = path.win32.basename(p, path.win32.extname(p)).slice(0, TOOL_NAME_MAX) || '툴';
    return save({ tools: [...cur.tools, { id: randomUUID(), name, path: p }] }, 'tools');
  });
  handle(C.renameTool, (_e, id, name): DashboardSettings => {
    const tid = requireToolId(d.store, id);
    const p = toolNameProblem(name);
    if (p) throw new Error(p);
    const tools = d.store.get().tools.map((t) => (t.id === tid ? { ...t, name: (name as string).trim() } : t));
    return save({ tools }, 'tools');
  });
  handle(C.removeTool, (_e, id): DashboardSettings => {
    const tid = requireToolId(d.store, id);
    return save({ tools: d.store.get().tools.filter((t) => t.id !== tid) }, 'tools');
  });
  handle(C.moveTool, (_e, id, dir): DashboardSettings => {
    const tid = requireToolId(d.store, id);
    if (dir !== -1 && dir !== 1) throw bad('옮길 방향');
    const tools = [...d.store.get().tools];
    const i = tools.findIndex((t) => t.id === tid);
    const j = i + dir;
    if (j < 0 || j >= tools.length) return d.store.get();
    [tools[i], tools[j]] = [tools[j], tools[i]];
    return save({ tools }, 'tools');
  });

  // ---- 스터디
  handle(C.getStudy, (): StudyView => d.study.view());
  handle(C.openStudy, async (_e, file): Promise<void> => {
    if (typeof file !== 'string' || !STUDY_FILE_RE.test(file)) throw bad('브리핑 파일');
    const abs = d.study.resolve(file);
    if (!abs) throw new Error('브리핑 파일을 찾을 수 없습니다');
    await d.openPath(abs);
  });

  // ---- 인사 · 뉴스
  handle(C.getGreeting, (): GreetingView => ({ firstToday: d.firstToday(), weather: d.weather.current() }));
  handle(C.getNews, (): NewsView => d.news.view());
  handle(C.openNews, async (_e, id): Promise<void> => {
    if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) throw bad('기사');
    const link = d.news.linkOf(id);
    if (!link || !link.startsWith('https://')) throw new Error('열 수 없는 기사입니다');
    await d.openExternal(link);
  });

  // ---- 지금 뜨는 검색어 — 렌더러는 id 만 보낸다. 여는 주소는 main 이 고정 호스트(news.google.com)로 만든다
  handle(C.getTrends, (): TrendsView => d.trends?.view() ?? { items: [] });
  handle(C.openTrend, async (_e, id): Promise<void> => {
    if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) throw bad('검색어');
    const link = d.trends?.linkOf(id) ?? null;
    if (!link || !link.startsWith('https://news.google.com/')) throw new Error('열 수 없는 검색어입니다');
    await d.openExternal(link);
  });

  // ---- 오늘의 타로 — 인자 없음. 뽑기는 main 이 하고 하루 한 장으로 묶는다
  handle(C.getTarot, (): TarotView | null => d.tarot?.view() ?? null);
  handle(C.getTarotLog, (): TarotLogEntry[] => d.tarot?.log() ?? []);
  handle(C.drawTarot, (): TarotView => {
    if (!d.tarot) throw new Error('타로를 뽑을 수 없습니다');
    return d.tarot.draw();
  });
}
