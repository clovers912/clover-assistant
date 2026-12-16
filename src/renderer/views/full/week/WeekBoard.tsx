// 「이번 주」 보드(포크 2026-12-15 — 소유자 「할 일 자리」 1번: 출근하면 캘린더·주간 할 일을 보고 지난주 못 한 것을 당겨 온다).
// 세 칸: 지난주 남은 것 → 이번 주 → 다음 주. 옮기기는 main 의 주간 파일 쓰기(postpone: 그 주 → 다음 주, 줄 끝에 넘김 표시).
// 지난주 칸의 「이번 주로」도 postpone(지난주) — 지난주의 다음 주 = 이번 주. 위키에는 주간 파일만 쓴다.
import { useState, type ReactElement } from 'react';
import { shiftWeek, weekOf, type WeeklyItem, type WeeklyView } from '../../../../shared/weekly';
import { useDashboardPiece } from '../../../hooks/useDashboardPiece';
import { errorText } from '../../../lib/snapshot';
import { orderWeekly } from '../../../lib/weekly';
import { cls } from '../../../lib/cls';
import { WeeklyPanel } from '../calendar/WeeklyPanel';

function shortRange(monday: string, sunday: string): string {
  const md = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
  return `${md(monday)}~${md(sunday)}`;
}

/** 지난주 칸 — 안 끝난 것만 「이번 주로」. 끝낸 것은 수만 */
function PrevColumn({ prevMonday }: { prevMonday: string }): ReactElement {
  const piece = useDashboardPiece<WeeklyView>('weekly', (api) => api.getWeekly?.(prevMonday), [prevMonday]);
  const view = piece.value && piece.value.week.monday === prevMonday ? piece.value : null;
  const all = view ? orderWeekly(view.items) : [];
  const left = all.filter((it) => !it.done && !it.carriedTo);
  const done = all.filter((it) => it.done).length;
  const moved = all.filter((it) => !it.done && it.carriedTo).length;
  const take = (it: WeeklyItem): void => void piece.run((api) => api.weeklyPostpone?.(prevMonday, [{ line: it.line, text: it.text }]));
  const takeAll = (): void => {
    if (left.length === 0) return;
    void piece.run((api) => api.weeklyPostpone?.(prevMonday, left.map((it) => ({ line: it.line, text: it.text }))));
  };
  const problem = view?.problem ?? piece.error;
  return (
    <section className="dash-card todo todo--board wb-prev" data-testid="week-prev" data-monday={prevMonday} aria-label="지난주 남은 것">
      <h2 className="dash-h">
        지난주 남은 것
        <span className="range">{left.length}개</span>
        {left.length > 1 && (
          <button type="button" className="dash-link" data-testid="week-prev-all" onClick={takeAll}>
            전부 이번 주로
          </button>
        )}
      </h2>
      {problem && (
        <p className="dash-problem" role="status">
          {problem}
        </p>
      )}
      <ul className="todo-list">
        {left.map((it) => (
          <li key={`${it.line}:${it.text}`} className="ck wb-left" data-testid="week-prev-item">
            <span className="todo-text">{it.text}</span>
            <button type="button" className="todo-move" data-testid="week-prev-take" aria-label={`${it.text} 이번 주로`} onClick={() => take(it)}>
              이번 주로
            </button>
          </li>
        ))}
      </ul>
      {view && left.length === 0 && <p className="dash-empty">{view.exists ? '지난주에 남은 일이 없어요.' : '지난주 파일이 없어요.'}</p>}
      {(done > 0 || moved > 0) && (
        <p className="wb-prev-foot" data-testid="week-prev-foot">
          {done > 0 && `끝낸 것 ${done}개`}
          {done > 0 && moved > 0 && ' · '}
          {moved > 0 && `넘긴 것 ${moved}개`}
        </p>
      )}
    </section>
  );
}

export function WeekBoard({ today }: { today: string }): ReactElement {
  const thisMonday = weekOf(today).monday;
  const [chosen, setChosen] = useState<string | null>(null);
  const monday = chosen ?? thisMonday;
  const week = weekOf(monday);
  const prev = shiftWeek(monday, -1);
  const next = shiftWeek(monday, 1);
  const isThis = monday === thisMonday;
  const [reporting, setReporting] = useState(false);
  const [reportProblem, setReportProblem] = useState<string | null>(null);

  const makeReport = async (): Promise<void> => {
    if (reporting || !window.radar.weeklyReport) return;
    setReporting(true);
    setReportProblem(null);
    try {
      await window.radar.weeklyReport(monday);
    } catch (err) {
      setReportProblem(errorText(err));
    } finally {
      setReporting(false);
    }
  };

  return (
    <div className="dash scroll wb" data-testid="week-page" data-monday={monday}>
      <header className="cal-head wb-head">
        <h1 id="week-title" className="detail-title" tabIndex={-1}>
          {week.label}
          <span className="wb-range">{shortRange(week.monday, week.sunday)}</span>
        </h1>
        <div className="cal-nav" role="group" aria-label="주 옮기기">
          <button type="button" className="icon-btn" data-testid="week-prev-week" aria-label="지난주" onClick={() => setChosen(prev)}>
            ‹
          </button>
          <button type="button" className={cls('btn btn--secondary', isThis && 'is-current')} data-testid="week-this" onClick={() => setChosen(null)}>
            이번 주
          </button>
          <button type="button" className="icon-btn" data-testid="week-next-week" aria-label="다음 주" onClick={() => setChosen(next)}>
            ›
          </button>
        </div>
        <button
          type="button"
          className="btn btn--secondary wb-report"
          data-testid="week-report"
          disabled={reporting}
          title="이 주의 데일리 붙여넣기 초안 엑셀을 만들어 엽니다"
          onClick={() => void makeReport()}
        >
          {reporting ? '만드는 중…' : '주간보고'}
        </button>
      </header>
      {reportProblem && (
        <p className="dash-problem" role="status">
          {reportProblem}
        </p>
      )}
      <div className="wb-cols">
        <PrevColumn prevMonday={prev} />
        <WeeklyPanel
          monday={monday}
          thisMonday={thisMonday}
          onThisWeek={() => setChosen(null)}
          variant="board"
          title={isThis ? '이번 주' : week.label}
          canPostpone
        />
        <WeeklyPanel monday={next} thisMonday={thisMonday} onThisWeek={() => setChosen(null)} variant="board" title={isThis ? '다음 주' : weekOf(next).label} />
      </div>
    </div>
  );
}
