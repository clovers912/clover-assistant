// 이 포크(소유자 PC)에서만 다른 동작. 공개판(src/shared/edition.ts)의 기능 표와 따로 둔다 — 상대 판을 다시 받을 때 겹치지 않게.

/**
 * 회신 초안 자동 생성(Claude·로컬 LLM). 소유자 결정 2026-10-22: 회신은 자동화하지 않는다 —
 * 메일 본문이 회사 밖(Claude)으로 나가지 않게 초안 단추를 흐리고 main 핸들러도 거부한다. 회신은 직접 써서 보낸다.
 */
export const REPLY_DRAFT_ENABLED = false;

export const REPLY_DRAFT_OFF = '회신 초안은 쓰지 않습니다(이 PC 설정) — 본문을 직접 써서 보내세요';

/** main 의 초안 핸들러 문지기 — 꺼져 있으면 초안 엔진을 부르기 전에 거부한다 */
export function requireReplyDraftEnabled(enabled: boolean = REPLY_DRAFT_ENABLED): void {
  if (!enabled) throw new Error(REPLY_DRAFT_OFF);
}

/** 달력 화면 · 핸들러 문지기 — 포크 전용(구글 캘린더 비공개 iCal 주소 두 개를 읽는다) */
export const CALENDAR_ENABLED = true;

/**
 * 위키 메뉴(검색·변경·판단·맥락·반영 대기 · Ctrl+K · 「위키 지식에도 반영」). 소유자 결정 2026-12-02: 이 PC 에서는 숨긴다 —
 * 코드·핸들러는 두고 입구만 닫는다. 꺼져 있으면 반영 대기열에도 넣지 않는다(뒤에서 쌓이지 않게).
 */
export const WIKI_MENU_ENABLED = false;

/**
 * 풀스크린 왼쪽 메뉴의 「할 일」. 소유자 결정 2026-12-14(「잘 안 쓰게 된다 — 일단 숨겨놓고」): 메뉴 단추만 숨긴다.
 * 화면·핸들러는 그대로 두어 사이드바 항목·메일·맥락에서 할 일을 누르면 지금처럼 할 일 화면이 열린다.
 */
export const TASKS_MENU_ENABLED = false;

/**
 * 풀스크린 「이번 주」 보드 — 「할 일」 자리(소유자 결정 2026-12-15, 후보 1번 「순차적으로 진행」): 지난주 남은 것 → 이번 주 → 다음 주
 * 세 칸에서 주간 할 일을 당겨 오고 미룬다. 출근 루틴(캘린더·주간 할 일 확인 → 지난주 것 당겨 오기)에 맞춘 화면
 */
export const WEEK_BOARD_ENABLED = true;

/**
 * 풀스크린 「기록」(소유자 결정 2026-12-15, 후보 2번): 지난 12주의 주간 파일 — 끝낸 것 · 남은 것 · 클로버 · 그 주 일정 수 · 뽑은 카드.
 * 읽기만 한다
 */
export const RECORD_PAGE_ENABLED = true;

/**
 * 풀스크린 「그래프」 — 위키 항해 지도(설계 2026-12-23): 업무 위키 · 개인 볼트를 대륙·섬·뱃길 지도로. 관상용, 읽기만.
 * 메뉴 아래 정원 카드 위에 간략판이 함께 뜬다
 */
export const GRAPH_PAGE_ENABLED = true;

export const WIKI_MENU_OFF ='위키 반영은 쓰지 않습니다(이 PC 설정)';

/** 반영 대기열에 넣는 main 핸들러의 문지기 */
export function requireWikiMenuEnabled(enabled: boolean = WIKI_MENU_ENABLED): void {
  if (!enabled) throw new Error(WIKI_MENU_OFF);
}

/**
 * 답장한 「회신:」 할 일 자동 완료. 소유자 결정 2026-12-03(「자동+손으로」): 보낸편지함에 그 메일의 답장(내 사본)이 있으면
 * 할 일을 완료로 저장한다(메모 「보낸편지함에 답장이 있어 자동 완료」). 되돌리기한 할 일은 다시 닫지 않는다.
 */
export const AUTO_REPLY_DONE_ENABLED = true;

/**
 * 메일 보내기(SMTP)를 쓰지 않는 PC. 소유자 결정 2026-12-03(「선택 항목으로」): 회신은 그룹웨어에서 직접 보내므로
 * SMTP 미설정을 「고칠 문제」로 세지 않는다(설정 옆 숫자·점검 경고에서 뺀다). 점검 화면에는 「쓰지 않음」으로 남는다.
 */
export const MAIL_SEND_OPTIONAL = true;

/**
 * 메일 받기(POP3)를 쓰지 않는 PC. 소유자 결정 2026-12-07(「없애」): 메일은 메일 수집기(IMAP)가 받으므로
 * POP3 미설정을 「고칠 문제」로 세지 않는다(설정 「메일 받기」 탭 점을 뺀다). 점검 화면에는 「쓰지 않음」으로 남는다.
 */
export const MAIL_RECEIVE_OPTIONAL = true;

/**
 * 알림은 하루 한 번 아침 요약만. 소유자 결정 2026-12-14(「일별이 나의 최소 단위」 · 「항목만 중요해」):
 * 아침 요약을 오늘 캘린더 일정의 이름으로 만들고(누르면 대시보드 — 「캘린더 알림만, 주간 할 일은 항상 있을 거 같아」),
 * 일정이 없는 날은 만들지 않으며,
 * 낮 동안의 긴급 알림(할 일 오늘 마감)은 만들지 않는다.
 */
export const MORNING_AGENDA_ENABLED = true;
export const URGENT_NOTIFY_ENABLED = false;

/**
 * 사이드바 정원. 소유자 결정 2026-12-14(「빼버리고 채워」 · 레퍼런스 1·2번 「같이 진행」): 위키 할 일 목록 자리를
 * 이번 주 할 일(주간 파일) · 클로버 화분 · 호랑이로 채운다. 목록 코드는 남기고 입구만 닫는다.
 * 설계 docs/superpowers/specs/2026-12-14-sidebar-garden-design.md
 */
export const SIDEBAR_GARDEN_ENABLED = true;
