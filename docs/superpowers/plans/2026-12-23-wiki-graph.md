# 위키 항해 지도(관상용 그래프) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 업무 위키와 개인 볼트의 노트·링크를 클로버 톤 2D 항해 지도(대륙·마을·섬·뱃길·배)로 풀스크린 「그래프」 화면과 사이드바 간략판에 띄운다. 관상용이다.

**Architecture:** main 은 두 볼트를 읽기만 해서 `GraphData`(이름·볼트·색 그룹·차수·생성 시각, 경로·본문 없음)를 IPC 하나로 준다. renderer 는 순수 모듈로 지도 모형(대륙·수도·등대·깃발·뱃길·꾸밈)과 자리 계산을 만들고, canvas 2D 두 장(구운 땅 + 움직이는 것)으로 그린다. 메인과 간략판은 같은 장면 저장소를 공유한다.

**Tech Stack:** Electron 44 · React 19 · TypeScript 6 · vitest(node 환경) · canvas 2D. 새 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-12-23-wiki-graph-design.md`

**확정 시안(그림·색·움직임의 참고본):** `C:\Users\user\AppData\Local\Temp\claude\ae4aedbfcd0a9d4a\c678b1f4-1149-4554-8971-a3af43f8500f\scratchpad\graph-mock\map.html` — 스프라이트 SVG·`BIOME` 색·장식·리본·나침반·배 움직임을 여기서 옮긴다. 임시 폴더라 지워질 수 있으니 Task 6 에서 그림을 먼저 옮긴다.

## Global Constraints

- 두 볼트 모두 **읽기만** 한다. 위키에 쓰는 코드는 없다. 시험은 임시 폴더의 합성 사본만 쓴다(실제 위키 내용 복사 금지).
- `raw/` 등은 기존 `walkMarkdown` 의 `EXCLUDED_DIRS` 로 뺀다.
- renderer 는 Node·파일 접근 없음, `window.radar` 만. IPC 응답에 **경로·본문을 싣지 않는다**(id 는 경로 해시).
- 새 의존성·네이티브 모듈 없음. TypeScript 6 유지. three.js 쓰지 않음.
- 업무 위키 위치: 환경 변수 `WIKI_RADAR_WORK_WIKI`, 없으면 `D:\윤영욱\다운로드\윤영욱2\00_AILAB\02_위키`. 폴더가 없으면 그 볼트만 빠진다.
- 상한: 노트 **3,000**, 링크 **20,000**.
- 확대 **0.35~2.5배**. 메인 **화면 주사율(rAF 매 프레임)**, 간략판 **초당 20번까지**. 타임랩스 **약 30초(30,000ms)**. 갱신 **60초**마다.
- 꾸밈 섬 **22개**, 떠도는 배 **10척**, 고정 씨앗값.
- 건물/지형 8가지 순서: 과자의 집/분홍 · 풍차/밀밭 · 버섯집/숲 · 탑/민트 · 천막/사막 · 초가/풀밭 · 돌집/바위 · 기본 집/초록. 그룹 9개 이상이면 다시 1번.
- 그림은 클로버 톤 32×32 SVG(`CropArt.tsx` 화풍). 게임 그림을 옮기지 않는다. 이모지 아이콘 금지.
- 주석·UI 문구 한국어, 식별자 영어. prettier 쓰지 않음.
- **커밋하지 않는다**(저장소 규칙 8: 커밋·푸시는 소유자가 요청할 때만). 각 Task 끝은 커밋 대신 `npm run check` 통과로 닫는다. main 에 다른 작업(주간보고 12-22 다듬기)이 커밋되지 않은 채 있으니 그 파일들은 건드리지 않는다.

## Review Focus

1. **볼트 하나가 없거나 비었을 때**(업무 위키 폴더 없음, 개인 볼트 노트 0개) — 화면은 뜨고 남은 볼트만 그린다. 노트가 0개면 빈 바다와 「아직 노트가 없어요」 문구. → Task 3 `service` 시험, Task 5 `buildMap` 빈 입력 시험.
2. **graph.json 이 깨졌거나 colorGroups 가 없을 때** — 오류 없이 그룹 0개(모든 노트가 섬). → Task 1 시험.
3. **같은 이름 노트가 여러 폴더에 있을 때** — 링크는 기존 `lookupInDict` 규칙대로 하나로 해석되고, id 는 경로 해시라 두 노트가 따로 남는다. → Task 2 시험.
4. **갱신 사이 노트 이름이 바뀔 때**(= 삭제 + 추가) — 옛 마을은 흐려지며 빠지고 새 마을은 이웃 옆에서 솟는다, 나머지 자리는 그대로. → Task 5 `diffGraph` 시험 + Task 4 `addNear` 시험.
5. **창이 안 보일 때**(다른 화면·최소화·`document.hidden`) — rAF·자리 계산·60초 갱신이 모두 멈춘다. → Task 7 `shouldRun` 시험.

---

## 파일 구성

| 파일 | 책임 |
|---|---|
| `src/shared/graph.ts` | `GraphData` 타입·상한 상수 |
| `src/main/graph/colorGroups.ts` | graph.json 읽기, 질의 해석·맞추기, 그룹 이름 짓기 |
| `src/main/graph/scan.ts` | 볼트 하나 → 노트(이름·태그·링크·생성 시각) |
| `src/main/graph/build.ts` | 두 볼트 → `GraphData`(id 해시, 그룹 배정, 차수, 상한) |
| `src/main/graph/service.ts` | 위치 정하기·호출(얇음) |
| `src/main/dashboard/ipc.ts` · `src/shared/dashboardIpc.ts` · `src/preload/index.ts` · `src/shared/types.ts` · `src/main/index.ts` | IPC 배선 |
| `src/renderer/views/full/graph/hash.ts` | `hash01` · `mulberry32` |
| `src/renderer/views/full/graph/mapModel.ts` | `GraphData` → 지도 모형(대륙·건물 종류·깃발·뱃길) · 타임랩스 순서 · 비교 |
| `src/renderer/views/full/graph/decor.ts` | 꾸밈 섬·떠도는 배 |
| `src/renderer/views/full/graph/layout.ts` | 결정적 자리 계산(집 자리 끌림 + 링크 + 밀어내기) |
| `src/renderer/views/full/graph/camera.ts` | 화면↔지도 좌표, 맞춤, 확대 한계, 실행 여부 |
| `src/renderer/views/full/graph/mapArt.ts` | SVG 문자열 전부 · 지형 색 · 비트맵 변환 |
| `src/renderer/views/full/graph/bake.ts` | 땅 굽기(원 → 흐림 → 문턱 해안, 얕은 물, 격자, 장식, 액자, 나침반) |
| `src/renderer/views/full/graph/sceneStore.ts` | 데이터 받기·60초 갱신·자리·솟아남/흐려짐 상태(메인·간략판 공유) |
| `src/renderer/views/full/graph/MapCanvas.tsx` | 두 겹 canvas, 그리기 루프, 조작 |
| `src/renderer/views/full/graph/GraphPage.tsx` | 메인 화면(처음 위치로·타임랩스 단추·날짜) |
| `src/renderer/views/full/graph/MiniMap.tsx` | 사이드바 간략판 |
| `src/renderer/styles/graph.css` | 화면 틀 |
| `src/shared/fork.ts` · `src/renderer/views/FullView.tsx` | `GRAPH_PAGE_ENABLED`, 메뉴·화면·제목·간략판 |
| `test/fixtures/graph-work/` | shot 용 합성 업무 위키(+ `.obsidian/graph.json`) |
| `scripts/shot.mjs` | `graph` 화면 찍기, `WIKI_RADAR_WORK_WIKI` 를 사본으로 |

---

### Task 1: 공용 타입 + 색 그룹 질의

**Files:**
- Create: `src/shared/graph.ts`, `src/main/graph/colorGroups.ts`
- Test: `test/unit/graph-color-groups.test.ts`

**Interfaces:**
- Produces (`src/shared/graph.ts`):
  ```ts
  export type GraphVault = 'work' | 'personal';
  export interface GraphGroup { name: string; color: string /* '#rrggbb' */; vault: GraphVault }
  export interface GraphNode { id: string; label: string; vault: GraphVault; kind: 'note' | 'tag'; group: number /* -1 = 없음 */; deg: number; born?: number /* ms */ }
  export interface GraphData { groups: GraphGroup[]; nodes: GraphNode[]; links: [string, string][] }
  export const GRAPH_NOTES_MAX = 3000;
  export const GRAPH_LINKS_MAX = 20000;
  ```
- Produces (`colorGroups.ts`):
  - `interface GroupNote { path: string /* 볼트 상대 '/' */; name: string /* .md 뗀 파일 이름 */; tags: string[] /* '#' 없이, 소문자 아님(원문) */; body: string }`
  - `interface ColorGroupRule { query: string; color: string; name: string; match: (n: GroupNote) => boolean }`
  - `readColorGroups(vaultRoot: string): ColorGroupRule[]` — 파일 없음·JSON 오류·`colorGroups` 없음이면 `[]`. 못 읽는 질의는 빼고 순서 유지.
  - `parseQuery(q: string): ((n: GroupNote) => boolean) | null`
  - `groupName(q: string): string`
  - `rgbToHex(rgb: number): string`

**규칙(계획의 결정 — 설계서가 열어 둔 것):**
- 질의 문법: `OR` 로 나눈 각 덩어리는 공백으로 나눈 항의 AND. 항은 `tag:#x`(태그가 `x` 이거나 `x/` 로 시작, 대소문자 무시), `path:x`(경로에 x 포함), `file:x`(이름에 x 포함), 앞에 `-` 는 부정. **따옴표·괄호가 있으면 못 읽는 질의(null)**. 따옴표 없는 맨 낱말은 Obsidian 처럼 **이름 또는 본문에 포함**(대소문자 무시) — 실제 업무 위키에 `KGEDU OR 뉴스레터` 같은 그룹이 있어서 넣는다(설계서의 지원 목록에 추가).
- 부정 항만 있는 덩어리(예: `-tag:#a`)는 못 읽는 질의로 본다.
- 그룹 이름: 첫 긍정 항에서 — `tag:#a/b` → `b`, `path:x/y` → `y`, 맨 낱말 → 그 낱말.

