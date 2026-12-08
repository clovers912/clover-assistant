# 주간보고 초안 버튼 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 대시보드 「이번 주 할 일」 패널의 「주간보고」 버튼 → 고른 주의 데일리 붙여넣기 초안 엑셀을 만들어 연다.

**Architecture:** 규칙은 순수 함수 `buildDraft`(main, electron·fs 없음). 엑셀 읽기·쓰기는 `exceljs` 를 감싼 `xlsx.ts`. `WeeklyReportService` 가 주간 할 일(`WeeklyService.view`) · 업무 달력(`CalendarService.view`) · 지난 초안 엑셀을 모아 `buildDraft` → `writeDraft` → `openPath`. IPC 하나(`radar:weeklyReport`).

**Tech Stack:** Electron 44 · React 19 · TypeScript 6 · vitest · Playwright · exceljs(순수 JS)

**Spec:** `docs/superpowers/specs/2026-12-08-weekly-report-design.md` · 규칙 원본 `C:\Users\user\AppData\Local\Temp\claude\s\444258103796\scratchpad\draft.py`(v6)

## Global Constraints

- 네이티브 모듈 금지 · TypeScript 6.x 유지 · electron 은 `src/main/index.ts` 에서만 import.
- renderer 는 경로를 보내지 않는다 — IPC 인자는 월요일(`requireMonday`)뿐.
- 위키는 읽기만(주간 파일 · 달력 캐시). 엑셀은 저장 폴더(`reportDir`)에만 쓴다.
- UI 문구 한국어, 이모지 아이콘 금지. 커밋은 소유자가 요청할 때만 — 각 Task 의 「Commit」 단계는 **건너뛰고** 작업 트리에 둔다.
- 시험 픽스처에 실제 위키·실제 보고 내용을 넣지 않는다(합성 문구).
- 데일리 머리행(A~M): `['날짜','주차','담당자','대분류','중분류','금주 업무 내용 ([항목])','상태','완료일','차주 계획','이슈\n체크','이슈 사유','보고항목','보고포함 ✔']` + N `'근거 · 확인할 점 (붙이지 않음)'`. (원본 A1 은 공백이라 '날짜' 로 둔다.)

## Review Focus

1. 같은 이름 초안 파일이 엑셀에 열려 있음(EBUSY/EPERM) → 덮지 않고 `_2` 등 새 이름, 그래도 실패면 「엑셀에서 파일을 닫고 다시 눌러 주세요」. — Task 3 시험.
2. 지난 초안이 없음(첫 주) · 「붙여넣기」 탭이 없는 엑셀 → 지난주 행 0개로 만들고 읽는 법에 한 줄. 던지지 않는다. — Task 3 시험.
3. 다음 주 주간 파일이 없음 → 차주는 일정만. — Task 2 시험(nextTodos 빈 배열).
4. 달력이 꺼져 있거나 주소 미설정(`calendar` 없음) → 일정 없이 만든다. — Task 3 시험.
5. 저장 폴더가 없어짐 → `pickFolder` 로 다시 고르고 설정에 기억, 취소면 아무것도 안 함. — Task 4 시험.

---

### Task 1: exceljs 와 엑셀 읽기·쓰기

**Files:**
- Modify: `package.json` (dependencies 에 `exceljs`)
- Create: `src/main/weeklyReport/types.ts`, `src/main/weeklyReport/xlsx.ts`
- Test: `test/unit/weekly-report-xlsx.test.ts`

**Interfaces — Produces (`types.ts`):**
```ts
export type FlagCol = 'E' | 'F' | 'G' | 'I';
export interface PrevRow { E: string; F: string; I: string; L: string; M: string }
export interface ReportRow { E: string; F: string; G: '진행중' | '완료' | '미착수'; I: string; L: string; M: string; note: string; flags: FlagCol[] }
export interface DraftFile { monday: string; owner: string; rows: ReportRow[]; unused: PrevRow[]; notes: string[] }
```
**`xlsx.ts`:** `writeDraft(file: string, d: DraftFile): Promise<void>` · `readPrevRows(file: string): Promise<PrevRow[]>`

