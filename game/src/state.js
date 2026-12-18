// Match state machine for Element Throne.
// A match is best-of-five games; a game is five rounds, one card each.
// Three layers of counterplay keep it from being blind luck:
//   1. Mulligan — each game opens by swapping up to two cards.
//   2. Alternating lead — the leader shows a card first each round and
//      the responder answers with full information, so baiting with a
//      cheap card and counting counters actually matter.
//   3. Open elements — the warden's hand shows its elements (and any
//      special) with values hidden, so you can plan your order.
// Winning two rounds in a row inside a game earns a combo bonus point.

import { dealHand, elementCard, makeRng } from './cards.js';
import { chooseAiLead, chooseAiResponse, resolveRound } from './rules.js';

export const GAMES_TO_WIN = 3;
export const ROUNDS_PER_GAME = 5;
export const MULLIGAN_MAX = 2;

export function newMatch(seed = Date.now() % 2147483647, difficulty = 'normal') {
  return {
    rng: makeRng(seed),
    difficulty,
    screen: 'title',
    gamesYou: 0,
    gamesFoe: 0,
    gameNumber: 1,
    roundIndex: 0,
    leader: 'you',
    pointsYou: 0,
    pointsFoe: 0,
    streakYou: 0,
    streakFoe: 0,
    handYou: [],
    handFoe: [],
    playedYou: null,
    playedFoe: null,
    lastResult: null,
    lastBanner: '',
    yourLastElement: null,
    history: [],
    gameHistory: [],
    mulliganSel: [],
    focusIndex: 0,
    phase: 'mulligan',
    message: '',
    stats: { counters: 0, specials: 0, combos: 0, roundsWon: 0 },
  };
}

/** The lead alternates every round, and the opening lead swaps each game. */
export function leaderFor(match) {
  return (match.gameNumber + match.roundIndex) % 2 === 1 ? 'you' : 'foe';
}

function drawReplacement(match) {
  const ids = ['fire', 'water', 'grass'];
  return elementCard(ids[Math.floor(match.rng() * 3)], 1 + Math.floor(match.rng() * 9));
}

/** Start a fresh game inside the match: new hands, mulligan first. */
export function startGame(match, forceSpecialYou = null, forceSpecialFoe = null) {
  match.handYou = dealHand(match.rng, forceSpecialYou);
  match.handFoe = dealHand(match.rng, forceSpecialFoe);
  match.roundIndex = 0;
  match.pointsYou = 0;
  match.pointsFoe = 0;
  match.streakYou = 0;
  match.streakFoe = 0;
  match.playedYou = null;
  match.playedFoe = null;
  match.lastResult = null;
  match.history = [];
  match.mulliganSel = [];
  match.focusIndex = 0;
  match.leader = leaderFor(match);
  match.phase = 'mulligan';
  match.message = `第 ${match.gameNumber} 局 — 点选最多 ${MULLIGAN_MAX} 张牌换掉，或直接确认开局`;
  return match;
}

export function startMatch(match) {
  match.gamesYou = 0;
  match.gamesFoe = 0;
  match.gameNumber = 1;
  match.gameHistory = [];
  match.yourLastElement = null;
  match.stats = { counters: 0, specials: 0, combos: 0, roundsWon: 0 };
  match.screen = 'table';
  return startGame(match);
}

/** Mark / unmark a card for the opening swap (at most MULLIGAN_MAX). */
export function toggleMulligan(match, index) {
  if (match.phase !== 'mulligan' || !match.handYou[index]) return false;
  const at = match.mulliganSel.indexOf(index);
  if (at >= 0) match.mulliganSel.splice(at, 1);
  else if (match.mulliganSel.length < MULLIGAN_MAX) match.mulliganSel.push(index);
  else return false;
  match.focusIndex = index;
  return true;
}

/**
 * Confirm the mulligan: your marked cards are swapped, and the warden
 * quietly swaps its own weakest element cards (never a special).
 */
export function confirmMulligan(match) {
  if (match.phase !== 'mulligan') return false;
  for (const index of match.mulliganSel) match.handYou[index] = drawReplacement(match);
  match.mulliganSel = [];
  const weak = match.handFoe
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => card.kind === 'element' && card.value <= 2)
    .sort((a, b) => a.card.value - b.card.value)
    .slice(0, MULLIGAN_MAX);
  for (const { index } of weak) match.handFoe[index] = drawReplacement(match);
  beginRound(match);
  return true;
}

