// 사이드바 — 이번 주 할 일 · 클로버 화분 · 호랑이(포크 2026-12-14, 설계 docs/superpowers/specs/2026-12-14-sidebar-garden-design.md).
// 위키 할 일 목록 자리를 채운다. 체크리스트는 대시보드 WeeklyPanel 의 사이드바판(같은 주간 파일 · 같은 IPC),
// 화분은 이번 주 끝낸 수로(잎 하나씩), 들판은 지난 주들(main 이 주간 파일에서 다시 센다), 호랑이는 기분 덧그림 + 누르면 한마디.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { POT_MAX_PLANTS, potPlants } from '../../../shared/cloverPot';
import { tarotCard, type TarotView } from '../../../shared/tarot';
import { TarotArt } from './TarotArt';
import { tigerLine, tigerMood } from '../../../shared/tigerTalk';
import { weekOf, type WeeklyHistoryWeek, type WeeklyView } from '../../../shared/weekly';
import { CloverLeaves } from '../../components/CloverLeaves';
import { IconChevronRight } from '../../components/Icons';
import { useDashboardPiece } from '../../hooks/useDashboardPiece';
import { cls } from '../../lib/cls';
import tigerPng from '../../assets/tiger.png';
import { WeeklyPanel } from '../full/calendar/WeeklyPanel';

/** 말풍선이 떠 있는 시간 */
const TALK_MS = 5_000;

export function Pot({ done, total }: { done: number; total: number }): ReactElement {
  const plants = potPlants(done, total);
  const shown = plants.slice(-POT_MAX_PLANTS);
  const more = plants.length - shown.length;
  const four = plants.length > 0 && plants[plants.length - 1] === 4;
  return (
    <div className="sb-pot" data-testid="clover-pot" data-leaves={done} data-four={four ? 'true' : undefined}>
      <div className="sb-pot-plants">
        {more > 0 && <span className="sb-pot-more">+{more}</span>}
        {shown.map((n, i) => {
          const last = i === shown.length - 1;
          // 마지막 포기는 끝낸 수가 바뀔 때마다 새로 붙어 「톡」 하고 자란다
          return (
            <span key={last ? `last:${done}` : `p${i}`} className={cls('sb-pot-plant', last && 'is-new')} data-testid="pot-plant" data-leaves={n}>
              <CloverLeaves count={n} size={n === 4 ? 30 : 26} />
            </span>
          );
        })}
        {plants.length === 0 && <span className="sb-pot-sprout">체크하면 잎이 나요</span>}
      </div>
      <svg className="sb-pot-vase" width="120" height="26" viewBox="0 0 120 26" aria-hidden="true">
        <rect x="2" y="0" width="116" height="7" rx="3.5" fill="#d9926a" />
        <path d="M10 7 H110 L102 26 H18 Z" fill="#e8a882" />
      </svg>
    </div>
  );
}

