// 서버 읽음 상태·메일함 스냅숏(포크, 2026-12-02) — 수집기가 쓴 server-flags.json 을 읽어 안 읽음·메일함을 그룹웨어와 맞춘다
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compareFolderGroups, compareFolderLabels, folderGroupOf, folderLabel, parseServerFlags, ServerFlagsReader } from '../../src/main/mail/serverFlags';
import { mailFlags } from '../../src/main/mail/mailState';
import { mailKeyOf } from '../../src/main/wiki/mailIndex';

const snap = (mails: unknown[], since = '2026-11-02') => JSON.stringify({ version: 1, at: '2026-12-02T17:00:00+09:00', since, folders: [], mails });

describe('parseServerFlags', () => {
  it('Message-ID 를 앱 메일 키로 바꾸고, 여러 폴더에 있으면 폴더를 모으고 하나라도 읽었으면 읽음', () => {
    const f = parseServerFlags(
      snap([
        { mid: '<A@x>', folder: 'Sent', seen: true },
        { mid: '<a@x>', folder: 'INBOX', seen: false },
        { mid: '<b@x>', folder: 'INBOX/도입/알엠피', seen: false },
        { mid: '', folder: 'INBOX', seen: false },
        { mid: '<c@x>', folder: 'INBOX', seen: 'yes' },
      ]),
    )!;
    expect(f.byKey.size).toBe(2);
    expect(f.byKey.get(mailKeyOf('a@x', undefined, ''))).toEqual({ folders: ['Sent', 'INBOX'], seen: true });
    expect(f.byKey.get(mailKeyOf('b@x', undefined, ''))).toEqual({ folders: ['INBOX/도입/알엠피'], seen: false });
    expect(f.sinceMs).toBe(new Date(2026, 10, 2).getTime());
  });
  it('다 읽은 폴더 목록(folders) — 없거나 틀린 값은 빈 목록', () => {
    const ok = parseServerFlags(JSON.stringify({ version: 1, at: 't', since: '2026-11-02', folders: ['INBOX', 'Sent', 3, ''], mails: [] }))!;
    expect([...ok.folders]).toEqual(['INBOX', 'Sent']);
    const none = parseServerFlags(JSON.stringify({ version: 1, at: 't', since: '2026-11-02', mails: [] }))!;
    expect(none.folders.size).toBe(0);
  });
  it('모양이 틀리면 null', () => {
    expect(parseServerFlags('{')).toBeNull();
    expect(parseServerFlags(JSON.stringify({ version: 2, at: 'x', since: '2026-11-02', mails: [] }))).toBeNull();
    expect(parseServerFlags(JSON.stringify({ version: 1, at: 'x', since: '11/02', mails: [] }))).toBeNull();
  });
  it('읽는 쪽은 파일이 바뀔 때만 다시 읽고, 없으면 null', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-flags-'));
    const file = path.join(dir, 'server-flags.json');
    const r = new ServerFlagsReader(file);
    expect(r.current()).toBeNull();
    fs.writeFileSync(file, snap([{ mid: '<a@x>', folder: 'INBOX', seen: true }]));
    expect(r.current()?.byKey.size).toBe(1);
    fs.rmSync(dir, { recursive: true, force: true });
    expect(r.current()).toBeNull();
  });
});

describe('메일함 이름·순서', () => {
  it('INBOX → 받은편지함 · 그 아래는 INBOX/ 를 뗀 경로 · Sent → 보낸편지함', () => {
    expect(folderLabel('INBOX')).toBe('받은편지함');
    expect(folderLabel('INBOX/도입/알엠피')).toBe('도입/알엠피');
    expect(folderLabel('Sent')).toBe('보낸편지함');
    expect(folderLabel('회신완료')).toBe('회신완료');
  });
  it('받은편지함 → 그 아래(가나다) → 보낸편지함 → 옛 분류', () => {
    const names = ['_미분류', '보낸편지함', '제휴/롯데', '받은편지함', '도입/알엠피'];
    expect(names.sort(compareFolderLabels)).toEqual(['받은편지함', '도입/알엠피', '제휴/롯데', '보낸편지함', '_미분류']);
  });
});

describe('메일함 중분류(메일 현황 카드)', () => {
  it('맨 앞 한 단계 · 보낸편지함은 세지 않음 · 그룹웨어 폴더가 아니면 「기타」', () => {
    expect(folderGroupOf('도입/파고다', true)).toBe('도입');
    expect(folderGroupOf('HRD컨설팅사업부/01_콘텐츠개발팀', true)).toBe('HRD컨설팅사업부');
    expect(folderGroupOf('받은편지함', true)).toBe('받은편지함');
    expect(folderGroupOf('보낸편지함', true)).toBeNull();
    expect(folderGroupOf('한결케미칼', false)).toBe('기타');
  });
  it('순서: 받은편지함 → 가나다 → 기타', () => {
    expect(['기타', '제휴', '받은편지함', '도입'].sort(compareFolderGroups)).toEqual(['받은편지함', '도입', '제휴', '기타']);
  });
});

describe('mailFlags — 서버 읽음 상태와 맞춤', () => {
  const baseline = new Date('2026-11-01T00:00:00+09:00').getTime();
  const since = new Date('2026-11-02T00:00:00+09:00').getTime();
  const mail = { mine: false, muted: false, dateMs: new Date('2026-12-01T09:00:00+09:00').getTime() };
  it('스냅숏에 있으면 서버 읽음 여부를 따른다', () => {
    expect(mailFlags(mail, undefined, baseline, { sinceMs: since, seen: true }).unread).toBe(false);
    expect(mailFlags(mail, undefined, baseline, { sinceMs: since, seen: false }).unread).toBe(true);
  });
  it('기간보다 오래된 메일은 읽음 · 기간 안인데 스냅숏에 없으면 받을 때 상태', () => {
    const old = { ...mail, dateMs: new Date('2026-10-20T09:00:00+09:00').getTime() };
    expect(mailFlags(old, undefined, baseline - 30 * 86_400_000, { sinceMs: since }).unread).toBe(false);
    expect(mailFlags({ ...mail, serverSeen: true }, undefined, baseline, { sinceMs: since }).unread).toBe(false);
    expect(mailFlags({ ...mail, serverSeen: false }, undefined, baseline, { sinceMs: since }).unread).toBe(true);
  });
  it('서버에서 없어진 메일(받은 폴더를 다 읽었는데 어디에도 없음)은 안 읽음으로 세지 않는다 — 앱 표시는 그대로 먼저', () => {
    expect(mailFlags({ ...mail, serverSeen: false }, undefined, baseline, { sinceMs: since, gone: true }).unread).toBe(false);
    expect(mailFlags({ ...mail, serverSeen: false }, { unread: '2026-12-02T10:00:00Z' }, baseline, { sinceMs: since, gone: true }).unread).toBe(true);
  });
  it('앱에서 직접 한 표시가 먼저다', () => {
    expect(mailFlags(mail, { read: '2026-12-02T10:00:00Z' }, baseline, { sinceMs: since, seen: false }).unread).toBe(false);
    expect(mailFlags(mail, { unread: '2026-12-02T10:00:00Z' }, baseline, { sinceMs: since, seen: true }).unread).toBe(true);
  });
  it('스냅숏이 없으면 예전 규칙', () => {
    expect(mailFlags({ ...mail, serverSeen: true }, undefined, baseline).unread).toBe(true);
  });
});
