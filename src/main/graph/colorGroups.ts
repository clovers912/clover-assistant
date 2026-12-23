// Obsidian 그래프 색 그룹(.obsidian/graph.json 의 colorGroups) 읽기·질의 맞추기.
// electron 을 import 하지 않는 순수 모듈. 위키는 읽기만 한다.
//
// 읽는 질의(설계 §지도 + 계획 Task 1):
//   OR 로 나눈 덩어리마다 공백으로 나눈 항의 AND.
//   항: tag:#x · #x (태그 x 또는 x/…) · path:x (경로 포함) · file:x (이름 포함) · 맨 낱말(이름이나 본문 포함) · 앞에 '-' 는 부정.
//   따옴표·괄호가 있거나, 부정 항만 있는 덩어리는 못 읽는 질의 → 그 그룹은 건너뛴다.
import fs from 'node:fs';
import path from 'node:path';

export interface GroupNote {
  /** 볼트 기준 상대경로('/') */
  path: string;
  /** .md 를 뗀 파일 이름 */
  name: string;
  /** '#' 없는 태그(원문 대소문자) */
  tags: string[];
  body: string;
}

export interface ColorGroupRule {
  query: string;
  /** '#rrggbb' */
  color: string;
  name: string;
  match: (n: GroupNote) => boolean;
}

type Pred = (n: GroupNote) => boolean;

const lower = (s: string): string => s.normalize('NFC').toLowerCase();

export function rgbToHex(rgb: number): string {
  return `#${(Math.trunc(rgb) & 0xffffff).toString(16).padStart(6, '0')}`;
}

/** 항 하나 → 판정. 못 읽으면 null */
function parseTerm(term: string): { pred: Pred; neg: boolean } | null {
  const neg = term.startsWith('-');
  const t = neg ? term.slice(1) : term;
  if (!t) return null;
  let pred: Pred;
  const m = /^(tag|path|file):(.*)$/i.exec(t);
  if (m || t.startsWith('#')) {
    const op = m ? m[1].toLowerCase() : 'tag';
    let v = m ? m[2] : t;
    if (op === 'tag') v = v.replace(/^#/, '');
    if (!v) return null;
    const lv = lower(v);
    if (op === 'tag') pred = (n) => n.tags.some((x) => lower(x) === lv || lower(x).startsWith(`${lv}/`));
    else if (op === 'path') pred = (n) => lower(n.path).includes(lv);
    else pred = (n) => lower(n.name).includes(lv);
  } else {
    if (/^[a-z]+:/i.test(t)) return null; // 모르는 연산자
    const lv = lower(t);
    pred = (n) => lower(n.name).includes(lv) || lower(n.body).includes(lv);
  }
  return { pred, neg };
}

export function parseQuery(q: string): Pred | null {
  const text = q.trim();
  if (!text || /["'()]/.test(text)) return null;
  const chunks = text.split(/\s+OR\s+/);
  const ors: Pred[] = [];
  for (const chunk of chunks) {
    const terms = chunk.split(/\s+/).filter(Boolean);
    if (terms.length === 0) return null;
    const parsed = terms.map(parseTerm);
    if (parsed.some((p) => p === null)) return null;
    const ok = parsed as { pred: Pred; neg: boolean }[];
    if (!ok.some((p) => !p.neg)) return null;
    ors.push((n) => ok.every((p) => p.pred(n) !== p.neg));
  }
  return (n) => ors.some((p) => p(n));
}

/** 대륙 이름: 첫 긍정 항의 값 — 태그·경로는 마지막 조각 */
export function groupName(q: string): string {
  for (const term of q.trim().split(/\s+/)) {
    if (!term || term === 'OR' || term.startsWith('-')) continue;
    const m = /^(tag|path|file):(.*)$/i.exec(term);
    const v = (m ? m[2] : term).replace(/^#/, '');
    const segs = v.split('/').filter(Boolean);
    if (segs.length > 0) return segs[segs.length - 1];
  }
  return q.trim();
}

/** 볼트의 색 그룹 규칙(위에서부터 순서대로). 없거나 깨졌으면 빈 목록 */
export function readColorGroups(vaultRoot: string): ColorGroupRule[] {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(path.join(vaultRoot, '.obsidian', 'graph.json'), 'utf8'));
  } catch {
    return [];
  }
  const groups = (raw as { colorGroups?: unknown } | null)?.colorGroups;
  if (!Array.isArray(groups)) return [];
  const out: ColorGroupRule[] = [];
  for (const g of groups) {
    const query = (g as { query?: unknown })?.query;
    const rgb = (g as { color?: { rgb?: unknown } })?.color?.rgb;
    if (typeof query !== 'string' || typeof rgb !== 'number') continue;
    const match = parseQuery(query);
    if (!match) continue;
    out.push({ query, color: rgbToHex(rgb), name: groupName(query), match });
  }
  return out;
}
