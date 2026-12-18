// window.radar 접근. preload 가 없으면(브라우저로 그냥 열었을 때 등) null 이다.
import type { RadarAPI } from '../shared/types';

export {
  FOCUS_CHANGES_VIEW,
  FOCUS_SEARCH_VIEW,
  docFocusId,
  parseDocFocusId,
  FOCUS_INBOX_VIEW,
  FOCUS_MAIL_VIEW,
  FOCUS_SETTINGS_ME,
  FOCUS_SETTINGS_NOTIFY,
  FOCUS_SETUP_VIEW,
  FOCUS_TASKS_VIEW,
  FOCUS_TEAM_VIEW,
  mailFocusId,
} from '../shared/ipc';

export function getRadar(): RadarAPI | null {
  const api = (window as { radar?: RadarAPI }).radar;
  return api && typeof api === 'object' ? api : null;
}

export const NO_BRIDGE_MESSAGE = '앱 연결(window.radar)을 찾지 못했습니다. 클로버 창 안에서 열어 주세요.';

/**
 * 풀스크린을 열 때 할 일 대신 "반영 대기" 화면을 보이라는 표시. setMode('full', FOCUS_QUEUE_VIEW) 로 보낸다.
 * main 은 focusTaskId 를 글자 그대로(길이만 검사해) 풀스크린에 넘기고, 할 일 ID 는 'i:'·'c:'·'v:' 로 시작하므로 겹치지 않는다.
 */
export const FOCUS_QUEUE_VIEW = 'view:queue';

/** 풀스크린을 열 때 "달력" 화면을 보이라는 표시(포크 — 사이드바 다가오는 일정) */
export const FOCUS_CALENDAR_VIEW = 'view:calendar';

/** 풀스크린을 열 때 "판단 대기" 화면을 보이라는 표시(3단계 명세 §4 — 포크) */
export const FOCUS_PENDING_VIEW = 'view:pending';

/** 풀스크린을 열 때 "맥락" 화면을 보이라는 표시(3단계 명세 §2 — 포크) */
export const FOCUS_CONTEXT_VIEW = 'view:context';

