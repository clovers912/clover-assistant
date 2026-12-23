// 볼트 하나를 읽어 지도에 쓸 노트 목록을 만든다(이름 · 태그 · 해석된 링크 · 만든 시각).
// electron 을 import 하지 않는 순수 모듈. 위키는 읽기만 한다 — 제외 폴더(raw/ 등)는 walkMarkdown 이 뺀다.
import fs from 'node:fs';
import path from 'node:path';
import type { GraphVault } from '../../shared/graph';
import type { WikiDocSource } from '../../shared/types';
import { walkMarkdown } from '../wiki/fsutil';
import { splitFrontmatter } from '../wiki/frontmatter';
import { buildNameDict, lookupInDict, maskCode, outgoingLinks } from '../wiki/wikiLinks';
import type { GroupNote } from './colorGroups';

export interface ScannedNote extends GroupNote {
  /** 만든 시각(ms) — 생성 시각, 없으면 수정 시각 */
  born: number;
  /** 해석된 링크 대상(볼트 상대경로). 없는 대상·자기 자신은 뺐다 */
  links: string[];
}

const BODY_TAG_RE = /(^|\s)#([^\s#.,;:!?()[\]{}"'`]+)/g;

function frontmatterTags(v: unknown): string[] {
  const raw = typeof v === 'string' ? v.split(/[\s,]+/) : Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  return raw.map((t) => t.trim().replace(/^#/, '')).filter(Boolean);
}

function bodyTags(masked: string): string[] {
  const out: string[] = [];
  for (const m of masked.matchAll(BODY_TAG_RE)) {
    if (/^\d+$/.test(m[2])) continue;
    out.push(m[2]);
  }
  return out;
}

function isDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/** 볼트의 노트(경로 이름순). 폴더가 없으면 빈 목록 */
export async function scanVault(root: string, vault: GraphVault): Promise<ScannedNote[]> {
  if (!isDir(root)) return [];
  const { files } = walkMarkdown(root);
  const source: WikiDocSource = vault === 'work' ? 'team' : 'personal';
  const read = await Promise.all(
    files.map(async (rel) => {
      const abs = path.join(root, rel);
      try {
        const [text, st] = await Promise.all([fs.promises.readFile(abs, 'utf8'), fs.promises.stat(abs)]);
        return { rel, text: text.replace(/^\uFEFF/, ''), born: st.birthtimeMs > 0 ? st.birthtimeMs : st.mtimeMs };
      } catch {
        return null;
      }
    }),
  );
  const ok = read.filter((r): r is { rel: string; text: string; born: number } => r !== null);
  const dict = buildNameDict(ok.map((r) => ({ path: r.rel })));
  return ok
    .map((r): ScannedNote => {
      const fm = splitFrontmatter(r.text.split(/\r?\n/));
      const body = fm.bodyLines.join('\n');
      const masked = maskCode(body);
      const tags = [...new Set([...frontmatterTags(fm.data?.tags), ...bodyTags(masked)])];
      const links = new Set<string>();
      for (const target of outgoingLinks(masked)) {
        const hit = lookupInDict(source, dict, target.split('#')[0], r.rel);
        if (hit && hit !== r.rel) links.add(hit);
      }
      return { path: r.rel, name: path.posix.basename(r.rel).replace(/\.md$/i, ''), tags, body, born: r.born, links: [...links] };
    })
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
