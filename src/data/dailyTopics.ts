import type { GenreId } from '../types/writer'

// 오늘의 글감 — 날짜마다 하나씩 자동으로 정해진다 (서버·AI 호출 없음)
// 진짜 이름·학교가 들어가지 않는 가벼운 글감만 넣는다 (한 글감은 120자 이하)
export const DAILY_TOPICS: Record<GenreId, string[]> = {
    fairytale: [
        '비 오는 날 우산이 하나뿐인 두 친구',
        '잃어버린 장갑을 찾는 하루',
        '달에 사는 토끼가 지구로 놀러 온 날',
        '말하는 구름과 친구가 된 아이',
        '밤에만 열리는 신기한 도서관',
        '작아진 용이 학교에 전학 온 날',
        '바다 밑 우체통에 도착한 편지',
        '주머니 속에서 발견한 작은 열쇠',
        '숲속 동물들의 첫 운동회',
        '하루만 바뀐 그림자와 나',
        '눈사람이 봄을 만나러 가는 길',
        '없어진 별 하나를 찾아 나선 밤',
    ],
    letter: [
        '고마웠던 일을 떠올리며 친구에게',
        '일 년 뒤의 나에게 보내는 편지',
        '요즘 응원이 필요한 사람에게',
        '처음 만난 날을 기억하는 짝에게',
        '미안하다고 말하지 못한 사람에게',
        '좋아하는 물건에게 쓰는 편지',
        '먼 곳에 사는 친척에게 요즘 소식',
        '내가 어른이 되면 하고 싶은 일을 선생님께',
        '우리 동네 지킴이에게 감사 편지',
        '어제의 나에게 해 주고 싶은 말',
        '가족에게 평소 못 한 말',
        '미래의 우리 반 후배에게',
    ],
    poem: [
        '아침에 눈을 떴을 때의 느낌',
        '비가 온 뒤의 냄새',
        '창밖에서 본 구름 모양',
        '급식 시간 줄 서는 마음',
        '친구와 웃음이 터진 순간',
        '집에 가는 길의 그림자',
        '겨울 손난로의 따뜻함',
        '시험지를 받기 직전의 두근거림',
        '잠들기 전 조용한 방',
        '처음 해 본 일 앞에서의 마음',
        '내가 좋아하는 계절 한 가지',
        '하늘이 붉어지는 저녁',
    ],
}

// 오늘 날짜(기기의 날짜)를 정수로 바꾼다 — 같은 날엔 모두 같은 글감이 나온다
export function dayNumber(d: Date = new Date()): number {
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}

// offset은 '다른 글감' 버튼을 누른 횟수
export function topicOfDay(genre: GenreId, offset = 0, d: Date = new Date()): string {
    const list = DAILY_TOPICS[genre]
    return list[(((dayNumber(d) + offset) % list.length) + list.length) % list.length]
}