- [ ] **Step 1:** `npm install exceljs` (순수 JS 확인: `node_modules/exceljs` 에 `.node` 없음 — `dir /s /b node_modules\exceljs\*.node` 결과 없음).
- [ ] **Step 2: 실패하는 시험** `weekly-report-xlsx.test.ts` — tmp 폴더에 `writeDraft` 후 exceljs 로 다시 열어:
  - 탭 이름 순서 `['읽는 법','붙여넣기','지난주 행 중 이번 주 할 일에 없는 것']`
  - 붙여넣기 2행: A = 2026-12-07 날짜(셀 numFmt `yyyy-mm-dd`), B = 수식 `IF($A2="","",MONTH($A2)&"월 "&(WEEKNUM($A2,2)-WEEKNUM(DATE(YEAR($A2),MONTH($A2),1),2)+1)&"주차")`, C = owner, D = `대분류('과정개발') === '신규'`, H = 2026-12-11(F 가 있을 때만, 없으면 빈칸), L = 빈칸, N = note
  - flags 의 칸은 채움 `FFF2A8`, B·D 는 `E7E6E6`, 머리행 `D9E8D2` 굵게
  - `readPrevRows(같은 파일)` 이 rows 의 E·F·I·L·M 을 그대로 돌려줌(줄바꿈 보존)
  - 「붙여넣기」 탭이 없는 엑셀 → `[]`
- [ ] **Step 3:** 실행 `npx vitest run test/unit/weekly-report-xlsx.test.ts` → FAIL(모듈 없음).
- [ ] **Step 4: 구현.** 대분류 표는 `xlsx.ts` 상수 `BIG: Record<string,string>` = 과정개발→신규 · 수주-위탁사/수주-가족사/제휴→제휴·수주 · 평생교육→평생교육 · 과정관리/온드미디어/이코노미스트리더스/KGEDU→위탁 · 아카이브/AI기초→정부사업 · B2C→B2C · 기타→기타. 금요일 = monday+4. 열 너비 붙여넣기 `[11,8,8,8,12,60,8,11,45,6,10,30,6,50]`, 지난주 탭 `[11,10,8,8,12,60,8,11,45,6,10,30,6]`. 모든 칸 `wrapText, vertical:'top'`. 읽기는 머리행 아래부터 F·I 가 둘 다 빈 행은 건너뜀. 날짜는 로컬(`new Date(y,m-1,d)`).
- [ ] **Step 5:** 같은 명령 → PASS. `npm run typecheck` 통과.
- [ ] **Step 6: 번들 확인** — `npm run package`(앱이 켜져 있으면 EBUSY: 소유자에게 닫아 달라 하고 그동안 Task 2 진행). 패키지 뒤 `.vite/build/main.js` 에 exceljs 가 들어갔는지 `findstr /c:"exceljs" .vite\build\main.js`. 번들 실패 시 `vite.main.config.ts` 에 `resolve.mainFields`/`commonjsOptions` 조정 — 그래도 안 되면 멈추고 보고.

### Task 2: 초안 규칙 `buildDraft`

**Files:** Create `src/main/weeklyReport/draft.ts` · Test `test/unit/weekly-report-draft.test.ts`

**Interfaces:**
- Consumes: `PrevRow`, `ReportRow` (Task 1)
- Produces:
```ts
export interface DraftEvent { date: string; time?: string; title: string }
export interface DraftInput { monday: string; todos: { done: boolean; text: string }[]; nextTodos: string[]; events: DraftEvent[]; prev: PrevRow[] }
export function buildDraft(i: DraftInput): { rows: ReportRow[]; unused: PrevRow[] }
export const LEAVE_TITLES: readonly string[]; // ['연차','반차','오전반차','오후반차']
```
`events` 는 업무 달력만, monday~monday+13 범위로 이미 걸러져 들어온다(연차 거르기는 buildDraft 가 한다).

규칙은 draft.py v6 의 70~150행을 그대로 옮긴다(스펙 「동작 2」). 다른 점 둘: 짝지은 지난주 행이 없으면 던지지 않고 새 행 규칙으로 보냄 / 이코노미스트 지난주 행이 없으면 그 행을 건너뜀.

