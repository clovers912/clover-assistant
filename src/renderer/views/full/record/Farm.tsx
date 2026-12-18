// 「기록」 밭 + 호랑이(2026-12-16 — 설계 docs/superpowers/specs/2026-12-16-record-farm-design.md).
// 밭 한 칸 = 한 달, 이랑 = 주, 포기 = 할 일(끝낸 것 열매·꽃 / 남은 것 새싹).
// 호랑이는 재미로만(2026-12-18 부터 3D — Tiger3D.tsx) — 길을 오가고, 작물을 누르면 가서 물을 주고, 누르면 한마디. 아무것도 저장하지 않는다.
// 움직임은 화면이 보일 때만 이어 가고, 움직임 줄이기 설정이면 돌아다니지 않는다.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { FARM_CROP_NAMES, farmMonths, type FarmRow } from '../../../../shared/farm';
import { tigerLine, tigerMood, type TigerFacts } from '../../../../shared/tigerTalk';
import type { WeeklyRecordWeek } from '../../../../shared/weekly';
import { cls } from '../../../lib/cls';
import tigerPng from '../../../assets/tiger.png';
import { CloverLeaves } from '../../../components/CloverLeaves';
import { CropArt, WateringCan } from './CropArt';
import { Tiger3D } from './Tiger3D';

const TIGER = 60;
/** 3D 호랑이 그림 반폭 — 밭 가장자리에서 잘리지 않게 이만큼 띄운다 */
const EDGE = 64;
/** px/초 */
const WALK_SPEED = 95;
const WATER_MS = 1_700;
const PET_MS = 1_400;
const REST_MS = 2_600;
const TALK_MS = 4_000;

type Act = 'idle' | 'walk' | 'water' | 'pet' | 'rest';
interface TigerState {
  /** 발 위치(밭 상자 기준) */
  x: number;
  y: number;
  face: 1 | -1;
  act: Act;
  /** 이번 이동 시간(ms) — CSS transition */
  dur: number;
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function Row({ row, watered, onWater, onSign }: { row: FarmRow; watered: string | null; onWater: (el: HTMLElement, key: string) => void; onSign: () => void }): ReactElement {
  return (
    <li className="farm-row" data-testid="farm-row" data-monday={row.monday}>
      <button type="button" className="farm-sign" data-testid="farm-row-sign" title={`${row.label} · ${FARM_CROP_NAMES[row.crop]} — 아래 목록으로`} onClick={onSign}>
        {row.week}
      </button>
      <span className="farm-bed">
        {row.plants.map((p, i) => {
          const key = `${row.monday}:${i}`;
          return (
            <button
              key={key}
              type="button"
              className={cls('farm-plant', p.ripe ? 'is-ripe' : 'is-sprout', watered === key && 'is-watered')}
              data-testid="farm-plant"
              data-ripe={p.ripe ? '1' : '0'}
              title={`${p.ripe ? '끝냄' : '남음'} · ${p.text}`}
              aria-label={`${p.text} — 물 주기`}
              onClick={(e) => onWater(e.currentTarget, key)}
            >
              <CropArt crop={row.crop} ripe={p.ripe} size={34} />
              {watered === key && (
                <span className="farm-drops" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </button>
          );
        })}
        {row.more > 0 && <span className="farm-more">+{row.more}</span>}
        {row.plants.length === 0 && <span className="farm-empty">빈 이랑</span>}
      </span>
      {row.four && (
        <span className="farm-four" title="다 끝낸 주" data-testid="farm-four">
          <CloverLeaves count={4} size={18} />
        </span>
      )}
    </li>
  );
}

export function Farm({
  weeks,
  facts,
  selected,
  onSelect,
}: {
  weeks: readonly WeeklyRecordWeek[];
  facts: TigerFacts;
  /** 고른 달 'YYYY-MM' — 아래에 그 달 주별 기록이 나온다(소유자 2026-12-16 「해당 월 밭을 누르면 주별 기록」) */
  selected: string | null;
  onSelect: (key: string) => void;
}): ReactElement {
  const months = useMemo(() => farmMonths(weeks), [weeks]);
  const box = useRef<HTMLDivElement>(null);
  const [tiger, setTiger] = useState<TigerState>({ x: EDGE, y: 0, face: 1, act: 'idle', dur: 0 });
  const [placed, setPlaced] = useState(false);
  const [watered, setWatered] = useState<string | null>(null);
  const [talk, setTalk] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pos = useRef({ x: EDGE, y: 0 });
  const busy = useRef(false);
  const lastTalk = useRef<string | undefined>(undefined);
  const still = useMemo(reducedMotion, []);
  // 3D 호랑이를 못 그리면(WebGL 없음) 예전 그림 호랑이
  const [flat, setFlat] = useState(false);
  const onFail3D = useCallback(() => setFlat(true), []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  const clearAll = useCallback(() => {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
  }, []);

  /** 길 위의 아무 점 — 밭 아래 길 · 밭 사이 길 */
  const pathPoint = useCallback((): { x: number; y: number } | null => {
    const el = box.current;
    if (!el) return null;
    const b = el.getBoundingClientRect();
    const plots = [...el.querySelectorAll<HTMLElement>('.farm-plot')].map((p) => p.getBoundingClientRect());
    const pts: { x: number; y: number }[] = [];
    const bottom = b.height - 8;
    for (let i = 0; i < 4; i++) pts.push({ x: EDGE + Math.random() * Math.max(0, b.width - EDGE * 2), y: bottom });
    for (let i = 0; i + 1 < plots.length; i++) {
      const a = plots[i];
      const c = plots[i + 1];
      if (Math.abs(a.top - c.top) > 4) continue; // 줄이 바뀐 자리는 길이 아니다
      const gx = (a.right + c.left) / 2 - b.left;
      pts.push({ x: gx, y: a.top - b.top + TIGER + Math.random() * Math.max(0, a.height - TIGER) });
    }
    return pts[Math.floor(Math.random() * pts.length)] ?? null;
  }, []);

  const walkTo = useCallback(
    (x: number, y: number, then: () => void) => {
      const from = pos.current;
      const dist = Math.hypot(x - from.x, y - from.y);
      const dur = still ? 0 : Math.max(250, Math.round((dist / WALK_SPEED) * 1000));
      pos.current = { x, y };
      setTiger((t) => ({ x, y, face: x < from.x - 1 ? -1 : x > from.x + 1 ? 1 : t.face, act: dur > 0 ? 'walk' : t.act, dur }));
      later(then, dur);
    },
    [later, still],
  );

  const idle = useCallback(() => {
    busy.current = false;
    setTiger((t) => ({ ...t, act: 'idle' }));
    if (still) return;
    const next = (): void => {
      if (busy.current) return;
      if (document.hidden) {
        later(next, 3_000); // 창이 안 보이면 쉬었다 다시 본다
        return;
      }
      if (Math.random() < 0.25) {
        setTiger((t) => ({ ...t, act: 'rest' }));
        later(() => {
          if (!busy.current) idle();
        }, REST_MS);
        return;
      }
      const p = pathPoint();
      if (!p) return;
      walkTo(p.x, p.y, () => {
        if (!busy.current) idle();
      });
    };
    later(next, 2_500 + Math.random() * 3_500);
  }, [later, pathPoint, still, walkTo]);

  // 처음 자리: 밭 아래 길 왼쪽
  useEffect(() => {
    const el = box.current;
    if (!el || placed || months.length === 0) return;
    const y = el.getBoundingClientRect().height - 8;
    pos.current = { x: EDGE, y };
    setTiger({ x: EDGE, y, face: 1, act: 'idle', dur: 0 });
    setPlaced(true);
    idle();
  }, [idle, months.length, placed]);

  useEffect(() => clearAll, [clearAll]);

  const water = (plant: HTMLElement, key: string): void => {
    const el = box.current;
    if (!el) return;
    clearAll();
    busy.current = true;
    const b = el.getBoundingClientRect();
    const r = plant.getBoundingClientRect();
    const x = Math.max(EDGE, Math.min(b.width - EDGE, r.right - b.left + TIGER / 2 - 6));
    const y = r.bottom - b.top + 4;
    walkTo(x, y, () => {
      setTiger((t) => ({ ...t, face: -1, act: 'water' }));
      setWatered(key);
      later(() => {
        setWatered(null);
        idle();
      }, WATER_MS);
    });
  };

  const pet = (): void => {
    clearAll();
    busy.current = true;
    const line = tigerLine(facts, Math.floor(Math.random() * 1_000_000), lastTalk.current);
    lastTalk.current = line;
    setTalk(line);
    setTiger((t) => ({ ...t, act: 'pet', dur: 0 }));
    later(() => setTalk(null), TALK_MS);
    later(idle, PET_MS);
  };

  const toWeek = (key: string, monday: string): void => {
    onSelect(key);
    // 고른 달의 카드가 그려진 다음에 찾는다
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`[data-testid="rec-week"][data-monday="${monday}"]`)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }),
    );
  };