- [ ] **Step 1: 실패하는 시험 작성** — `graph-color-groups.test.ts`, 임시 폴더에 `.obsidian/graph.json` 을 써서:
  - `tag:#프로젝트/허니듀` 가 태그 `프로젝트/허니듀`·`프로젝트/허니듀/설계` 에 맞고 `프로젝트/허니듀2` 에 안 맞음
  - `#운영 OR #프로젝트/위키운영` 은 `parseQuery` 가 null 이 아님 — 주의: Obsidian 에서 `#운영` 꼴은 `tag:#운영` 과 같다. `#x` 항도 태그 항으로 받는다
  - `tag:#공통기반 -tag:#프로젝트/과정관리` 는 `공통기반` 만 있으면 참, 둘 다 있으면 거짓
  - `path:업무/log` 는 `업무/log/2026-08.md` 에 맞음
  - `KGEDU OR 뉴스레터` 는 본문에 `kgedu` 가 있으면 참
  - `"따옴표"`, `(a OR b)` → `readColorGroups` 결과에서 빠지고 나머지 순서 유지
  - JSON 이 깨졌거나 파일이 없으면 `[]`
  - `rgbToHex(6257707) === '#5f7c2b'`, `groupName('tag:#프로젝트/허니듀') === '허니듀'`