- [ ] **Step 1: 실패하는 시험** — 합성 입력으로 각 규칙 하나씩(monday `2026-12-07`):
  1. 매주 반복: prev `{E:'이코노미스트리더스', F:'[이코노미스트]\n- 1901호 업로드', I:'[이코노미스트]\n- 1902호', M:''}` → 첫 행 F `'[이코노미스트]\n- 1902호 업로드'`, I `'...- 1903호'`, G `진행중`, flags `['F','I']`
  2. 짝짓기·머리말: prev F `'[롯데인재개발원] 제안\n- 지난주 일'`, todo `{done:false,text:'롯데 WBS 작성'}` → F `'[롯데인재개발원] 제안\n- WBS 작성'` (지난주 불릿 없음 · 「롯데 」 덜어 냄)
  3. 완료 먼저: todos `[{false,'법정필수 A'},{true,'장애인 B'}]` + prev F `'[법정필수]'` → 불릿 순서 `'- 장애인 B'`, `'- 법정필수 A'`(법정필수는 앞말 안 덜어 냄), G `진행중`
  4. 일정 합치기: todo `'리스크컨설팅 촬영'` + event `{date:'2026-12-10',time:'14:00',title:'리스크컨설팅 촬영'}` → `'- 촬영 12/10(목) 14:00'`; 같은 제목 두 날짜는 `'12/15(화) 09:00 · 12/16(수) 09:00'`
  5. 차주: nextTodos `['법정필수 C']` + 다음 주 event → I = `'[법정필수]\n- 법정필수 C\n- <제목> 12/15(화)'`; 이번 주 미완료는 I 에 **없음**
  6. 노랑: prev M `'✔'` 이고 다음 주 것 없음 → flags 에 `'I'`; 이번 주 일정 `time:'21:00'` → `'F'` + note 에 `'근무시간 밖'`; 워크숍 → `'F'`
  7. 새 행: 짝 없는 todo `'넷마루 회의'` → `{E:'',F:'넷마루 회의',G:'진행중',flags:['E','G']}`; 짝 없는 nextTodo → G `미착수`, I 만; `'연차'` 일정은 어디에도 없음
  8. KGPICK: done `'KGPICK 12-1 게시'` + prev I `'[KGPICK]\n- 주제: X\n- 과정 Y'` → 불릿 아래 `'  주제: X'`, `'  과정 Y'`; 머리말 `'[KGPICK]'`
  9. `unused` = 쓰지 않은 prev 행
- [ ] **Step 2:** `npx vitest run test/unit/weekly-report-draft.test.ts` → FAIL.
- [ ] **Step 3:** `draft.ts` 구현. 요일 `'월화수목금토일'`, 날짜 `M/D(요일)` (앞자리 0 없음). note 문구는 draft.py 그대로.
- [ ] **Step 4:** 같은 명령 → PASS.

### Task 3: `WeeklyReportService`

**Files:** Create `src/main/weeklyReport/service.ts` · Test `test/unit/weekly-report-service.test.ts`

**Interfaces:**
- Consumes: `buildDraft`, `writeDraft`, `readPrevRows`; `WeeklyService.view(monday): WeeklyView`; `CalendarService.view(range): CalendarView`; `weekOf`, `shiftWeek` (`src/shared/weekly.ts`)
- Produces:
```ts
export interface WeeklyReportDeps {
  weekly: { view(monday: string): WeeklyView };
  calendar?: { view(r: CalendarRange): { events: CalEvent[] } };
  dir(): string; owner(): string;
}
export async function makeWeeklyReport(d: WeeklyReportDeps, monday: string): Promise<{ file: string }>
export function draftName(label: string): string // '12월 2주차' → '주간보고초안_12월2주차'
```
- 지난 초안: `dir()` 안에서 `draftName(weekOf(shiftWeek(monday,-1)).label)` 로 시작하고 `.xlsx` 로 끝나며 `~$` 로 시작하지 않는 파일 중 mtime 최신.
- 새 파일: `<draftName>.xlsx`, 있으면 `_2`, `_3`… (최대 `_50`). 쓰기 실패(EBUSY·EPERM)면 다음 번호로 한 번 더, 그래도 실패면 `Error('엑셀에서 초안 파일을 닫고 다시 눌러 주세요')`.
- notes(읽는 법 탭): 붙이는 법(A · C · E~M 세 덩어리, B·D 는 원본 자동 칸) · 노랑 = 확인 · H = 금요일 임시 · L 비움 · 지난 초안 파일 이름(없으면 「지난 초안이 없어 머리말을 이어 쓰지 못했습니다」).
- `owner()` 가 빈 문자열이면 `Error('설정에서 주간보고 담당자 이름을 적어 주세요')`. `dir()` 이 없는 폴더면 `Error('주간보고 저장 폴더가 없습니다')`(Task 4 가 받아 다시 고르게 함).

- [ ] **Step 1: 실패하는 시험** — tmp 폴더 · 가짜 weekly(이번 주 2줄, 다음 주 1줄) · 가짜 calendar(업무 1 · 개인 1 · 범위 밖 1):
  1. 첫 주(지난 초안 없음) → `주간보고초안_12월2주차.xlsx` 생김, 개인·범위 밖 일정 없음, 읽는 법에 「지난 초안이 없어」
  2. 그 파일을 지난주 이름(`주간보고초안_12월1주차_v6.xlsx`)으로 두고 12-07 다시 → 그 행의 머리말이 이어짐; `~$주간보고초안_12월1주차.xlsx` 는 무시
  3. 같은 이름이 있으면 `_2`
  4. `calendar` 없음 → 던지지 않음
  5. 「붙여넣기」 탭 없는 지난 초안 → 던지지 않음
  6. owner 빈칸 · 없는 폴더 → 위 문장으로 던짐
