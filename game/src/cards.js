// Card definitions for Element Throne: three elements in a counter ring,
// plus three rare special cards that can flip a round.
// Every card shows a big value, an element suit told apart by colour and
// shape, and a cost pip (the value you must beat is printed on the card).

export const ELEMENTS = {
  fire:  { id: 'fire',  name: '火焰', en: 'FIRE',  beats: 'grass', color: '#ff7a2f' },
  water: { id: 'water', name: '潮汐', en: 'WATER', beats: 'fire',  color: '#3fa9ff' },
  grass: { id: 'grass', name: '森语', en: 'GRASS', beats: 'water', color: '#43d17c' },
};

export const SPECIALS = {
  throne: { id: 'throne', name: '王座牌', en: 'THRONE', value: 10, text: '无元素 · 10 点，不吃克制' },
  invert: { id: 'invert', name: '逆转牌', en: 'INVERT', value: 3,  text: '3 点 · 本回合克制反转' },
  shield: { id: 'shield', name: '护盾牌', en: 'SHIELD', value: 2,  text: '2 点 · 输了不让对方得分' },
};

const TITLES = {
  fire:  ['火苗', '余烬', '火舌', '熔火', '烈焰', '炎柱', '火山', '日冕', '焚天'],
  water: ['水滴', '溪流', '浪花', '潮汐', '深流', '漩涡', '海啸', '深渊', '沧海'],
  grass: ['嫩芽', '藤蔓', '花苞', '林语', '荆棘', '古树', '森罗', '世界树', '春神'],
};

/** A tiny seeded RNG so screenshot scenes and replays are reproducible. */
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextId = 1;

/** One ordinary element card: value 1-9, named after its strength. */
export function elementCard(element, value) {
  return {
    uid: nextId++,
    kind: 'element',
    element,
    value,
    name: TITLES[element][value - 1],
    en: ELEMENTS[element].en,
  };
}

/** One special card (throne / invert / shield). Invert carries an element
 *  suit: the ring reverses, so the card that would be countered counters. */
export function specialCard(kind, element = null) {
  const def = SPECIALS[kind];
  return {
    uid: nextId++, kind, element: kind === 'invert' ? (element ?? 'fire') : null,
    value: def.value, name: def.name, en: def.en, text: def.text,
  };
}

/**
 * Deal a 5-card hand: mostly element cards, with at most one special.
 * `forceSpecial` pins which special appears (used by screenshot staging).
 */
export function dealHand(rng, forceSpecial = null) {
  const ids = Object.keys(ELEMENTS);
  const hand = [];
  for (let i = 0; i < 5; i++) {
    hand.push(elementCard(ids[Math.floor(rng() * 3)], 1 + Math.floor(rng() * 9)));
  }
  const special = forceSpecial ?? (rng() < 0.55 ? ['throne', 'invert', 'shield'][Math.floor(rng() * 3)] : null);
  if (special) hand[Math.floor(rng() * 5)] = specialCard(special, ids[Math.floor(rng() * 3)]);
  return hand;
}

/** Inline SVG suit art: flame, droplet and leaf, drawn per element. */
export function suitSvg(card) {
  if (card.kind === 'throne') {
    return '<svg viewBox="0 0 100 100"><path d="M12 78 L20 34 L38 56 L50 22 L62 56 L80 34 L88 78 Z" fill="#fff3cf" stroke="#8a5200" stroke-width="4" stroke-linejoin="round"/><rect x="12" y="78" width="76" height="10" rx="4" fill="#8a5200"/><circle cx="50" cy="62" r="8" fill="#e8451f"/></svg>';
  }
  if (card.kind === 'invert') {
    return '<svg viewBox="0 0 100 100"><path d="M28 24 A30 30 0 1 1 18 58" fill="none" stroke="#fff3cf" stroke-width="11" stroke-linecap="round"/><path d="M14 12 L30 28 L8 36 Z" fill="#fff3cf"/><path d="M72 76 A30 30 0 0 1 82 42" fill="none" stroke="#3a2000" stroke-width="11" stroke-linecap="round" opacity=".55"/><path d="M86 88 L70 72 L92 64 Z" fill="#3a2000" opacity=".55"/></svg>';
  }
  if (card.kind === 'shield') {
    return '<svg viewBox="0 0 100 100"><path d="M50 8 L84 20 V48 C84 72 68 86 50 94 C32 86 16 72 16 48 V20 Z" fill="#fff3cf" stroke="#8a5200" stroke-width="4" stroke-linejoin="round"/><path d="M50 22 L72 30 V48 C72 64 62 75 50 81 C38 75 28 64 28 48 V30 Z" fill="#7a3ea6"/></svg>';
  }
  if (card.element === 'fire') {
    return '<svg viewBox="0 0 100 100"><path d="M50 4 C58 26 82 38 82 64 A32 30 0 1 1 18 64 C18 44 34 34 40 20 C44 30 50 34 54 34 C50 24 48 14 50 4 Z" fill="#ffd166"/><path d="M50 42 C59 55 67 60 67 73 A17 16 0 1 1 33 73 C33 60 44 53 50 42 Z" fill="#c22e0c"/></svg>';
  }
  if (card.element === 'water') {
    return '<svg viewBox="0 0 100 100"><path d="M50 4 C62 30 84 48 84 68 A34 30 0 1 1 16 68 C16 48 38 30 50 4 Z" fill="#cfeaff"/><path d="M34 66 A17 15 0 0 0 50 84" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/></svg>';
  }
  return '<svg viewBox="0 0 100 100"><path d="M86 12 C50 14 20 34 16 78 C58 76 84 50 86 12 Z" fill="#d9ffd0"/><path d="M22 78 C38 54 58 34 82 18" fill="none" stroke="#0c6b3a" stroke-width="6" stroke-linecap="round"/></svg>';
}
