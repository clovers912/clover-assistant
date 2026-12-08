// 「지금 뜨는 검색어」 서비스(포크 — 2026-12-08 소유자 결정): 구글 트렌드 한국 RSS 를 받아 검색량 순 10개.
// fetch 는 주입(fetchText)이라 이 파일은 인터넷을 모른다. 캐시는 앱 데이터의 JSON 한 개 — 못 받으면 마지막 목록을 그대로 보인다.
// 바깥으로는 TRENDS_URL 하나를 GET 할 뿐 아무것도 올려 보내지 않는다. 누르면 여는 곳도 피드의 링크가 아니라 trendNewsUrl(고정 호스트).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { writeJsonAtomic } from '../queue';
import { TRENDS_HOST, TRENDS_MAX_ITEMS, TRENDS_PROBLEM, TRENDS_URL, trafficNumber, trendNewsUrl, type TrendItem, type TrendsView } from '../../shared/trends';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, g: string) => {
    if (g[0] === '#') {
      const cp = g[1] === 'x' || g[1] === 'X' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return ENTITIES[g.toLowerCase()] ?? m;
  });
}

/** 태그 안의 글자 — CDATA 를 풀고, 엔티티를 풀고, 태그를 벗기고, 공백을 하나로 */
function textOf(raw: string): string {
  const unwrapped = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decodeEntities(decodeEntities(unwrapped).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(block: string, name: string): string {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mt = new RegExp(`<${esc}(?:\\s[^>]*)?>([\\s\\S]*?)</${esc}>`, 'i').exec(block);
  return mt ? mt[1]! : '';
}

export function trendId(keyword: string): string {
  return createHash('sha256').update(keyword).digest('hex').slice(0, 16);
}

const KEYWORD_MAX = 60;
const NEWS_TITLE_MAX = 200;

/** 트렌드 RSS → 검색량 많은 순(같으면 피드 순) 최대 10개. 같은 검색어는 한 번만 */
export function parseTrends(xml: string): TrendItem[] {
  const out: (TrendItem & { n: number; order: number })[] = [];
  const seen = new Set<string>();
  const re = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const block = m[1]!;
    const keyword = textOf(tag(block, 'title')).slice(0, KEYWORD_MAX);
    if (!keyword || seen.has(keyword)) continue;
    seen.add(keyword);
    const traffic = textOf(tag(block, 'ht:approx_traffic')).slice(0, 20);
    const item: TrendItem & { n: number; order: number } = { id: trendId(keyword), keyword, traffic, n: trafficNumber(traffic), order: out.length };
    const newsBlock = tag(block, 'ht:news_item');
    const title = textOf(tag(newsBlock, 'ht:news_item_title')).slice(0, NEWS_TITLE_MAX);
    if (title) item.news = { title, source: textOf(tag(newsBlock, 'ht:news_item_source')).slice(0, 40) };
    out.push(item);
  }
  return out
    .sort((a, b) => b.n - a.n || a.order - b.order)
    .slice(0, TRENDS_MAX_ITEMS)
    .map(({ n: _n, order: _o, ...rest }) => rest);
}

/** 리다이렉트 — https + trends.google.com 만. 아니면 null(요청 중단) */
export function nextTrendsHop(current: string, location: string | null): string | null {
  if (!location) return null;
  try {
    const u = new URL(location, current);
    if (u.protocol !== 'https:' || u.hostname !== TRENDS_HOST || u.port !== '' || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

interface CacheFile {
  items: TrendItem[];
  fetchedAt: string;
}

function isTrendItem(x: unknown): x is TrendItem {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  if (typeof o.id !== 'string' || typeof o.keyword !== 'string' || typeof o.traffic !== 'string') return false;
  if (o.news === undefined) return true;
  const n = o.news as Record<string, unknown> | null;
  return !!n && typeof n.title === 'string' && typeof n.source === 'string';
}

export interface TrendsServiceDeps {
  fetchText(url: string): Promise<string>;
  cacheFile: string;
  now(): Date;
  onChange(): void;
}

export class TrendsService {
  private cache: CacheFile | null;
  private problem: string | undefined;
  private running: Promise<void> | null = null;

  constructor(private readonly deps: TrendsServiceDeps) {
    this.cache = this.load();
  }

  private load(): CacheFile | null {
    try {
      const raw = JSON.parse(fs.readFileSync(this.deps.cacheFile, 'utf8')) as unknown;
      if (typeof raw !== 'object' || raw === null) return null;
      const o = raw as Record<string, unknown>;
      if (!Array.isArray(o.items) || typeof o.fetchedAt !== 'string') return null;
      return { items: o.items.filter(isTrendItem).slice(0, TRENDS_MAX_ITEMS), fetchedAt: o.fetchedAt };
    } catch {
      return null; // 없거나 깨진 캐시 — 다음 갱신이 새로 만든다
    }
  }

  view(): TrendsView {
    const v: TrendsView = { items: this.cache?.items ?? [] };
    if (this.cache) v.fetchedAt = this.cache.fetchedAt;
    if (this.problem) v.problem = this.problem;
    return v;
  }

  /** 누르면 열 주소 — 그 검색어의 구글 뉴스 검색. 모르는 id 면 null */
  linkOf(id: string): string | null {
    const hit = this.cache?.items.find((i) => i.id === id);
    return hit ? trendNewsUrl(hit.keyword) : null;
  }

  /** 새로 받기. 이미 받는 중이면 그 결과를 같이 기다린다 */
  refresh(): Promise<void> {
    this.running ??= this.doRefresh().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async doRefresh(): Promise<void> {
    let items: TrendItem[] | null = null;
    try {
      const text = await this.deps.fetchText(TRENDS_URL);
      if (/<channel[\s>]|<item[\s>]/i.test(text)) items = parseTrends(text);
    } catch {
      items = null;
    }
    if (!items || items.length === 0) {
      this.problem = TRENDS_PROBLEM; // 캐시는 그대로 — 마지막 목록을 보인다
      this.deps.onChange();
      return;
    }
    this.cache = { items, fetchedAt: this.deps.now().toISOString() };
    this.problem = undefined;
    try {
      writeJsonAtomic(this.deps.cacheFile, this.cache);
    } catch {
      // 캐시를 못 써도 화면은 메모리 값으로 계속 간다
    }
    this.deps.onChange();
  }
}