/**
 * Open a round. When the warden leads, its card goes face up at once and
 * you answer it; when you lead, it waits to count your card.
 */
export function beginRound(match) {
  match.leader = leaderFor(match);
  match.playedYou = null;
  match.playedFoe = null;
  match.lastResult = null;
  match.phase = 'pick';
  match.focusIndex = 0;
  if (match.leader === 'foe') {
    const lead = chooseAiLead(match.handFoe, match.handYou, match.roundIndex, match.difficulty, match.rng);
    match.handFoe.splice(match.handFoe.indexOf(lead), 1);
    match.playedFoe = lead;
    match.message = `守卫者先手亮牌 — 看清了再应对（第 ${match.roundIndex + 1}/5 回合）`;
  } else {
    match.message = `你先手 — 出低牌钓鱼，还是出大牌抢分？（第 ${match.roundIndex + 1}/5 回合）`;
  }
  return match;
}

/**
 * Play the card at `index` from your hand. If you led, the warden now
 * answers with the cheapest winning card it can count; if it led, its
 * card is already on the table. The round resolves either way.
 */
export function playCard(match, index) {
  if (match.phase !== 'pick') return null;
  const mine = match.handYou[index];
  if (!mine) return null;
  match.handYou.splice(index, 1);

  let theirs = match.playedFoe;
  if (match.leader === 'you') {
    theirs = chooseAiResponse(match.handFoe, mine, match.roundIndex, match.difficulty, match.rng);
    match.handFoe.splice(match.handFoe.indexOf(theirs), 1);
  }

  const result = resolveRound(mine, theirs);
  match.playedYou = mine;
  match.playedFoe = theirs;
  match.lastResult = result;
  match.yourLastElement = mine.element ?? match.yourLastElement;
  if (mine.kind !== 'element') match.stats.specials += 1;
  if (result.myCounter) match.stats.counters += 1;

  let combo = false;
  if (result.winner === 'you') {
    match.pointsYou += 1;
    match.stats.roundsWon += 1;
    match.streakYou += 1;
    match.streakFoe = 0;
    if (match.streakYou >= 2) { match.pointsYou += 1; combo = true; match.stats.combos += 1; match.streakYou = 0; }
  } else if (result.winner === 'foe') {
    match.pointsFoe += 1;
    match.streakFoe += 1;
    match.streakYou = 0;
    if (match.streakFoe >= 2) { match.pointsFoe += 1; combo = true; match.streakFoe = 0; }
  } else {
    match.streakYou = 0;
    match.streakFoe = 0;
  }
  result.combo = combo;
  match.history.push({
    label: `${result.myValue}:${result.foeValue}`,
    kind: result.winner === 'you' ? 'win' : result.winner === 'foe' ? 'lose' : 'draw',
  });
  match.phase = 'reveal';
  match.focusIndex = 0;
  return result;
}

/** Advance after a reveal: next round, next game, or the end screen. */
export function advance(match) {
  if (match.phase !== 'reveal') return match.phase;
  match.roundIndex += 1;
  if (match.roundIndex < ROUNDS_PER_GAME) {
    beginRound(match);
    return match.phase;
  }
  match.playedYou = null;
  match.playedFoe = null;
  match.lastResult = null;
  if (match.pointsYou === match.pointsFoe) {
    startGame(match);
    match.message = '本局平分 — 重打这一局，先换牌';
    return match.phase;
  }
  match.gameHistory.push(`${match.pointsYou}:${match.pointsFoe}`);
  if (match.pointsYou > match.pointsFoe) match.gamesYou += 1;
  else match.gamesFoe += 1;
  if (match.gamesYou >= GAMES_TO_WIN || match.gamesFoe >= GAMES_TO_WIN) {
    match.phase = 'matchover';
    match.screen = 'end';
    return match.phase;
  }
  match.gameNumber += 1;
  match.phase = 'gameover';
  match.message = match.pointsYou > match.pointsFoe
    ? `你拿下第 ${match.gameNumber - 1} 局！`
    : `守卫者拿下第 ${match.gameNumber - 1} 局`;
  return match.phase;
}

/** Begin the next game after the between-games pause. */
export function nextGame(match) {
  if (match.phase !== 'gameover') return false;
  startGame(match);
  return true;
}

export function matchWinner(match) {
  if (match.gamesYou >= GAMES_TO_WIN) return 'you';
  if (match.gamesFoe >= GAMES_TO_WIN) return 'foe';
  return null;
}
