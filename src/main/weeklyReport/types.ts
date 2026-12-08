// 주간보고 초안 — 행 모양(설계 docs/superpowers/specs/2026-12-08-weekly-report-design.md).
// 칸 이름은 구글시트 「데일리」 탭의 열 글자 그대로다.

/** 노랑(확인 필요)으로 칠할 수 있는 칸 */
export type FlagCol = 'E' | 'F' | 'G' | 'I';

/** 지난 초안 「붙여넣기」 탭의 한 행에서 이어 쓰는 칸 */
export interface PrevRow {
  E: string;
  F: string;
  I: string;
  L: string;
  M: string;
}

export interface ReportRow {
  E: string;
  F: string;
  G: '진행중' | '완료' | '미착수';
  I: string;
  L: string;
  M: string;
  /** N열 — 근거 · 확인할 점(붙이지 않음) */
  note: string;
  flags: FlagCol[];
}

export interface DraftFile {
  /** 그 주 월요일 YYYY-MM-DD */
  monday: string;
  /** C열 담당자 */
  owner: string;
  rows: ReportRow[];
  /** 이번 주 초안에 쓰지 않은 지난 초안 행 */
  unused: PrevRow[];
  /** 「읽는 법」 탭 줄들 */
  notes: string[];
}