- [ ] **Step 2: 실패 확인** — `npx vitest run test/unit/graph-color-groups.test.ts` → 모듈 없음으로 FAIL
- [ ] **Step 3: 구현** — `src/shared/graph.ts` 와 `colorGroups.ts`. graph.json 의 항목 꼴은 `{ query: string, color: { a: number, rgb: number } }`.
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS, 그리고 `npm run check` 통과

---

### Task 2: 볼트 읽기 + GraphData 만들기

**Files:**
- Create: `src/main/graph/scan.ts`, `src/main/graph/build.ts`
- Test: `test/unit/graph-scan.test.ts`

**Interfaces:**
- Consumes: Task 1 의 `GroupNote`·`ColorGroupRule`·`GraphData`·상한, 기존 `walkMarkdown`·`splitFrontmatter`·`maskCode`·`outgoingLinks`·`buildNameDict`·`lookupInDict`.
- Produces:
  - `scan.ts`: `interface ScannedNote extends GroupNote { born: number; links: string[] /* 해석된 대상 경로 */ }`
  - `scanVault(root: string, vault: GraphVault): Promise<ScannedNote[]>` — 경로 이름순. 폴더가 없으면 `[]`.
  - `build.ts`: `buildGraph(vaults: { vault: GraphVault; notes: ScannedNote[]; rules: ColorGroupRule[] }[]): GraphData`
  - `noteId(vault: GraphVault, relPath: string): string` — `w:`/`p:` + sha1(경로) 앞 12자리 16진. `tagId(vault, tag)` — `tw:`/`tp:` + sha1(소문자 태그) 앞 12자리.

**규칙:**
- 태그: frontmatter `tags`(문자열이면 쉼표·공백으로 나눔, 배열이면 그대로, 앞 `#` 뗌) + 본문 `#태그`(`maskCode` 한 본문에서 `(^|\s)#([^\s#.,;:!?()\[\]{}"'\`]+)`, 숫자로만 된 것 제외). 중복 제거.
- 링크: `outgoingLinks(maskCode 한 본문)` → `lookupInDict(source, dict, target, fromPath)` 로 같은 볼트 안에서 해석, 못 찾으면 버림, 자기 자신 버림. `WikiDocSource` 는 work→`'team'`, personal→`'personal'`.
- `born`: `stat.birthtimeMs > 0 ? birthtimeMs : mtimeMs`.
- 링크는 무방향, `[a,b]` 를 `a<b` 로 정렬해 중복 제거. 노트→태그 링크도 포함.
- `deg` = 노트-노트 링크 수(태그 링크 제외). 태그 노드 `deg` = 단 노트 수.
- 그룹: 노트마다 **자기 볼트 규칙 중 처음 맞는 것**. `groups` 는 두 볼트 규칙을 work, personal 순으로 이어 붙인 배열이고 `group` 은 그 배열 인덱스.
- 상한: 노트가 3,000 넘으면 `deg` 큰 순(같으면 id) 3,000개만, 그 노트에 걸린 링크·태그만 남긴다. 링크가 20,000 넘으면 양 끝 `deg` 합 큰 순으로 자른다.
- 응답에 `path`·`body` 없음.

