// The duel rules: fire beats grass, grass beats water, water beats fire.
// A countering card's effective value doubles. Special cards bend one round:
// throne ignores elements, invert reverses the ring, shield denies the point.

import { ELEMENTS } from './cards.js';

/** True when element `a` counters element `b` in the normal ring. */
export function counters(a, b) {
  return Boolean(a && b && ELEMENTS[a].beats === b);
}

/**
 * Resolve one round where `mine` faces `theirs`.
 * Returns effective values, who countered, the point winner
 * ('you' | 'foe' | 'draw') and a short Chinese banner for the table.
 */
export function resolveRound(mine, theirs) {
  const flipped = mine.kind === 'invert' || theirs.kind === 'invert';
  const beats = (a, b) => (flipped ? counters(b, a) : counters(a, b));
  const myCounter = Boolean(mine.element && theirs.element) && beats(mine.element, theirs.element);
  const foeCounter = Boolean(mine.element && theirs.element) && beats(theirs.element, mine.element);
  const myValue = mine.value * (myCounter ? 2 : 1);
  const foeValue = theirs.value * (foeCounter ? 2 : 1);

  let winner = 'draw';
  if (myValue > foeValue) winner = 'you';
  if (foeValue > myValue) winner = 'foe';
  // A shield that loses still denies the opponent the point.
  let denied = false;
  if (winner === 'you' && theirs.kind === 'shield') { winner = 'draw'; denied = true; }
  if (winner === 'foe' && mine.kind === 'shield') { winner = 'draw'; denied = true; }

  return { myValue, foeValue, myCounter, foeCounter, flipped, winner, denied };
}

/** Human banner text for a resolved round, e.g. "火克草 ×2". */
export function bannerFor(mine, theirs, result) {
  const names = { fire: '火', water: '水', grass: '草' };
  if (result.denied) return '护盾挡下这一分';
  if (mine.kind === 'throne' || theirs.kind === 'throne') return '王座牌 · 无视元素';
  if (result.flipped) return '逆转牌 · 克制反转';
  if (result.myCounter) return `${names[mine.element]}克${names[theirs.element]}`;
  if (result.foeCounter) return `${names[theirs.element]}克${names[mine.element]}`;
  if (mine.element && mine.element === theirs.element) return '同元素 · 比点数';
  return '无克制 · 比点数';
}

/**
 * The AI opponent, readable on purpose: it tries to counter the element
 * you played last round, saves its throne card for late rounds, and
 * otherwise plays its strongest card. Difficulty changes how often it
 * makes the sharp play instead of a merely decent one.
 */
export function chooseAiCard(hand, yourLastElement, roundIndex, difficulty, rng) {
  const sharpness = { easy: 0.35, normal: 0.75, hard: 1 }[difficulty] ?? 0.75;
  const sorted = [...hand].sort((a, b) => b.value - a.value);
  if (rng() > sharpness) {
    // A softer play: a middling card, keeping the best for later.
    return sorted[Math.min(sorted.length - 1, 1 + Math.floor(rng() * 2))];
  }
  const counter = hand
    .filter((c) => c.kind === 'element' && counters(c.element, yourLastElement))
    .sort((a, b) => a.value - b.value)[0];
  if (counter && counter.value >= 3) return counter;
  const throne = hand.find((c) => c.kind === 'throne');
  if (throne && roundIndex >= 3) return throne;
  const invert = hand.find((c) => c.kind === 'invert');
  if (invert && yourLastElement && counters(yourLastElement, 'fire') === false && roundIndex >= 2 && rng() < 0.5) return invert;
  return sorted.find((c) => c.kind !== 'throne') ?? sorted[0];
}

/** What the AI is likely to do next, shown as a readable hint. */
export function aiHint(yourLastElement) {
  if (!yourLastElement) return '守卫者正在观察你的出牌';
  const counterElement = Object.values(ELEMENTS).find((e) => e.beats === yourLastElement);
  const names = { fire: '火', water: '水', grass: '草' };
  return `守卫者多半会出${names[counterElement.id]}牌克你的${names[yourLastElement]}牌 — 换个元素打他措手不及`;
}
