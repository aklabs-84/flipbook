// AI 작가 인터뷰 26문항. 문구는 docs/mockups/interview-data.js 와 같다.
// 답은 이 기기에만 저장하고 AI·서버로 보내지 않는다. 학생이 직접 복사해 붙인다.
import { checkPrivacy, maskHits } from '../lib/privacyCheck'

export type QType = 'text' | 'pick' | 'multi' | 'long' | 'ai'
export interface Question {
    n: number
    c: number // CHAPTERS 번호
    k: string // 답안에 적는 짧은 이름
    t: QType
    q: string
    hint?: string
    ph?: string
    o?: string[]
    ab?: [number, number] // '모르겠어요'에서 보여 줄 두 보기
    skip?: string
}
export interface Answer { pick: string[]; free: string; text: string; skip: boolean }
export type Answers = Partial<Record<number, Answer>>

export const CHAPTERS = ['나 알아가기', '좋아하는 이야기', '내 말투 찾기', '이야기 풀기', '내 글 써 보기', '책 만들기']
export const FREE = '내 마음대로 쓰기'
export const DUNNO = '모르겠어요'

export const QUESTIONS: Question[] = [
    { n: 1, c: 0, k: '별명', t: 'text', q: 'AI 작가가 나를 뭐라고 부르면 좋을까요?', hint: '진짜 이름 말고 별명이나 닉네임이요', ph: '예) 구름이' },
    { n: 2, c: 0, k: '요즘 푹 빠진 것', t: 'pick', q: '요즘 푹 빠진 게 있어요?', o: ['게임', '아이돌·음악', '웹툰·만화', '운동', '그림·만들기', '동물', '먹는 것', '영화·드라마'], ab: [0, 2] },
    { n: 3, c: 0, k: '글을 쓰는 이유', t: 'pick', q: '글을 왜 써 보고 싶어요?', o: ['내 상상을 보여 주고 싶어서', '친구들이 웃었으면 해서', '내 마음을 표현하고 싶어서', '그냥 재미있을 것 같아서', '숙제라서 (솔직히!)'], ab: [0, 3] },
    { n: 4, c: 1, k: '좋아하는 이야기', t: 'pick', q: '가장 좋아하는 이야기 종류는?', o: ['판타지·마법', '모험', '학교·친구', '추리·미스터리', '웃긴 이야기', '감동·슬픈 이야기', '무서운 이야기', 'SF·우주', '동물'], ab: [0, 2] },
    { n: 5, c: 1, k: '좋아하는 작품', t: 'text', q: '좋아하는 작품을 하나만 알려 주세요', hint: '책·웹툰·영화·게임·노래 아무거나, 제목만 써도 돼요', ph: '작품 제목', skip: '딱히 없어요' },
    { n: 6, c: 1, k: '좋았던 까닭', t: 'pick', q: '그 작품은 왜 좋았어요?', o: ['캐릭터가 매력 있어서', '반전이 놀라워서', '너무 웃겨서', '감동받아서', '분위기가 멋있어서', '세계가 신기해서'], ab: [0, 2] },
    { n: 7, c: 1, k: '별로인 이야기', t: 'pick', q: '어떤 이야기는 별로예요?', o: ['너무 길고 지루한', '잔소리·교훈만 있는', '뻔한 결말', '너무 무섭거나 잔인한', '유치한', '어려워서 이해 안 되는'], ab: [0, 2] },
    { n: 8, c: 1, k: '분위기', t: 'pick', q: '어떤 분위기가 좋아요?', o: ['따뜻함', '신비로움', '웃김', '두근두근 긴장', '잔잔함', '슬픔'], ab: [0, 2] },
    { n: 9, c: 1, k: '끝 느낌', t: 'pick', q: '이야기가 어떻게 끝나면 좋아요?', o: ['모두 행복하게', '슬프지만 여운이 남게', '마지막에 깜짝 반전', '읽고 나서 하나 배우게', '끝이 열려 있어 상상하게'], ab: [0, 2] },
    { n: 10, c: 2, k: '카톡 말투', t: 'pick', q: '친구에게 카톡을 보낸다면?', o: ['ㅋㅋㅋ 야 오늘 급식 대박임', '오늘 급식 진짜 맛있었어!!', '오늘 급식이 맛있었다.'], ab: [0, 2] },
    { n: 11, c: 2, k: '문장 끝', t: 'pick', q: '이야기 글의 문장 끝, 어느 쪽이 내 느낌?', o: ['나는 학교에 갔어요.', '나는 학교에 갔다.', '나는 학교에 갔어.', '학교에 갔지 뭐야.'], ab: [1, 2] },
    { n: 12, c: 2, k: '문장 길이', t: 'pick', q: '문장 길이는 어느 쪽?', o: ['비가 왔다. 나는 뛰었다. 숨이 찼다.', '비가 오기 시작해서 나는 우산도 없이 집까지 숨이 차도록 뛰었다.'], ab: [0, 1] },
    { n: 13, c: 2, k: '꾸미는 말', t: 'pick', q: '꾸며 쓰는 건 어느 쪽?', o: ['별이 반짝반짝 빛났다.', '별이 밤하늘의 보석처럼 빛났다.', '별이 떴다.'], ab: [0, 2] },
    { n: 14, c: 2, k: '웃음 포인트', t: 'pick', q: '내가 웃기는 방식은?', o: ['엉뚱한 상상', '말장난·유행어', '능청스러운 말투', '상황이 웃긴 것', '웃기는 건 별로 안 써요'], ab: [0, 3] },
    { n: 15, c: 2, k: '대사와 설명', t: 'pick', q: '대사(인물이 하는 말)와 설명, 어느 쪽이 많게?', o: ['대사 많게, 말하듯이', '설명하듯 차분하게', '반반'], ab: [0, 1] },
    { n: 16, c: 2, k: '말버릇', t: 'multi', q: '자주 쓰는 말이 있어요?', hint: '여러 개 골라도 돼요', o: ['진짜', '완전', '근데', '대박', '사실은'], ab: [0, 2] },
    { n: 17, c: 2, k: '이모지·부호', t: 'multi', q: '글에 자주 쓰는 표시는?', hint: '여러 개 골라도 돼요', o: ['이모지를 자주 써요 (예: 좋아 😊)', 'ㅋㅋ를 자주 써요 (예: 웃겨 ㅋㅋ)', '느낌표를 많이 써요 (예: 대박!!)', '말끝을 흐려요 (예: 그게 말이지…)', '이런 건 거의 안 써요'], ab: [1, 4] },
    { n: 18, c: 3, k: '시작하기', t: 'pick', q: '이야기는 어떻게 시작할까요?', o: ['대사로 바로', '장소·날씨 소개로', '질문으로', '사건이 터진 순간으로'], ab: [0, 1] },
    { n: 19, c: 3, k: '마무리', t: 'pick', q: '마지막은 어떻게 맺을까요?', o: ['한 줄로 여운 있게', '주인공의 다짐', '독자에게 질문', '웃긴 한마디'], ab: [0, 3] },
    { n: 20, c: 4, k: '내 글 1', t: 'long', q: '최근에 가장 기억에 남는 일을 써 주세요', hint: '3~5문장, 평소 말하듯이. 맞춤법은 신경 쓰지 마세요!', ph: '여기에 편하게 써요' },
    { n: 21, c: 4, k: '내 글 2', t: 'long', q: '좋아하는 것 하나를 친구에게 소개해 주세요', hint: '3문장. 하기 싫으면 건너뛰어도 돼요', ph: '여기에 편하게 써요', skip: '건너뛰기' },
    { n: 22, c: 4, k: '특징 카드', t: 'ai', q: '내 글 특징 카드는 AI가 만들어 줘요', hint: '마지막에 복사해서 붙여 넣으면, AI가 카드를 보여 주고 "진짜 나 같아?" 하고 물어봐요.' },
    { n: 23, c: 5, k: '쪽 수', t: 'pick', q: '책은 몇 쪽으로 만들까요?', o: ['8쪽', '12쪽', '16쪽', '20쪽'], ab: [0, 1] },
    { n: 24, c: 5, k: '그림 스타일', t: 'pick', q: '어떤 그림이 좋아요?', o: ['수채화', '파스텔', '만화', '3D 캐릭터', '연필 스케치', '귀여운 낙서'], ab: [0, 2] },
    { n: 25, c: 5, k: '배경음악', t: 'pick', q: '어떤 음악이 어울릴까요?', o: ['잔잔한 피아노', '신나는 리듬', '신비한 느낌', '따뜻한 기타', '두근두근 긴장'], ab: [0, 1] },
    { n: 26, c: 5, k: '원하지 않는 것', t: 'multi', q: '내 글에서 빼고 싶은 건?', hint: '욕설·폭력·실제 이름·학교 이름·개인정보는 원래부터 안 써요', o: ['무서운 장면', '슬픈 장면', '욕설·나쁜 말', '실제 사람 이름', '너무 어려운 단어'], ab: [0, 4] },
]