- [ ] **Step 1: 실패하는 시험 작성** — 임시 폴더에 합성 볼트(`a.md`·`dir/b.md`·`dir2/b.md`·`raw/m.md`·`.obsidian/x.md`·`_todo-sync/t.md`) 를 만들고:
  - `raw/`·`.obsidian/`·`_todo-sync/` 노트는 없음
  - `[[b]]` 가 `lookupInDict` 규칙대로 하나로 해석되고 두 `b` 는 다른 id
  - 없는 대상 `[[없음]]` 은 링크 없음
  - 코드 블록 안 `[[a]]`·`#태그` 무시, frontmatter `tags: [x, '#y']` 와 본문 `#z/w` 가 태그 `x,y,z/w`
  - `buildGraph` 결과 JSON 문자열에 볼트 상대 경로(`dir/b.md`)와 본문 문자열이 들어 있지 않음
  - 노트 3,005개 합성(링크 없이 `ScannedNote` 직접) → nodes 의 note 가 3,000개, 링크 20,010개 → 20,000개
  - `birthtimeMs` 가 0 이면 `mtimeMs` 사용(`fs.statSync` 를 `vi.spyOn` 으로 바꿔서)
  - 그룹 배정이 처음 맞는 규칙, personal 규칙 인덱스는 work 규칙 개수만큼 밀림
- [ ] **Step 2: 실패 확인** — `npx vitest run test/unit/graph-scan.test.ts` FAIL
- [ ] **Step 3: 구현** — `fs.promises.readFile` 로 읽고 BOM 을 뗀다.
- [ ] **Step 4: 통과 확인** — PASS, `npm run check` 통과

---

### Task 3: 서비스 · IPC · 배선 · shot 용 사본

**Files:**
- Create: `src/main/graph/service.ts`, `test/fixtures/graph-work/`(합성 업무 위키: 노트 25개 안팎, 폴더 2~3개, `.obsidian/graph.json` 에 색 그룹 4개 — 문구는 지어낸 것)
- Modify: `src/shared/dashboardIpc.ts`(`getGraph: 'radar:getGraph'`), `src/main/dashboard/ipc.ts`(deps `graph?: () => Promise<GraphData>`, 인자 없는 핸들러, 없으면 `{groups:[],nodes:[],links:[]}`), `src/preload/index.ts`(`getGraph: () => invoke<GraphData>(D.getGraph)`), `src/shared/types.ts`(`getGraph?(): Promise<GraphData>`), `src/main/index.ts`(deps 에 `graph: () => graphService.get()`)
- Test: `test/unit/graph-service.test.ts`, `test/unit/dashboard-ipc-graph.test.ts`

**Interfaces:**
- Produces: `class GraphService { constructor(o: { personalRoot: () => string; workRoot: string }); get(): Promise<GraphData> }`, `workWikiRoot(env: NodeJS.ProcessEnv): string`.
- 채널 이름은 저장소 관례(`radar:`)를 따른다 — 설계서의 `graph:get` 은 뜻만 같다.

**규칙:** 두 경로가 같으면(대소문자·구분자 무시) 업무 쪽만. 폴더가 없으면 그 볼트 빼고 계속. 개인 위키 「없음」 자리 표시 경로도 폴더가 없으니 자연히 빠진다.

- [ ] **Step 1: 실패하는 시험 작성**
  - service: 업무 폴더 없음 → 개인만, 개인 폴더 없음 → 업무만, 둘 다 없음 → 빈 GraphData, 같은 경로 → 한 번만
  - `workWikiRoot({})` 가 기본 경로, `{WIKI_RADAR_WORK_WIKI:' X '}` → `X`
  - ipc: `registerDashboardIpc` 에 `graph` 가짜를 넣고 `DASHBOARD_IPC.getGraph` 호출 결과가 그대로, `graph` 가 없으면 빈 GraphData (`dashboard-ipc-report.test.ts` 와 같은 꼴)
- [ ] **Step 2: 실패 확인** — `npx vitest run test/unit/graph-service.test.ts test/unit/dashboard-ipc-graph.test.ts` FAIL
- [ ] **Step 3: 구현과 배선**
- [ ] **Step 4: 통과 확인** — PASS, `npm run check` 통과

