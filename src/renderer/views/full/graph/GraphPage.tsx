// 풀스크린 「그래프」 — 위키 항해 지도(관상용). 처음 위치로 · 타임랩스 단추만 있다(검색·필터·노트 열기 없음).
import { useEffect, useState, type ReactElement } from 'react';
import { MapCanvas } from './MapCanvas';
import { sceneStore } from './sceneStore';

export function GraphPage(): ReactElement {
  const [reset, setReset] = useState(0);
  const [lapse, setLapse] = useState<{ startedAt: number } | null>(null);
  const [date, setDate] = useState('');
  const [empty, setEmpty] = useState<boolean | null>(null);

  useEffect(() => {
    const store = sceneStore();
    const check = (): void => {
      const s = store.get();
      setEmpty(s ? s.model.villages.length === 0 : null);
    };
    check();
    return store.subscribe(check);
  }, []);

  return (
    <div className="graph-page" data-testid="graph-page">
      <MapCanvas
        mode="main"
        lapse={lapse}
        resetSignal={reset}
        onLapseDate={setDate}
        onLapseEnd={() => {
          setLapse(null);
          setDate('');
        }}
      />
      <div className="graph-tools">
        <button type="button" className="graph-btn" data-testid="graph-reset" onClick={() => setReset((n) => n + 1)}>
          처음 위치로
        </button>
        <button
          type="button"
          className="graph-btn"
          data-testid="graph-lapse"
          aria-pressed={lapse !== null}
          onClick={() => {
            if (lapse) {
              setLapse(null);
              setDate('');
            } else setLapse({ startedAt: performance.now() });
          }}
        >
          {lapse ? '멈추기' : '타임랩스'}
        </button>
      </div>
      {lapse && date && (
        <div className="graph-lapse-date" data-testid="graph-lapse-date">
          {date}
        </div>
      )}
      {empty && <div className="graph-empty">아직 노트가 없어요</div>}
    </div>
  );
}
