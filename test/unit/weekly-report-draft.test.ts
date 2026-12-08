// 주간보고 초안 규칙(buildDraft) — 시험 스크립트 v6 규칙. 합성 문구만 쓴다.
import { describe, expect, it } from 'vitest';
import { buildDraft, type DraftInput } from '../../src/main/weeklyReport/draft';
import type { PrevRow } from '../../src/main/weeklyReport/types';

const MON = '2026-12-07';
const prev = (p: Partial<PrevRow>): PrevRow => ({ E: '', F: '', I: '', L: '', M: '', ...p });
const input = (p: Partial<DraftInput>): DraftInput => ({ monday: MON, todos: [], nextTodos: [], events: [], prev: [], ...p });
const lines = (s: string): string[] => s.split('\n');

describe('buildDraft', () => {
  it('매주 반복: 이코노미스트 행 회차 +1, 진행중, F·I 노랑', () => {
    const p = prev({ E: '이코노미스트리더스', F: '[이코노미스트]\n- 1901호 업로드', I: '[이코노미스트]\n- 1902호' });
    const { rows, unused } = buildDraft(input({ prev: [p] }));
    expect(rows[0]).toMatchObject({ E: '이코노미스트리더스', F: '[이코노미스트]\n- 1902호 업로드', I: '[이코노미스트]\n- 1903호', G: '진행중', flags: ['F', 'I'] });
    expect(unused).toEqual([]);
  });

  it('짝짓기: 지난주 머리말만 잇고 지난주 불릿은 버림 · 반복 앞말 덜기', () => {
    const p = prev({ E: '기타', F: '[롯데인재개발원] 제안\n- 지난주 일' });
    const { rows } = buildDraft(input({ prev: [p], todos: [{ done: false, text: '롯데 WBS 작성' }] }));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ E: '기타', F: '[롯데인재개발원] 제안\n- WBS 작성', G: '진행중', I: '' });
  });

  it('완료 먼저 · 법정필수는 앞말을 덜지 않음 · 하나라도 미완료면 진행중, 모두 완료면 완료', () => {
    const p = prev({ E: '과정개발', F: '[법정필수]' });
    const a = buildDraft(input({ prev: [p], todos: [{ done: false, text: '법정필수 A' }, { done: true, text: '장애인 B' }] }));
    expect(lines(a.rows[0].F)).toEqual(['[법정필수]', '- 장애인 B', '- 법정필수 A']);
    expect(a.rows[0].G).toBe('진행중');
    const b = buildDraft(input({ prev: [p], todos: [{ done: true, text: '장애인 B' }] }));
    expect(b.rows[0].G).toBe('완료');
  });

  it('연차류는 제목에 들어만 있어도 뺀다', () => {
    const { rows } = buildDraft(
      input({ events: [{ date: '2026-12-08', title: '윤영욱 연차' }, { date: '2026-12-09', title: '오후반차(병원)' }, { date: '2026-12-10', title: '반차 - 개인' }] }),
    );
    expect(rows).toEqual([]);
  });

  it('회차 +1 은 앞뒤가 숫자가 아닌 네 자리만(과정키 같은 긴 숫자는 그대로)', () => {
    const p = prev({ E: '이코노미스트리더스', F: '- 1861 업로드 (과정키 418920)', I: '' });
    expect(buildDraft(input({ prev: [p] })).rows[0].F).toBe('- 1862 업로드 (과정키 418920)');
  });

  it('이번 주 일정만 있고 할 일이 없으면 진행중(완료가 아님)', () => {
    const p = prev({ E: '과정개발', F: '[리스크컨설팅]' });
    const { rows } = buildDraft(input({ prev: [p], events: [{ date: '2026-12-10', time: '09:00', title: '리스크컨설팅 촬영' }] }));
    expect(rows[0].G).toBe('진행중');
  });

  it('일정: 같은 할 일에 날짜·시간을 붙이고, 같은 제목은 한 줄로', () => {
    const p = prev({ E: '과정개발', F: '[리스크컨설팅] 재무' });
    const { rows } = buildDraft(
      input({
        prev: [p],
        todos: [{ done: false, text: '리스크컨설팅 촬영' }],
        events: [
          { date: '2026-12-10', time: '14:00', title: '리스크컨설팅 촬영' },
          { date: '2026-12-15', time: '09:00', title: '리스크컨설팅 촬영' },
          { date: '2026-12-16', time: '09:00', title: '리스크컨설팅 촬영' },
        ],
      }),
    );
    expect(lines(rows[0].F)).toEqual(['[리스크컨설팅] 재무', '- 촬영 12/10(목) 14:00']);
    expect(rows[0].I).toBe('[리스크컨설팅] 재무\n- 촬영 12/15(화) 09:00 · 12/16(수) 09:00');
  });

  it('차주 = 다음 주 할 일 + 다음 주 일정, 이번 주 미완료는 넣지 않음', () => {
    const p = prev({ E: '과정개발', F: '[법정필수]' });
    const { rows } = buildDraft(
      input({
        prev: [p],
        todos: [{ done: false, text: '법정필수 A' }],
        nextTodos: ['법정필수 C'],
        events: [{ date: '2026-12-15', title: '장애인 검수' }],
      }),
    );
    expect(rows[0].I).toBe('[법정필수]\n- 법정필수 C\n- 장애인 검수 12/15(화)');
  });

  it('노랑: ✔ 인데 차주 빔 → I · 근무시간 밖 일정 → F · 워크숍 → F', () => {
    const a = buildDraft(input({ prev: [prev({ F: '[롯데인재개발원]', M: '✔' })], todos: [{ done: false, text: '롯데 회의' }] }));
    expect(a.rows[0].flags).toContain('I');
    const b = buildDraft(
      input({ prev: [prev({ F: '[리스크컨설팅]' })], events: [{ date: '2026-12-10', time: '21:00', title: '리스크컨설팅 촬영' }] }),
    );
    expect(b.rows[0].flags).toContain('F');
    expect(b.rows[0].note).toContain('근무시간 밖');
    const c = buildDraft(input({ prev: [prev({ F: '[워크숍] 준비' })], todos: [{ done: false, text: '웹툰 조사' }] }));
    expect(c.rows[0].flags).toContain('F');
    expect(c.rows[0].F).toBe('[워크숍] 준비\n- 웹툰 조사');
  });

  it('새 행: 짝 없는 할 일·다음 주 할 일·일정 — E·G 노랑, 연차는 빠짐', () => {
    const { rows } = buildDraft(
      input({
        todos: [{ done: false, text: '넷마루 회의' }],
        nextTodos: ['새 기획'],
        events: [
          { date: '2026-12-08', title: '연차' },
          { date: '2026-12-09', time: '10:00', title: '팀 회의' },
          { date: '2026-12-16', title: '외부 미팅' },
        ],
      }),
    );
    expect(rows.map((r) => [r.E, r.F, r.G, r.I])).toEqual([
      ['', '', '미착수', '새 기획'],
      ['', '넷마루 회의', '진행중', ''],
      ['', '팀 회의 12/9(수) 10:00', '진행중', ''],
      ['', '', '미착수', '외부 미팅 12/16(수)'],
    ]);
    for (const r of rows) expect(r.flags).toEqual(['E', 'G']);
  });

  it('KGPICK: 완료한 게시 아래에 지난주 차주의 세부 줄 · 머리말 [KGPICK]', () => {
    const p = prev({ E: 'KGEDU', F: '[KGPICK 기획]\n- 11월', I: '[KGPICK]\n- 주제: X\n- 과정 Y' });
    const { rows } = buildDraft(input({ prev: [p], todos: [{ done: true, text: 'KGPICK 12-1 게시' }] }));
    expect(lines(rows[0].F)).toEqual(['[KGPICK]', '- 12-1 게시', '  주제: X', '  과정 Y']);
  });

  it('쓰지 않은 지난 행은 unused · 짝은 있는데 지난 행이 없으면 새 행', () => {
    const keep = prev({ E: '기타', F: '[다른 일]' });
    const { rows, unused } = buildDraft(input({ prev: [keep], todos: [{ done: false, text: 'KGPICK 기획' }] }));
    expect(unused).toEqual([keep]);
    expect(rows).toEqual([expect.objectContaining({ E: '', F: 'KGPICK 기획', flags: ['E', 'G'] })]);
  });
});