---

### Task 4: 결정적 자리 계산

**Files:**
- Create: `src/renderer/views/full/graph/hash.ts`, `src/renderer/views/full/graph/layout.ts`
- Test: `test/unit/graph-layout.test.ts`

**Interfaces:**
- Produces:
  - `hash.ts`: `hash01(s: string): number`(FNV-1a → [0,1)), `mulberry32(seed: number): () => number`
  - `layout.ts`:
    ```ts
    export interface SimNode { id: string; home: { x: number; y: number }; pull: number; r: number; x: number; y: number; vx: number; vy: number; pinned?: boolean }
    export interface Sim { nodes: Map<string, SimNode>; links: [string, string][]; step(): number /* 이번 걸음 움직임 합 */; settle(maxIter?: number): void; awake: boolean; wake(): void; addNear(id: string, home: {x:number;y:number}, neighbor?: string): void; remove(id: string): void }
    export function createSim(nodes: { id: string; home: {x:number;y:number}; pull: number; r: number }[], links: [string, string][]): Sim
    export const SETTLE_EPS = 0.05; // 노드당 평균 움직임 기준
    ```
- 처음 자리: `home + (hash01(id)-0.5, hash01(id+'y')-0.5) * 120`. 힘: 집 끌림(`pull`), 링크 용수철(길이 60), 가까운 노드끼리 밀어내기(격자 버킷으로 O(n)), 감쇠 0.85. `step()` 이 노드당 평균 움직임 < `SETTLE_EPS` 면 `awake=false`. `settle()` 기본 600걸음 또는 잠들 때까지. 끌고 있는 노드는 `pinned`.
- 시안 `map.html` 의 sim 상수(집 타원, 개인 바다 끌림 k=.02)를 따른다 — 집 자리는 Task 5 가 정한다.

- [ ] **Step 1: 실패하는 시험 작성** — 같은 입력 두 번 `settle()` → 모든 좌표 같음, 입력 배열 순서를 섞어도 같음(정렬 후 처리), 600걸음 안에 `awake===false`, 노드 1,000개 settle 이 2초 안(성능 가드), `addNear(id, home, neighbor)` 가 이웃 40 안에 놓음, `remove` 후 링크에서도 빠짐
- [ ] **Step 2: 실패 확인** — `npx vitest run test/unit/graph-layout.test.ts` FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — PASS, `npm run check` 통과

---

### Task 5: 지도 모형 · 꾸밈 · 타임랩스 · 비교

**Files:**
- Create: `src/renderer/views/full/graph/mapModel.ts`, `src/renderer/views/full/graph/decor.ts`
- Test: `test/unit/graph-map-model.test.ts`

**Interfaces:**
- Consumes: `GraphData`(Task 1), `hash01`·`mulberry32`(Task 4).
- Produces:
  ```ts
  export type BuildingKind = 'castle' | 'theme' | 'hut' | 'lighthouse' | 'cottage' | 'palm' | 'mushroom';
  export interface Continent { group: number; name: string; color: string; vault: GraphVault; biome: number /* 0..7 = group 순서 % 8 (볼트별 따로 셈) */; capital: string | null; members: string[]; home: {x:number;y:number} }
  export interface Village { id: string; label: string; vault: GraphVault; continent: number /* continents 인덱스, -1 */; kind: BuildingKind; deg: number; born?: number }
  export interface Flag { tag: string; continent: number; color: string; born?: number }
  export interface Route { a: string; b: string }
  export interface MapModel { continents: Continent[]; villages: Village[]; flags: Flag[]; routes: Route[]; simLinks: [string,string][]; homes: Map<string, {home:{x:number;y:number}; pull:number}> }
  export function buildMap(d: GraphData): MapModel
  export const LAPSE_MS = 30000;
  export function lapseOrder(m: MapModel): { id: string; at: number /* ms, 0..LAPSE_MS */; date: string /* YYYY-MM-DD 로컬 */ }[]
  export function diffGraph(prev: GraphData, next: GraphData): { added: string[]; removed: string[]; kept: string[] } // 노트 id 만
  // decor.ts
  export const DECOR_SEED = 20261223;
  export function makeDecor(): { islets: { x: number; y: number; r: number; kind: number }[] /* 22 */; boats: { from: number; to: number; type: 0|1|2; phase: number; speed: number }[] /* 10 */ }
  ```
