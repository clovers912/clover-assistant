// 「지금 뜨는 검색어」 카드의 공유 타입·주소(포크 — 2026-12-08 소유자 결정 「바깥 트렌드를 실시간으로」).
// 구글 트렌드 한국 인기 검색어 RSS 를 읽기만 한다. node 모듈을 쓰지 않는다(렌더러도 가져다 쓴다).

export interface TrendItem {
  /** 검색어의 sha256 앞 16자 — 렌더러는 이 id 로 열기를 부탁한다 */
  id: string;
  keyword: string;
  /** 구글이 주는 대략의 검색량 글자(「5000+」). 없으면 빈 글자 */
  traffic: string;
  /** 관련 뉴스 첫 기사 제목 · 언론사(있으면) */
  news?: { title: string; source: string };
}

export interface TrendsView {
  items: TrendItem[];
  /** 마지막으로 받은 시각(ISO) */
  fetchedAt?: string;
  problem?: string;
}

export const TRENDS_HOST = 'trends.google.com';
export const TRENDS_URL = `https://${TRENDS_HOST}/trending/rss?geo=KR`;
export const TRENDS_MAX_ITEMS = 10;
export const TRENDS_PROBLEM = '검색어를 못 받았습니다';
/** 새로 받는 간격 */
export const TRENDS_REFRESH_MS = 30 * 60_000;

/** 검색량 글자 → 정렬용 수(「5000+」 → 5000, 「2만+」 → 20000). 모르면 0 */
export function trafficNumber(t: string): number {
  const m = /^([\d,.]+)\s*(만|천|K|M)?/i.exec(t.trim());
  if (!m) return 0;
  const n = Number(m[1]!.replace(/,/g, ''));
  if (!Number.isFinite(n)) return 0;
  const unit = (m[2] ?? '').toUpperCase();
  const mul = unit === '만' ? 10_000 : unit === '천' || unit === 'K' ? 1_000 : unit === 'M' ? 1_000_000 : 1;
  return n * mul;
}

/** 검색어를 누르면 여는 곳 — 그 검색어의 구글 뉴스 검색(주소가 늘 news.google.com 이라 바깥 피드의 링크를 열지 않는다) */
export function trendNewsUrl(keyword: string): string {
  return `https://news.google.com/search?q=${encodeURIComponent(keyword)}&hl=ko&gl=KR&ceid=KR:ko`;
}
