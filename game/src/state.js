// Match state machine for Element Throne.
// A match is best-of-five games; a game is five rounds, one card each.
// Winning two rounds in a row inside a game earns a combo bonus point,
// and each side may redraw its hand once per match.

import { dealHand, makeRng } from './cards.js';
import { chooseAiCard, resolveRound } from './rules.js';

export const GAMES_TO_WIN = 3;
export const ROUNDS_PER_GAME = 5;

export function newMatch(seed = Date.now() % 2147483647, difficulty = 'normal') {
  const match = {
    rng: makeRng(seed),
    difficulty,
    screen: 'title', // title | table | end
    gamesYou: 0,
    gamesFoe: 0,
    gameNumber: 1,
    roundIndex: 0, // 0..4 inside a game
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
    history: [], // { label, kind: win|lose|draw } for this game
    redrawUsed: false,
    focusIndex: 0,
    phase: 'pick', // pick | reveal | gameover | matchover
    message: '',
    stats: { counters: 0, specials: 0, combos: 0, roundsWon: 0 },
  };
  return match;
}

/** Start a fresh game inside the match: new hands, points reset. */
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
  match.focusIndex = 0;
  match.phase = 'pick';
  match.message = `第 ${match.gameNumber} 局 — 选一张牌出战`;
  return match;
}

export function startMatch(match) {
  match.gamesYou = 0;
  match.gamesFoe = 0;
  match.gameNumber = 1;
  match.redrawUsed = false;
  match.yourLastElement = null;
  match.stats = { counters: 0, specials: 0, combos: 0, roundsWon: 0 };
  match.screen = 'table';
  return startGame(match);
}

/** Redraw your whole hand, once per match, before playing a card. */
export function redrawHand(match) {
  if (match.redrawUsed || match.phase !== 'pick' || match.roundIndex > 0) return false;
  match.redrawUsed = true;
  match.handYou = dealHand(match.rng);
  match.focusIndex = 0;
  match.message = '已重抽手牌 — 这一局好好打';
  return true;
}

/**
 * Play the card at `index` from your hand. The AI answers immediately,
 * the round resolves, points and streaks update, and the returned
 * result drives the banner, sounds and particles.
 */
export function playCard(match, index) {
  if (match.phase !== 'pick') return null;
  const mine = match.handYou[index];
  if (!mine) return null;
  match.handYou.splice(index, 1);

  const theirs = chooseAiCard(match.handFoe, match.yourLastElement, match.roundIndex, match.difficulty, match.rng);
  match.handFoe.splice(match.handFoe.indexOf(theirs), 1);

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
  match.playedYou = null;
  match.playedFoe = null;
  match.lastResult = null;
  if (match.roundIndex < ROUNDS_PER_GAME) {
    match.phase = 'pick';
    match.message = `第 ${match.gameNumber} 局 · 第 ${match.roundIndex + 1} 回合 — 选一张牌`;
    return match.phase;
  }
  // Game decided on points; a tied game goes to whoever won more rounds,
  // and a dead tie replays the game so the match always moves.
  if (match.pointsYou === match.pointsFoe) {
    match.message = '本局平分 — 重打这一局';
    return startGame(match).phase;
  }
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
