// 위키 항해 지도 — 볼트 읽기(scanVault) · GraphData 만들기(buildGraph). 합성 볼트만 쓴다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scanVault, type ScannedNote } from '../../src/main/graph/scan';
import { buildGraph, noteId } from '../../src/main/graph/build';
import type { ColorGroupRule } from '../../src/main/graph/colorGroups';

const dirs: string[] = [];
function makeVault(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-scan-'));
  dirs.push(root);
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text);
  }
  return root;
}
afterEach(() => {
  vi.restoreAllMocks();
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

const byPath = (notes: ScannedNote[], p: string): ScannedNote => notes.find((n) => n.path === p)!;

describe('scanVault', () => {
  it('제외 폴더를 빼고, 링크를 같은 볼트에서 해석한다', async () => {
    const root = makeVault({
      'a.md': '[[b]] [[없음]] [[a]]\n```\n[[c]] #코드태그\n```\n',
      'dir/b.md': '본문',
      'dir2/b.md': '본문',
      'c.md': '',
      'raw/m.md': '[[a]]',
      '.obsidian/x.md': '',
      '_todo-sync/t.md': '',
    });
    const notes = await scanVault(root, 'work');
    expect(notes.map((n) => n.path)).toEqual(['a.md', 'c.md', 'dir/b.md', 'dir2/b.md']);
    const a = byPath(notes, 'a.md');
    expect(a.links).toHaveLength(1);
    expect(['dir/b.md', 'dir2/b.md']).toContain(a.links[0]);
    expect(a.tags).toEqual([]);
  });

  it('frontmatter 와 본문 태그를 모은다(코드 안·숫자만은 뺀다)', async () => {
    const root = makeVault({ 'a.md': "---\ntags: [x, '#y']\n---\n본문 #z/w 와 #123 그리고 `#인라인`\n" });
    const [a] = await scanVault(root, 'personal');
    expect(a.tags).toEqual(['x', 'y', 'z/w']);
    expect(a.name).toBe('a');
  });

  it('frontmatter tags 가 문자열이면 쉼표·공백으로 나눈다', async () => {
    const root = makeVault({ 'a.md': '---\ntags: "p, q r"\n---\n' });
    const [a] = await scanVault(root, 'work');
    expect(a.tags).toEqual(['p', 'q', 'r']);
  });

  it('생성 시각이 없으면 수정 시각', async () => {
    const root = makeVault({ 'a.md': '' });
    const real = fs.promises.stat;
    vi.spyOn(fs.promises, 'stat').mockImplementation(async (p) => {
      const s = await real(p);
      return Object.assign(s, { birthtimeMs: 0, mtimeMs: 12345 });
    });
    const [a] = await scanVault(root, 'work');
    expect(a.born).toBe(12345);
  });

  it('폴더가 없으면 빈 목록', async () => {
    expect(await scanVault(path.join(os.tmpdir(), 'graph-없는-폴더-xyz'), 'work')).toEqual([]);
  });
});

const sn = (p: string, over: Partial<ScannedNote> = {}): ScannedNote => ({
  path: p,
  name: path.posix.basename(p, '.md'),
  tags: [],
  body: '',
  born: 1,
  links: [],
  ...over,
});
const rule = (name: string, pred: (n: ScannedNote) => boolean): ColorGroupRule => ({ query: name, name, color: '#112233', match: pred as ColorGroupRule['match'] });

describe('buildGraph', () => {
  it('경로·본문을 싣지 않고, 같은 이름 노트를 따로 둔다', () => {
    const g = buildGraph([
      { vault: 'work', notes: [sn('dir/b.md', { body: '비밀본문' }), sn('dir2/b.md'), sn('a.md', { links: ['dir/b.md'] })], rules: [] },
    ]);
    const s = JSON.stringify(g);
    expect(s).not.toContain('dir/b');
    expect(s).not.toContain('비밀본문');
    const bs = g.nodes.filter((n) => n.label === 'b');
    expect(bs).toHaveLength(2);
    expect(new Set(bs.map((n) => n.id)).size).toBe(2);
    expect(g.links).toEqual([[noteId('work', 'a.md'), noteId('work', 'dir/b.md')].sort()]);
  });

  it('업무 위키의 맨 위 「개인」 폴더 노트는 개인 쪽(side) 표시', () => {
    const g = buildGraph([
      { vault: 'work', notes: [sn('개인/x.md'), sn('업무/y.md'), sn('개인노트.md')], rules: [] },
      { vault: 'personal', notes: [sn('개인/z.md')], rules: [] },
    ]);
    const side = (lb: string) => g.nodes.find((n) => n.label === lb)!.side;
    expect(side('x')).toBe('personal');
    expect(side('y')).toBeUndefined();
    expect(side('개인노트')).toBeUndefined();
    expect(side('z')).toBeUndefined();
  });

  it('차수·태그 노드·링크 정렬', () => {
    const g = buildGraph([
      { vault: 'work', notes: [sn('a.md', { links: ['b.md'], tags: ['t'] }), sn('b.md', { links: ['a.md'], tags: ['T'] })], rules: [] },
    ]);
    const a = g.nodes.find((n) => n.label === 'a')!;
    expect(a.deg).toBe(1);
    const tags = g.nodes.filter((n) => n.kind === 'tag');
    expect(tags).toHaveLength(1);
    expect(tags[0].deg).toBe(2);
    expect(tags[0].born).toBeUndefined();
    expect(g.links.every(([x, y]) => x < y)).toBe(true);
    expect(g.links).toHaveLength(3);
  });

  it('그룹은 자기 볼트 규칙 중 처음 맞는 것, 개인 규칙 인덱스는 업무 뒤', () => {
    const g = buildGraph([
      { vault: 'work', notes: [sn('x.md', { tags: ['a', 'b'] }), sn('y.md')], rules: [rule('A', (n) => n.tags.includes('a')), rule('B', (n) => n.tags.includes('b'))] },
      { vault: 'personal', notes: [sn('x.md', { tags: ['a'] })], rules: [rule('P', (n) => n.tags.includes('a'))] },
    ]);
    expect(g.groups.map((x) => [x.name, x.vault])).toEqual([['A', 'work'], ['B', 'work'], ['P', 'personal']]);
    const notes = g.nodes.filter((n) => n.kind === 'note');
    expect(notes.find((n) => n.vault === 'work' && n.label === 'x')!.group).toBe(0);
    expect(notes.find((n) => n.vault === 'work' && n.label === 'y')!.group).toBe(-1);
    expect(notes.find((n) => n.vault === 'personal')!.group).toBe(2);
  });

  it('노트 3,000 · 링크 20,000 에서 자른다', () => {
    const many = Array.from({ length: 3005 }, (_, i) => sn(`n${i}.md`));
    const g1 = buildGraph([{ vault: 'work', notes: many, rules: [] }]);
    expect(g1.nodes.filter((n) => n.kind === 'note')).toHaveLength(3000);

    // 200개 노트가 서로 거의 다 이어진 그래프(약 19,900 링크) + 태그 링크로 20,000 을 넘긴다
    const N = 200;
    const dense = Array.from({ length: N }, (_, i) =>
      sn(`d${i}.md`, { links: Array.from({ length: N }, (_, j) => `d${j}.md`).filter((_, j) => j !== i), tags: ['t1', 't2'] }),
    );
    const g2 = buildGraph([{ vault: 'work', notes: dense, rules: [] }]);
    expect(g2.links.length).toBe(20000);
  });
});
