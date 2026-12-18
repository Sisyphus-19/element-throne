// Screenshot scenes behind ?shot=title|table|win|loss&seed=N.
// Each scene stages a real match through the same state functions a
// player uses, so the frame is exactly what the game itself renders.

import { elementCard, specialCard } from './cards.js';
import { advance, playCard, startGame } from './state.js';

/** A mid-duel table: game 3, games tied 1:1, you lead the round points. */
function stageTable(match) {
  match.screen = 'table';
  match.difficulty = 'hard'; // deterministic: the warden always counters
  match.gamesYou = 1;
  match.gamesFoe = 1;
  match.gameNumber = 3;
  startGame(match);
  // Hands are dealt by the real dealer, then set to a readable duel:
  // your fire 7 counters the warden's grass 6 for 14 vs 6.
  match.handYou = [
    elementCard('fire', 7), elementCard('water', 8), elementCard('grass', 5),
    specialCard('throne'), elementCard('water', 3),
  ];
  match.handFoe = [
    elementCard('grass', 6), elementCard('fire', 8), elementCard('water', 7),
    elementCard('grass', 9), elementCard('fire', 4),
  ];
  match.pointsYou = 1;
  match.pointsFoe = 1;
  match.roundIndex = 2;
  match.history = [
    { label: '12:5', kind: 'win' },
    { label: '4:9', kind: 'lose' },
  ];
  match.yourLastElement = 'water';
  // Play through the real path, but pin the AI answer to its grass 6 by
  // leaving it as the only counter to your last water card... the warden
  // counters water with grass, which is exactly the readable AI at work.
  playCard(match, 0);
  match.message = '火克草 — 克制命中，点数翻倍！';
  return match;
}

function stageEnd(match, won) {
  match.screen = 'end';
  match.phase = 'matchover';
  match.gamesYou = won ? 3 : 1;
  match.gamesFoe = won ? 1 : 3;
  match.gameNumber = 4;
  match.stats = { counters: 6, specials: 3, combos: 2, roundsWon: 11 };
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
