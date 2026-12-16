// 오늘의 타로(포크 2026-12-14 — 소유자 「오늘의 운세 타로 카드를 뽑아서」 · 「사이드바 쪽에서 뽑자」).
// 메이저 아르카나 22장. 하루 한 장 — 뽑은 카드는 main 이 데이터 폴더(tarot.json)에 날짜와 함께 둔다.
// 문구는 직접 쓴 업무 쪽 한 줄(겁주는 카드도 부드럽게). 바깥 요청 없음. 그림은 코드(카드 색 + 로마 숫자).

export interface TarotCard {
  /** 0~21 */
  no: number;
  roman: string;
  name: string;
  keyword: string;
  line: string;
  /** 카드 앞면 바탕 · 글자 색 */
  bg: string;
  ink: string;
}

const SKY = ['#d6e6f2', '#2f5878'] as const;
const BUTTER = ['#f6e6b4', '#7a5a14'] as const;
const PEACH = ['#f8d9c8', '#9a4a2c'] as const;
const CLOVER = ['#d4ecdc', '#2f6b4c'] as const;
const LILAC = ['#e4dcf2', '#5a4682'] as const;
const ROSE = ['#f6d6d6', '#8a3a3a'] as const;

const card = (no: number, roman: string, name: string, keyword: string, line: string, c: readonly [string, string]): TarotCard => ({
  no,
  roman,
  name,
  keyword,
  line,
  bg: c[0],
  ink: c[1],
});

export const TAROT_CARDS: readonly TarotCard[] = [
  card(0, '0', '바보', '새 출발', '가볍게 첫발을 떼 봐요. 완벽하지 않아도 시작이 반이에요', BUTTER),
  card(1, 'I', '마법사', '시작', '손에 쥔 도구로 충분해요. 미뤄 둔 일 하나를 시작하기 좋은 날', PEACH),
  card(2, 'II', '여사제', '직관', '서두르지 말고 한 번 더 읽어 봐요. 답은 이미 자료 안에 있어요', LILAC),
  card(3, 'III', '여황제', '풍요', '공들인 일이 열매를 맺어요. 오늘은 넉넉하게 챙겨 주는 날', CLOVER),
  card(4, 'IV', '황제', '질서', '순서를 정하면 길이 보여요. 할 일 목록부터 정리해요', ROSE),
  card(5, 'V', '교황', '조언', '혼자 고민하지 말고 물어봐요. 한마디가 지름길이 돼요', SKY),
  card(6, 'VI', '연인', '선택', '둘 중 하나를 고를 때예요. 마음이 끌리는 쪽이 정답', ROSE),
  card(7, 'VII', '전차', '추진', '밀어붙이면 끝까지 가요. 오늘 하나는 꼭 마무리', PEACH),
  card(8, 'VIII', '힘', '부드러운 힘', '세게 말하기보다 다정하게. 부드러움이 일을 풀어요', BUTTER),
  card(9, 'IX', '은둔자', '집중', '알림을 잠시 끄고 깊게 파고들어요. 혼자만의 시간이 보약', LILAC),
  card(10, 'X', '운명의 수레바퀴', '흐름', '흐름이 바뀌는 날. 막혔던 일이 술술 풀릴 수 있어요', SKY),
  card(11, 'XI', '정의', '균형', '숫자와 근거를 맞춰 봐요. 꼼꼼함이 빛나는 날', CLOVER),
  card(12, 'XII', '매달린 사람', '관점 전환', '잠깐 멈춰 거꾸로 보면 새 길이 보여요', SKY),
  card(13, 'XIII', '죽음', '마무리', '끝낼 것을 끝내야 새것이 와요. 오래된 일 하나 정리하기 좋은 날', LILAC),
  card(14, 'XIV', '절제', '조화', '적당히가 제일 어려워요. 무리하지 말고 속도 조절', CLOVER),
  card(15, 'XV', '악마', '유혹', '딴짓 주의! 할 일 하나만 먼저 끝내고 쉬어요', ROSE),
  card(16, 'XVI', '탑', '깨달음', '예상 밖 변화가 와도 괜찮아요. 더 튼튼하게 다시 쌓으면 돼요', PEACH),
  card(17, 'XVII', '별', '희망', '작은 기대를 품어도 좋은 날. 좋은 소식이 올지도 몰라요', SKY),
  card(18, 'XVIII', '달', '신중', '애매한 건 확인부터. 메일 한 통으로 오해를 막아요', LILAC),
  card(19, 'XIX', '태양', '성공', '환하게 풀리는 날! 자신 있게 보여 줘요', BUTTER),
  card(20, 'XX', '심판', '다시 보기', '지난 일을 다시 꺼내 보기 좋은 날. 놓친 기회가 숨어 있어요', PEACH),
  card(21, 'XXI', '세계', '완성', '한 바퀴를 마무리하는 날. 수고한 나에게 박수', CLOVER),
];

export interface TarotView {
  /** 오늘(YYYY-MM-DD) */
  date: string;
  /** 오늘 뽑은 카드 번호. 아직이면 null */
  card: number | null;
}

/** 뽑은 기록 한 줄(「기록」 화면 2026-12-15) — 날짜 오름차순으로 TAROT_LOG_MAX 개까지 */
export interface TarotLogEntry {
  date: string;
  card: number;
}
export const TAROT_LOG_MAX = 400;

export function tarotCard(no: number | null): TarotCard | null {
  return no !== null && Number.isInteger(no) && no >= 0 && no < TAROT_CARDS.length ? TAROT_CARDS[no] : null;
}