- 판정(설계서 표 그대로, 같으면 `deg` 내림 → id 오름):
  - 대륙 안: 최다 링크 → `castle`(=capital), `deg>=3` → `theme`, 나머지 `hut`
  - 업무 대륙 밖: 상위 3개 → `lighthouse`, `deg>=3` → `cottage`, 나머지 `palm`
  - 개인 대륙 밖: 최다 링크 → `castle`, 나머지 `mushroom`
  - 깃발: 태그 노드마다 그 태그를 단 노트가 가장 많은 대륙(같으면 낮은 인덱스), 대륙 소속 노트가 0이면 깃발 없음. 색은 그 대륙 색, `born` 은 단 노트들의 최소값
  - 뱃길: 영역 = 대륙 인덱스, 대륙 밖 노트는 자기 자신. 등대로 가는 링크·같은 영역 링크 제외. 대륙 짝마다 양 끝 `deg` 합 최대 링크 한 줄, 대륙 밖 섬은 섬마다 상대 `deg` 최대 링크 한 줄, 같은 짝은 한 번만(`seenPair`)
  - 집 자리: 업무 대륙은 타원(가로 420, 세로 230) 위에 그룹 순서대로 고르게, 등대는 가운데(0,0), 업무 섬은 반지름 300~460 고리에 `hash01` 각도, 개인은 `[560,40]` 둘레(끌림 0.02), 개인 대륙은 그 주변. 대륙 멤버 끌림 0.06, 섬 0.03
  - 타임랩스: `born` 오름, 없는 것은 끝, 같으면 id. `at = i/(n-1)*LAPSE_MS`(n=1 이면 0)

- [ ] **Step 1: 실패하는 시험 작성** — 작은 합성 `GraphData` 로:
  - 같은 입력 → `JSON.stringify(buildMap(...))` 동일(`homes` 는 배열로 바꿔서 비교)
  - 대륙 수도·`theme`/`hut` 경계(`deg` 2와 3)·등대 3개·개인 `castle`/`mushroom`
  - 두 대륙 사이 링크 5개 → 뱃길 1줄, 등대로 가는 링크 → 뱃길 없음
  - 깃발이 다수 대륙에, 대륙 소속이 없으면 깃발 없음
  - 그룹 9개 → 9번째 `biome===0`
  - 빈 `GraphData` → 빈 모형, 오류 없음
  - `lapseOrder` 순서와 `at` 끝값 30000, `born` 없는 것이 끝
  - `diffGraph` 추가·삭제·유지, 태그 노드는 무시
  - `makeDecor()` 두 번 같고 섬 22·배 10
- [ ] **Step 2: 실패 확인** — `npx vitest run test/unit/graph-map-model.test.ts` FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — PASS, `npm run check` 통과

---

### Task 6: 그림 · 카메라 · 굽기

**Files:**
- Create: `src/renderer/views/full/graph/mapArt.ts`, `src/renderer/views/full/graph/camera.ts`, `src/renderer/views/full/graph/bake.ts`
- Test: `test/unit/graph-camera-art.test.ts`

**Interfaces:**
- Produces:
  - `mapArt.ts`: SVG 문자열 상수 `HOUSE, HUT, FLAG, LIGHT, BOAT, SHIP, ROW, CASTLE, CANDY, WINDMILL, MUSH, TOWER, TENT, COTTAGE, STONE, PALM, COMPASS`(시안에서 옮김, 지붕·깃발 색 자리는 `{c}` 로 두고 `tint(svg, color)` 가 바꿈), `THEMES`(8, 표 순서), `BIOME = ['#f5cbd6','#ecd88f','#86c07d','#b4dcc6','#f2d29b','#c3e294','#c2cbb2','#a9d690']`, `PERSONAL_LAND='#d2c2f2'`, `HUB_LAND='#d6ecb8'`, `LOOSE_LAND='#b6dc98'`, `SAND='#fbefc9'`, `sprite(svg: string, px: number): Promise<HTMLImageElement>`(data URL 로드, 같은 키는 캐시)
  - `camera.ts`:
    ```ts
    export interface Camera { x: number; y: number; z: number }
    export const ZOOM_MIN = 0.35, ZOOM_MAX = 2.5;
    export function fit(bounds: {minX:number;minY:number;maxX:number;maxY:number}, w: number, h: number, pad?: number): Camera
    export function toScreen(c: Camera, p: {x:number;y:number}, w: number, h: number): {x:number;y:number}
    export function toWorld(c: Camera, p: {x:number;y:number}, w: number, h: number): {x:number;y:number}
    export function zoomAt(c: Camera, factor: number, at: {x:number;y:number}, w: number, h: number): Camera // 한계로 자르고, at 아래 지점 고정
    export function shouldRun(s: { pageVisible: boolean; docHidden: boolean }): boolean
    export function bakeMargin(w: number, h: number): number // 이동용 여유 = max(w,h)*0.5
    ```
  - `bake.ts`: `bakeLand(target: HTMLCanvasElement | OffscreenCanvas, scene: BakeScene, cam: Camera, w: number, h: number, margin: number): void` — `BakeScene = { model: MapModel; pos: Map<string,{x:number;y:number}>; decor: ReturnType<typeof makeDecor>; sprites: Map<string, HTMLImageElement>; visible?: Set<string> /* 타임랩스 */ }`. 해안: 노드마다 원 → `ctx.filter='blur(12px)'` 로 한 장 → 알파 문턱(픽셀 루프, 알파>128 → 땅색) → 모래 테두리(같은 마스크를 조금 키워 `SAND`) → 그 아래 얕은 물 흐림. 격자·장식·액자·나침반·바다 이름 글씨까지 굽는다. 마을 그림은 굽지 않는다(Task 7 위층).