  if (months.length === 0) return <></>;
  return (
    <div className="farm" ref={box} data-testid="farm">
      <div className="farm-plots">
        {months.map((m) => (
          <section
            key={m.key}
            className={cls('farm-plot', selected === m.key && 'is-selected')}
            data-testid="farm-month"
            data-key={m.key}
            aria-label={`${m.label} 밭`}
            onClick={(e) => {
              // 작물(물 주기)·팻말은 따로 — 그 밖의 밭 자리를 누르면 그 달
              if ((e.target as HTMLElement).closest('.farm-plant, .farm-sign')) return;
              onSelect(m.key);
            }}
          >
            <h3 className="farm-plot-name">
              <button type="button" className="farm-plot-btn" data-testid="farm-month-pick" aria-pressed={selected === m.key} onClick={() => onSelect(m.key)}>
                {m.label}
              </button>
            </h3>
            <ul className="farm-rows">
              {m.rows.map((r) => (
                <Row key={r.monday} row={r} watered={watered} onWater={water} onSign={() => toWeek(m.key, r.monday)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {placed && (
        <div
          className={cls('farm-tiger', `is-${tiger.act}`)}
          data-testid="farm-tiger"
          data-act={tiger.act}
          style={{ left: tiger.x - TIGER / 2, top: tiger.y - TIGER, transitionDuration: `${tiger.dur}ms` }}
        >
          {talk && (
            <p className="farm-tiger-talk" role="status" data-testid="farm-tiger-talk">
              {talk}
            </p>
          )}
          <button type="button" className="farm-tiger-btn" aria-label="호랑이 쓰다듬기" title="쓰다듬기" onClick={pet}>
            {flat ? (
              <span className="farm-tiger-flip" style={{ transform: `scaleX(${tiger.face})` }}>
                <img className="farm-tiger-img" src={tigerPng} alt="" draggable={false} />
                {tiger.act === 'water' && <WateringCan />}
              </span>
            ) : (
              <Tiger3D act={tiger.act} dir={tiger.face} mood={tigerMood(facts)} still={still} onFail={onFail3D} />
            )}
            {tiger.act === 'pet' && (
              <span className="farm-hearts" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
            {tiger.act === 'rest' && (
              <span className="farm-yawn" aria-hidden="true">
                하암
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