- [ ] **Step 2:** `npx vitest run test/unit/weekly-report-service.test.ts` → FAIL. **Step 3:** 구현. **Step 4:** PASS.

### Task 4: 설정 · IPC · 연결

**Files:**
- Modify: `src/shared/dashboard.ts` (`DashboardSettings` 에 `reportOwner: string; reportDir: string`)
- Modify: `src/main/dashboard/store.ts` (`FORK_SEED.reportOwner='윤영욱'`, `reportDir='D:\\윤영욱\\다운로드\\윤영욱2\\95_일정관리'`; `normalize` 가 빠진 칸을 시드로)
- Modify: `src/shared/dashboardIpc.ts` (`weeklyReport: 'radar:weeklyReport'`)
- Modify: `src/main/dashboard/ipc.ts` (deps 에 `report?: (monday: string) => Promise<{ file: string }>`; 핸들러)
- Modify: `src/main/index.ts` (시험 모드 시드 `reportDir: process.env.WIKI_RADAR_REPORT_DIR ?? ''`; deps 연결 — `makeWeeklyReport({weekly: weeklyService, calendar: calendarService ?? undefined, dir: () => dashboardStore.get().reportDir, owner: () => dashboardStore.get().reportOwner}, monday)` 뒤 `openPath`(시험 모드는 `logOpenInTest('report', file)`))
- Modify: `src/preload/*.ts` (`weeklyReport: (monday) => invoke<{file:string}>(D.weeklyReport, monday)`), `src/shared/types.ts` (`RadarAPI.weeklyReport?(monday: string): Promise<{ file: string }>`)
- Test: `test/unit/dashboard-store.test.ts`, `test/unit/dashboard-ipc*.test.ts`(있는 파일에 덧붙임)

핸들러: `requireMonday` → `report(monday)`; 「저장 폴더가 없습니다」 오류면 `pickFolder()` → 고르면 `store.update({reportDir})` 후 한 번 더, 취소면 `{ file: '' }` 반환.

- [ ] **Step 1: 실패하는 시험** — (a) 예전 dashboard.json(두 칸 없음) 을 읽으면 시드 값으로 채워짐 (b) IPC: 잘못된 월요일 → `잘못된 요청입니다: 주`; 폴더 없음 → pickFolder 가 `'X:\\new'` 반환 → store.reportDir 갱신 · report 두 번 불림; 취소 → `{file:''}`.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현 → **Step 4:** `npm run check` 전부 PASS.

### Task 5: 「주간보고」 버튼 · e2e

**Files:** Modify `src/renderer/views/full/calendar/WeeklyPanel.tsx`, `src/renderer/styles/dashboard.css` · Test `test/e2e/dashboard.spec.ts`, `test/e2e/app.ts`(시험 모드 env 에 `WIKI_RADAR_REPORT_DIR` = 샌드박스 안 `report` 폴더, 미리 만들어 둠)

- 버튼: `#weekly-title` 안, 「이번 주로」 뒤. `<button type="button" className="dash-link" data-testid="weekly-report" disabled={busy}>주간보고</button>`; 누르는 동안 문구 `만드는 중…`. 실패 문장은 기존 `weekly-problem` 자리에 보인다(로컬 state `reportProblem`).
- [ ] **Step 1: e2e 시험 추가** 「주간보고 버튼 → 초안 엑셀이 생기고 열림」: `weekly-report` 클릭 → `open-log.jsonl` 에 `주간보고초안_12월2주차.xlsx` 포함 · 파일 존재. 두 번째 클릭 → `_2`.
- [ ] **Step 2:** `npm run package` → `npx playwright test test/e2e/dashboard.spec.ts` → 새 시험 FAIL, 나머지 PASS.
- [ ] **Step 3:** 버튼 구현. **Step 4:** package → 같은 e2e 전부 PASS · `npm run check` PASS.
- [ ] **Step 5: 실제 확인** — 소유자의 앱에서 12월 2주차 선택 → 버튼 → 엑셀이 v6 과 같은 행 구성인지 눈으로(지난 초안 `12월1주차` 가 없으므로 머리말 없이 새 행 위주로 나오는 것이 맞음 — 12월 3주차부터 v6 을 이어 씀). 3주차로 옮겨 버튼 → v6 머리말이 이어지는지.
