// 「회신:」 할 일 자동 정리(2026-12-03 소유자 요청 「이미 처리한 메일이 잔뜩 있는데 없애는 기능」 → 「자동+손으로」).
// 그룹웨어 서버는 「답장함」(\Answered) 표시를 남기지 않는다(12-03 실측: 30일 1,212통 중 0) — 그래서 서버 플래그가 아니라
// 보낸 편지함의 내 사본으로 판정한다: 할 일의 메일보다 늦은 내 사본이 ① 그 메일을 In-Reply-To·References 로 가리키거나
// ② 같은 스레드(앱의 스레드 묶기 — 제목·시간 규칙)에 있으면 「답장함」. 위키에는 이 모듈이 쓰지 않는다(판정만).
import fs from 'node:fs';
import path from 'node:path';
import type { MailIndexEntry, MailKey, Task } from '../../shared/types';
import { writeJsonAtomic } from '../queue';

/** 판정에 쓰는 메일함 조각(MailboxService 가 그대로 맞는다) */
export interface RepliedMailbox {
  entryOfPath(rel: string): MailIndexEntry | undefined;
  threadMailsOf(key: MailKey): MailIndexEntry[];
  allEntries(): readonly MailIndexEntry[];
}

export interface RepliedTask {
  taskId: string;
  mailKey: MailKey;
  title: string;
}

/** 내가 보낸 사본인가 — 앱의 내 사본 판정(mine) 또는 서버의 보낸편지함(Sent) */
export function isSentCopy(e: MailIndexEntry): boolean {
  return e.mine || e.imapFolder === 'Sent';
}

const normId = (id: string | undefined): string => (id ?? '').trim().replace(/^<|>$/g, '').toLowerCase();

/**
 * 답장을 이미 보낸 열린 메일 할 일. skip 은 전에 자동 완료한 메일(되돌리기한 것을 다시 닫지 않게).
 * 개인 위키 할 일(curated·checkbox)만 — VOC·팀 할 일은 고르지 않는다.
 */
export function repliedTasks(tasks: readonly Task[], mailbox: RepliedMailbox, skip: (key: MailKey) => boolean): RepliedTask[] {
  const open = tasks.filter((t) => t.status === 'open' && t.mail && (t.source === 'curated' || t.source === 'checkbox'));
  if (open.length === 0) return [];
  // 내 사본이 가리키는 원본 Message-ID → 가장 늦은 내 사본 시각
  const answeredAt = new Map<string, number>();
  for (const e of mailbox.allEntries()) {
    if (!isSentCopy(e)) continue;
    for (const ref of [e.inReplyTo, ...(e.references ?? [])]) {
      const id = normId(ref);
      if (id) answeredAt.set(id, Math.max(answeredAt.get(id) ?? 0, e.dateMs));
    }
  }
  const out: RepliedTask[] = [];
  const seen = new Set<string>();
  for (const t of open) {
    const entry = mailbox.entryOfPath(t.mail as string);
    if (!entry || isSentCopy(entry) || skip(entry.key) || seen.has(t.id)) continue;
    const id = normId(entry.messageId);
    const byRef = id !== '' && (answeredAt.get(id) ?? 0) > entry.dateMs;
    const byThread = !byRef && mailbox.threadMailsOf(entry.key).some((m) => m.key !== entry.key && isSentCopy(m) && m.dateMs > entry.dateMs);
    if (byRef || byThread) {
      seen.add(t.id);
      out.push({ taskId: t.id, mailKey: entry.key, title: t.title });
    }
  }
  return out;
}

/** 자동 완료한 메일 키(데이터 폴더 auto-replied.json) — 되돌리기한 할 일을 다시 닫지 않게 기억만 한다 */
export class AutoRepliedStore {
  private keys: Set<string> | null = null;
  constructor(private readonly file: string) {}

  static at(dataDir: string): AutoRepliedStore {
    return new AutoRepliedStore(path.join(dataDir, 'auto-replied.json'));
  }

  private load(): Set<string> {
    if (this.keys) return this.keys;
    let keys: string[] = [];
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8')) as { keys?: unknown };
      if (Array.isArray(raw.keys)) keys = raw.keys.filter((k): k is string => typeof k === 'string');
    } catch {
      // 없거나 깨짐 — 빈 목록에서 시작(최악은 되돌린 할 일이 한 번 더 닫히는 것)
    }
    this.keys = new Set(keys);
    return this.keys;
  }

  has(key: MailKey): boolean {
    return this.load().has(key);
  }

  add(keys: readonly MailKey[]): void {
    const set = this.load();
    let changed = false;
    for (const k of keys) {
      if (!set.has(k)) {
        set.add(k);
        changed = true;
      }
    }
    if (changed) writeJsonAtomic(this.file, { version: 1, keys: [...set].slice(-2000) });
  }
}
