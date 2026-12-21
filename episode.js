// Episode 2: The Greenhouse. Every puzzle needs one sentence to be understood precisely.
export const EPISODE = {
  id: 'greenhouse',
  title: 'Episode 2: The Greenhouse',
  sourceLang: 'Korean',
  vars: { coins: 12 },
  // Lines in reading order. "act" lines are followed by a free action that the game logs.
  lines: [
    { id: 12, speaker: 'You', tags: ['STORY'], src: '문이 잠겨 있어. 열쇠는 아마 초록색 어딘가에 있을 거야.' },
    { id: 13, speaker: "Grandma's note", tags: ['STORY'], src: '할머니는 늘 창문 근처에 물건을 숨기셔.' },
    { id: 14, speaker: "Grandma's note", tags: ['LOCATION', 'COMPARISON'], act: true,
      src: '창문 왼쪽에서 두 번째로 큰 화분 밑을 봐.',
      must: 'Which pot: on the left side of the window, second in size.',
      target: 'potC',
      decoys: { potB: 'took the second pot counting from the window', potE: 'took the second-biggest pot, but on the right side', potA: 'took the pot nearest the window', potD: 'took a pot on the right side' } },
    { id: 15, speaker: 'Note under the pot', tags: ['ORDER', 'CONDITION'], act: true,
      src: '시계가 세 시를 친 다음에만 다이얼을 돌려.',
      must: 'Order: first the clock reaches three, only then the dial.',
      target: 'clock',
      decoys: { dial: 'turned the dial before the clock reached three' } },
    { id: 16, speaker: 'Note in the drawer', tags: ['NEGATION'], act: true,
      src: '빨간 책은 네가 찾는 책이 아니야.',
      must: 'Which book: not the red one.',
      target: 'bookBlue',
      decoys: { bookRed: 'took the red book (missed "not")' } },
    { id: 17, speaker: 'You', tags: ['PLACEHOLDER'], src: '씨앗 {coins}개를 찾았어!' },
    { id: 18, speaker: "Grandma's note", tags: ['STORY'], src: "문이 열렸어. 할머니 쪽지: '잘했어, 꼬마 정원사.'" },
  ],
};

export const TAG_INFO = {
  LOCATION: { label: 'Location', example: 'left of, behind, under', color: '#3478f6' },
  COMPARISON: { label: 'Comparison', example: 'second-biggest, smaller than', color: '#f0783c' },
  ORDER: { label: 'Order of events', example: 'after, before, then', color: '#785ad8' },
  CONDITION: { label: 'Condition', example: 'only if, only after, unless', color: '#28aa6e' },
  NEGATION: { label: 'Negation', example: 'not the one, never', color: '#6e7484' },
  PLACEHOLDER: { label: 'Placeholder', example: '{coins} must stay', color: '#b08a00' },
  STORY: { label: 'Story', example: 'tone and character', color: '#9aa0ad' },
};

export const lineById = (id) => EPISODE.lines.find((l) => l.id === id);
export const actLines = () => EPISODE.lines.filter((l) => l.act);
