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

/**
 * AI as the leader: it must show a card first, so it either baits with a
 * cheap card (hoping you waste a big answer) or pressures with the element
 * you hold fewest counters to. It never leads the throne before the last
 * round — a shown 10 is too easy to throw a 1 under.
 */
export function chooseAiLead(hand, yourHand, roundIndex, difficulty, rng) {
  const sharpness = { easy: 0.35, normal: 0.8, hard: 1 }[difficulty] ?? 0.8;
  const pool = hand.filter((c) => c.kind !== 'throne' || roundIndex >= 4);
  const usable = pool.length ? pool : hand;
  if (rng() > sharpness) {
    const sorted = [...usable].sort((a, b) => a.value - b.value);
    return sorted[Math.min(sorted.length - 1, Math.floor(rng() * 2))];
  }
  // Count how many of your visible-element cards counter each element.
  const counterCount = {};
  for (const id of Object.keys(ELEMENTS)) {
    counterCount[id] = yourHand.filter((c) => c.element && counters(c.element, id)).length;
  }
  const pressure = usable
    .filter((c) => c.kind === 'element')
    .sort((a, b) =>
      (counterCount[a.element] - counterCount[b.element]) || (a.value - b.value))[0];
  const bait = usable
    .filter((c) => c.kind === 'element' && c.value <= 3)
    .sort((a, b) => a.value - b.value)[0];
  // Early rounds: fish with the cheap card. Late: press the weak element.
  if (bait && roundIndex <= 2 && rng() < 0.65) return bait;
  if (pressure) return pressure;
  return [...usable].sort((a, b) => a.value - b.value)[0];
}

/**
 * AI as the responder: your lead card is face up, so it counts. It answers
 * with the cheapest card that still wins the round, refuses to spend a big
 * card killing your cheap bait (it folds a throwaway instead), and drops
 * the shield to deny you the point when nothing can win.
 */
export function chooseAiResponse(hand, leadCard, roundIndex, difficulty, rng) {
  const sharpness = { easy: 0.35, normal: 0.85, hard: 1 }[difficulty] ?? 0.85;
  const scored = hand.map((card) => ({ card, result: resolveRound(leadCard, card) }));
  const wins = scored
    .filter((s) => s.result.winner === 'foe')
    .sort((a, b) => (a.card.value + (a.card.kind === 'throne' ? 6 : 0))
      - (b.card.value + (b.card.kind === 'throne' ? 6 : 0)));
  const cheapest = [...hand].sort((a, b) =>
    (a.value + (a.kind === 'throne' ? 6 : 0)) - (b.value + (b.kind === 'throne' ? 6 : 0)))[0];

  if (rng() > sharpness) {
    // A softer answer: sometimes overpays, sometimes misses the counter.
    return wins.length && rng() < 0.5 ? wins[wins.length - 1].card : cheapest;
  }
  if (wins.length) {
    const best = wins[0];
    const leadValue = best.result.myValue;
    // Don't bite: killing a 3-point bait with a 7+ is how hands get emptied.
    if (leadValue <= 3 && best.card.value >= 7 && roundIndex < 4 && hand.length > 1) {
      return cheapest;
    }
    return best.card;
  }
  const shield = hand.find((c) => c.kind === 'shield');
  if (shield) return shield; // lose the clash, deny the point
  return cheapest;
}

/** Preview text for the focused card against a face-up lead card. */
export function previewFor(card, leadCard) {
  if (!card || !leadCard) return '';
  const r = resolveRound(card, leadCard);
  const verdict = r.winner === 'you' ? '赢下这一回合'
    : r.winner === 'foe' ? '会输这一回合' : '平局不得分';
  const counter = r.myCounter ? ' · 克制 ×2' : r.foeCounter ? ' · 被克制' : '';
  return `预览：${r.myValue} 点 vs ${r.foeValue} 点${counter} — ${verdict}`;
}
