import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TRENDS_PROBLEM, TRENDS_URL, trafficNumber, trendNewsUrl } from '../../src/shared/trends';
import { TrendsService, nextTrendsHop, parseTrends, trendId } from '../../src/main/trends/service';

let tmp: string;
let cacheFile: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trends-'));
  cacheFile = path.join(tmp, 'trends.json');
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

// 실제 피드(2026-12-08 확인)와 같은 모양
const item = (kw: string, traffic: string, news?: [string, string]): string =>
  `<item><title>${kw}</title><ht:approx_traffic>${traffic}</ht:approx_traffic><description/><link>${TRENDS_URL}</link>` +
  `<pubDate>Mon, 7 Dec 2026 23:30:00 -0800</pubDate>` +
  (news
    ? `<ht:news_item><ht:news_item_title>${news[0]}</ht:news_item_title><ht:news_item_snippet/><ht:news_item_url>https://example.com/a</ht:news_item_url><ht:news_item_source>${news[1]}</ht:news_item_source></ht:news_item>`
    : '') +
  `</item>`;
const feed = (...items: string[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?><rss xmlns:ht="https://trends.google.com/trending/rss" version="2.0"><channel><title>Daily Search Trends</title>${items.join('')}</channel></rss>`;

describe('trafficNumber', () => {
  it('글자 → 수', () => {
    expect(trafficNumber('5000+')).toBe(5000);
    expect(trafficNumber('1,000+')).toBe(1000);
    expect(trafficNumber('2만+')).toBe(20000);
    expect(trafficNumber('20K+')).toBe(20000);
    expect(trafficNumber('')).toBe(0);
    expect(trafficNumber('많음')).toBe(0);
  });
});

describe('parseTrends', () => {
  it('검색량 많은 순 · 같으면 피드 순 · 뉴스 첫 기사 · 엔티티 풀기', () => {
    const out = parseTrends(
      feed(
        item('북런던 더비', '200+', ['손흥민 &quot;내 자리&quot;', '스포츠조선']),
        item('개인택시', '5000+'),
        item('미스터트롯4', '1000+'),
        item('산타 카리나', '5000+'),
      ),
    );
    expect(out.map((t) => t.keyword)).toEqual(['개인택시', '산타 카리나', '미스터트롯4', '북런던 더비']);
    expect(out[3]).toEqual({ id: trendId('북런던 더비'), keyword: '북런던 더비', traffic: '200+', news: { title: '손흥민 "내 자리"', source: '스포츠조선' } });
    expect(out[0]!.news).toBeUndefined();
  });
  it('10개까지 · 같은 검색어 한 번 · 빈 제목 빼기 · 태그는 글자로', () => {
    const many = Array.from({ length: 14 }, (_, i) => item(`검색어${i}`, `${(i + 1) * 100}+`));
    const out = parseTrends(feed(item('검색어13', '1+'), item('', '9999+'), item('&lt;b&gt;굵게&lt;/b&gt;', '50+'), ...many));
    expect(out).toHaveLength(10);
    // 같은 검색어는 처음 나온 것(1+)을 남긴다 — 그래서 뒤의 1400+ 로 1위가 되지 않고 10위 밖
    expect(out[0]!.keyword).toBe('검색어12');
    expect(out.some((t) => t.keyword === '검색어13')).toBe(false);
    expect(out.some((t) => t.keyword === '')).toBe(false);
    expect(parseTrends(feed(item('&lt;b&gt;굵게&lt;/b&gt;', '50+')))[0]!.keyword).toBe('굵게');
  });
});

describe('nextTrendsHop', () => {
  it('https + trends.google.com 만', () => {
    expect(nextTrendsHop(TRENDS_URL, '/trending/rss?geo=KR&x=1')).toBe('https://trends.google.com/trending/rss?geo=KR&x=1');
    expect(nextTrendsHop(TRENDS_URL, 'https://evil.example/rss')).toBeNull();
    expect(nextTrendsHop(TRENDS_URL, 'http://trends.google.com/rss')).toBeNull();
    expect(nextTrendsHop(TRENDS_URL, null)).toBeNull();
  });
});

describe('TrendsService', () => {
  const make = (fetchText: (url: string) => Promise<string>) => {
    let changes = 0;
    const s = new TrendsService({ fetchText, cacheFile, now: () => new Date('2026-12-08T00:30:00Z'), onChange: () => changes++ });
    return { s, changes: () => changes };
  };

  it('받으면 목록 · 받은 시각 · 캐시 파일 · 그 주소 하나만 요청', async () => {
    const urls: string[] = [];
    const { s, changes } = make(async (u) => {
      urls.push(u);
      return feed(item('개인택시', '5000+'));
    });
    await s.refresh();
    expect(urls).toEqual([TRENDS_URL]);
    expect(s.view()).toEqual({ items: [{ id: trendId('개인택시'), keyword: '개인택시', traffic: '5000+' }], fetchedAt: '2026-12-08T00:30:00.000Z' });
    expect(changes()).toBe(1);
    // 새로 띄워도 캐시로 보인다
    const again = make(async () => {
      throw new Error('x');
    });
    expect(again.s.view().items.map((t) => t.keyword)).toEqual(['개인택시']);
  });

  it('못 받으면 마지막 목록을 그대로 + 문제 문구', async () => {
    let fail = false;
    const { s } = make(async () => {
      if (fail) throw new Error('offline');
      return feed(item('개인택시', '5000+'));
    });
    await s.refresh();
    fail = true;
    await s.refresh();
    expect(s.view().items).toHaveLength(1);
    expect(s.view().problem).toBe(TRENDS_PROBLEM);
  });

  it('RSS 가 아닌 응답 · 빈 목록도 실패로', async () => {
    const { s } = make(async () => '<html>로그인</html>');
    await s.refresh();
    expect(s.view()).toEqual({ items: [], problem: TRENDS_PROBLEM });
  });

  it('깨진 캐시는 무시', () => {
    fs.writeFileSync(cacheFile, '{"items":[{"id":1}],"fetchedAt":"x"}');
    expect(make(async () => '').s.view().items).toEqual([]);
    fs.writeFileSync(cacheFile, 'not json');
    expect(make(async () => '').s.view()).toEqual({ items: [] });
  });

  it('linkOf — 아는 id 만, 주소는 늘 구글 뉴스 검색', async () => {
    const { s } = make(async () => feed(item('김유정 타투', '100+', ['기사', '언론'])));
    await s.refresh();
    expect(s.linkOf(trendId('김유정 타투'))).toBe(trendNewsUrl('김유정 타투'));
    expect(trendNewsUrl('김유정 타투').startsWith('https://news.google.com/search?q=')).toBe(true);
    expect(s.linkOf('0000000000000000')).toBeNull();
  });

  it('받는 중에 또 부르면 한 번만 요청', async () => {
    let n = 0;
    const { s } = make(async () => {
      n++;
      await new Promise((r) => setTimeout(r, 5));
      return feed(item('a', '1+'));
    });
    await Promise.all([s.refresh(), s.refresh()]);
    expect(n).toBe(1);
  });
});
