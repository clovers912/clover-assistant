// 위키 항해 지도 — Obsidian 색 그룹(graph.json colorGroups) 읽기·질의 맞추기.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { groupName, parseQuery, readColorGroups, rgbToHex, type GroupNote } from '../../src/main/graph/colorGroups';

const note = (over: Partial<GroupNote> = {}): GroupNote => ({ path: 'a.md', name: 'a', tags: [], body: '', ...over });

const dirs: string[] = [];
function vault(graphJson: string | null): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-cg-'));
  dirs.push(root);
  if (graphJson !== null) {
    fs.mkdirSync(path.join(root, '.obsidian'));
    fs.writeFileSync(path.join(root, '.obsidian', 'graph.json'), graphJson);
  }
  return root;
}
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

describe('parseQuery', () => {
  it('tag:#x 는 하위 태그까지, 이름이 이어 붙은 태그는 아님', () => {
    const m = parseQuery('tag:#프로젝트/허니듀')!;
    expect(m(note({ tags: ['프로젝트/허니듀'] }))).toBe(true);
    expect(m(note({ tags: ['프로젝트/허니듀/설계'] }))).toBe(true);
    expect(m(note({ tags: ['프로젝트/허니듀2'] }))).toBe(false);
  });
  it('#x 꼴도 태그 항, OR 로 잇는다', () => {
    const m = parseQuery('#운영 OR #프로젝트/위키운영')!;
    expect(m).not.toBeNull();
    expect(m(note({ tags: ['운영'] }))).toBe(true);
    expect(m(note({ tags: ['프로젝트/위키운영'] }))).toBe(true);
    expect(m(note({ tags: ['기타'] }))).toBe(false);
  });
  it('- 는 제외, 공백은 AND', () => {
    const m = parseQuery('tag:#공통기반 -tag:#프로젝트/과정관리')!;
    expect(m(note({ tags: ['공통기반'] }))).toBe(true);
    expect(m(note({ tags: ['공통기반', '프로젝트/과정관리'] }))).toBe(false);
  });
  it('path: 는 경로에 포함', () => {
    expect(parseQuery('path:업무/log')!(note({ path: '업무/log/2026-08.md' }))).toBe(true);
    expect(parseQuery('path:업무/log')!(note({ path: '업무/wiki/a.md' }))).toBe(false);
  });
  it('맨 낱말은 이름이나 본문(대소문자 무시)', () => {
    const m = parseQuery('KGEDU OR 뉴스레터')!;
    expect(m(note({ body: '이번 kgedu 회차' }))).toBe(true);
    expect(m(note({ name: '뉴스레터_운영' }))).toBe(true);
    expect(m(note({ body: '무관' }))).toBe(false);
  });
  it('따옴표·괄호·부정만 있는 덩어리는 못 읽는다', () => {
    expect(parseQuery('"따옴표"')).toBeNull();
    expect(parseQuery('(a OR b)')).toBeNull();
    expect(parseQuery('-tag:#a')).toBeNull();
    expect(parseQuery('')).toBeNull();
  });
});

describe('readColorGroups', () => {
  it('못 읽는 질의는 빼고 순서 유지, 이름과 색', () => {
    const root = vault(
      JSON.stringify({
        colorGroups: [
          { query: 'tag:#프로젝트/허니듀', color: { a: 1, rgb: 6257707 } },
          { query: '"따옴표"', color: { a: 1, rgb: 1 } },
          { query: '(a OR b)', color: { a: 1, rgb: 2 } },
          { query: 'path:업무/log', color: { a: 1, rgb: 255 } },
        ],
      }),
    );
    const g = readColorGroups(root);
    expect(g.map((r) => r.name)).toEqual(['허니듀', 'log']);
    expect(g.map((r) => r.color)).toEqual(['#5f7c2b', '#0000ff']);
    expect(g[0].match(note({ tags: ['프로젝트/허니듀'] }))).toBe(true);
  });
  it('깨진 JSON · 파일 없음 · colorGroups 없음 → 빈 목록', () => {
    expect(readColorGroups(vault('{깨짐'))).toEqual([]);
    expect(readColorGroups(vault(null))).toEqual([]);
    expect(readColorGroups(vault('{"showTags":true}'))).toEqual([]);
  });
});

describe('도우미', () => {
  it('rgbToHex · groupName', () => {
    expect(rgbToHex(6257707)).toBe('#5f7c2b');
    expect(groupName('tag:#프로젝트/허니듀')).toBe('허니듀');
    expect(groupName('#운영 OR #프로젝트/위키운영')).toBe('운영');
    expect(groupName('path:업무/log')).toBe('log');
    expect(groupName('-tag:#x KGEDU OR 뉴스레터')).toBe('KGEDU');
  });
});