function Field({ weeks }: { weeks: readonly WeeklyHistoryWeek[] }): ReactElement {
  if (weeks.length === 0) return <p className="sb-field-empty">지난 주간 파일이 아직 없어요.</p>;
  return (
    <ul className="sb-field" data-testid="sb-field">
      {[...weeks].reverse().map((w) => {
        const plants = potPlants(w.done, w.total);
        return (
          <li key={w.id} className="sb-field-week" data-testid="sb-field-week" data-done={w.done} data-total={w.total}>
            <span className="sb-field-label">{w.label}</span>
            <span className="sb-field-plants">
              {plants.slice(0, 5).map((n, i) => (
                <CloverLeaves key={i} count={n} size={16} />
              ))}
              {plants.length > 5 && <span className="sb-field-more">+{plants.length - 5}</span>}
              {plants.length === 0 && <span className="sb-field-none">·</span>}
            </span>
            <span className="sb-field-num">
              {w.done}/{w.total}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** 오늘의 타로(2026-12-14 — 「사이드바 쪽에서 뽑자」): 뒤집힌 카드를 누르면 main 이 한 장 뽑고, 그날은 같은 카드 */
export function Tarot({ onDraw, compact = false }: { onDraw?: () => void; compact?: boolean }): ReactElement | null {
  const piece = useDashboardPiece<TarotView | null>('tarot', (api) => api.getTarot?.());
  const [flipping, setFlipping] = useState(false);
  if (!piece.value) return null; // 옛 preload · 서비스 없음 · 읽는 중
  const card = tarotCard(piece.value.card);
  const draw = (): void => {
    if (card) return;
    setFlipping(true);
    onDraw?.();
    void piece.run((api) => api.drawTarot?.());
  };
  return (
    <div className={cls('sb-tarot', compact && 'sb-tarot--compact')} data-testid="sb-tarot" data-card={card ? card.no : undefined}>
      <button
        type="button"
        className={cls('sb-tarot-card', card && 'is-open', flipping && 'is-flipping')}
        data-testid="sb-tarot-card"
        aria-label={card ? `오늘의 카드: ${card.name}` : '오늘의 타로 카드 뽑기'}
        title={card ? `${card.roman} ${card.name}` : '오늘의 카드 뽑기'}
        onClick={draw}
        onAnimationEnd={() => setFlipping(false)}
      >
        <span className="sb-tarot-inner">
          <span className="sb-tarot-back" aria-hidden="true">
            <CloverLeaves count={3} size={22} />
          </span>
          {card && (
            <span className="sb-tarot-front" style={{ background: card.bg, color: card.ink }} aria-hidden="true">
              <span className="sb-tarot-roman">{card.roman}</span>
              <TarotArt no={card.no} size={compact ? 30 : 36} />
              <span className="sb-tarot-name">{card.name}</span>
            </span>
          )}
        </span>
      </button>
      <div className="sb-tarot-text">
        {card ? (
          <>
            <p className="sb-tarot-title" data-testid="sb-tarot-title">
              {card.name}
              <span className="sb-tarot-kw" style={{ background: card.bg, color: card.ink }}>
                {card.keyword}
              </span>
            </p>
            <p className="sb-tarot-line" data-testid="sb-tarot-line">
              {card.line}
            </p>
          </>
        ) : (
          <p className="sb-tarot-hint">
            오늘의 카드
            <br />
            <span>눌러서 한 장 뽑아요</span>
          </p>
        )}
        {piece.error && <p className="sb-tarot-hint">{piece.error}</p>}
      </div>
    </div>
  );
}

function Tiger({
  facts,
  bump,
}: {
  facts: Parameters<typeof tigerLine>[0];
  /** 바뀔 때마다 한 번 콩(체크하는 순간) */
  bump: number;
}): ReactElement {
  const mood = tigerMood(facts);
  const [jump, setJump] = useState(false);
  const [talk, setTalk] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (bump > 0) setJump(true);
  }, [bump]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const say = (): void => {
    const line = tigerLine(facts, Math.floor(Math.random() * 1_000_000), talk ?? undefined);
    setTalk(line);
    setJump(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTalk(null), TALK_MS);
  };
  return (
    <div className="sb-tiger-box">
      {talk && (
        <p className="sb-tiger-talk" role="status" data-testid="sb-tiger-talk">
          {talk}
        </p>
      )}
      <button
        type="button"
        className={cls('sb-tiger', `is-${mood}`, jump && 'is-jump')}
        data-testid="sb-tiger"
        data-mood={mood}
        aria-label="호랑이에게 말 걸기"
        title="호랑이에게 말 걸기"
        onClick={say}
        onAnimationEnd={(e) => {
          if (e.target !== e.currentTarget) setJump(false);
        }}
      >
        <img className="sb-tiger-img" src={tigerPng} alt="" draggable={false} />
        {mood === 'busy' && <span className="sb-tiger-sweat" aria-hidden="true" />}
        {mood === 'done' && (
          <span className="sb-tiger-sparkle" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        {mood === 'night' && (
          <span className="sb-tiger-zzz" aria-hidden="true">
            z<small>z</small>
          </span>
        )}
      </button>
    </div>
  );
}

export function SidebarGarden({ today, eventsToday }: { today: string; eventsToday: number | null }): ReactElement {
  const monday = weekOf(today).monday;
  const week = useDashboardPiece<WeeklyView>('weekly', (api) => api.getWeekly?.(monday), [monday]);
  const history = useDashboardPiece<WeeklyHistoryWeek[]>('weekly', (api) => api.getWeeklyHistory?.(monday), [monday]);
  const [bump, setBump] = useState(0);
  const [fieldOpen, setFieldOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const view = week.value && week.value.week.monday === monday ? week.value : null;
  const total = view?.items.length ?? 0;
  const done = view?.items.filter((it) => it.done).length ?? 0;
  const carry = view?.carry?.items.length ?? 0;
  const facts = { hour: now.getHours(), weekday: now.getDay(), eventsToday, total, done, carry };

  return (
    <div className="sb-garden-wrap scroll" data-testid="sb-garden-wrap">
      <WeeklyPanel
        variant="sidebar"
        monday={monday}
        thisMonday={monday}
        onThisWeek={() => undefined}
        onCheck={(d) => {
          if (d) setBump((n) => n + 1);
        }}
      />
      <section className="sb-garden" data-testid="sb-garden" aria-label="클로버 화분">
        <div className="sb-garden-row">
          <Pot done={done} total={total} />
          <Tiger facts={facts} bump={bump} />
        </div>
        <Tarot onDraw={() => setBump((n) => n + 1)} />
        <button
          type="button"
          className="sb-garden-foot"
          data-testid="sb-field-toggle"
          aria-expanded={fieldOpen}
          onClick={() => setFieldOpen((o) => !o)}
        >
          <span>
            이번 주 {done}잎{done > 0 && total > 0 && done >= total ? ' · 네잎!' : ''}
          </span>
          <span className="sb-garden-field-link">
            들판
            <IconChevronRight size={14} />
          </span>
        </button>
        {fieldOpen && <Field weeks={history.value ?? []} />}
      </section>
    </div>
  );
}

/**
 * 풀스크린 왼쪽 메뉴 아래 빈자리(2026-12-14 — 「여기 화면 사이드바에도 그 요소가 들어가면 좋을 거 같아」): 화분 + 오늘의 타로.
 * 호랑이는 대시보드 인사 띠에 이미 있어 넣지 않는다. 같은 주간 파일 · 같은 오늘 카드(두 창이 함께 바뀐다)
 */
export function NavGarden({ today }: { today: string }): ReactElement {
  const monday = weekOf(today).monday;
  const week = useDashboardPiece<WeeklyView>('weekly', (api) => api.getWeekly?.(monday), [monday]);
  const view = week.value && week.value.week.monday === monday ? week.value : null;
  const total = view?.items.length ?? 0;
  const done = view?.items.filter((it) => it.done).length ?? 0;
  // 들판(2026-12-15 — 「풀스크린에서 들판은 안 보이네?」): 사이드바와 같은 지난 8주 · 같은 접기 단추
  const history = useDashboardPiece<WeeklyHistoryWeek[]>('weekly', (api) => api.getWeeklyHistory?.(monday), [monday]);
  const [fieldOpen, setFieldOpen] = useState(false);
  return (
    <section className="nav-garden" data-testid="nav-garden" aria-label="클로버 화분 · 오늘의 카드">
      <Pot done={done} total={total} />
      <button
        type="button"
        className="sb-garden-foot nav-garden-foot"
        data-testid="nav-field-toggle"
        aria-expanded={fieldOpen}
        onClick={() => setFieldOpen((o) => !o)}
      >
        <span>
          이번 주 {done}잎{done > 0 && total > 0 && done >= total ? ' · 네잎!' : ''}
        </span>
        <span className="sb-garden-field-link">
          들판
          <IconChevronRight size={14} />
        </span>
      </button>
      {fieldOpen && <Field weeks={history.value ?? []} />}
      <Tarot compact />
    </section>
  );
}
