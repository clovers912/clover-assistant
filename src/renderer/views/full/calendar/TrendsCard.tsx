// 「지금 뜨는 검색어」 카드(포크 — 2026-12-08 소유자 결정, 옛 「이번 달 일정」 막대 자리):
// 구글 트렌드 한국 인기 검색어를 검색량 순 10개. main 이 30분마다 새로 받고, 못 받으면 마지막 목록을 「HH:MM 기준」과 함께.
// 마우스를 올리면 관련 뉴스 제목, 누르면 그 검색어의 구글 뉴스 검색을 기본 브라우저로 연다(렌더러는 id 만 보낸다).
import type { ReactElement } from 'react';
import type { TrendsView } from '../../../../shared/trends';
import { useDashboardPiece } from '../../../hooks/useDashboardPiece';
import { getRadar } from '../../../api';
import { errorText } from '../../../lib/snapshot';

function hhmm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function TrendsCard(): ReactElement {
  const trends = useDashboardPiece<TrendsView>('trends', (api) => api.getTrends?.());
  const items = trends.value?.items ?? [];
  const at = trends.value?.fetchedAt ? hhmm(trends.value.fetchedAt) : '';
  const problem = trends.error ?? trends.value?.problem ?? null;

  return (
    <section className="dash-card trends" data-testid="trends-card" aria-labelledby="trends-title">
      <div className="trends-head">
        <h2 id="trends-title" className="dash-h">
          지금 뜨는 검색어
        </h2>
        {at && (
          <span className="trends-at" data-testid="trends-at">
            {at} 기준
          </span>
        )}
      </div>
      {items.length > 0 ? (
        <ol className="trends-list">
          {items.map((t, i) => (
            <li key={t.id}>
              <button
                type="button"
                className="trends-row"
                data-testid="trend"
                data-keyword={t.keyword}
                title={t.news ? `${t.news.title}${t.news.source ? ` — ${t.news.source}` : ''}` : `${t.keyword} 뉴스 보기`}
                onClick={() => getRadar()?.openTrend?.(t.id).catch((err: unknown) => trends.setError(errorText(err)))}
              >
                <span className="trends-rank">{i + 1}</span>
                <span className="trends-kw">{t.keyword}</span>
                {t.traffic && <span className="trends-n">{t.traffic}</span>}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="dash-empty" data-testid="trends-empty">
          {problem ?? '검색어를 받는 중…'}
        </p>
      )}
      {items.length > 0 && problem && (
        <p className="dash-problem" data-testid="trends-problem">
          {problem} — 마지막 목록입니다
        </p>
      )}
      <p className="trends-foot">구글 트렌드 · 한국 · 30분마다</p>
    </section>
  );
}
