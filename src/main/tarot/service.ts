// 오늘의 타로(포크 2026-12-14): 하루 한 장. `<dataDir>/tarot.json` = { date, card }.
// 오늘 이미 뽑았으면 같은 카드를 돌려준다(두 창 · 다시 켜도 같다). 날이 바뀌면 다시 뒤집힌 상태.
// electron 없음 — 오늘·무작위는 deps 로 받는다(시험).
import fs from 'node:fs';
import { randomInt } from 'node:crypto';
import { TAROT_CARDS, tarotCard, type TarotView } from '../../shared/tarot';
import { writeJsonAtomic } from '../queue';

export interface TarotDeps {
  file: string;
  today(): string;
  /** 0 이상 n 미만 정수 — 기본 crypto.randomInt */
  random?: (n: number) => number;
  onChange?: () => void;
}

export class TarotService {
  constructor(private readonly deps: TarotDeps) {}

  view(): TarotView {
    const today = this.deps.today();
    const saved = this.read();
    return { date: today, card: saved && saved.date === today ? saved.card : null };
  }

  /** 오늘 카드를 뽑는다(이미 뽑았으면 그 카드). 저장하지 못해도 뽑은 카드는 돌려준다 */
  draw(): TarotView {
    const now = this.view();
    if (now.card !== null) return now;
    const card = (this.deps.random ?? randomInt)(TAROT_CARDS.length);
    try {
      writeJsonAtomic(this.deps.file, { date: now.date, card });
    } catch {
      // 못 써도 오늘 화면에는 보인다 — 다시 켜면 다시 뽑게 된다
    }
    this.deps.onChange?.();
    return { date: now.date, card };
  }

  private read(): { date: string; card: number } | null {
    try {
      const j = JSON.parse(fs.readFileSync(this.deps.file, 'utf8')) as { date?: unknown; card?: unknown };
      if (typeof j.date !== 'string' || typeof j.card !== 'number' || !tarotCard(j.card)) return null;
      return { date: j.date, card: j.card };
    } catch {
      return null;
    }
  }
}
