// 「기록」(포크 2026-12-15 — 소유자 「할 일 자리」 2번: 들판을 크게 — 「지난달에 뭐 했지?」). 맨 위는 달별 밭 + 호랑이(2026-12-16).
// 지난 12주(이번 주 포함, 주간 파일이 있는 주만)를 새 주부터: 클로버 잎 · 끝낸 것 · 남은 것 · 그 주 일정 수 · 그 주에 뽑은 카드.
// 읽기만 한다 — 주간 파일(main 이 읽음) · 달력 캐시(getCalendar) · 타로 기록(getTarotLog).
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import type { CalendarView } from '../../../../shared/calendar';
import { potPlants } from '../../../../shared/cloverPot';
import { farmMonths } from '../../../../shared/farm';
import { TAROT_CARDS, type TarotLogEntry } from '../../../../shared/tarot';
import { WEEKLY_RECORD_WEEKS, shiftWeek, weekOf, type WeeklyRecordWeek } from '../../../../shared/weekly';
import { CloverLeaves } from '../../../components/CloverLeaves';
import { useDashboardPiece } from '../../../hooks/useDashboardPiece';
import { getRadar } from '../../../api';
import { TarotArt } from '../../sidebar/TarotArt';
import { Farm } from './Farm';

const DONE_SHOWN = 6;

function shortRange(monday: string, sunday: string): string {
  const md = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
  return `${md(monday)}~${md(sunday)}`;
}

/** 그 주(월~일)에 걸친 일정 수 — 여러 날 일정은 한 번 */
function eventsByWeek(view: CalendarView | null, weeks: readonly WeeklyRecordWeek[]): Map<string, number> {
  const out = new Map<string, number>();
  if (!view) return out;
  for (const w of weeks) {
    const ids = new Set<string>();
    for (const e of view.events) if (e.start <= w.sunday && e.end >= w.monday) ids.add(e.id);
    out.set(w.monday, ids.size);
  }
  return out;
}

function WeekCard({ week, events, cards }: { week: WeeklyRecordWeek; events: number | undefined; cards: TarotLogEntry[] }): ReactElement {
  const [open, setOpen] = useState(false);
  const plants = potPlants(week.done.length, week.total);
  const four = week.total > 0 && week.done.length >= week.total;
  const shown = open ? week.done : week.done.slice(0, DONE_SHOWN);
  return (
    <li className="dash-card rec-week" data-testid="rec-week" data-monday={week.monday} data-done={week.done.length} data-total={week.total}>
      <header className="rec-week-head">
        <h2 className="dash-h">
          {week.label}
          <span className="range">· {shortRange(week.monday, week.sunday)}</span>
        </h2>
        <span className="rec-leaves" aria-label={`클로버 ${week.done.length}잎${four ? ' · 네잎' : ''}`}>
          {plants.map((n, i) => (
            <CloverLeaves key={i} count={n} size={18} />
          ))}
          {plants.length === 0 && <span className="rec-none">·</span>}
        </span>
      </header>
      <p className="rec-stats">
        <span data-testid="rec-done-count">
          끝낸 것 {week.done.length}/{week.total}
        </span>
        {week.carried > 0 && <span>넘긴 것 {week.carried}</span>}
        {events !== undefined && <span data-testid="rec-events">일정 {events}건</span>}
      </p>
      {cards.length > 0 && (
        <ul className="rec-cards" aria-label="그 주에 뽑은 카드" data-testid="rec-cards">
          {cards.map((c) => {
            const card = TAROT_CARDS[c.card];
            return (
              <li key={c.date} className="rec-card" style={{ background: card.bg, color: card.ink }} title={`${Number(c.date.slice(5, 7))}/${Number(c.date.slice(8, 10))} ${card.name} — ${card.keyword}`}>
                <TarotArt no={card.no} size={18} />
                <span>{card.name}</span>
              </li>
            );
          })}
        </ul>
      )}
      {week.done.length > 0 && (
        <ul className="rec-list">
          {shown.map((t, i) => (
            <li key={`${i}:${t}`} className="rec-done">
              {t}
            </li>
          ))}
        </ul>
      )}
      {week.done.length > DONE_SHOWN && (
        <button type="button" className="dash-link rec-more" onClick={() => setOpen((o) => !o)}>
          {open ? '접기' : `${week.done.length - DONE_SHOWN}개 더 보기`}
        </button>
      )}
      {week.left.length > 0 && (
        <p className="rec-left" data-testid="rec-left">
          못 끝낸 것: {week.left.join(' · ')}
        </p>
      )}
    </li>
  );
}

