// 오늘의 타로(포크 2026-12-14): 22장 · 하루 한 장(다시 뽑아도 같은 카드 · 날이 바뀌면 다시) · 깨진 파일은 무시.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TarotService } from '../../src/main/tarot/service';
import { TAROT_CARDS, tarotCard } from '../../src/shared/tarot';

let tmp: string;
let file: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tarot-'));
  file = path.join(tmp, 'tarot.json');
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('카드 22장', () => {
  it('번호가 0~21 순서 · 문구가 다 있고 시각을 말하지 않는다', () => {
    expect(TAROT_CARDS.map((c) => c.no)).toEqual([...Array(22).keys()]);
    for (const c of TAROT_CARDS) {
      expect(c.name && c.keyword && c.line).toBeTruthy();
      expect(c.line).not.toMatch(/\d{1,2}:\d{2}/);
    }
    expect(new Set(TAROT_CARDS.map((c) => c.name)).size).toBe(22);
  });
  it('tarotCard 는 범위 밖·소수·null 을 거른다', () => {
    expect(tarotCard(0)?.name).toBe('바보');
    expect(tarotCard(21)?.name).toBe('세계');
    expect(tarotCard(22)).toBeNull();
    expect(tarotCard(1.5)).toBeNull();
    expect(tarotCard(null)).toBeNull();
  });
});

describe('TarotService', () => {
  it('처음엔 안 뽑음 → 뽑으면 저장 · 다시 뽑아도 같은 카드 · 알림 한 번', () => {
    let today = '2026-12-14';
    let changes = 0;
    const picks = [7, 3];
    const svc = new TarotService({ file, today: () => today, random: () => picks.shift()!, onChange: () => changes++ });
    expect(svc.view()).toEqual({ date: '2026-12-14', card: null });
    expect(svc.draw()).toEqual({ date: '2026-12-14', card: 7 });
    expect(svc.draw().card).toBe(7);
    expect(changes).toBe(1);
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ date: '2026-12-14', card: 7, log: [{ date: '2026-12-14', card: 7 }] });
    // 다시 켜도(새 서비스) 같은 카드
    expect(new TarotService({ file, today: () => today }).view().card).toBe(7);
    // 날이 바뀌면 다시 뒤집힌 상태 → 새로 뽑는다
    today = '2026-12-15';
    expect(svc.view().card).toBeNull();
    expect(svc.draw().card).toBe(3);
  });

  it('뽑은 기록(log) — 날마다 한 줄 · 날짜 순 · 옛 파일(log 없음)은 그날 하나', () => {
    fs.writeFileSync(file, JSON.stringify({ date: '2026-12-14', card: 19 }));
    let today = '2026-12-15';
    const picks = [9, 0];
    const svc = new TarotService({ file, today: () => today, random: () => picks.shift()! });
    expect(svc.log()).toEqual([{ date: '2026-12-14', card: 19 }]);
    svc.draw();
    svc.draw(); // 같은 날 다시 — 그대로
    today = '2026-12-16';
    svc.draw();
    expect(svc.log()).toEqual([
      { date: '2026-12-14', card: 19 },
      { date: '2026-12-15', card: 9 },
      { date: '2026-12-16', card: 0 },
    ]);
    fs.writeFileSync(file, JSON.stringify({ date: '2026-12-16', card: 0, log: [{ date: 'x', card: 1 }, { date: '2026-12-01', card: 99 }, { date: '2026-12-02', card: 3 }] }));
    expect(svc.log()).toEqual([{ date: '2026-12-02', card: 3 }, { date: '2026-12-16', card: 0 }]);
  });

  it('깨진 파일 · 범위 밖 카드는 안 뽑은 것으로', () => {
    fs.writeFileSync(file, '{');
    expect(new TarotService({ file, today: () => '2026-12-14' }).view().card).toBeNull();
    fs.writeFileSync(file, JSON.stringify({ date: '2026-12-14', card: 99 }));
    expect(new TarotService({ file, today: () => '2026-12-14' }).view().card).toBeNull();
  });
});