- [ ] **Step 1: 실패하는 시험 작성** — `toWorld(toScreen(p))≈p`, `zoomAt` 이 0.35·2.5 로 잘리고 커서 아래 지점 고정, `fit` 이 경계를 화면 안에 넣음, `shouldRun` 진리표, `THEMES.length===8`·`BIOME.length===8`, `tint(FLAG,'#123456')` 에 `#123456` 포함·`{c}` 없음, 모든 SVG 가 `<svg` 로 시작하고 `viewBox="0 0 32 32"`
- [ ] **Step 2: 실패 확인** — `npx vitest run test/unit/graph-camera-art.test.ts` FAIL
- [ ] **Step 3: 구현** — `bake.ts` 는 canvas 가 필요해 단위 시험 밖이다. Task 8 의 화면 확인에서 본다.
- [ ] **Step 4: 통과 확인** — PASS, `npm run check` 통과

---

### Task 7: 장면 저장소 · MapCanvas

**Files:**
- Create: `src/renderer/views/full/graph/sceneStore.ts`, `src/renderer/views/full/graph/MapCanvas.tsx`
- Test: `test/unit/graph-scene-store.test.ts`

**Interfaces:**
- Consumes: Task 4~6 전부, `window.radar.getGraph`.
- Produces:
  - `sceneStore.ts`:
    ```ts
    export interface Scene { data: GraphData; model: MapModel; sim: Sim; decor: ReturnType<typeof makeDecor>; born: Map<string, number> /* 솟아난 시각(performance.now) */; fading: Map<string, number> /* 흐려지기 시작 시각 */; version: number /* 자리가 바뀔 때마다 +1 → 다시 굽기 */ }
    export function createSceneStore(o: { fetch: () => Promise<GraphData>; now: () => number; setTimer: (fn: () => void, ms: number) => () => void }): { get(): Scene | null; subscribe(fn: () => void): () => void; setActive(active: boolean): void; refresh(): Promise<void> }
    export const sceneStore: ReturnType<typeof createSceneStore> // window.radar 로 만든 하나
    export const REFRESH_MS = 60000, FADE_MS = 1200, RISE_MS = 900;
    ```
    첫 데이터는 `buildMap` → `createSim` → `settle()` 까지 하고 내놓는다. 이후 갱신은 `diffGraph` 로: 추가는 `sim.addNear`(가장 링크 많은 이웃 옆) + `born`, 삭제는 `fading` 에 넣었다가 `FADE_MS` 뒤 `sim.remove`. 활성(보이는 구독자 있음 && `!document.hidden`)일 때만 60초 타이머가 돈다.
  - `MapCanvas.tsx`: `MapCanvas(props: { mode: 'main' | 'mini'; lapse?: { startedAt: number } | null; onOpen?: () => void; onLapseEnd?: () => void; resetSignal?: number }): ReactElement` — `data-testid="graph-map"`(main)/`"graph-mini"`(mini).
    - 아래 canvas = 구운 땅(화면 + `bakeMargin` 여유). 이동 중엔 `drawImage` 오프셋만, 확대 중·`scene.version` 변경·크기 변경엔 다시 굽기.
    - 위 canvas = 마을 스프라이트(솟아남 크기 0→1, 흐려짐 알파 1→0), 깃발, 수도 리본, 뱃길 점선, 왕복 배(`u = .5 - .5*cos`, 돌아올 때 좌우 뒤집기), 떠도는 배 10척, 구름, 잔물결. 매 프레임 지움.
    - 자리 계산은 `sim.awake` 일 때만 프레임마다 `step()`, 움직였으면 `version++`.
    - main: 빈 바다 끌기=이동, 휠=`zoomAt`, 마을 끌기=`pinned`+`wake()`, 올리면 이름 말풍선, `resetSignal` 이 바뀌면 `fit`. mini: 조작 없음, 50ms 미만 간격 프레임은 건너뜀(초당 20번), 누르면 `onOpen`.
    - `shouldRun` 이 거짓이면 rAF 를 멈춘다(`visibilitychange` 구독, 언마운트 시 정리).
    - 타임랩스: `lapse` 가 있으면 `lapseOrder` 로 지금 보일 id 집합을 만들어 굽기(`visible`)와 위층에 쓰고, 끝나면 `onLapseEnd`. 뱃길은 양 끝이 보일 때, 깃발은 `born` 이후, 꾸밈 섬은 `LAPSE_MS/2` 이후.