export function RecordPage({ today }: { today: string }): ReactElement {
  const monday = weekOf(today).monday;
  const rec = useDashboardPiece<WeeklyRecordWeek[]>('weekly', (api) => api.getWeeklyRecord?.(monday), [monday]);
  const tarot = useDashboardPiece<TarotLogEntry[]>('tarot', (api) => api.getTarotLog?.(), []);
  const [cal, setCal] = useState<CalendarView | null>(null);
  const from = shiftWeek(monday, -(WEEKLY_RECORD_WEEKS - 1));
  useEffect(() => {
    let alive = true;
    const api = getRadar();
    const to = weekOf(today).sunday;
    api
      ?.getCalendar?.({ from, to })
      .then((v) => alive && setCal(v))
      .catch(() => undefined); // 달력이 없으면 일정 수만 빠진다
    return () => {
      alive = false;
    };
  }, [from, today]);

  const weeks = rec.value ?? [];
  const events = useMemo(() => eventsByWeek(cal, weeks), [cal, weeks]);
  const doneAll = weeks.reduce((n, w) => n + w.done.length, 0);
  const fourWeeks = weeks.filter((w) => w.total > 0 && w.done.length >= w.total).length;
  const log = tarot.value ?? [];
  const months = useMemo(() => farmMonths(weeks), [weeks]);
  const [picked, setPicked] = useState<string | null>(null);
  // 기본은 가장 최근 달(이번 달)
  const monthKey = picked && months.some((m) => m.key === picked) ? picked : (months[months.length - 1]?.key ?? null);
  const month = months.find((m) => m.key === monthKey) ?? null;
  const inMonth = new Set(month?.rows.map((r) => r.monday) ?? []);
  const shown = weeks.filter((w) => inMonth.has(w.monday));
  const thisWeek = weeks.find((w) => w.monday === monday);
  const now = new Date();
  const facts = {
    hour: now.getHours(),
    weekday: now.getDay(),
    eventsToday: null,
    total: thisWeek?.total ?? 0,
    done: thisWeek?.done.length ?? 0,
    carry: 0,
  };

  return (
    <div className="dash scroll rec" data-testid="record-page">
      <header className="cal-head rec-head">
        <h1 className="detail-title" tabIndex={-1}>
          기록
          <span className="wb-range">지난 {WEEKLY_RECORD_WEEKS}주</span>
        </h1>
        {weeks.length > 0 && (
          <p className="rec-sum" data-testid="rec-sum">
            끝낸 일 <b>{doneAll}</b>개 · 네잎 주 <b>{fourWeeks}</b>번
          </p>
        )}
      </header>
      {rec.error && (
        <p className="dash-problem" role="status">
          {rec.error}
        </p>
      )}
      {rec.value && weeks.length === 0 && <p className="dash-empty">아직 주간 파일이 없어요. 「이번 주」에서 할 일을 적으면 여기 쌓여요.</p>}
      {weeks.length > 0 && <Farm weeks={weeks} facts={facts} selected={monthKey} onSelect={setPicked} />}
      {month && (
        <h2 className="rec-month-title" data-testid="rec-month-title">
          {month.label} 주별 기록
        </h2>
      )}
      <ul className="rec-weeks">
        {shown.map((w) => (
          <WeekCard key={w.monday} week={w} events={cal ? events.get(w.monday) : undefined} cards={log.filter((c) => c.date >= w.monday && c.date <= w.sunday)} />
        ))}
      </ul>
    </div>
  );
}