export const emptyAnswer = (): Answer => ({ pick: [], free: '', text: '', skip: false })

export function answerValue(q: Question, answers: Answers): string {
    const a = answers[q.n] ?? emptyAnswer()
    if (a.skip) return q.skip ?? ''
    if (q.t === 'text' || q.t === 'long') return a.text.trim()
    return [...a.pick, a.free.trim()].filter(Boolean).join(', ')
}

export const isDone = (q: Question, answers: Answers) => q.t === 'ai' || answerValue(q, answers) !== ''

// 6번은 5번에서 적은 작품 이름을 넣어 묻는다
export function questionTitle(q: Question, answers: Answers): string {
    if (q.n !== 6 || answers[5]?.skip) return q.q
    const work = answerValue(QUESTIONS[4], answers)
    return work ? `「${work}」은(는) 왜 좋았어요?` : q.q
}

export const hasPrivacy = (text: string) => checkPrivacy(text).length > 0
const mask = (text: string) => maskHits(text, checkPrivacy(text))

// 내 답안 목록(개인정보는 가려서). 지침서 만들기와 작가의 책상 부탁 글이 함께 쓴다
export function buildSheet(answers: Answers): string {
    return CHAPTERS.map((chapter, i) => `[${chapter}]\n` + QUESTIONS.filter((q) => q.c === i && q.t !== 'ai')
        .map((q) => `${q.n}. ${q.k}: ${mask(answerValue(q, answers)) || '(답 안 함)'}`).join('\n')).join('\n\n')
}

