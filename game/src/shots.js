// Screenshot scenes behind ?shot=title|table|win|loss&seed=N.
// Each scene stages a real match through the same state functions a
// player uses, so the frame is exactly what the game itself renders.

import { elementCard, specialCard } from './cards.js';
import { advance, startGame } from './state.js';

/** A mid-duel table: game 3 tied 1:1, the warden has led a grass 6 face
 *  up and you answer it — your fire 7 preview reads 14 vs 6. Its remaining
 *  hand shows elements with values hidden, exactly as in play. */
function stageTable(match) {
  match.screen = 'table';
  match.difficulty = 'hard';
  match.gamesYou = 1;
  match.gamesFoe = 1;
  match.gameNumber = 3;
  startGame(match);
  match.handYou = [
    elementCard('fire', 7), elementCard('water', 8), elementCard('grass', 5),
    specialCard('throne'), elementCard('water', 3),
  ];
  match.handFoe = [
    elementCard('fire', 8), elementCard('water', 7),
    elementCard('grass', 9), specialCard('shield'),
  ];
  match.pointsYou = 1;
  match.pointsFoe = 1;
  match.roundIndex = 1; // game 3, round 2: the warden leads
  match.leader = 'foe';
  match.phase = 'pick';
  match.playedFoe = elementCard('grass', 6);
  match.playedYou = null;
  match.lastResult = null;
  match.history = [{ label: '12:5', kind: 'win' }];
  match.focusIndex = 0;
  match.yourLastElement = 'water';
  match.message = '守卫者先手亮牌 — 火 7 克草，预览 14 点 vs 6 点';
  return match;
}

function stageEnd(match, won) {
  match.screen = 'end';
  match.phase = 'matchover';
  match.gamesYou = won ? 3 : 1;
  match.gamesFoe = won ? 1 : 3;
  match.gameNumber = 4;
  match.stats = { counters: 6, specials: 3, combos: 2, roundsWon: 11 };
  match.gameHistory = won ? ['3:1', '2:3', '4:2', '3:2'] : ['2:3', '3:2', '1:3', '2:4'];
  match.message = won ? '登上王座' : '王座易主';
  return match;
}

export function stageShot(name, match) {
  if (name === 'table') return stageTable(match);
  if (name === 'win') return stageEnd(match, true);
  if (name === 'loss') return stageEnd(match, false);
  match.screen = 'title';
  return match;
}

export { advance };
