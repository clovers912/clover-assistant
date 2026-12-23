// 풀스크린 메뉴 아래(정원 카드 위) 간략판 — 지도 전체를 칸에 맞춰 보여 준다. 누르면 「그래프」 화면으로.
import type { ReactElement } from 'react';
import { MapCanvas } from './MapCanvas';

export function MiniMap({ onOpen }: { onOpen: () => void }): ReactElement {
  return (
    <div className="graph-mini">
      <MapCanvas mode="mini" onOpen={onOpen} />
    </div>
  );
}
