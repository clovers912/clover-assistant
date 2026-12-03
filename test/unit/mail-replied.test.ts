import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MailIndexEntry, Task } from '../../src/shared/types';
import { AutoRepliedStore, repliedTasks, type RepliedMailbox } from '../../src/main/mail/replied';

function mail(key: string, extra: Partial<MailIndexEntry> = {}): MailIndexEntry {
  return {
    key,
    path: `raw/mail/x/${key}.md`,
    size: 1,
    mtimeMs: 1,
    dateMs: 1_000,
    subject: '제목',
    from: 'a@x',
    fromName: 'A',
    to: [],
    ccCount: 0,
    folder: 'x',
    attachments: 0,
    suspicious: false,
    muted: false,
    mine: false,
    threadKey: 't',
    ...extra,
  } as MailIndexEntry;
}

function task(id: string, mailPath: string | undefined, extra: Partial<Task> = {}): Task {
  return { id, source: 'curated', title: `회신: ${id}`, status: 'open', bucket: 'other', ...(mailPath ? { mail: mailPath } : {}), ...extra } as Task;
}

function box(entries: MailIndexEntry[], threads: Record<string, string[]> = {}): RepliedMailbox {
  const byPath = new Map(entries.map((e) => [e.path, e]));
  const byKey = new Map(entries.map((e) => [e.key, e]));
  return {
    entryOfPath: (p) => byPath.get(p),
    threadMailsOf: (k) => (threads[k] ?? []).map((x) => byKey.get(x)).filter((e): e is MailIndexEntry => !!e),
    allEntries: () => entries,
  };
}

describe('repliedTasks — 보낸편지함 내 사본으로 답장 판정', () => {
  const orig = mail('m:a', { messageId: '<A@x>', dateMs: 1_000 });

  it('늦은 내 사본이 In-Reply-To 로 가리키면 답장함', () => {
    const sent = mail('m:s', { imapFolder: 'Sent', inReplyTo: '<a@X>', dateMs: 2_000 });
    expect(repliedTasks([task('k1', orig.path)], box([orig, sent]), () => false)).toEqual([{ taskId: 'k1', mailKey: 'm:a', title: '회신: k1' }]);
  });

  it('같은 스레드의 늦은 내 사본(mine)도 답장함', () => {
    const sent = mail('m:s', { mine: true, dateMs: 3_000 });
    expect(repliedTasks([task('k1', orig.path)], box([orig, sent], { 'm:a': ['m:a', 'm:s'] }), () => false)).toHaveLength(1);
  });

  it('원본보다 이른 내 사본·남이 보낸 답장·사본 없는 메일은 아님', () => {
    const early = mail('m:e', { imapFolder: 'Sent', inReplyTo: '<A@x>', dateMs: 500 });
    const other = mail('m:o', { inReplyTo: '<A@x>', dateMs: 2_000 });
    expect(repliedTasks([task('k1', orig.path)], box([orig, early, other], { 'm:a': ['m:a', 'm:e', 'm:o'] }), () => false)).toEqual([]);
  });

  it('기억한 메일(되돌린 할 일)·완료·VOC·팀·메일 없는 할 일은 고르지 않는다', () => {
    const sent = mail('m:s', { imapFolder: 'Sent', inReplyTo: '<A@x>', dateMs: 2_000 });
    const b = box([orig, sent]);
    expect(repliedTasks([task('k1', orig.path)], b, (k) => k === 'm:a')).toEqual([]);
    expect(repliedTasks([task('k1', orig.path, { status: 'done' })], b, () => false)).toEqual([]);
    expect(repliedTasks([task('v:1', orig.path, { source: 'voc' })], b, () => false)).toEqual([]);
    expect(repliedTasks([task('t:1', orig.path, { source: 'team' })], b, () => false)).toEqual([]);
    expect(repliedTasks([task('k2', undefined)], b, () => false)).toEqual([]);
  });
});

describe('AutoRepliedStore', () => {
  it('더한 키를 파일에 남기고 다시 읽는다', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-replied-'));
    try {
      const a = AutoRepliedStore.at(dir);
      expect(a.has('m:a')).toBe(false);
      a.add(['m:a', 'm:b']);
      const b = AutoRepliedStore.at(dir);
      expect(b.has('m:a')).toBe(true);
      expect(b.has('m:c')).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