- [ ] **Step 1: 실패하는 시험 작성**(`sceneStore` 만 — 가짜 fetch·시계·타이머):
  - 첫 `refresh` 뒤 `get().sim.awake === false`(정착 후 내놓음)
  - 두 번째 데이터에 노트 하나 추가·하나 삭제 → `born` 에 추가 id, `fading` 에 삭제 id, 유지 노드 좌표 그대로
  - `FADE_MS` 지난 뒤 삭제 노드가 `sim.nodes` 에서 빠짐
  - `setActive(false)` 면 60초 타이머가 걸리지 않음, `true` 면 걸림
  - fetch 가 실패하면 이전 장면 유지
- [ ] **Step 2: 실패 확인** — `npx vitest run test/unit/graph-scene-store.test.ts` FAIL
- [ ] **Step 3: 구현** — `MapCanvas` 의 그리기는 시안 `map.html` 의 순서·색·크기를 따른다.
- [ ] **Step 4: 통과 확인** — PASS, `npm run check` 통과

---

### Task 8: 화면 붙이기 · 스크린샷 · CPU 실측

**Files:**
- Create: `src/renderer/views/full/graph/GraphPage.tsx`, `src/renderer/views/full/graph/MiniMap.tsx`, `src/renderer/styles/graph.css`
- Modify: `src/shared/fork.ts`(`export const GRAPH_PAGE_ENABLED = true;` 한국어 주석), `src/renderer/views/FullView.tsx`(`FullPage` 에 `'graph'`, `nav-record` 다음에 `nav-graph` 메뉴 — 아이콘은 `components/Icons.tsx` 에 지도 아이콘 하나 추가, 화면 분기, 제목 「그래프」, `nav-foot` 안 `NavGarden` **앞**에 `<MiniMap onOpen={() => onPage('graph')} />`), `scripts/shot.mjs`(`graph` 보기 추가: `nav-graph` 눌러 `graph-page` 기다린 뒤 2초 두고 `graph.png`, 사이드바 간략판은 `full.png` 에 보임 · 실행 env 에 `WIKI_RADAR_WORK_WIKI: test/fixtures/graph-work`)

**Interfaces:**
- `GraphPage(): ReactElement` — `data-testid="graph-page"`, 단추 「처음 위치로」(`graph-reset`)·「타임랩스」(`graph-lapse`, 도는 중엔 「멈추기」), 타임랩스 중 날짜(`graph-lapse-date`), 노트가 0개면 「아직 노트가 없어요」.
- `MiniMap(props: { onOpen: () => void }): ReactElement` — 정원 카드 위 칸 크기에 맞춤.
- 구독: `GraphPage`·`MiniMap` 이 마운트될 때 `sceneStore.setActive` 를 보이는 구독자 기준으로 켠다.

- [ ] **Step 1: 배선하고 `npm run check` 통과**
- [ ] **Step 2: 빌드** — `npm run package`(클로버가 떠 있으면 EBUSY — 소유자에게 끄도록 부탁)
- [ ] **Step 3: 사본으로 찍기** — `node scripts/shot.mjs --today 2026-09-23 --views full,graph --out test-results/shots` → `graph.png`·`full.png` 를 Read 로 열어 대륙·섬·뱃길·배·리본·나침반·간략판이 보이는지, 콘솔 에러 없음
- [ ] **Step 4: 실제 볼트로 찍기(읽기만)** — `node scripts/shot.mjs --wiki "%USERPROFILE%\Obsidian\WIKI" --views graph --out test-results/real` 에 `WIKI_RADAR_WORK_WIKI` 를 실제 업무 위키로 줘서. 사진은 저장소에 넣지 않는다.
- [ ] **Step 5: CPU 실측** — 실제 두 볼트로 `electron .` 을 띄워 그래프 화면에서 10초, 다른 화면에서 10초, 최소화 10초 프로세스 CPU 를 잰다(시안 측정 `cpu.ps1` 방식, 내가 띄운 프로세스만 종료). 기준: 그래프 화면 < 0.8%(전체 CPU), 안 보일 때 ≈ 0. 결과를 설계서 「가볍게」 6번 아래에 한 줄로 적는다.
- [ ] **Step 6: 전체 확인** — `npm run check` 통과, `git status` 에 주간보고 파일 외 변경이 이 계획의 파일뿐인지 확인. 커밋은 소유자 요청 때.