export function buildCopyText(answers: Answers): string {
    const sheet = buildSheet(answers)
    return `너는 "나를 닮은 AI 작가"를 설계하는 도우미야. 나는 중학생이고, 아래는 내가 설문에 이미 답한 내용이야. 설문 질문을 다시 하지 마.

1단계: 내 답과 글(20·21번)을 분석해 "내 글 특징 카드"를 쉬운 말 4~5줄(말투, 문장 길이, 자주 쓰는 말, 눈에 띄는 버릇)로 보여 주고, "이 카드가 진짜 나 같아?" 하나만 물어봐. (보기: ① 완전 나야 ② 거의 맞는데 한 군데 달라 ③ 별로 안 닮았어) 대답을 기다려.
2단계: 맞다고 하면 [AI 작가 지침서]를 코드 블록 하나로 "너는 ~야" 형식으로 써. 항목: 나는 누구인가 / 내 취향 / 말투 규칙(가장 자세히) / 이야기 풀어 가는 방식 / 말투 예시(내 글에서 대표 문장 3개, 베끼지 말고 말투와 리듬만) / 글 쓰는 약속(아래 "이야기 쓰는 방법" 그대로) / 지킬 것 / 첫 인사
이야기 쓰는 방법(지침서에 꼭 넣어): 이야기는 내가 쓴다. 너는 ① 내가 장르와 글감을 말하면 내 말투로 "첫 문장"을 딱 한 문장만 써 준다. 다음 문장부터는 절대 대신 쓰지 않는다. ② 내가 이어 쓰다 막히면 "다음이 궁금해지는 질문"을 3개만 해 준다(답은 말해 주지 않는다). ③ 내가 다 쓴 글을 보여 주면 맞춤법과 읽기 어려운 곳만 짚어 주고, 고치는 건 내가 한다.
3단계: 지침서 뒤에 ① 내 글쓰기 특징 요약 5줄 ② 시험용 글감 3개 ③ "이제 장르와 글감을 말해 주면 첫 문장을 써 줄게"라는 안내 한 줄을 붙여.

지킬 것: 내가 답하지 않은 것은 지어내지 마. 쉬운 말만 써. 폭력·욕설·실제 사람 이름·학교 이름·개인정보는 쓰지 마.

--- 내 답안 ---
${sheet}`
}

const STORAGE_KEY = 'ai-writer-interview-v1'

export function loadAnswers(): Answers {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, Partial<Answer>>
        const out: Answers = {}
        for (const q of QUESTIONS) {
            const a = raw?.[q.n]
            if (a) out[q.n] = { ...emptyAnswer(), ...a, pick: Array.isArray(a.pick) ? a.pick : [] }
        }
        return out
    } catch { return {} }
}

export function saveAnswers(answers: Answers) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(answers)) } catch { /* 저장소를 못 쓰면 이번 화면에서만 */ }
}

export function clearAnswers() {
    try { localStorage.removeItem(STORAGE_KEY) } catch { /* 무시 */ }
}
